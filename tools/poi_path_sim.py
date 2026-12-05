#!/usr/bin/env python3
"""
Offline POI + schedule pathing simulator for Tiki village AI.

Models the same ideas as poi_life.js:
  - Village grid with walls / dirt paths / POIs (bed, farm, mine, plaza, store)
  - Agents claim bed + workstation
  - Day schedule phases drive goals
  - A* on a path graph (POIs + path waypoints)
  - Report reach rates and sample ASCII frames

Usage:
  python3 tools/poi_path_sim.py
  python3 tools/poi_path_sim.py --steps 400 --agents 12 --ascii
"""
from __future__ import annotations

import argparse
import heapq
import math
import random
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple

# Cell types
AIR, WALL, PATH, BED, FARM, MINE, STORE, PLAZA = range(8)

PHASES = [
    # (name, start_tick_of_day_0_23999, end)
    ("wake", 0, 1000),
    ("work", 1000, 8000),
    ("meet", 8000, 10000),
    ("work2", 10000, 11500),
    ("wander", 11500, 12000),
    ("home", 12000, 13000),
    ("sleep", 13000, 23000),
    ("wake", 23000, 24000),
]


def phase_at(t: int) -> str:
    tod = t % 24000
    for name, a, b in PHASES:
        if a <= tod < b:
            return name
    return "work"


@dataclass
class Node:
    id: str
    x: int
    z: int
    kind: str


@dataclass
class Agent:
    id: int
    role: str
    x: float
    z: float
    bed: Optional[Node] = None
    work: Optional[Node] = None
    goal: Optional[Tuple[float, float]] = None
    reached_work: int = 0
    reached_bed: int = 0
    reached_plaza: int = 0
    steps_moving: int = 0


def build_capital(size: int = 55, n_beds: int = 12) -> Tuple[List[List[int]], List[Node]]:
    """Build a simplified capital grid with paths and POIs."""
    g = [[AIR for _ in range(size)] for _ in range(size)]
    mid = size // 2

    # Outer wall ring
    for i in range(size):
        g[0][i] = WALL
        g[size - 1][i] = WALL
        g[i][0] = WALL
        g[i][size - 1] = WALL
    # Gate openings
    g[mid][0] = PATH
    g[mid][size - 1] = PATH

    # Plaza
    for dz in range(-3, 4):
        for dx in range(-3, 4):
            g[mid + dz][mid + dx] = PLAZA

    # Dirt paths east-west and west to farm
    for x in range(2, size - 2):
        g[mid][x] = PATH
        g[mid - 1][x] = PATH
    # North-south path
    for z in range(2, size - 2):
        g[z][mid] = PATH

    # Farm west
    for z in range(mid - 4, mid + 5):
        for x in range(3, 10):
            g[z][x] = FARM
    # Mine east (outside wall notch)
    for z in range(mid - 2, mid + 3):
        for x in range(size - 6, size - 2):
            g[z][x] = MINE
    # Store SW
    for z in range(mid + 6, mid + 12):
        for x in range(mid - 14, mid - 8):
            g[z][x] = STORE
    # Beds: south row ≥12 (i=10,11 → x=24,26 z=49) + live porch
    beds_pos = []

    def plant_bed(bx: int, bz: int) -> None:
        if not (1 <= bx < size - 1 and 1 <= bz < size - 1):
            return
        cell = g[bz][bx]
        if cell in (WALL, PLAZA):
            return
        # 3-wide plaza arterial crossing (mid-1..mid+1 on both axes)
        if mid - 1 <= bx <= mid + 1 and mid - 1 <= bz <= mid + 1:
            return
        if (bx, bz) in beds_pos:
            return
        g[bz][bx] = BED
        beds_pos.append((bx, bz))

    for i in range(max(12, n_beds)):
        plant_bed(4 + i * 2, size - 6)
    for i in range(4):
        plant_bed(23 + i * 3, 36)
    # Live capital foot cells (placeBed); extra vs claim 1:1
    for bx, bz in (
        (4, 6),  # cabin [3,3]
        (43, 11),  # keep west kx+1,kz+7
        (49, 11),  # keep east kx+7,kz+7
        (14, 4),
        (14, 7),
        (21, 4),
        (21, 7),  # longhouse
        (4, 15),  # stilt
        (4, 24),  # farmhouse
        (41, 33),
        (47, 33),  # twin cabin
        (35, 44),  # lookout
        (15, 47),
        (22, 47),  # chief lodge
    ):
        plant_bed(bx, bz)
    # Live extras are 8×8 pads at (mid+4,size+1)/(mid-12,size+1)/(size+1,mid-12)/(size+1,mid+4)
    # — size+1 is off the 55-grid WALL rim. Inner-gate radials, hypot < 33 from plaza.
    for bx, bz in (
        (31, 53),  # south gate E
        (15, 53),  # south gate W
        (53, 15),  # east gate N
        (53, 31),  # east gate S
    ):
        if math.hypot(bx - mid, bz - mid) >= 33:
            continue
        plant_bed(bx, bz)

    nodes: List[Node] = [
        Node("plaza", mid, mid, "plaza"),
        Node("farm", 6, mid, "farm"),
        Node("mine", size - 4, mid, "mine"),
        Node("store", mid - 11, mid + 8, "store"),
        Node("lumber", mid - 8, mid, "lumber"),
    ]
    for i, (bx, bz) in enumerate(beds_pos):
        nodes.append(Node(f"bed{i}", bx, bz, "bed"))

    # Waypoints along mid path every 8
    for x in range(8, size - 8, 8):
        nodes.append(Node(f"wp_x{x}", x, mid, "wp"))
    # NS spine toward south bed row (size-6); size-8 stopped a hop short of maxEdge
    for z in range(8, size - 4, 8):
        if z != mid:
            nodes.append(Node(f"wp_z{z}", mid, z, "wp"))
    # Bed-cluster strip along the south row (plaza → distant west beds)
    bed_z = size - 6
    for x in range(8, mid + 1, 8):
        nodes.append(Node(f"wp_bed{x}", x, bed_z, "wp"))
    # NE keep strip: keep_e is 16.76 from east gate (maxEdge 14)
    for x in (43, 49):
        for z in range(19, mid + 1, 8):
            nodes.append(Node(f"wp_keep{x}_{z}", x, z, "wp"))

    return g, nodes


def neighbors_walk(g: List[List[int]], x: int, z: int):
    h, w = len(g), len(g[0])
    for dz, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
        nx, nz = x + dx, z + dz
        if 0 <= nx < w and 0 <= nz < h and g[nz][nx] != WALL:
            yield nx, nz


def astar_grid(
    g: List[List[int]], start: Tuple[int, int], goal: Tuple[int, int]
) -> Optional[List[Tuple[int, int]]]:
    sx, sz = start
    gx, gz = goal
    if g[gz][gx] == WALL:
        return None
    open_h: List[Tuple[float, int, int]] = []
    heapq.heappush(open_h, (0, sx, sz))
    came: Dict[Tuple[int, int], Tuple[int, int]] = {}
    gscore = {(sx, sz): 0.0}

    def h(x, z):
        return math.hypot(x - gx, z - gz)

    while open_h:
        _, x, z = heapq.heappop(open_h)
        if (x, z) == (gx, gz):
            path = [(x, z)]
            while (x, z) in came:
                x, z = came[(x, z)]
                path.append((x, z))
            path.reverse()
            return path
        for nx, nz in neighbors_walk(g, x, z):
            # Prefer PATH / PLAZA cells (lower cost) like preferred_path
            cell = g[nz][nx]
            cost = 1.0
            if cell == PATH or cell == PLAZA:
                cost = 0.7
            elif cell == WALL:
                continue
            else:
                cost = 1.2
            tg = gscore[(x, z)] + cost
            if tg < gscore.get((nx, nz), 1e18):
                gscore[(nx, nz)] = tg
                came[(nx, nz)] = (x, z)
                heapq.heappush(open_h, (tg + h(nx, nz), nx, nz))
    return None


def graph_next_hop(
    nodes: List[Node], frm: Tuple[float, float], goal: Tuple[float, float], max_edge: float = 14
) -> Tuple[float, float]:
    """Mirror poi_life nextPathHop (greedy A* on complete graph)."""
    fx, fz = frm
    gx, gz = goal
    if math.hypot(fx - gx, fz - gz) < 6:
        return goal

    all_n = [Node("start", int(fx), int(fz), "start")] + nodes + [
        Node("goal", int(gx), int(gz), "goal")
    ]
    by = {n.id: n for n in all_n}

    def d(a: Node, b: Node) -> float:
        return math.hypot(a.x - b.x, a.z - b.z)

    gscore = {"start": 0.0}
    came: Dict[str, str] = {}
    open_h: List[Tuple[float, str]] = [(d(by["start"], by["goal"]), "start")]
    closed = set()

    while open_h:
        open_h.sort()
        _, cid = open_h.pop(0)
        if cid == "goal":
            path = ["goal"]
            c = "goal"
            while c in came:
                c = came[c]
                path.append(c)
            path.reverse()
            if len(path) >= 2:
                hop = by[path[1]]
                return (float(hop.x), float(hop.z))
            break
        if cid in closed:
            continue
        closed.add(cid)
        cn = by[cid]
        for nb in all_n:
            if nb.id == cid:
                continue
            dd = d(cn, nb)
            if dd > max_edge * 2:
                continue
            if dd > max_edge and nb.id not in ("goal",) and cid not in ("start",):
                continue
            tent = gscore[cid] + dd
            if tent < gscore.get(nb.id, 1e18):
                came[nb.id] = cid
                gscore[nb.id] = tent
                open_h.append((tent + d(nb, by["goal"]), nb.id))

    # Greedy fallback
    best = None
    best_s = 1e18
    tdist = math.hypot(fx - gx, fz - gz)
    for n in nodes:
        to_n = math.hypot(fx - n.x, fz - n.z)
        n_g = math.hypot(n.x - gx, n.z - gz)
        if to_n < 2 or n_g >= tdist - 1:
            continue
        s = to_n * 0.35 + n_g
        if s < best_s:
            best_s = s
            best = n
    if best:
        return (float(best.x), float(best.z))
    return goal


KEEP_BEDS = ((43, 11), (49, 11))
CABIN_BED = (4, 6)


def bed_pad_label(x: int, z: int) -> str:
    if (x, z) == KEEP_BEDS[0]:
        return "keep_w"
    if (x, z) == KEEP_BEDS[1]:
        return "keep_e"
    if (x, z) == CABIN_BED:
        return "cabin"
    return f"({x},{z})"


def isolated_bed_nodes(nodes: List[Node], max_edge: float = 14) -> List[Node]:
    """Beds not in plaza's maxEdge-14 component (start/goal *2 does not apply)."""
    plaza = next(n for n in nodes if n.kind == "plaza")
    parent = {n.id: n.id for n in nodes}

    def find(i: str) -> str:
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    def union(a: str, b: str) -> None:
        ra, rb = find(a), find(b)
        if ra != rb:
            parent[rb] = ra

    for i, a in enumerate(nodes):
        for b in nodes[i + 1 :]:
            if math.hypot(a.x - b.x, a.z - b.z) <= max_edge:
                union(a.id, b.id)
    root = find(plaza.id)
    return [n for n in nodes if n.kind == "bed" and find(n.id) != root]


ROLE_WORK = {
    "miner": "mine",
    "gatherer": "lumber",
    "farmer": "farm",
    "storekeeper": "store",
    "builder": "plaza",
    "host": "plaza",
}


def claim(agents: List[Agent], nodes: List[Node]):
    beds = [n for n in nodes if n.kind == "bed"]
    works = {k: [n for n in nodes if n.kind == k] for k in ("mine", "farm", "lumber", "store", "plaza")}

    def bed_at(pos: Tuple[int, int]) -> Optional[Node]:
        for n in beds:
            if (n.x, n.z) == pos:
                return n
        return None

    reserved: List[Node] = []
    taken = set()
    for pos in KEEP_BEDS:
        n = bed_at(pos)
        if n is not None and (n.x, n.z) not in taken:
            reserved.append(n)
            taken.add((n.x, n.z))
    cabin = bed_at(CABIN_BED)
    if cabin is not None and (cabin.x, cabin.z) not in taken:
        reserved.append(cabin)
        taken.add((cabin.x, cabin.z))
    leftover = [n for n in beds if (n.x, n.z) not in taken]
    ordered = reserved + leftover
    for i, a in enumerate(agents):
        if i < len(ordered):
            a.bed = ordered[i]
        wtype = ROLE_WORK.get(a.role, "plaza")
        pool = works.get(wtype) or works["plaza"]
        a.work = pool[a.id % len(pool)] if pool else nodes[0]


def goal_for(a: Agent, phase: str, plaza: Node) -> Tuple[float, float]:
    if phase in ("sleep", "home"):
        if a.bed:
            return (float(a.bed.x), float(a.bed.z))
        return (float(plaza.x), float(plaza.z))
    if phase == "meet":
        return (float(plaza.x), float(plaza.z))
    if phase == "wander":
        ang = random.random() * math.tau
        r = 4 + random.random() * 8
        return (plaza.x + math.cos(ang) * r, plaza.z + math.sin(ang) * r)
    # work / wake / work2
    if a.work:
        return (float(a.work.x), float(a.work.z))
    return (float(plaza.x), float(plaza.z))


def step_agent(a: Agent, nodes: List[Node], g: List[List[int]], goal: Tuple[float, float], use_grid_astar: bool):
    hop = graph_next_hop(nodes, (a.x, a.z), goal)
    if use_grid_astar:
        path = astar_grid(g, (int(a.x), int(a.z)), (int(hop[0]), int(hop[1])))
        if path and len(path) > 1:
            a.x, a.z = float(path[1][0]), float(path[1][1])
            a.steps_moving += 1
            return
    # Fluid step toward hop
    dx, dz = hop[0] - a.x, hop[1] - a.z
    dist = math.hypot(dx, dz) or 1
    step = min(0.55, dist)
    nx, nz = a.x + dx / dist * step, a.z + dz / dist * step
    ix, iz = int(round(nx)), int(round(nz))
    if 0 <= iz < len(g) and 0 <= ix < len(g[0]) and g[iz][ix] != WALL:
        a.x, a.z = nx, nz
        a.steps_moving += 1


def run_sim(steps: int, n_agents: int, use_grid: bool, seed: int) -> dict:
    random.seed(seed)
    g, nodes = build_capital(55, n_agents)
    plaza = next(n for n in nodes if n.kind == "plaza")
    roles = ["miner", "miner", "gatherer", "gatherer", "farmer", "storekeeper", "builder", "host"]
    while len(roles) < n_agents:
        roles.append(random.choice(["miner", "gatherer", "farmer", "builder"]))
    agents = [
        Agent(i, roles[i], float(plaza.x) + random.uniform(-2, 2), float(plaza.z) + random.uniform(-2, 2))
        for i in range(n_agents)
    ]
    claim(agents, nodes)

    # Simulate half day starting at dawn (tick 0)
    t = 0
    for _ in range(steps):
        t = (t + 40) % 24000  # ~2s per sim step if 1 step = 40 ticks
        ph = phase_at(t)
        for a in agents:
            goal = goal_for(a, ph, plaza)
            a.goal = goal
            before = (a.x, a.z)
            step_agent(a, nodes, g, goal, use_grid)
            # Count reaches
            if math.hypot(a.x - goal[0], a.z - goal[1]) < 2.5:
                if ph in ("work", "work2", "wake") and a.work:
                    if math.hypot(a.x - a.work.x, a.z - a.work.z) < 3:
                        a.reached_work += 1
                if ph in ("sleep", "home") and a.bed:
                    if math.hypot(a.x - a.bed.x, a.z - a.bed.z) < 3:
                        a.reached_bed += 1
                if ph == "meet":
                    if math.hypot(a.x - plaza.x, a.z - plaza.z) < 4:
                        a.reached_plaza += 1

    # Metrics
    work_hits = sum(1 for a in agents if a.reached_work > 0)
    bed_hits = sum(1 for a in agents if a.reached_bed > 0)
    meet_hits = sum(1 for a in agents if a.reached_plaza > 0)
    iso = isolated_bed_nodes(nodes)
    iso_set = {(n.x, n.z) for n in iso}
    n_beds = sum(1 for n in nodes if n.kind == "bed")
    claimed_iso = [
        a.id for a in agents if a.bed is not None and (a.bed.x, a.bed.z) in iso_set
    ]
    claimed_keep_w = [
        a.id for a in agents if a.bed is not None and (a.bed.x, a.bed.z) == KEEP_BEDS[0]
    ]
    claimed_keep_e = [
        a.id for a in agents if a.bed is not None and (a.bed.x, a.bed.z) == KEEP_BEDS[1]
    ]
    claimed_cabin = [
        a.id for a in agents if a.bed is not None and (a.bed.x, a.bed.z) == CABIN_BED
    ]
    claimed_keep = claimed_keep_w + claimed_keep_e
    return {
        "n_agents": n_agents,
        "steps": steps,
        "n_beds": n_beds,
        "work_reach_pct": 100.0 * work_hits / n_agents,
        "bed_reach_pct": 100.0 * bed_hits / n_agents,
        "meet_reach_pct": 100.0 * meet_hits / n_agents,
        "avg_move_steps": sum(a.steps_moving for a in agents) / n_agents,
        "isolated_beds": [bed_pad_label(n.x, n.z) for n in iso],
        "keep_isolated": any(p in iso_set for p in KEEP_BEDS),
        "cabin_isolated": CABIN_BED in iso_set,
        "claimed_isolated": claimed_iso,
        "claimed_keep_w": claimed_keep_w,
        "claimed_keep_e": claimed_keep_e,
        "claimed_cabin": claimed_cabin,
        "claimed_keep": claimed_keep,
        "agents_detail": [
            {
                "id": a.id,
                "role": a.role,
                "work_hits": a.reached_work,
                "bed_hits": a.reached_bed,
                "meet_hits": a.reached_plaza,
                "bed": bed_pad_label(a.bed.x, a.bed.z) if a.bed else None,
                "pos": (round(a.x, 1), round(a.z, 1)),
            }
            for a in agents
        ],
        "grid": g,
        "agent_list": agents,
        "nodes": nodes,
    }


def ascii_frame(g, agents, nodes) -> str:
    h, w = len(g), len(g[0])
    chars = {
        AIR: ".",
        WALL: "#",
        PATH: "=",
        BED: "B",
        FARM: "F",
        MINE: "M",
        STORE: "S",
        PLAZA: "+",
    }
    rows = [[chars.get(g[z][x], "?") for x in range(w)] for z in range(h)]
    for a in agents:
        x, z = int(round(a.x)), int(round(a.z))
        if 0 <= z < h and 0 <= x < w:
            rows[z][x] = str(a.id % 10)
    return "\n".join("".join(r) for r in rows)


def main():
    ap = argparse.ArgumentParser(description="Tiki POI pathing simulator")
    ap.add_argument("--steps", type=int, default=500)
    ap.add_argument("--agents", type=int, default=12)
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--grid-astar", action="store_true", help="Use full grid A* between hops")
    ap.add_argument("--ascii", action="store_true")
    args = ap.parse_args()

    print("=== Tiki POI Path Simulator ===")
    print(f"agents={args.agents} steps={args.steps} seed={args.seed} grid_astar={args.grid_astar}")

    # Graph-hop only (matches in-game default assist)
    r1 = run_sim(args.steps, args.agents, False, args.seed)
    print("\n[graph hops only]")
    print(f"  work reach:  {r1['work_reach_pct']:.0f}%")
    print(f"  bed reach:   {r1['bed_reach_pct']:.0f}%")
    print(f"  meet reach:  {r1['meet_reach_pct']:.0f}%")
    print(f"  avg moves:   {r1['avg_move_steps']:.0f}")
    print(
        f"  isolated beds: {len(r1['isolated_beds'])}/{r1['n_beds']} "
        f"{','.join(r1['isolated_beds']) or 'none'}"
    )
    print(
        f"  keep/cabin: keep={'isolated' if r1['keep_isolated'] else 'connected'} "
        f"cabin={'isolated' if r1['cabin_isolated'] else 'connected'}"
    )
    print(
        f"  claimed keep: w={r1['claimed_keep_w']} e={r1['claimed_keep_e']} "
        f"cabin={r1['claimed_cabin']} keep={r1['claimed_keep']}"
    )

    r2 = run_sim(args.steps, args.agents, True, args.seed)
    print("\n[graph hops + grid A*]")
    print(f"  work reach:  {r2['work_reach_pct']:.0f}%")
    print(f"  bed reach:   {r2['bed_reach_pct']:.0f}%")
    print(f"  meet reach:  {r2['meet_reach_pct']:.0f}%")
    print(f"  avg moves:   {r2['avg_move_steps']:.0f}")
    print(
        f"  isolated beds: {len(r2['isolated_beds'])}/{r2['n_beds']} "
        f"{','.join(r2['isolated_beds']) or 'none'}"
    )
    print(
        f"  keep/cabin: keep={'isolated' if r2['keep_isolated'] else 'connected'} "
        f"cabin={'isolated' if r2['cabin_isolated'] else 'connected'}"
    )
    print(
        f"  claimed keep: w={r2['claimed_keep_w']} e={r2['claimed_keep_e']} "
        f"cabin={r2['claimed_cabin']} keep={r2['claimed_keep']}"
    )

    print("\nPer-agent (graph+A*):")
    for d in r2["agents_detail"]:
        print(
            f"  #{d['id']} {d['role']:12} work={d['work_hits']:3} bed={d['bed_hits']:3} "
            f"meet={d['meet_hits']:3} bed_at={d.get('bed') or '-'} pos={d['pos']}"
        )

    zero_bed = [d["id"] for d in r2["agents_detail"] if d["bed_hits"] == 0]
    keep_zero = [
        d["id"]
        for d in r2["agents_detail"]
        if d.get("bed") in ("keep_w", "keep_e") and d["bed_hits"] == 0
    ]
    ok = (
        r2["work_reach_pct"] >= 80
        and r2["bed_reach_pct"] >= 70
        and not zero_bed
        and not r2["keep_isolated"]
        and not r2["cabin_isolated"]
        and bool(r2["claimed_keep_w"])
        and bool(r2["claimed_keep_e"])
        and not keep_zero
    )
    print("\nRESULT:", "PASS" if ok else "NEEDS_TUNING",
          "(targets: work≥80% bed≥70%)")

    if args.ascii:
        print("\n--- final grid (digits=agents) ---")
        # rebuild final state for ascii from last sim — re-run short
        print(ascii_frame(r2["grid"], r2["agent_list"], r2["nodes"])[:3000])

    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
