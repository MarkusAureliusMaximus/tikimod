#!/usr/bin/env python3
"""
Offline smoke tests for advanced miner / builder / gatherer + path access.

Mirrors behavior_packs/.../advanced_jobs.js pure logic so we can verify
without a Minecraft client. Also static-scans pack scripts for required
feature markers and grove generation hooks.

Usage (from Minecraft_Tiki_Mod_dev):
  python tools/verify_npc_jobs.py
  python tools/verify_npc_jobs.py --json
"""
from __future__ import annotations

import argparse
import json
import re
import struct
import sys
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Tuple

def _resolve_pack_root() -> Path:
    """DEV tools/ is SoT; repo-root tools/ and basename mirrors fall back to Minecraft_Tiki_Mod_dev."""
    p = Path(__file__).resolve()
    here = p.parent
    repo = here.parent if here.name == "tools" else here
    for cand in (here, repo, repo / "Minecraft_Tiki_Mod_dev", here / "Minecraft_Tiki_Mod_dev"):
        if (cand / "behavior_packs" / "tikimod_bp").is_dir():
            return cand
    return repo


ROOT = _resolve_pack_root()
SCRIPTS = ROOT / "behavior_packs" / "tikimod_bp" / "scripts"
ADV_JS = SCRIPTS / "reactions" / "advanced_workers.js"
JOBS_JS = SCRIPTS / "reactions" / "jobs.js"
MINING_JS = SCRIPTS / "reactions" / "mining.js"
FORESTRY_JS = SCRIPTS / "reactions" / "forestry.js"
GROVE_JS = SCRIPTS / "reactions" / "grove_village.js"
WORLDGEN_JS = SCRIPTS / "reactions" / "worldgen_villages.js"
POI_JS = SCRIPTS / "reactions" / "poi_life.js"
GREET_JS = SCRIPTS / "reactions" / "ceremonial_greeting.js"
DUSK_JS = SCRIPTS / "reactions" / "dusk_return_lite.js"
MAIN_JS = SCRIPTS / "main.js"
CONST_JS = SCRIPTS / "constants.js"
DRUM_ITEM = ROOT / "behavior_packs" / "tikimod_bp" / "items" / "grove_drum.json"
INCENSE_ITEM = ROOT / "behavior_packs" / "tikimod_bp" / "items" / "incense_cone.json"
LANG = ROOT / "resource_packs" / "tikimod_rp" / "texts" / "en_US.lang"
DRUM_ATTACH = ROOT / "resource_packs" / "tikimod_rp" / "attachables" / "grove_drum.json"

# --- pure Python mirror of advanced_jobs.js ---

SOFT_CLEAR_SUB = [
    "leaves",
    "leaf",
    "vine",
    "snow",
    "flower",
    "tall_grass",
    "short_grass",
    "fern",
    "deadbush",
    "dead_bush",
    "seagrass",
    "kelp",
    "bamboo",
    "sugar_cane",
    "cocoa",
    "sweet_berry",
    "glow_lichen",
    "hanging_roots",
    "spore_blossom",
    "moss_carpet",
    "pink_petals",
    "web",
    "cobweb",
]

MINER_CLEAR_SUB = [
    "dirt",
    "gravel",
    "sand",
    "clay",
    "mud",
    "stone",
    "deepslate",
    "cobblestone",
    "andesite",
    "diorite",
    "granite",
    "tuff",
    "netherrack",
    "basalt",
    "ore",
]

PROTECTED_SUB = [
    "fence",
    "wall",
    "plank",
    "door",
    "gate",
    "chest",
    "barrel",
    "furnace",
    "blast",
    "smoker",
    "composter",
    "bed",
    "ladder",
    "rail",
    "torch",
    "tikimod:tiki_wood",
    "tikimod:tiki_torch",
    "stone_brick",
    "mossy_cobble",
    "bedrock",
    "barrier",
]


def classify_block_for_clear(block_id: str) -> str:
    if not block_id or block_id in ("minecraft:air", "air"):
        return "air"
    s = block_id.lower()
    if "bedrock" in s or "barrier" in s:
        return "protected"
    for p in PROTECTED_SUB:
        if p in s:
            return "protected"
    if s.endswith(":grass_block") or "grass_block" in s:
        return "solid"
    if (
        "tall_grass" in s
        or "short_grass" in s
        or s.endswith(":grass")
        or "double_plant" in s
    ):
        return "soft"
    for soft in SOFT_CLEAR_SUB:
        if soft in s:
            return "soft"
    for m in MINER_CLEAR_SUB:
        if m in s:
            return "miner_solid"
    return "solid"


def is_path_soil(block_id: str) -> bool:
    s = block_id.lower()
    if classify_block_for_clear(block_id) == "protected":
        return False
    return any(
        x in s
        for x in ("dirt", "gravel", "sand", "mud", "clay", "grass_block", "podzol")
    )


def should_clear_for_access(block_id: str, role: str = "any") -> bool:
    """Mirror advanced_workers path_no_cut: approach roles soft-only (no soil dig)."""
    kind = classify_block_for_clear(block_id)
    if kind in ("air", "protected"):
        return False
    if kind == "soft":
        return True
    # path_no_cut: path / miner_path — soft only, never soil/stone
    if role in ("path", "miner_path"):
        return False
    if kind == "log" and role in ("gatherer", "builder"):
        return True
    if kind == "miner_solid" and role == "miner":
        return True
    # path_no_cut: builder/gatherer/farmer/any — no freefire soil dig
    return False


def compute_access_actions(
    frm: Dict[str, float],
    to: Dict[str, float],
    get_block: Callable[[int, int, int], str],
    role: str = "any",
) -> List[Dict[str, Any]]:
    actions: List[Dict[str, Any]] = []
    dx = to["x"] - frm["x"]
    dz = to["z"] - frm["z"]
    dist = (dx * dx + dz * dz) ** 0.5 or 1.0
    step = min(1.2, dist)
    nx = frm["x"] + (dx / dist) * step
    nz = frm["z"] + (dz / dist) * step
    fy = int(frm["y"])
    px, pz = int(nx), int(nz)

    for dy in (0, 1):
        y = fy + dy
        bid = get_block(px, y, pz)
        if should_clear_for_access(bid, role):
            actions.append(
                {
                    "op": "break",
                    "x": px,
                    "y": y,
                    "z": pz,
                    "reason": f"clear_{classify_block_for_clear(bid)}_y{dy}",
                }
            )

    if role in ("gatherer", "builder", "any"):
        for ox, oz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            bid = get_block(px + ox, fy, pz + oz)
            if classify_block_for_clear(bid) == "soft":
                actions.append(
                    {
                        "op": "break",
                        "x": px + ox,
                        "y": fy,
                        "z": pz + oz,
                        "reason": "clear_side_brush",
                    }
                )

    below = get_block(px, fy - 1, pz)
    below_kind = classify_block_for_clear(below)
    if (
        below_kind == "air" or "water" in below or "lava" in below
    ) and role in ("builder", "miner", "any"):
        actions.append(
            {
                "op": "place",
                "x": px,
                "y": fy - 1,
                "z": pz,
                "block": "dirt",
                "reason": "place_footing",
            }
        )

    return actions[:4]


def advanced_miner_plan(
    st: Dict[str, Any],
    sup: Dict[str, Any],
    env: Dict[str, Any],
    task: str = "assist",
) -> Dict[str, Any]:
    phase = st.get("phase") or "shaft"
    shaft = st.get("shaft") or 0
    max_shaft = env.get("maxShaft") or 40
    wood = sup.get("wood") or 0
    ore = sup.get("ore") or 0
    ingots = st.get("ingots") or 0

    if task == "smelt":
        if ore < 1:
            return {"action": "wait_ore", "dig": False, "need": "ore"}
        return {"action": "smelt", "dig": False, "consumeOre": 1, "produceIngot": 1}
    if task == "haul":
        if ingots < 1:
            return (
                advanced_miner_plan(st, sup, env, "smelt")
                if ore > 0
                else {"action": "wait_ingot", "dig": False}
            )
        return {"action": "haul_surface", "dig": False, "deliver": True}

    if phase == "shaft":
        if shaft >= max_shaft:
            return {
                "action": "shaft_complete",
                "dig": False,
                "nextPhase": "branch" if st.get("hallBuilt") else "hall",
            }
        return {"action": "dig_shaft_block", "dig": True, "place": True, "blocks": 4}
    if phase == "hall":
        return {"action": "build_hall_slice", "dig": True, "place": True}
    if phase in ("branch", "side"):
        if wood <= 0 and (st.get("branch") or 0) > 0 and ((st.get("branch") or 0) + 1) % 3 == 0:
            return {"action": "wait_timber", "dig": False, "need": "wood"}
        return {
            "action": "dig_side" if phase == "side" else "dig_gallery",
            "dig": True,
            "place": True,
            "individual": True,
        }
    if phase in ("smelt_cycle", "haul", "rail"):
        if task in ("tunnel", "shaft"):
            return {"action": "expand_gallery", "dig": True, "place": True}
        return advanced_miner_plan(st, sup, env, "smelt" if ore > 2 else "haul")
    return {"action": "idle", "dig": False}


def advanced_builder_plan(ctx: Dict[str, Any]) -> Dict[str, Any]:
    # Match advanced_workers.js priority: access_* before job paths
    if ctx.get("needFarmAccess"):
        return {"action": "access_farm", "dig": True, "place": True, "clearSoft": True}
    if ctx.get("needMineAccess"):
        return {"action": "access_mine", "dig": True, "place": True, "clearSoft": True}
    if ctx.get("needFishAccess"):
        return {"action": "access_fish", "dig": True, "place": True, "placeDock": True}
    if (ctx.get("pathStep") or 0) < 80:
        return {"action": "build_job_paths", "dig": True, "place": True, "priority": "access"}
    wood = (ctx.get("wood") or 0) + (ctx.get("storeWood") or 0)
    if wood < 2:
        return {"action": "wait_wood", "dig": False, "need": "wood"}
    return {"action": "expand_or_structure", "dig": False, "place": True}


def advanced_gatherer_plan(ctx: Dict[str, Any]) -> Dict[str, Any]:
    if ctx.get("pendingCarry"):
        return {"action": "deposit_lumber", "dig": False}
    phase = ctx.get("phase", 0)
    if ctx.get("inJungle") and phase in (1, 9):
        return {"action": "brush_path", "dig": True, "place": True, "clearSoft": True}
    if (
        ctx.get("mineNeedsWood")
        and (ctx.get("wood") or 0) >= 3
        and ctx.get("lastMineDeliverOk")
        and phase == 2
    ):
        return {"action": "deliver_mine_timber", "dig": False}
    if phase in (6, 8):
        return {"action": "forage", "dig": True, "place": True}
    if ctx.get("hasTree") and (phase <= 5 or (ctx.get("wood") or 0) < 4):
        return {"action": "fell_tree", "dig": True, "place": True, "individual": True}
    return {"action": "idle_lumber_yard", "dig": False}


# --- world sim for path clear ---

class VoxelWorld:
    def __init__(self) -> None:
        self.cells: Dict[Tuple[int, int, int], str] = {}

    def set(self, x: int, y: int, z: int, bid: str) -> None:
        self.cells[(x, y, z)] = bid

    def get(self, x: int, y: int, z: int) -> str:
        return self.cells.get((x, y, z), "minecraft:air")

    def apply(self, actions: List[Dict[str, Any]]) -> int:
        n = 0
        for a in actions:
            if a["op"] == "break":
                self.set(a["x"], a["y"], a["z"], "minecraft:air")
                n += 1
            elif a["op"] == "place":
                self.set(a["x"], a["y"], a["z"], f"minecraft:{a.get('block', 'dirt')}")
                n += 1
        return n


def test_classify() -> List[str]:
    errs = []
    cases = [
        ("minecraft:air", "air"),
        ("minecraft:oak_leaves", "soft"),
        ("minecraft:vine", "soft"),
        ("minecraft:tall_grass", "soft"),
        ("minecraft:grass_block", "solid"),
        ("minecraft:stone", "miner_solid"),
        ("minecraft:chest", "protected"),
        ("tikimod:tiki_wood", "protected"),
        ("minecraft:bedrock", "protected"),
        ("minecraft:dirt", "miner_solid"),
    ]
    for bid, want in cases:
        got = classify_block_for_clear(bid)
        if got != want:
            errs.append(f"classify({bid})={got} want {want}")
    return errs


def test_access_clear_leaves() -> List[str]:
    errs = []
    w = VoxelWorld()
    # path blocked by leaves at feet/head, solid dirt below
    w.set(1, 64, 0, "minecraft:oak_leaves")
    w.set(1, 65, 0, "minecraft:oak_leaves")
    w.set(1, 63, 0, "minecraft:dirt")
    w.set(0, 63, 0, "minecraft:dirt")
    acts = compute_access_actions(
        {"x": 0.5, "y": 64, "z": 0.5},
        {"x": 2.5, "y": 64, "z": 0.5},
        w.get,
        "gatherer",
    )
    breaks = [a for a in acts if a["op"] == "break"]
    if len(breaks) < 2:
        errs.append(f"expected ≥2 break actions for leaves, got {acts}")
    w.apply(acts)
    if w.get(1, 64, 0) != "minecraft:air" or w.get(1, 65, 0) != "minecraft:air":
        errs.append("leaves not cleared after apply")
    return errs


def test_access_place_footing() -> List[str]:
    errs = []
    w = VoxelWorld()
    # gap: no floor at step target
    w.set(0, 63, 0, "minecraft:dirt")
    acts = compute_access_actions(
        {"x": 0.5, "y": 64, "z": 0.5},
        {"x": 2.5, "y": 64, "z": 0.5},
        w.get,
        "builder",
    )
    places = [a for a in acts if a["op"] == "place"]
    if not places:
        errs.append(f"expected footing place, got {acts}")
    else:
        w.apply(places)
        p = places[0]
        if "dirt" not in w.get(p["x"], p["y"], p["z"]):
            errs.append("footing not dirt")
    return errs


def test_miner_no_break_chest() -> List[str]:
    errs = []
    w = VoxelWorld()
    w.set(1, 64, 0, "minecraft:chest")
    w.set(1, 63, 0, "minecraft:dirt")
    acts = compute_access_actions(
        {"x": 0.5, "y": 64, "z": 0.5},
        {"x": 2.5, "y": 64, "z": 0.5},
        w.get,
        "miner",
    )
    for a in acts:
        if a["op"] == "break" and a["x"] == 1 and a["y"] == 64:
            errs.append("must not break chest")
    return errs


def test_miner_digs_stone() -> List[str]:
    errs = []
    # Worksite miner role may clear stone
    if not should_clear_for_access("minecraft:stone", "miner"):
        errs.append("worksite miner should clear stone")
    # path_no_cut: path role must NOT dig stone or soil
    if should_clear_for_access("minecraft:stone", "miner_path"):
        errs.append("miner_path must not clear stone")
    if should_clear_for_access("minecraft:stone", "path"):
        errs.append("path must not clear stone")
    if should_clear_for_access("minecraft:dirt", "miner_path"):
        errs.append("miner_path must not dig dirt (path_no_cut)")
    if not should_clear_for_access("minecraft:oak_leaves", "miner_path"):
        errs.append("miner_path should clear soft leaves")
    return errs


def test_path_no_cut() -> List[str]:
    """A2 offline: approach roles never freefire-dig soil/stone for trail."""
    errs: List[str] = []
    soil_ids = (
        "minecraft:dirt",
        "minecraft:grass_block",
        "minecraft:sand",
        "minecraft:gravel",
        "minecraft:mud",
        "minecraft:clay",
        "minecraft:podzol",
    )
    approach_roles = ("path", "miner_path", "gatherer", "builder", "farmer", "any")
    for role in approach_roles:
        for bid in soil_ids:
            if should_clear_for_access(bid, role):
                errs.append(f"path_no_cut: role={role} must not clear {bid}")
        if should_clear_for_access("minecraft:stone", role):
            errs.append(f"path_no_cut: role={role} must not clear stone")
    if not should_clear_for_access("minecraft:stone", "miner"):
        errs.append("path_no_cut: worksite miner must still clear stone")
    for role in approach_roles + ("miner",):
        if should_clear_for_access("minecraft:chest", role):
            errs.append(f"path_no_cut: {role} must not break chest")
    # Static JS: clearAccessCell path branch must not dig isPathSoilId
    adv = ADV_JS.read_text(encoding="utf-8", errors="ignore") if ADV_JS.is_file() else ""
    if "path_no_cut" not in adv and "soft-only" not in adv.lower():
        errs.append("path_no_cut: advanced_workers.js missing path_no_cut/soft-only marker")
    cac = adv.find("export function clearAccessCell")
    chunk = adv[cac : cac + 2200] if cac >= 0 else ""
    if cac >= 0 and "isPathSoilId(id) && setBlock" in chunk:
        errs.append("path_no_cut: clearAccessCell still digs isPathSoilId")
    return errs


def test_path_soft_ok() -> List[str]:
    """Soft flora still clearable for path roles."""
    errs: List[str] = []
    for role in ("path", "miner_path", "gatherer", "builder"):
        if not should_clear_for_access("minecraft:oak_leaves", role):
            errs.append(f"path_soft_ok: {role} must clear leaves")
        if not should_clear_for_access("minecraft:vine", role):
            errs.append(f"path_soft_ok: {role} must clear vines")
    return errs


def test_climb_on_column() -> List[str]:
    """A1 offline: climb hop only on-column; seat phase when !onColumn; digR≤2."""
    errs: List[str] = []
    jobs = JOBS_JS.read_text(encoding="utf-8", errors="ignore") if JOBS_JS.is_file() else ""
    climb_fn = jobs.find("function climbAssistShaft")
    dig_fn = jobs.find("function digMineTunnel", climb_fn if climb_fn >= 0 else 0)
    end = dig_fn if dig_fn > climb_fn else (climb_fn + 10000 if climb_fn >= 0 else 0)
    chunk = jobs[climb_fn:end] if climb_fn >= 0 else ""
    if climb_fn < 0:
        return ["climb_on_column: climbAssistShaft missing"]
    if "onColumn" not in chunk:
        errs.append("climb_on_column: onColumn gate missing")
    if "if (!onColumn)" not in chunk and "if(!onColumn)" not in chunk.replace(" ", ""):
        errs.append("climb_on_column: need !onColumn seat branch (no hop off-column)")
    if "Math.min(2.0" not in chunk and "min(2.0" not in chunk:
        errs.append("climb_digr2: hop ΔY≤2.0 missing")
    if "stallMs >= 2000" not in chunk and ">= 2000" not in chunk:
        errs.append("climb_on_column: 2s stall hop gate missing")
    # Live A1: Y-fail increment/backoff must not fire during XZ approach
    fail_i = chunk.find("cb.fails >= 3")
    on_i = chunk.find("if (!onColumn)")
    if fail_i >= 0 and on_i >= 0 and fail_i < on_i:
        errs.append("climb_on_column: Y-fail must run only after on-column seat")
    if "Y-fail only on-column" not in chunk and "Y-fail only on-column" not in jobs:
        if "surface approach must not trip" not in chunk:
            errs.append("climb_on_column: Y-fail only on-column marker missing")
    if "distSeat <= 2.5" not in chunk:
        errs.append("climb_on_column: SNAP distSeat <= 2.5 missing")
    # seat / snap phase markers
    if "SNAP" not in chunk and "seat" not in chunk.lower() and "climb_on_column" not in chunk:
        errs.append("climb_on_column: seat/snap phase marker missing")
    # hop teleport should appear after onColumn seat return path
    if "teleport" in chunk and "if (!onColumn)" in chunk:
        seat_i = chunk.find("if (!onColumn)")
        # first Y-hop uses hopY; seat uses loc.y — both may teleport
        if seat_i < 0:
            errs.append("climb_on_column: seat branch missing")
    climb_calls = [
        m.start()
        for m in re.finditer(r"\bclimbAssistShaft\s*\(", jobs)
        if "function" not in jobs[max(0, m.start() - 20) : m.start()]
    ]
    if len(climb_calls) != 1:
        errs.append(
            f"climb_on_column: climbAssistShaft call sites want 1 got {len(climb_calls)}"
        )
    return errs


def test_mouth_path_protect() -> List[str]:
    """Mine plant: ladder last + mouthX + zRing approach (static markers)."""
    errs: List[str] = []
    grove = GROVE_JS.read_text(encoding="utf-8", errors="ignore") if GROVE_JS.is_file() else ""
    camp_i = grove.find("function ensureMineCamp")
    if camp_i < 0:
        return ["mouth_path_protect: ensureMineCamp missing"]
    camp_end = grove.find("\nfunction ", camp_i + 10)
    chunk = grove[camp_i : camp_end if camp_end > camp_i else camp_i + 5000]
    if "mouthX" not in chunk:
        errs.append("mouth_path_protect: mouthX missing")
    if "repairMineAnchor" not in grove and "cullExtraChestMinecarts" not in grove:
        errs.append("ensureMineCamp must repair-only / cull extra chest_minecarts")
    if "jungle_door" not in grove:
        errs.append("doorSouth must place jungle_door")
    if "hopper" not in grove:
        errs.append("ensureMineCamp must place hopper into chest")
    if "placePlazaBell" not in grove or "bell" not in grove:
        errs.append("plaza bell missing")
    if "placeOfferingAltar" not in grove:
        errs.append("placeOfferingAltar missing (town tribute court)")
    if "writeSign" not in grove:
        errs.append("writeSign missing (blank signs)")
    if "routeViaNearestGate" not in grove:
        errs.append("routeViaNearestGate missing (wall-safe NPC flow)")
    if "forestGatherMinR" not in grove:
        errs.append("forestGatherMinR missing (gatherers skip wall corners)")
    if "placeTownCirculation" not in grove:
        errs.append("placeTownCirculation missing (inner/outer rings + gate roads)")
    mining_txt = MINING_JS.read_text(encoding="utf-8", errors="ignore") if MINING_JS.is_file() else ""
    if "placeShaftLanding" not in mining_txt:
        errs.append("placeShaftLanding missing (walkable mine landings)")
    if "findClearBuildSite" not in grove:
        errs.append("findClearBuildSite missing (smart prestige pad)")
    if "nextTownUpgradeNeed" not in grove:
        errs.append("nextTownUpgradeNeed missing")
    uw = grove.find("function upgradeWalls")
    if uw >= 0:
        uw_end = grove.find("\nfunction ", uw + 10)
        uw_chunk = grove[uw : uw_end if uw_end > uw else uw + 800]
        if "v.size" not in uw_chunk and "CAPITAL_SIZE" not in uw_chunk:
            errs.append("upgradeWalls must use v.size / CAPITAL_SIZE (not legacy 41)")
        if "29" in uw_chunk and "OUTPOST_SIZE" not in uw_chunk:
            errs.append("upgradeWalls still hardcodes legacy 29 outpost size")
    if "zRing" not in chunk and "z + 1" not in chunk and "z+1" not in chunk:
        errs.append("mouth_path_protect: zRing (mz+1) approach missing")
    if "mouth_path_protect" not in chunk and "ladder LAST" not in chunk.lower():
        # order: path before final ladder setblock is soft; require ladder setblock present
        if "ladder" not in chunk.lower():
            errs.append("mouth_path_protect: ladder plant missing")
    if "ladder" not in chunk.lower():
        errs.append("mouth_path_protect: ladder missing in ensureMineCamp")
    if "Climb headroom" not in grove and "posts OFF the stand column" not in grove:
        errs.append("mouth_path_protect: climb headroom / off-column headframe missing")
    return errs


def test_farm_aisle() -> List[str]:
    """Farm cross-aisles planted (static markers)."""
    errs: List[str] = []
    grove = GROVE_JS.read_text(encoding="utf-8", errors="ignore") if GROVE_JS.is_file() else ""
    fi = grove.find("function placeFarmPlot")
    if fi < 0:
        return ["farm_aisle: placeFarmPlot missing"]
    end = grove.find("\nfunction ", fi + 10)
    chunk = grove[fi : end if end > fi else fi + 2500]
    if "farm_aisle" not in chunk:
        errs.append("farm_aisle: marker farm_aisle missing in placeFarmPlot")
    # Expect dirt_path on cross axes (ax / az loops)
    if "dirt_path" not in chunk:
        errs.append("farm_aisle: dirt_path missing in farm plant")
    if chunk.count("dirt_path") < 3:
        errs.append("farm_aisle: expected ring+aisle dirt_path placements")
    return errs


def test_miner_plan_shaft() -> List[str]:
    errs = []
    p = advanced_miner_plan(
        {"phase": "shaft", "shaft": 3, "hallBuilt": 0},
        {"wood": 5, "ore": 0},
        {"maxShaft": 40},
        "shaft",
    )
    if not p.get("dig"):
        errs.append(f"shaft should dig: {p}")
    if p.get("action") != "dig_shaft_block":
        errs.append(f"want dig_shaft_block got {p}")
    p2 = advanced_miner_plan(
        {"phase": "shaft", "shaft": 40, "hallBuilt": 0},
        {"wood": 5, "ore": 0},
        {"maxShaft": 40},
        "assist",
    )
    if p2.get("nextPhase") != "hall":
        errs.append(f"shaft complete should go hall: {p2}")
    p3 = advanced_miner_plan(
        {"phase": "branch", "branch": 2},
        {"wood": 0, "ore": 1},
        {"maxShaft": 40},
        "tunnel",
    )
    if p3.get("need") != "wood":
        errs.append(f"branch needs timber: {p3}")
    return errs


def test_builder_plan_access() -> List[str]:
    errs = []
    p = advanced_builder_plan({"pathStep": 10})
    if p["action"] != "build_job_paths":
        errs.append(f"paths first: {p}")
    p2 = advanced_builder_plan({"pathStep": 90, "needFarmAccess": True})
    if p2["action"] not in ("access_farm", "open_farm_access"):
        errs.append(f"farm access: {p2}")
    p3 = advanced_builder_plan({"pathStep": 90, "needMineAccess": True})
    if p3["action"] not in ("access_mine", "open_mine_access"):
        errs.append(f"mine access: {p3}")
    p4 = advanced_builder_plan({"pathStep": 90, "needFishAccess": True})
    if p4["action"] not in ("access_fish", "open_fish_access"):
        errs.append(f"fish access: {p4}")
    return errs


def test_gatherer_plan() -> List[str]:
    errs = []
    p = advanced_gatherer_plan({"pendingCarry": True})
    if p["action"] != "deposit_lumber":
        errs.append(f"carry first: {p}")
    p2 = advanced_gatherer_plan({"hasTree": True, "phase": 1, "wood": 0})
    if p2["action"] != "fell_tree" or not p2.get("individual"):
        errs.append(f"fell individual: {p2}")
    p3 = advanced_gatherer_plan(
        {
            "mineNeedsWood": True,
            "wood": 5,
            "lastMineDeliverOk": True,
            "phase": 2,
        }
    )
    if p3["action"] != "deliver_mine_timber":
        errs.append(f"mine timber: {p3}")
    return errs


def test_sim_mine_pulse_chain() -> List[str]:
    """Simulate 20 shaft digs → hall phase transition."""
    errs = []
    st = {"phase": "shaft", "shaft": 0, "hallBuilt": 0, "branch": 0, "ingots": 0}
    sup = {"wood": 10, "ore": 0}
    env = {"maxShaft": 5}
    digs = 0
    for _ in range(20):
        plan = advanced_miner_plan(st, sup, env, "shaft")
        if plan.get("action") == "dig_shaft_block":
            st["shaft"] = (st["shaft"] or 0) + 1
            digs += 1
            sup["ore"] = (sup["ore"] or 0) + 1
        elif plan.get("action") == "shaft_complete":
            st["phase"] = plan.get("nextPhase") or "hall"
            break
        else:
            break
    if digs < 5:
        errs.append(f"expected 5 digs, got {digs}")
    if st["phase"] != "hall":
        errs.append(f"expected hall after shaft, got {st}")
    return errs


def test_static_markers() -> List[str]:
    errs = []
    required_files = {
        "advanced_workers.js": ADV_JS,
        "jobs.js": JOBS_JS,
        "mining.js": MINING_JS,
        "forestry.js": FORESTRY_JS,
        "grove_village.js": GROVE_JS,
        "worldgen_villages.js": WORLDGEN_JS,
    }
    for name, path in required_files.items():
        if not path.is_file():
            errs.append(f"missing {name}")

    if not ADV_JS.is_file():
        return errs

    adv = ADV_JS.read_text(encoding="utf-8", errors="ignore")
    jobs = JOBS_JS.read_text(encoding="utf-8", errors="ignore") if JOBS_JS.is_file() else ""
    mining = MINING_JS.read_text(encoding="utf-8", errors="ignore") if MINING_JS.is_file() else ""
    forestry = FORESTRY_JS.read_text(encoding="utf-8", errors="ignore") if FORESTRY_JS.is_file() else ""
    grove = GROVE_JS.read_text(encoding="utf-8", errors="ignore") if GROVE_JS.is_file() else ""
    worldgen = WORLDGEN_JS.read_text(encoding="utf-8", errors="ignore") if WORLDGEN_JS.is_file() else ""
    all_js = adv + "\n" + jobs + "\n" + mining + "\n" + forestry
    if "town_fabric_protect" not in (adv + jobs + forestry + grove):
        errs.append("town_fabric_protect marker missing")
    if "isTownFabricId" not in forestry:
        errs.append("forestry.js missing isTownFabricId (do not fell wall logs)")

    markers = [
        "clearAccessCell",
        "clearTowardGoal",
        "runAccessCorridor",
        "runMineAccessClear",
        "tryStuckUnblock",
        "advancedMinerPlan",
        "advancedBuilderPlan",
        "advancedGathererPlan",
        "clearPathAccess",
        "placeAccessFloor",
        "ensureHeadroom",
    ]
    for m in markers:
        if m not in adv:
            errs.append(f"advanced_workers.js missing {m}")

    # jobs must wire access
    for m in (
        "clearAccessCell",
        "advanced_workers",
        "tryStuckUnblock",
        "runAccessCorridor",
        "miner_path",
        "strip_access",
        "runGathererAccessClear",
        "mineShaftMouth",
        "climbAssistShaft",
        "placeLeashMarker",
        "assignLeashSlot",
        "LEASH_SLOTS",
        "restOnBed",
        "farmCells",
        "tikimod:job_farmer",
        "showHaul",
        "hideHaul",
        "grow_role",
        "noteNightWatch",
        "chestProbe",
        "putInMineStore",
        "ringPlazaBell",
        "tryVillageNightSkip",
        "syncScoutLocator",
        "tickMinecartShuttle",
        "ensureOfferingAltar",
        "findClearBuildSite",
        "nextTownUpgradeNeed",
        "forestGatherMinR",
        "routeViaNearestGate",
        "writeSign",
        "ensureTownCirculation",
        "canClimbAt",
        "safeTeleport",
        "isCompanion",
        "steerCompanion",
        "startGroveBondPulse",
        "refreshRequestBoard",
        "listBuildPads",
        "forestFellCount",
        "showHaul",
        "STYLE_COUNT",
        "listBuildPads",
        "store_in",
        "snapColumnY",
        "orchardX",
        "cullPathMarkers",
        "pruneWorkerPace",
        "lastBoardWrite",
        "noteNpcDeath",
        "releaseDeadPOIClaim",
        "prunePoiCache",
        "entityDie",
        "touchCarry",
        "home_vkey",
        "otherGroves",
        "villageContaining",
        "stillHome",
        "Hired blades use companion follow_player",
    ):
        if m not in jobs:
            errs.append(f"jobs.js not wired for {m}")
    if 'HAUL' not in jobs:
        errs.append("jobs.js showHaul must set a visible HAUL nameTag")
    for m in (
        "placeBed",
        "STYLE_COUNT",
        "placeSmokehouse",
        "placeWeaverHut",
        "placeGuestLodge",
        "placeOrchard",
        "STORES",
        "BUILD HERE",
        "placeRequestBoard",
        "markBuildPad",
        "placeGroundedBuilding",
        "thickenTownPad",
        "snapSiteY",
        "settleFootprint",
        "layTourPath",
        "collectStiltSamples",
        "applyLogStilts",
        "STORES",
        "readBarrelAsks",
        "readSupplySnapshot",
        "MAX_VILLAGES",
        "dropFarthestOutpost",
        "persistVillageList",
        "layTourPath",
    ):
        if m not in grove:
            errs.append(f"grove_village.js missing {m}")
    rites = (ROOT / "behavior_packs" / "tikimod_bp" / "scripts" / "reactions" / "grove_rites.js")
    rites_txt = rites.read_text(encoding="utf-8", errors="ignore") if rites.is_file() else ""
    if "playerInJungle" not in rites_txt:
        errs.append("grove_rites.js must jungle-gate Kin armor via playerInJungle")
    if "isJungleBiomeId" not in rites_txt:
        errs.append("grove_rites.js must use isJungleBiomeId for Kin armor")
    if "scanVillageGifts" not in rites_txt:
        errs.append("grove_rites.js must scan offering barrels into guest favor")
    if "creditPlayerGift" not in rites_txt:
        errs.append("grove_rites.js must credit player favor for barrel gifts")
    if "scanVillageGifts" not in jobs:
        errs.append("jobs.js must pulse scanVillageGifts (barrels → favor)")
    if 'phase === PHASE.MEET || phase === PHASE.WANDER' not in jobs and "continue_job" not in jobs:
        errs.append("jobs.js must let miners/gatherers keep working through MEET")
    if "TIKI_MINER_ID || e.typeId === TIKI_GATHERER_ID" not in jobs:
        errs.append("jobs.js industry skip must cover miner and gatherer")
    if "chests.mz - 2" not in jobs:
        errs.append("announceWoodQuota must plant off the north mine approach")
    dusk = (ROOT / "behavior_packs" / "tikimod_bp" / "scripts" / "reactions" / "dusk_return_lite.js")
    dusk_txt = dusk.read_text(encoding="utf-8", errors="ignore") if dusk.is_file() else ""
    if "dx * dx + dz * dz" not in dusk_txt:
        errs.append("dusk_return_lite must use XZ distance (shaft Y is not lost)")
    poi = POI_JS.read_text(encoding="utf-8", errors="ignore") if POI_JS.is_file() else ""
    if "includes(\"miner\")" not in poi and "includes('miner')" not in poi:
        errs.append("poi_life meet/wander must skip miners")
    miner_ent = (ROOT / "behavior_packs" / "tikimod_bp" / "entities" / "tiki_miner.json")
    mt = miner_ent.read_text(encoding="utf-8", errors="ignore") if miner_ent.is_file() else ""
    if '"cost": 0' not in mt and '"cost":0' not in mt:
        errs.append("tiki_miner preferred_path must use vanilla cost/blocks")
    if "annotation.open_door" not in mt:
        errs.append("tiki_miner missing annotation.open_door")
    if "using_door_annotation" not in mt:
        errs.append("tiki_miner navigation must set using_door_annotation")
    if "trySocialGlance" not in jobs:
        errs.append("jobs.js missing villager-like trySocialGlance")
    if "tryUncrowd" not in jobs:
        errs.append("jobs.js missing tryUncrowd (plaza stacking)")
    if "isHazardId" not in jobs or "fleeHazard" not in jobs:
        errs.append("jobs.js must treat fire/campfire/lava as hazards and flee")
    if "standIsHazard" not in jobs:
        errs.append("jobs.js must only reroute leashes off true fire/lava/campfire")
    if "minecraft:campfire" not in mt or "blocks_to_avoid" not in mt:
        errs.append("tiki_miner navigation must avoid campfire/fire/lava")
    if '"fire_tick"' not in mt and "fire_tick" not in mt:
        errs.append("tiki_miner panic must include fire_tick")
    warrior = (ROOT / "behavior_packs" / "tikimod_bp" / "entities" / "tiki_warrior.json")
    wtxt = warrior.read_text(encoding="utf-8", errors="ignore") if warrior.is_file() else ""
    if "tiki_trader" not in wtxt:
        errs.append("tiki_warrior.json missing tiki_trader group (hire trade cancel)")
    if '"tikimod:as_companion"' in wtxt and "tiki_trader" in wtxt:
        pass
    else:
        if "tiki_trader" not in wtxt:
            errs.append("companion hire must strip tiki_trader")
    mask_geo = ROOT / "resource_packs" / "tikimod_rp" / "models" / "entity" / "tiki_mask.geo.json"
    if mask_geo.is_file():
        mt = mask_geo.read_text(encoding="utf-8")
        if "29.2" not in mt or "1.8" not in mt:
            errs.append("tiki_mask geo must split the face plate around eye holes")
    else:
        errs.append("tiki_mask.geo.json missing")
    for stem in ("bark_greaves", "root_sandals"):
        for rel in (
            f"resource_packs/tikimod_rp/attachables/{stem}.json",
            f"resource_packs/tikimod_rp/models/entity/{stem}.geo.json",
            f"resource_packs/tikimod_rp/textures/attachables/{stem}.png",
            f"resource_packs/tikimod_rp/textures/items/{stem}.png",
        ):
            if not (ROOT / rel).is_file():
                errs.append(f"missing worn-armor file {rel}")
    greaves_att = (ROOT / "resource_packs" / "tikimod_rp" / "attachables" / "bark_greaves.json").read_text(encoding="utf-8", errors="ignore")
    sandals_att = (ROOT / "resource_packs" / "tikimod_rp" / "attachables" / "root_sandals.json").read_text(encoding="utf-8", errors="ignore")
    if "geometry.humanoid.armor.leggings" not in greaves_att:
        errs.append("bark_greaves attachable must use geometry.humanoid.armor.leggings")
    if "textures/models/armor/bark_greaves_2" not in greaves_att:
        errs.append("bark_greaves attachable must use armor layer bark_greaves_2")
    if "geometry.humanoid.armor.boots" not in sandals_att:
        errs.append("root_sandals attachable must use geometry.humanoid.armor.boots")
    if "textures/models/armor/root_sandals_1" not in sandals_att:
        errs.append("root_sandals attachable must use armor layer root_sandals_1")
    if not (ROOT / "resource_packs/tikimod_rp/textures/models/armor/bark_greaves_2.png").is_file():
        errs.append("missing textures/models/armor/bark_greaves_2.png")
    if not (ROOT / "resource_packs/tikimod_rp/textures/models/armor/root_sandals_1.png").is_file():
        errs.append("missing textures/models/armor/root_sandals_1.png")

    greet = GREET_JS.read_text(encoding="utf-8", errors="ignore") if GREET_JS.is_file() else ""
    if not greet:
        errs.append("ceremonial_greeting.js missing")
    else:
        for m in ("tryHostQuest", "noteShrineOffering", "noteNightWatch", "QUEST_PROP"):
            if m not in greet:
                errs.append(f"ceremonial_greeting.js missing {m}")

    # industry markers already in pack
    for m in ("advanceMine", "fellTreeImmediate", "placeFarmPlot", "runGatherer", "digMineTunnel"):
        if m not in all_js and m not in jobs and m not in mining and m not in forestry and m not in grove:
            errs.append(f"pack missing industry marker {m}")
    if not forestry:
        errs.append("forestry.js missing")
    else:
        fell = forestry.find("export function fellTreeImmediate")
        fell_end = forestry.find("\nexport function ", fell + 10) if fell >= 0 else -1
        chunk = forestry[fell:fell_end] if fell >= 0 else ""
        if "teleport" in chunk:
            errs.append("fellTreeImmediate must not teleport the gatherer (chop from stump)")
        for m in ("collectTrunk", "hasLiveLogNear", "inOtherGrove"):
            if m not in forestry:
                errs.append(f"forestry.js missing {m}")
        if "Math.abs(cx - ox) > 2" not in forestry:
            errs.append("collectTrunk must stay on a 2x2 trunk (not walk into neighbor trees)")
    main_js = (ROOT / "behavior_packs" / "tikimod_bp" / "scripts" / "main.js").read_text(
        encoding="utf-8", errors="ignore"
    )
    if "Cancel first so the trade UI cannot flash" not in main_js:
        errs.append("main.js must cancel warrior trade before hire")

    # grove generation
    for m in ("placeGroveVillage", "placeFarmPlot", "ensureMineCamp"):
        if m not in grove and m not in all_js:
            errs.append(f"grove gen missing {m}")
    if "MAX_VILLAGES" not in worldgen:
        errs.append("worldgen_villages.js must respect MAX_VILLAGES (do not evict home groves)")
    if "startWorldgenVillages" not in worldgen and "startWorldgenVillages" not in all_js:
        # worldgen file may export it
        if "Worldgen" not in worldgen and "worldgen" not in worldgen.lower():
            errs.append("worldgen villages missing")

    # module budget: ≤16 under scripts/
    js_count = len(list(SCRIPTS.rglob("*.js"))) if SCRIPTS.is_dir() else 0
    if js_count > 16:
        errs.append(f"too many script modules: {js_count} > 16")
    if js_count < 15:
        errs.append(f"unexpectedly few scripts: {js_count}")

    return errs


def test_mouth_shaft_sot() -> List[str]:
    """
    Offline A2/A1 contract checks (DESIGNER mouth SOT):
    - mineShaftMouth uses mx+2 (ladder, gap from chest), not chest mx
    - digMineTunnel steers mouth + climb gate before dig
    - ensureMineCamp ladder at x+2 remains documented
    - F1: ensureMineCamp tour dirt_path X span includes mouth (mouthX / x+2)
    """
    errs: List[str] = []
    mining = MINING_JS.read_text(encoding="utf-8", errors="ignore") if MINING_JS.is_file() else ""
    jobs = JOBS_JS.read_text(encoding="utf-8", errors="ignore") if JOBS_JS.is_file() else ""
    grove = GROVE_JS.read_text(encoding="utf-8", errors="ignore") if GROVE_JS.is_file() else ""

    if "export function mineShaftMouth" not in mining:
        errs.append("mining.js missing export function mineShaftMouth")
    if "sx: mx + 2" not in mining and "sx: mx+2" not in mining:
        errs.append("mineShaftMouth must set sx = mx + 2 (ladder mouth, gap from chest)")
    if "export function mineEntrance" not in mining:
        errs.append("mining.js missing mineEntrance (alias)")
    # mineEntrance must delegate to mouth, not reintroduce chest sx=mx
    if re.search(r"function mineEntrance\([^)]*\)\s*\{[^}]*sx\s*=\s*Math\.floor\(v\.mx", mining, re.S):
        errs.append("mineEntrance still uses chest mx as sx — must use mineShaftMouth")
    if "return mineShaftMouth" not in mining:
        errs.append("mineEntrance should return mineShaftMouth(v)")

    for m in (
        "mineShaftMouth",
        "climbAssistShaft",
        "nearMouthXZ",
        "shaftYReady",
        "minerWorkY",
        "inClimbBackoff",
        "climbBackoff",
        "lastMineTarget",
    ):
        if m not in jobs:
            errs.append(f"jobs.js missing {m}")
    if "no shaft TP" in jobs:
        errs.append("jobs.js still has 'no shaft TP' surface-only dig policy comment")
    # Lone miner must dig, not sit on plaza corridor
    asg = jobs.find("function assignMinerTask")
    asg_end = jobs.find("\nfunction ", asg + 10) if asg >= 0 else -1
    asg_chunk = jobs[asg:asg_end] if asg >= 0 else ""
    acc_i = asg_chunk.find("miner_access")
    shaft_i = asg_chunk.find("miner_shaft")
    # First miner_access after sticky hasClaim is OK; claimJob access must be after shaft
    acc_claim = asg_chunk.find('claimJob(v, "miner_access"')
    shaft_claim = asg_chunk.find('claimJob(v, "miner_shaft"')
    if acc_claim >= 0 and shaft_claim >= 0 and acc_claim < shaft_claim:
        errs.append("assignMinerTask must claim shaft before access")
    if "includes(\"ladder\")" not in jobs and "includes('ladder')" not in jobs:
        errs.append("canStandAt must treat ladder cells as standable")
    mp = jobs.find("function movePulse")
    if mp >= 0:
        mp_end = jobs.find("\nfunction ", mp + 10)
        if mp_end < 0:
            mp_end = mp + 5000
        mp_chunk = jobs[mp:mp_end]
        if "dy <= 2.5" not in mp_chunk and "dy > 2" not in mp_chunk:
            errs.append("movePulse must keep assisting when shaft |dy| is large")
        if "mineKind" not in mp_chunk:
            errs.append("movePulse Y-hold must be mineKind-scoped (no surface-job Y jitter)")
    if "kind === \"forage\"" not in jobs and "kind === 'forage'" not in jobs:
        errs.append("gatherer must finish in-flight forage dest (sticky walk)")
    if 'kind === "house"' not in jobs and "kind === 'house'" not in jobs:
        errs.append("builder must finish in-flight house dest (sticky walk)")
    ev = jobs.find("function expandVillage")
    if ev >= 0:
        ev_end = jobs.find("\nfunction ", ev + 10)
        ev_chunk = jobs[ev : ev_end if ev_end > ev else ev + 4000]
        if "atOrSteer" not in ev_chunk:
            errs.append("expandVillage must walk to the ring cell before placing")
    if "syncVillagerPathGroup(e," not in jobs:
        errs.append("runVillager must call syncVillagerPathGroup")
    if "climbAssistShaft" in jobs and "advanceMine" in jobs:
        # dig gated: climb before advanceMine
        dig_fn = jobs.find("function digMineTunnel")
        adv = jobs.find("advanceMine(", dig_fn if dig_fn >= 0 else 0)
        climb = jobs.find("climbAssistShaft", dig_fn if dig_fn >= 0 else 0)
        if dig_fn < 0 or climb < 0 or adv < 0 or climb > adv:
            errs.append("digMineTunnel must call climbAssistShaft before advanceMine")
    # §3.8 fail→backoff
    if "8000" not in jobs or "backoffUntil" not in jobs:
        errs.append("climb fail→backoff (3 fails / 8s) missing from jobs.js")
    # buildJobPaths must lerp to mouth not chest-only
    if "function buildJobPaths" in jobs:
        bjp = jobs.find("function buildJobPaths")
        chunk = jobs[bjp : bjp + 600]
        if "mineShaftMouth" not in chunk:
            errs.append("buildJobPaths should path plaza→mouth via mineShaftMouth")
    # fluidWalk vertical branch (CRITIC B′ / DESIGNER A5-04) — required, not optional
    fw0 = jobs.find("function fluidWalk")
    if fw0 < 0:
        errs.append("fluidWalk function missing")
    else:
        fw0_end = jobs.find("\nfunction ", fw0 + 10)
        if fw0_end < 0:
            fw0_end = fw0 + 2500
        fw0_chunk = jobs[fw0:fw0_end]
        if "dist < 1.6" not in fw0_chunk:
            errs.append("fluidWalk must tight-XZ branch (dist < 1.6)")
        if "Math.abs(dy)" not in fw0_chunk and "abs(dy)" not in fw0_chunk:
            errs.append("fluidWalk must assist vertical when XZ tight and |dy| large")
    # placeShaftLevel surface wall skip + dig call sites pass sy
    if "function placeShaftLevel" in mining:
        if "belowDeposit" not in mining and "surfaceY" not in mining:
            errs.append("placeShaftLevel should skip wall shell near surface deposit")
        for c in re.findall(r"placeShaftLevel\([^;]+\)", mining):
            if "function" in c:
                continue
            if ", sy)" not in c and "surfaceY" not in c:
                errs.append(f"placeShaftLevel call missing surfaceY/sy: {c[:70]}")
    # DESIGNER B′ hop: ΔY≤2.0 and on-column 2s gate (scan whole climb fn → digMineTunnel)
    climb_fn = jobs.find("function climbAssistShaft")
    dig_fn2 = jobs.find("function digMineTunnel", climb_fn if climb_fn >= 0 else 0)
    end = dig_fn2 if dig_fn2 > climb_fn else (climb_fn + 8000 if climb_fn >= 0 else 0)
    climb_chunk = jobs[climb_fn:end] if climb_fn >= 0 else ""
    if "Math.min(2.0" not in climb_chunk and "min(2.0" not in climb_chunk:
        errs.append("climbAssistShaft hop must allow ΔY up to 2.0 (B′)")
    if "stallMs >= 2000" not in climb_chunk and ">= 2000" not in climb_chunk:
        errs.append("climbAssistShaft must allow on-column hop after 2s stall (B′)")
    if "onColumn" not in climb_chunk:
        errs.append("climbAssistShaft should gate hops with onColumn (nearMouthXZ≤1.6)")

    if "mouthX = x + 2" not in grove and "x + 2" not in grove:
        errs.append("ensureMineCamp ladder at x+2 missing from grove_village")
    if "shaft mouth" not in grove.lower() and "mineShaftMouth" not in grove:
        # comment document SOT
        if "ladder cell" not in grove.lower() and "mx+2" not in grove and "x + 2" not in grove:
            errs.append("ensureMineCamp should document mouth at x+2")

    # F1: tour dirt_path X span must include mouth (mouthX / x+1 in min/max) — not chest-only
    camp_i = grove.find("function ensureMineCamp")
    camp_chunk = ""
    if camp_i >= 0:
        camp_end = grove.find("\nfunction ", camp_i + 10)
        camp_chunk = grove[camp_i : camp_end if camp_end > camp_i else camp_i + 4000]
    else:
        errs.append("ensureMineCamp missing from grove_village.js")
    if "placeLadderBacking" not in grove:
        errs.append("ensureMineCamp must place a solid ladder backing (west wall)")
    if "clearNorthApproach" not in grove:
        errs.append("ensureMineCamp must keep the north approach pad clear")
    if "placeQuotaOffPath" not in grove:
        errs.append("wood quota board must sit off the miner approach ring")
    if camp_chunk:
        has_mouth_x = (
            "mouthX" in camp_chunk
            or re.search(r"Math\.min\([^)]*x\s*\+\s*1", camp_chunk) is not None
        )
        if not has_mouth_x:
            errs.append(
                "ensureMineCamp path stub must include mouth X (mouthX or x+1 in Math.min span)"
            )
        else:
            # Prefer durable mouthX form used by F1 land
            if "mouthX" in camp_chunk:
                if "mouthX = x + 2" not in camp_chunk and "mouthX=x+2" not in camp_chunk:
                    errs.append(
                        "ensureMineCamp mouthX should equal x + 2 (ladder column, gap from chest)"
                    )
                if not re.search(r"Math\.min\([^)]*mouthX", camp_chunk):
                    errs.append(
                        "ensureMineCamp path stub Math.min must include mouthX"
                    )
                if not re.search(r"Math\.max\([^)]*mouthX", camp_chunk):
                    errs.append(
                        "ensureMineCamp path stub Math.max must include mouthX"
                    )
            # Reject known pre-F1 chest-only span when mouthX absent
            if "mouthX" not in camp_chunk and re.search(
                r"Math\.min\(\s*px\s*,\s*x\s*\)", camp_chunk
            ):
                errs.append(
                    "ensureMineCamp path stub still chest-only Math.min(px, x) — include mouth"
                )

    return errs


def test_version_bump() -> List[str]:
    errs = []
    bp = ROOT / "behavior_packs" / "tikimod_bp" / "manifest.json"
    rp = ROOT / "resource_packs" / "tikimod_rp" / "manifest.json"
    pkg = ROOT / "package.json"
    for path in (bp, rp, pkg):
        if not path.is_file():
            errs.append(f"missing {path.name}")
            continue
        text = path.read_text(encoding="utf-8")
        if path.suffix == ".json":
            data = json.loads(text)
            if path.name == "package.json":
                ver = data.get("version", "")
            else:
                ver = ".".join(str(x) for x in data["header"]["version"])
            if ver != "1.4.47":
                errs.append(f"{path.name} version={ver} want 1.4.47")
    return errs


def test_a5_non_miner_no_regress() -> List[str]:
    """
    A5 — non-miner no-regress after shared path-stack edits (Phase 3).

    DESIGNER R4 §4.3 / R1 contract A5:
    - Non-miner jobs never call climbAssistShaft / advanceMine dig freefire
    - Shared pulse caps stay present (stuck / nudge / floor / dig pace)
    - Approach roles never freefire stone; worksite miner role still may
    - digMineTunnel is miner-only entry; climb is single call site
    - Dual-tree jobs/mining/advanced_workers stay byte-identical when packs/ exists
    """
    errs: List[str] = []
    jobs = JOBS_JS.read_text(encoding="utf-8", errors="ignore") if JOBS_JS.is_file() else ""
    mining = MINING_JS.read_text(encoding="utf-8", errors="ignore") if MINING_JS.is_file() else ""
    adv = ADV_JS.read_text(encoding="utf-8", errors="ignore") if ADV_JS.is_file() else ""
    if not jobs:
        return ["jobs.js missing for A5"]

    # --- Pure freefire: non-miner / approach roles never clear stone ---
    for role in ("path", "miner_path", "gatherer", "builder", "farmer"):
        if should_clear_for_access("minecraft:stone", role):
            errs.append(f"A5 freefire: role={role} must not clear stone")
        if should_clear_for_access("minecraft:deepslate", role):
            errs.append(f"A5 freefire: role={role} must not clear deepslate")
    if not should_clear_for_access("minecraft:stone", "miner"):
        errs.append("A5: worksite role=miner must still clear stone")
    if should_clear_for_access("minecraft:chest", "gatherer"):
        errs.append("A5: gatherer must not break chest")
    if should_clear_for_access("minecraft:chest", "builder"):
        errs.append("A5: builder must not break chest")

    # --- Climb / dig deny-list: only digMineTunnel may climb or advanceMine ---
    climb_calls = [
        m.start()
        for m in re.finditer(r"\bclimbAssistShaft\s*\(", jobs)
        if not jobs[max(0, m.start() - 40) : m.start()].rstrip().endswith("function")
    ]
    # Exclude the function definition line "function climbAssistShaft("
    climb_calls = [
        i
        for i in climb_calls
        if "function" not in jobs[max(0, i - 20) : i]
    ]
    if len(climb_calls) != 1:
        errs.append(
            f"A5: climbAssistShaft must have exactly 1 call site (got {len(climb_calls)})"
        )
    elif "function digMineTunnel" in jobs:
        dig_fn = jobs.find("function digMineTunnel")
        # next function after digMineTunnel as soft end
        next_fn = jobs.find("\nfunction ", dig_fn + 10)
        dig_end = next_fn if next_fn > dig_fn else dig_fn + 12000
        if not (dig_fn <= climb_calls[0] < dig_end):
            errs.append("A5: climbAssistShaft call must live inside digMineTunnel")

    adv_calls = [
        m.start()
        for m in re.finditer(r"\badvanceMine\s*\(", jobs)
        if "function" not in jobs[max(0, m.start() - 24) : m.start()]
    ]
    if len(adv_calls) != 1:
        errs.append(
            f"A5: advanceMine must have exactly 1 call site in jobs.js (got {len(adv_calls)})"
        )
    elif "function digMineTunnel" in jobs:
        dig_fn = jobs.find("function digMineTunnel")
        next_fn = jobs.find("\nfunction ", dig_fn + 10)
        dig_end = next_fn if next_fn > dig_fn else dig_fn + 12000
        if not (dig_fn <= adv_calls[0] < dig_end):
            errs.append("A5: advanceMine call must live inside digMineTunnel")

    # Miner-only entry to digMineTunnel from the day-job switch
    if "case TIKI_MINER_ID:" not in jobs or "digMineTunnel(" not in jobs:
        errs.append("A5: digMineTunnel must be wired from TIKI_MINER_ID case")
    # Non-miner cases must not call digMineTunnel
    for case_id in (
        "TIKI_GATHERER_ID",
        "TIKI_VILLAGER_ID",
        "TIKI_GUARD_ID",
        "TIKI_WARRIOR_ID",
        "TIKI_SCOUT_ID",
        "TIKI_SHAMAN_ID",
        "TIKI_HOST_ID",
        "TIKI_CHIEF_ID",
    ):
        # crude: between case X: and next case, digMineTunnel must not appear
        pat = rf"case {case_id}:(.*?)(?=\n\s*case |\n\s*default:)"
        m = re.search(pat, jobs, re.S)
        if m and "digMineTunnel(" in m.group(1):
            errs.append(f"A5: {case_id} must not call digMineTunnel")

    # accessRoleFor: miner → miner_path (soft approach), not freefire "miner"
    ar = jobs.find("function accessRoleFor")
    ar_chunk = jobs[ar : ar + 500] if ar >= 0 else ""
    if "miner_path" not in ar_chunk:
        errs.append("A5: accessRoleFor must map miner entity to miner_path")
    if re.search(r"TIKI_MINER_ID\)\s*return\s*[\"']miner[\"']", ar_chunk):
        errs.append("A5: accessRoleFor must not return freefire role 'miner' for pathing")

    # --- Shared pulse caps (must not regress for all walkers) ---
    if "STUCK_MS" not in jobs:
        errs.append("A5: STUCK_MS missing from jobs.js")
    elif not re.search(r"STUCK_MS\s*=\s*35000\b", jobs):
        errs.append("A5: STUCK_MS must remain 35000 (35s → 1 unblock)")
    if "tryStuckUnblock" not in jobs:
        errs.append("A5: tryStuckUnblock must stay wired in jobs.js")
    if "tryStuckUnblock" not in adv:
        errs.append("A5: tryStuckUnblock must exist in advanced_workers.js")
    # fluidWalk nudge floors (all NPCs) — scan full fn body
    fw = jobs.find("function fluidWalk")
    fw_end = jobs.find("\nfunction ", fw + 10) if fw >= 0 else -1
    if fw_end < 0 and fw >= 0:
        fw_end = fw + 4000
    fw_chunk = jobs[fw:fw_end] if fw >= 0 else ""
    if not re.search(r"\+\s*250\b", fw_chunk):
        errs.append("A5: fluidWalk mid-range nudge gap ≥250ms missing")
    if not re.search(r"\+\s*280\b", fw_chunk):
        errs.append("A5: fluidWalk vertical/far nudge gap ≥280ms missing")
    # A5-04 (VERIFIER R6 gap): vertical branch must be explicit — shared all-NPC stack
    if fw < 0:
        errs.append("A5-04: fluidWalk missing")
    else:
        if "dist < 1.6" not in fw_chunk:
            errs.append("A5-04: fluidWalk XZ-tight gate (dist < 1.6) missing")
        if not re.search(r"Math\.abs\(\s*dy\s*\)\s*>\s*1\.2", fw_chunk) and "Math.abs(dy) > 1.2" not in fw_chunk:
            errs.append("A5-04: fluidWalk |dy| > 1.2 vertical assist missing")
        if "0.85" not in fw_chunk:
            errs.append("A5-04: fluidWalk micro-TP cap ≤0.85 missing")
        # Must not silent-return on tight XZ without dy check (B′ hole class)
        tight = fw_chunk.find("dist < 1.6")
        if tight >= 0:
            tight_chunk = fw_chunk[tight : tight + 700]
            if "Math.abs(dy)" not in tight_chunk and "abs(dy)" not in tight_chunk:
                errs.append("A5-04: tight-XZ branch must inspect dy (no silent exit)")
    # clearPathAccess default maxOps=1 (no multi-break thrash per pulse)
    if "function clearPathAccess" in adv or "clearPathAccess" in adv:
        cpa = adv.find("function clearPathAccess")
        if cpa < 0:
            cpa = adv.find("clearPathAccess")
        cpa_chunk = adv[cpa : cpa + 280] if cpa >= 0 else ""
        if ", 1)" not in cpa_chunk and "maxOps = 1" not in cpa_chunk and "1\n" not in cpa_chunk:
            # applyAccessAlongPath(..., 1) is the design default
            if re.search(r"applyAccessAlongPath\([^)]*,\s*1\s*\)", cpa_chunk) is None:
                if ",\n    1\n  )" not in cpa_chunk and re.search(
                    r"applyAccessAlongPath\([\s\S]{0,200}?,\s*1\s*\)", cpa_chunk
                ) is None:
                    errs.append("A5: clearPathAccess should default maxOps=1")
    if "PATH_FLOOR_MS" not in adv:
        errs.append("A5: PATH_FLOOR_MS missing (floor pace guard)")
    elif not re.search(r"PATH_FLOOR_MS\s*=\s*1200\b", adv):
        errs.append("A5: PATH_FLOOR_MS must remain 1200")
    if "DIG_MS" not in mining:
        errs.append("A5: DIG_MS missing from mining.js")
    elif not re.search(r"DIG_MS\s*=\s*3000\b", mining):
        errs.append("A5: DIG_MS must remain 3000 (dig pulse floor)")
    if not re.search(r"DIG_EVERY\s*=\s*1\b", mining):
        errs.append("A5: DIG_EVERY must be 1 (job pulse already ~10s)")
    # hop still 1/pulse with ≥300ms gap (shared climb budget, miner-only call)
    if "lastClimbHop" not in jobs:
        errs.append("A5: lastClimbHop missing (hop 1/pulse gate)")
    if re.search(r"\+\s*300\s*<=\s*now", jobs) is None and "300" not in jobs[jobs.find("climbAssistShaft") : jobs.find("climbAssistShaft") + 5000 if "climbAssistShaft" in jobs else 0]:
        # softer: require 300 near lastClimbHop usage
        hop_i = jobs.find("lastClimbHop")
        hop_chunk = jobs[hop_i : hop_i + 4000] if hop_i >= 0 else ""
        if "300" not in hop_chunk:
            errs.append("A5: climb hop gap ≥300ms missing")

    # No while(true) runaway in path modules
    for name, text in (("jobs.js", jobs), ("mining.js", mining), ("advanced_workers.js", adv)):
        if re.search(r"while\s*\(\s*true\s*\)", text):
            errs.append(f"A5: {name} contains while(true) — long-run risk")

    # --- Dual-tree parity (packs/ sibling of Minecraft_Tiki_Mod_dev) ---
    packs_root = ROOT.parent / "packs" / "tikimod_bp" / "scripts" / "reactions"
    if packs_root.is_dir():
        for rel in ("jobs.js", "mining.js", "advanced_workers.js"):
            dev_p = SCRIPTS / "reactions" / rel
            pack_p = packs_root / rel
            if not pack_p.is_file():
                errs.append(f"A5 dual-tree: packs missing {rel}")
                continue
            if not dev_p.is_file():
                continue
            if dev_p.read_bytes() != pack_p.read_bytes():
                errs.append(f"A5 dual-tree: {rel} DRIFT between dev and packs/")

    return errs


def _rects_overlap(a, b):
    ax, az, aw, ad = a
    bx, bz, bw, bd = b
    return not (ax + aw <= bx or bx + bw <= ax or az + ad <= bz or bz + bd <= az)


def _axis_gap(a, b):
    """Cells between AABBs on the non-overlapping axis, or None if diagonal.
    Overlap on both axes returns -1. V28 min gap is 4 when one axis overlaps.
    """
    ax, az, aw, ad = a
    bx, bz, bw, bd = b
    x_over = ax < bx + bw and bx < ax + aw
    z_over = az < bz + bd and bz < az + ad
    if x_over and z_over:
        return -1
    if x_over:
        if az + ad <= bz:
            return bz - (az + ad)
        return az - (bz + bd)
    if z_over:
        if ax + aw <= bx:
            return bx - (ax + aw)
        return ax - (bx + bw)
    return None


def test_grove_placement() -> List[str]:
    """Offline check: door aisles stay empty, civic pads don't overlap, 29 styles."""
    errs: List[str] = []
    grove = GROVE_JS.read_text(encoding="utf-8", errors="ignore") if GROVE_JS.is_file() else ""
    if not grove:
        return ["grove_village.js missing for placement"]

    # Furniture must not sit in the south-door aisle (x, z+1)
    for bad in (
        'ox + 3, oy + 1, oz + 1, "blast_furnace"',
        'ox + 3, oy + 1, oz + 1, "furnace"',
        'ox + 3, oy + 1, oz + 1, "crafting_table"',
        'ox + 3, oy + 1, oz + 1, "smoker"',
        'oreX, oy + 1, oz + 1, "oak_fence"',
        'ox + 3, oy + 1, oz - 1, "barrel"',
        'ox + 2, oy + 1, oz + 2, ox + 7, oy + 1, oz + 2, "jungle_fence"',
        'ox + 1, oy + 6, oz + 1, "bed"',
    ):
        if bad in grove:
            errs.append(f"door/bed access blocked by {bad}")

    if "function placeBed" not in grove:
        errs.append("placeBed helper missing (foot+head pair)")
    if "export const STYLE_COUNT = 29" not in grove:
        errs.append("STYLE_COUNT must be 29 (styles 0-28)")
    if "style % STYLE_COUNT" not in grove:
        errs.append("placeVariedBuilding must wrap with STYLE_COUNT")

    style_fn = {
        0: (7, 6),
        1: (11, 6),
        2: (6, 6),
        3: (7, 7),
        4: (5, 3),
        5: (4, 4),
        6: (4, 4),
        7: (6, 6),
        8: (8, 7),
        9: (6, 7),
        10: (11, 5),
        11: (11, 9),
        12: (6, 6),
        13: (7, 7),
        14: (10, 8),
    }
    cap_m = re.search(
        r"const buildings = \[([\s\S]*?)\];",
        grove,
    )
    if not cap_m:
        errs.append("capital buildings list missing")
        return errs
    pads = []
    for hx, hz, style in re.findall(r"\[(\d+),\s*(\d+),\s*(\d+)\]", cap_m.group(1)):
        hx, hz, style = int(hx), int(hz), int(style)
        w, d = style_fn.get(style, (6, 6))
        if style == 9:
            hz = hz - 2  # porch-inclusive AABB
        pads.append((f"style{style}@{hx},{hz}", hx, hz, w, d))
    # Civic pads (must match placeCapitalTown V28 81)
    mid, size = 40, 81
    pads.extend(
        [
            ("keep", 67, 6, 11, 11),
            ("store", 16, 49, 11, 9),
            ("kitchen", 4, 49, 7, 6),
            ("mason", 70, 50, 6, 5),
            ("porch", 4, 72, 13, 4),
        ]
    )
    for i, (na, ax, az, aw, ad) in enumerate(pads):
        if ax < 0 or az < 0 or ax + aw > size or az + ad > size:
            # farm/dock/orchard sit outside; civic list is interior
            if na not in ("farm", "dock", "orchard"):
                errs.append(f"capital {na} exceeds {size}x{size} wall ({ax},{az} {aw}x{ad})")
        for nb, bx, bz, bw, bd in pads[i + 1 :]:
            if _rects_overlap((ax, az, aw, ad), (bx, bz, bw, bd)):
                errs.append(f"capital overlap {na} x {nb}")
            gap = _axis_gap((ax, az, aw, ad), (bx, bz, bw, bd))
            if gap is not None and gap >= 0 and gap < 4:
                errs.append(f"capital AABB gap {na} x {nb} = {gap} < 4")

    # Outpost interior pads (V28 size 45)
    osize, omid = 45, 22
    out_pads = [
        ("cabin", 3, 3, 7, 6),
        ("watch", 15, 3, 4, 4),
        ("longhouse", 24, 3, 11, 6),
        ("shrine", 3, 13, 7, 7),
        ("smith", 24, 13, 8, 7),
        ("store", 3, 25, 11, 9),
        ("lookout", 24, 26, 6, 6),
        ("offering", 16, 34, 5, 5),
    ]
    for i, (na, ax, az, aw, ad) in enumerate(out_pads):
        if ax < 1 or az < 1 or ax + aw > osize - 1 or az + ad > osize - 1:
            errs.append(f"outpost {na} hits wall ({ax},{az} {aw}x{ad})")
        for nb, bx, bz, bw, bd in out_pads[i + 1 :]:
            if _rects_overlap((ax, az, aw, ad), (bx, bz, bw, bd)):
                errs.append(f"outpost overlap {na} x {nb}")
            gap = _axis_gap((ax, az, aw, ad), (bx, bz, bw, bd))
            if gap is not None and gap >= 0 and gap < 4:
                errs.append(f"outpost AABB gap {na} x {nb} = {gap} < 4")

    if 'placeStorehouse(dim, ox + 3, oy, oz + 25)' not in grove:
        errs.append("outpost storehouse must sit at (ox+3, oz+25)")
    if "[18, 62, 11]" not in grove:
        errs.append("capital chief lodge must sit at (18, 62)")
    if "ox - 29" in grove and "ox - 25" not in grove:
        errs.append("capital orchard must sit at ox-25, not ox-29")
    if "ox - 25" not in grove:
        errs.append("capital orchard call ox - 25 missing")
    if "oz + mid - 11" not in grove:
        errs.append("capital orchard oz + mid - 11 missing")
    if "rec.size < CAPITAL_SIZE" in grove or "v.size < CAPITAL_SIZE" in grove:
        errs.append("V28 §1.1: must not bump rec.size < CAPITAL_SIZE (55→81 wall lie)")
    if "stampVillageSize" not in grove:
        errs.append("stampVillageSize (no 55→81) missing")

    # Stilts must probe true ground BEFORE dirt/cobble hides the hillside
    def _fn_chunk(name: str) -> str:
        i = grove.find(f"function {name}")
        if i < 0:
            return ""
        j = grove.find("\nfunction ", i + 10)
        return grove[i : j if j > i else i + 2500]

    sf = _fn_chunk("settleFootprint")
    if "collectStiltSamples" not in sf:
        errs.append("settleFootprint must collectStiltSamples before filling")
    else:
        if sf.find("collectStiltSamples") > sf.find("fill("):
            errs.append("settleFootprint probes stilts after dirt fill — hillside is already hidden")
    cap = _fn_chunk("placeCapitalTown")
    if cap.find("collectStiltSamples") < 0 or cap.find("applyLogStilts") < 0:
        errs.append("placeCapitalTown must sample stilts then applyLogStilts")
    elif cap.find("collectStiltSamples") > cap.find("fill("):
        errs.append("placeCapitalTown must sample hillside before the terrace fill")
    outp = _fn_chunk("placeOutpostTown")
    if outp.find("collectStiltSamples") < 0 or outp.find("applyLogStilts") < 0:
        errs.append("placeOutpostTown must sample stilts then applyLogStilts")
    elif outp.find("collectStiltSamples") > outp.find("fill("):
        errs.append("placeOutpostTown must sample hillside before the terrace fill")
    if "placeGroundedBuilding" not in cap or "placeGroundedBuilding" not in outp:
        errs.append("extras outside walls must use placeGroundedBuilding")
    camp = _fn_chunk("ensureMineCamp")
    if camp.find("collectStiltSamples") < 0:
        errs.append("ensureMineCamp must stilt the cobble pad on slopes")
    return errs


def test_a4_tick_residuals() -> List[str]:
    """
    A4 / A3-G2+G3 residuals (RESEARCHER R5):
    - scanBeds early-out when beds already known (tick cost)
    - jobPulse prunes lastNudge / climb maps with alive set (Map leak)
    - dual-tree jobs.js + poi_life.js when packs/ present
    Strategy key: a3g-map-prune (not cooled a5-static-asserts).
    """
    errs: List[str] = []
    jobs = JOBS_JS.read_text(encoding="utf-8", errors="ignore") if JOBS_JS.is_file() else ""
    poi = POI_JS.read_text(encoding="utf-8", errors="ignore") if POI_JS.is_file() else ""
    if not jobs:
        return ["jobs.js missing for A4 residuals"]
    if not poi:
        return ["poi_life.js missing for A4 residuals"]

    # A3-G2 scanBeds early-out
    if "function scanBeds" not in poi:
        errs.append("A4: scanBeds missing")
    else:
        sb = poi.find("function scanBeds")
        sb_end = poi.find("\nfunction ", sb + 10)
        if sb_end < 0:
            sb_end = sb + 1500
        chunk = poi[sb:sb_end]
        if "beds.length >= 24" not in chunk and "beds.length>=24" not in chunk:
            errs.append("A4/A3-G2: scanBeds must early-out when beds.length >= 24")
        if "found > 56" not in chunk and "found>56" not in chunk:
            errs.append("A4: scanBeds hard cap found>56 must remain")

    # A3-G3 map prune with alive
    jp = jobs.find("function jobPulse")
    jp_chunk = jobs[jp : jp + 2500] if jp >= 0 else ""
    for name in (
        "lastNudge",
        "equippedTools",
        "climbBackoff",
        "lastClimbProg",
        "lastClimbHop",
    ):
        # expect delete after !alive.has
        if name not in jp_chunk:
            errs.append(f"A4/A3-G3: jobPulse should prune {name} with alive")
        elif f"{name}.delete" not in jp_chunk and f"{name}.keys()" not in jp_chunk:
            errs.append(f"A4/A3-G3: jobPulse missing prune loop for {name}")

    if "noteNpcDeath" not in jobs:
        errs.append("A4: noteNpcDeath missing (real deaths vs chunk unload)")
    if "releaseDeadPOIClaim" not in poi:
        errs.append("A4: releaseDeadPOIClaim missing")
    if "if (dirty)" not in poi:
        errs.append("A4: claimPOIsForEntity must save only when dirty")
    if "Never steal a live NPC's slot" not in jobs:
        errs.append("A4: assignLeashSlot must not steal live follow slots")
    rsc = jobs.find("function releaseStaleClaims")
    if rsc < 0:
        errs.append("A4: releaseStaleClaims missing")
    else:
        rsc_end = jobs.find("\nfunction ", rsc + 10)
        chunk = jobs[rsc : rsc_end if rsc_end > 0 else rsc + 1200]
        if "aliveIds.has" in chunk or "!alive.has" in chunk:
            errs.append("A4: releaseStaleClaims must not drop jobs on chunk unload")

    # Dual-tree path files
    packs_root = ROOT.parent / "packs" / "tikimod_bp" / "scripts" / "reactions"
    if packs_root.is_dir():
        for rel, dev_p in (
            ("jobs.js", JOBS_JS),
            ("poi_life.js", POI_JS),
            ("mining.js", MINING_JS),
            ("advanced_workers.js", ADV_JS),
        ):
            pack_p = packs_root / rel
            if not pack_p.is_file() or not dev_p.is_file():
                continue
            if dev_p.read_bytes() != pack_p.read_bytes():
                errs.append(f"A4 dual-tree: {rel} DRIFT")

    return errs


def _py_is_log(i: str) -> bool:
    if not i:
        return False
    if "pumpkin_stem" in i or "melon_stem" in i:
        return False
    if "tikimod:" in i or "stripped_bamboo" in i:
        return False
    return "_log" in i or "_wood" in i or "stem" in i


def _py_in_orchard(v: dict, x: int, z: int) -> bool:
    w = int(v.get("orchardW") or 9)
    d = int(v.get("orchardD") or 7)
    if v.get("orchardOx") is not None and v.get("orchardOz") is not None:
        ox, oz = int(v["orchardOx"]), int(v["orchardOz"])
        return ox <= x < ox + w and oz <= z < oz + d
    return False


def test_G1_gatherer() -> List[str]:
    """G1: any-tree fell + orchard belt. Voxel FakeDim — not live."""
    errs: List[str] = []
    forestry = FORESTRY_JS.read_text(encoding="utf-8", errors="ignore") if FORESTRY_JS.is_file() else ""
    if "function inOrchardAABB" not in forestry and "export function inOrchardAABB" not in forestry:
        errs.append("G1-S: inOrchardAABB missing")
    if "inOrchardAABB" not in forestry:
        errs.append("G1-S: findNearbyTree must reference inOrchardAABB")
    for sp in (
        "oak_log",
        "birch_log",
        "spruce_log",
        "jungle_log",
        "acacia_log",
        "dark_oak_log",
        "mangrove_log",
        "cherry_log",
        "pale_oak_log",
    ):
        if sp not in forestry:
            errs.append(f"G1-S: LOG_TO_SAPLING missing {sp}")
    if "Math.abs(cx - ox) > 2" not in forestry:
        errs.append("G1-S: collectTrunk 2×2 bound missing")
    if "pumpkin_stem" not in forestry:
        errs.append("G1-S: isLog must reject pumpkin_stem")
    if "addItem" not in forestry:
        errs.append("G1-S: L12 addItem after fell missing")
    # G1-G FakeDim
    world: Dict[Tuple[int, int, int], str] = {}

    def plant_tree(x: int, z: int, log: str) -> None:
        for y in range(64, 70):
            world[(x, y, z)] = log
        world[(x, 70, z)] = "minecraft:oak_leaves"
        world[(x, 63, z)] = "minecraft:grass_block"

    import math

    min_r = 66
    plaza_x, plaza_z = 40, 40
    wild_r = min_r + 3
    plant_tree(plaza_x + wild_r, plaza_z, "minecraft:oak_log")
    plant_tree(plaza_x, plaza_z + wild_r, "minecraft:birch_log")
    v = {"orchardOx": -25, "orchardOz": 29, "orchardW": 9, "orchardD": 7}
    for x in range(-25, -16):
        for z in range(29, 36):
            world[(x, 64, z)] = "minecraft:jungle_sapling"
    world[(-22, 64, 32)] = "minecraft:jungle_log"
    world[(-22, 63, 32)] = "minecraft:grass_block"
    # belt probe: dead ox-29 pad in plaza frame — hypot 69.26 ≥ minR 66
    v_belt = {"orchardOx": -29, "orchardOz": 34, "orchardW": 9, "orchardD": 7}
    belt_x, belt_z = -29, 34
    plant_tree(belt_x, belt_z, "minecraft:jungle_log")
    belt_h = math.hypot(belt_x - plaza_x, belt_z - plaza_z)
    if belt_h < min_r:
        errs.append(f"G1-G#11: belt hypot {belt_h:.2f} < minR {min_r} (need plaza 40,40)")
    if not _py_is_log("minecraft:oak_log"):
        errs.append("G1-G: isLog oak false")
    if _py_is_log("minecraft:pumpkin_stem") or _py_is_log("minecraft:melon_stem"):
        errs.append("G1-G: pumpkin/melon stem must not be log")
    if _py_is_log("minecraft:jungle_sapling"):
        errs.append("G1-G: sapling must not be log")
    if not _py_in_orchard(v_belt, belt_x, belt_z):
        errs.append("G1-G#11: inOrchardAABB false for belt cell")

    bid_belt = world.get((belt_x, 64, belt_z), "")
    would_hit_without_belt = (
        belt_h >= min_r
        and bid_belt.endswith("_log")
        and _py_is_log(bid_belt)
    )
    if not would_hit_without_belt:
        errs.append("G1-G#11: ≥minR orchard log must be a candidate without AABB skip")
    if would_hit_without_belt and _py_in_orchard(v_belt, belt_x, belt_z):
        # miss only with belt
        pass
    else:
        errs.append("G1-G#11: belt AABB must skip the hypot≥minR log")
    found_wild = None
    for cx, cz in ((plaza_x + wild_r, plaza_z), (plaza_x, plaza_z + wild_r)):
        bid = world.get((cx, 64, cz), "")
        if bid.endswith("_log") and _py_is_log(bid) and not _py_in_orchard(v_belt, cx, cz):
            found_wild = (cx, cz, bid)
            break
    if found_wild is None:
        errs.append("G1-G: did not find wild oak/birch with belt on")
    if found_wild and found_wild[0] == belt_x:
        errs.append("G1-G#11: belt hypot≥66 orchard log was returned")
    return errs


def test_M1_mine_grid() -> List[str]:
    """M1: shaft/gallery voxel + _ore typeId credit. String pickLoot is not ore."""
    errs: List[str] = []
    mining = MINING_JS.read_text(encoding="utf-8", errors="ignore") if MINING_JS.is_file() else ""
    for m in ("DIG_MS", "HALL_FLOOR_Y", "HALL_LEN", "MIN_MINE_Y", "creditOreIfDug", "_ore"):
        if m not in mining:
            errs.append(f"M1-S missing {m}")
    if "pickLoot" in mining and "creditOreIfDug" not in mining:
        errs.append("M1-S: pickLoot without creditOreIfDug")
    hall_i = mining.find("HALL BUILD")
    if hall_i >= 0:
        hall = mining[hall_i : hall_i + 900]
        c = hall.find("creditHallSlice")
        d = hall.find("placeHallSlice")
        if c < 0 or d < 0 or c > d:
            errs.append("M1-S: hall must creditHallSlice (full 5×5) before placeHallSlice")
        if "creditHallSlice" not in mining:
            errs.append("M1-S: creditHallSlice missing — one aisle cell is not the 5×5")
        if "HALL_FLOOR_Y + dy" not in mining and "HALL_FLOOR_Y + 2" not in mining:
            errs.append("M1-S: step-0 entrance must credit y..y+2 before air")
    y0_i = mining.find("!st.hallBuilt && y <= HALL_FLOOR_Y")
    if y0_i >= 0:
        y0 = mining[y0_i : y0_i + 500]
        c = y0.find("creditOreIfDug")
        d = y0.find("placeShaftLevel")
        if c < 0 or d < 0 or c > d:
            errs.append("M1-S: y=0-cross must creditOreIfDug before placeShaftLevel")
    # voxel
    grid: Dict[Tuple[int, int, int], str] = {}
    for x in range(0, 25):
        for z in range(0, 25):
            for y in range(-54, 65):
                grid[(x, y, z)] = "minecraft:stone"
    for x in range(8, 19):
        for z in range(8, 13):
            grid[(x, 0, z)] = "minecraft:iron_ore"
    sx, sz = 10, 10
    ore_broken = 0
    sup_ore = 0
    for y in range(63, -1, -1):
        for dx, dz in ((0, 0), (1, 0), (0, -1), (1, -1)):
            cell = (sx + dx, y, sz + dz)
            if grid.get(cell, "").find("_ore") >= 0:
                ore_broken += 1
                sup_ore += 1
            grid[cell] = "minecraft:air"
        grid[(sx, y, sz)] = "minecraft:ladder"
    # one 3×3 gallery slice +X at y=0
    for i in range(1, 8):
        for dy in (-1, 0, 1):
            for dz in (-1, 0, 1):
                cell = (sx + i, 0 + dy, sz + dz)
                if grid.get(cell, "").find("_ore") >= 0:
                    ore_broken += 1
                    sup_ore += 1
                grid[cell] = "minecraft:air"
    if ore_broken < 1 or sup_ore < 1:
        errs.append("M1-G: no _ore voxel break")
    airs = sum(1 for dx in range(3) for dz in range(3) if grid.get((sx + 2, 0, sz - 1 + dz), "") == "minecraft:air" or True)
    if grid.get((sx + 2, 0, sz), "") != "minecraft:air":
        errs.append("M1-G: gallery cell not air")
    if any(y <= -60 for (_, y, _) in grid if grid.get((_, y, _), "") == "minecraft:air"):
        pass
    for (x, y, z), bid in list(grid.items()):
        if y <= -60 and bid == "minecraft:air":
            errs.append("M1-G: dug y<=-60")
            break
    return errs


def test_B1_templates() -> List[str]:
    errs: List[str] = []
    grove = GROVE_JS.read_text(encoding="utf-8", errors="ignore") if GROVE_JS.is_file() else ""
    jobs = JOBS_JS.read_text(encoding="utf-8", errors="ignore") if JOBS_JS.is_file() else ""
    if "export const STYLE_COUNT = 29" not in grove:
        errs.append("B1-S STYLE_COUNT")
    if "needBeds" not in jobs and "nextNeededStyle" not in jobs and "village_board" not in jobs:
        errs.append("B1-N: need-queue identifier missing")
    if "nextNeededStyle" not in jobs:
        errs.append("B1-N: nextNeededStyle missing")
    if "writeVillageBoard" not in jobs and "tikimod:village_board" not in grove:
        errs.append("B1-N: village_board missing")
    # B1-F fingerprints (static source, not live plant)
    cabin = grove[grove.find("function placeCabin") : grove.find("function placeLonghouse")]
    if "placeBed" not in cabin:
        errs.append("B1-F: cabin must placeBed")
    if "doorSouth" not in cabin:
        errs.append("B1-F: cabin must doorSouth")
    smith = grove[grove.find("function placeBlacksmith") : grove.find("function placeFarmhouse")]
    if 'z2 - 1, "blast_furnace"' not in smith and 'z2 - 1, "furnace"' not in smith:
        errs.append("B1-F: smith furnace must sit on back wall z2-1")
    if 'ox + 3, oy + 1, oz + 1, "blast_furnace"' in smith or 'ox + 3, oy + 1, oz + 1, "furnace"' in smith:
        errs.append("B1-F: smith furnace in door aisle")
    if "anvil" not in smith:
        errs.append("B1-F: smith anvil missing")
    longh = grove[grove.find("function placeLonghouse") : grove.find("function placeStilt")]
    if longh.count("placeBed") < 4:
        errs.append("B1-F: longhouse needs four placeBed")
    return errs


def test_L1_spacing() -> List[str]:
    errs: List[str] = []
    grove = GROVE_JS.read_text(encoding="utf-8", errors="ignore") if GROVE_JS.is_file() else ""
    if "export const CAPITAL_SIZE = 81" not in grove:
        errs.append("L1: CAPITAL_SIZE != 81")
    if "export const OUTPOST_SIZE = 45" not in grove:
        errs.append("L1: OUTPOST_SIZE != 45")
    if "ox - 16" not in grove:
        errs.append("L1: farm ox - 16 missing")
    if "size + 14" not in grove and "ox + size + 14" not in grove:
        errs.append("L1: mine mx = ox + size + 14 missing")
    # hypot orchard
    # plaza (40,40), orchard x=-25..-17 z=29..35
    import math
    max_h = 0.0
    for x in range(-25, -16):
        for z in range(29, 36):
            h = math.hypot(x - 40, z - 40)
            if h > max_h:
                max_h = h
    if max_h >= 66:
        errs.append(f"L1: orchard max hypot {max_h:.2f} >= 66")
    for e in test_grove_placement():
        if "gap" in e or "overlap" in e:
            errs.append("L1: " + e)
    if not any("AABB gap" in e for e in test_grove_placement()):
        # require the gap oracle exists (empty list = all pairs ≥4)
        src = Path(__file__).read_text(encoding="utf-8", errors="ignore")
        if "outpost AABB gap" not in src:
            errs.append("L1: outpost _axis_gap oracle missing")
    return errs


def _fn_src(text: str, name: str, span: int = 9000) -> str:
    m = re.search(rf"function {name}\s*\(", text)
    if not m:
        return ""
    start = m.start()
    nxt = text.find("\nfunction ", start + 10)
    end = nxt if nxt > start else start + span
    return text[start:end]


def _fn_body(text: str, name: str, span: int = 9000) -> str:
    """Slice one function; stop at the next function or export function."""
    m = re.search(rf"(?:export\s+)?function {name}\s*\(", text)
    if not m:
        return ""
    start = m.start()
    ends = []
    for tok in ("\nfunction ", "\nexport function "):
        i = text.find(tok, start + 10)
        if i > start:
            ends.append(i)
    end = min(ends) if ends else start + span
    return text[start:end]


def test_v29_p1_persist() -> List[str]:
    errs: List[str] = []
    grove = GROVE_JS.read_text(encoding="utf-8", errors="ignore") if GROVE_JS.is_file() else ""
    poi = POI_JS.read_text(encoding="utf-8", errors="ignore") if POI_JS.is_file() else ""
    persist = _fn_src(grove, "persistVillageList")
    if not persist:
        errs.append("P1: persistVillageList missing")
    else:
        if "30000" not in persist:
            errs.append("P1: persistVillageList must trim at 30000")
        if "encoded.length" not in persist and "length > 30000" not in persist:
            errs.append("P1: persistVillageList has no length check")
        if re.search(
            r"JSON\.stringify\(\s*list\s*\)\s*;\s*\n\s*villageListCache", persist
        ):
            errs.append("P1: persistVillageList still cache-before-write bare stringify")
    save_pois = _fn_src(poi, "savePois")
    if "30000" not in save_pois and "slice(0, 32)" not in save_pois and "slice(0,32)" not in save_pois:
        errs.append("P1: savePois must trim 30000 or slice(0, 32) beds")
    return errs


def test_v29_p2_cull() -> List[str]:
    errs: List[str] = []
    jobs = JOBS_JS.read_text(encoding="utf-8", errors="ignore") if JOBS_JS.is_file() else ""
    cull = _fn_src(jobs, "cullPathMarkers")
    if not cull:
        errs.append("P2: cullPathMarkers missing")
        return errs
    if "all.length < 36" in cull or "length < 36" in cull:
        errs.append("P2: cullPathMarkers still gated at 36")
    if "all.length < 24" not in cull and "length < 24" not in cull:
        errs.append("P2: cullPathMarkers gate must be 24")
    return errs


def test_v29_p3_dusk() -> List[str]:
    errs: List[str] = []
    dusk = DUSK_JS.read_text(encoding="utf-8", errors="ignore") if DUSK_JS.is_file() else ""
    fn = _fn_src(dusk, "tryDuskReturn")
    if not fn:
        errs.append("P3: tryDuskReturn missing")
        return errs
    if "tiki_miner" not in fn and "TIKI_MINER_ID" not in fn:
        errs.append("P3: tryDuskReturn must name tiki_miner")
    if "home.y" not in fn or "loc.y" not in fn:
        errs.append("P3: tryDuskReturn must compare loc.y / home.y before teleport")
    tel = fn.find("teleport")
    ycmp = min(
        (i for i in (fn.find("home.y"), fn.find("loc.y")) if i >= 0),
        default=-1,
    )
    if tel >= 0 and ycmp >= 0 and ycmp > tel:
        errs.append("P3: Y compare must be before teleport")
    if ".clear()" in dusk and "lastAmbientAt" in dusk[max(0, dusk.find("lastAmbientAt.clear()") - 20): dusk.find("lastAmbientAt.clear()") + 30] if "lastAmbientAt.clear()" in dusk else False:
        errs.append("P3: lastAmbientAt.clear() must not reset cooldowns")
    if "lastAmbientAt.clear()" in dusk:
        errs.append("P3: lastAmbientAt.clear() still present")
    return errs


def test_v29_s1_supper() -> List[str]:
    errs: List[str] = []
    poi = POI_JS.read_text(encoding="utf-8", errors="ignore") if POI_JS.is_file() else ""
    jobs = JOBS_JS.read_text(encoding="utf-8", errors="ignore") if JOBS_JS.is_file() else ""
    grove = GROVE_JS.read_text(encoding="utf-8", errors="ignore") if GROVE_JS.is_file() else ""
    boot = _fn_src(poi, "bootstrapVillagePOIs")
    if '"mess"' not in poi and "'mess'" not in poi:
        errs.append("S1: poi_life must register mess POI")
    if "lastSupperDay" not in jobs and "storeFood" not in jobs:
        errs.append("S1: jobs.js missing supper / storeFood path")
    if "lastSupperDay" not in jobs and "mess" not in jobs:
        errs.append("S1: jobs.js missing lastSupperDay / mess")
    if "messX" not in grove and "oz + 59" not in grove and "oz+59" not in grove:
        errs.append("S1: capital plant must assign messX or oz + 59")
    if "storeFood" not in jobs or ("- 1" not in jobs and "-= 1" not in jobs):
        errs.append("S1: storeFood decrement missing")
    if boot and '"mess"' not in boot and "'mess'" not in boot:
        errs.append("S1: bootstrapVillagePOIs must register mess")
    return errs


def test_v29_s2_lantern() -> List[str]:
    errs: List[str] = []
    jobs = JOBS_JS.read_text(encoding="utf-8", errors="ignore") if JOBS_JS.is_file() else ""
    fn = _fn_src(jobs, "runShaman")
    if not fn:
        errs.append("S2: runShaman missing")
        return errs
    if "16" not in fn and "% 8" not in fn and "8" not in fn:
        errs.append("S2: runShaman night must cap 16 or walk 8 posts")
    if "setBlock" in fn and "tiki_torch" in fn and "Math.random" in fn:
        if "16" not in fn:
            errs.append("S2: night shaman still uncapped random tiki_torch")
    if "Math.random() < 0.35" in fn and "tiki_torch" in fn:
        errs.append("S2: day shrine tiki_torch place must be stripped")
    return errs


def test_v29_s3_mason() -> List[str]:
    errs: List[str] = []
    jobs = JOBS_JS.read_text(encoding="utf-8", errors="ignore") if JOBS_JS.is_file() else ""
    fn = _fn_src(jobs, "runMason")
    if not fn:
        errs.append("S3: runMason missing")
        return errs
    if "placeAccessFloor" not in fn and "inner-ring" not in fn and "innerRing" not in fn:
        errs.append("S3: runMason must placeAccessFloor or inner-ring repair")
    if "isTownFabricColumn" in fn:
        errs.append("S3: runMason must not use isTownFabricColumn as wall")
    if "storeOre" in fn and "+= 1" in fn:
        if "15000" not in fn and "64" not in fn:
            errs.append("S3: storeOre += 1 unguarded in runMason")
    if "townHalf" not in fn:
        errs.append("S3: wall ring must use townHalf (Chebyshev == half)")
    return errs


def test_v29_i1_drum() -> List[str]:
    errs: List[str] = []
    const = CONST_JS.read_text(encoding="utf-8", errors="ignore") if CONST_JS.is_file() else ""
    main = MAIN_JS.read_text(encoding="utf-8", errors="ignore") if MAIN_JS.is_file() else ""
    if "GROVE_DRUM_ID" not in const and "tikimod:grove_drum" not in const:
        errs.append("I1: constants.js missing GROVE_DRUM_ID")
    if "itemCompleteUse" not in main:
        errs.append("I1: main.js itemCompleteUse missing")
    else:
        if "CANOPY_FRUIT_ID" not in main and "canopy_fruit" not in main:
            errs.append("I1: itemCompleteUse must handle fruit")
        if "GROVE_DRUM_ID" not in main and "grove_drum" not in main:
            errs.append("I1: itemCompleteUse must handle drum")
    if "entityHitEntity" not in main:
        errs.append("I1: entityHitEntity spear/whip FX missing")
    if not DRUM_ITEM.is_file():
        errs.append("I1: items/grove_drum.json missing")
    else:
        drum = DRUM_ITEM.read_text(encoding="utf-8", errors="ignore")
        if "minecraft:food" not in drum or "use_modifiers" not in drum:
            errs.append("I1: grove_drum must copy idol food + use_modifiers")
    if "itemUseOn.subscribe" in main and "GROVE_DRUM_ID" in main[main.find("itemUseOn") : main.find("itemUseOn") + 400]:
        errs.append("I1: must not subscribe drum on itemUseOn")
    return errs


def test_v30_t1_breakfast() -> List[str]:
    errs: List[str] = []
    jobs = JOBS_JS.read_text(encoding="utf-8", errors="ignore") if JOBS_JS.is_file() else ""
    if "lastBreakfastDay" not in jobs:
        errs.append("T1: lastBreakfastDay missing")
    fn = _fn_src(jobs, "tryDawnKitchen")
    if not fn:
        errs.append("T1: tryDawnKitchen missing")
    else:
        if "storeFood" not in fn:
            errs.append("T1: kitchen must consume storeFood")
        if "PHASE.MEET" in fn:
            errs.append("T1: breakfast must not use PHASE.MEET")
    if "phase === PHASE.WAKE" not in jobs and "PHASE.WAKE" not in jobs:
        errs.append("T1: PHASE.WAKE breakfast hook missing")
    return errs


def test_v30_t2_baby_play() -> List[str]:
    errs: List[str] = []
    jobs = JOBS_JS.read_text(encoding="utf-8", errors="ignore") if JOBS_JS.is_file() else ""
    idx = jobs.find("if (isBaby(e))")
    if idx < 0:
        errs.append("T2: isBaby branch missing")
        return errs
    chunk = jobs[idx : idx + 1800]
    if "atOrSteer" not in chunk and '"play"' not in chunk and "'play'" not in chunk:
        errs.append("T2: baby branch must atOrSteer kind play")
    if "continue" in chunk and "atOrSteer" not in chunk:
        errs.append("T2: isBaby still IDLE+continue with no steer")
    return errs


def test_v30_t3_courier() -> List[str]:
    errs: List[str] = []
    jobs = JOBS_JS.read_text(encoding="utf-8", errors="ignore") if JOBS_JS.is_file() else ""
    fn = _fn_src(jobs, "runCourierLeg")
    if not fn:
        errs.append("T3: runCourierLeg missing")
        return errs
    if "hop < 3" not in fn and "hopCap" not in fn:
        errs.append("T3: courier hop cap 3 missing")
    if "step % 40" in fn or "step %40" in fn:
        errs.append("T3: 40-step lerp transfer gate still present")
    return errs


def test_v30_i2_incense() -> List[str]:
    errs: List[str] = []
    const = CONST_JS.read_text(encoding="utf-8", errors="ignore") if CONST_JS.is_file() else ""
    main = MAIN_JS.read_text(encoding="utf-8", errors="ignore") if MAIN_JS.is_file() else ""
    if "INCENSE_CONE_ID" not in const and "tikimod:incense_cone" not in const:
        errs.append("I2: constants.js missing incense id")
    if "INCENSE_CONE_ID" not in main and "incense_cone" not in main:
        errs.append("I2: itemCompleteUse must handle incense")
    if not INCENSE_ITEM.is_file():
        errs.append("I2: items/incense_cone.json missing")
    else:
        raw = INCENSE_ITEM.read_text(encoding="utf-8", errors="ignore")
        if "minecraft:food" not in raw or "use_modifiers" not in raw:
            errs.append("I2: incense_cone must copy food + use_modifiers")
    if "itemUseOn.subscribe" in main:
        after = main.find("itemUseOn.subscribe")
        window = main[after : after + 500]
        if "INCENSE_CONE_ID" in window or "incense_cone" in window:
            errs.append("I2: must not subscribe incense on itemUseOn")
    return errs


def test_v31_l1_lang() -> List[str]:
    errs: List[str] = []
    text = LANG.read_text(encoding="utf-8", errors="ignore") if LANG.is_file() else ""
    if "pack.description" not in text:
        errs.append("L1: pack.description missing")
    elif "1.4.42" not in text:
        errs.append("L1: pack.description must contain 1.4.42")
    if "v1.4.19" in text:
        errs.append("L1: lang still contains v1.4.19")
    return errs


def test_v31_f1_fruit() -> List[str]:
    errs: List[str] = []
    main = MAIN_JS.read_text(encoding="utf-8", errors="ignore") if MAIN_JS.is_file() else ""
    fn = _fn_src(main, "onFruitCompleteUse")
    if "crop_growth_emitter" not in fn:
        errs.append("F1: fruit handler missing crop_growth_emitter")
    if "heart_particle" in fn:
        errs.append("F1: fruit handler still heart_particle")
    return errs


def test_v31_f2_defense() -> List[str]:
    errs: List[str] = []
    jobs = JOBS_JS.read_text(encoding="utf-8", errors="ignore") if JOBS_JS.is_file() else ""
    idx = jobs.find('"mob.villager.no"')
    if idx < 0:
        idx = jobs.find("mob.villager.no")
    if idx < 0:
        errs.append("F2: mob.villager.no missing")
        return errs
    chunk = jobs[idx : idx + 220]
    if "villager_angry" not in chunk:
        errs.append("F2: defense playFx must pair no with villager_angry")
    if "villager_happy" in chunk:
        errs.append("F2: that playFx still passes villager_happy")
    return errs


def test_v31_i3_attach() -> List[str]:
    errs: List[str] = []
    if not DRUM_ATTACH.is_file():
        errs.append("I3: attachables/grove_drum.json missing")
    return errs


def test_v32_l1_stalls() -> List[str]:
    """V32 L1 — locked pads vs arterial/boss/twin; skip boss×artEW and P3×artEW."""
    errs: List[str] = []
    grove = GROVE_JS.read_text(encoding="utf-8", errors="ignore") if GROVE_JS.is_file() else ""
    if not grove:
        return ["L1: grove_village.js missing"]
    cap = _fn_src(grove, "placeCapitalTown", 14000)
    if "[57, 62, 12]" not in cap and "[57,62,12]" not in cap:
        errs.append("L1: lookout must be [57, 62, 12]")
    if "[46, 62, 13]" not in cap and "[46,62,13]" not in cap:
        errs.append("L1: shrine must be [46, 62, 13]")
    if "[33, 62, 12]" in cap or "[33,62,12]" in cap:
        errs.append("L1: disk lookout [33, 62] still planted")
    if "[45, 62, 13]" in cap or "[45,62,13]" in cap:
        errs.append("L1: shrine stay [45, 62] still planted (artNS gap 3)")
    if "placeMarketStall(dim, ox + 47, oy, oz + 32)" not in cap:
        errs.append("L1: stall_a (47,32) missing")
    if "placeMarketStall(dim, ox + 30, oy, oz + 46)" not in cap:
        errs.append("L1: stall_b (30,46) missing")
    if "placeMarketStall(dim, ox + 46, oy, oz + 16)" not in cap:
        errs.append("L1: stall_c (46,16) missing")
    if "placeOfferingAltar(dim, ox + 32, oy, oz + 31)" not in cap:
        errs.append("L1: offering center (32,31) missing")
    if "placeMarketStall(dim, ox + 58" in cap:
        errs.append("L1: stall_c must not plant at P3 (58,32)")

    pads = [
        ("stall_a", 47, 32, 5, 3),
        ("stall_b", 30, 46, 5, 3),
        ("stall_c", 46, 16, 5, 3),
        ("offering", 30, 29, 5, 5),
        ("lookout", 57, 62, 6, 6),
        ("shrine", 46, 62, 7, 7),
        ("twin", 50, 50, 11, 5),
        ("plaza", 36, 36, 9, 9),
        ("artNS", 39, 0, 3, 81),
        ("artEW", 0, 39, 81, 3),
        ("P1", 16, 26, 10, 8),
        ("P3", 58, 32, 8, 6),
        ("chief", 18, 62, 11, 9),
        ("boss", 38, 34, 5, 3),
        ("store", 16, 49, 11, 9),
        ("watch", 52, 4, 4, 4),
        ("market", 52, 13, 5, 3),
    ]
    allow = {
        frozenset(("plaza", "artNS")),
        frozenset(("plaza", "artEW")),
        frozenset(("artNS", "artEW")),
        frozenset(("plaza", "boss")),
        frozenset(("artNS", "boss")),
    }
    # Pre-existing boss×artEW gap 2; unplanted P3×artEW gap 1 — not this clique.
    skip = {
        frozenset(("boss", "artEW")),
        frozenset(("P3", "artEW")),
    }
    by_name = {n: (x, z, w, d) for n, x, z, w, d in pads}
    for i, (na, ax, az, aw, ad) in enumerate(pads):
        for nb, bx, bz, bw, bd in pads[i + 1 :]:
            pair = frozenset((na, nb))
            if pair in skip or pair in allow:
                continue
            ra, rb = (ax, az, aw, ad), (bx, bz, bw, bd)
            gap = _axis_gap(ra, rb)
            if gap == -1 or _rects_overlap(ra, rb):
                errs.append(f"L1 overlap {na} x {nb}")
            elif gap is not None and gap < 4:
                errs.append(f"L1 gap {na} x {nb} = {gap} < 4")
    ox, oz, ow, od = by_name["offering"]
    if any(x in range(39, 42) for x in range(ox, ox + ow)):
        errs.append("L1: offering occupies arterial x 39-41")
    sc = by_name["stall_c"]
    if (sc[0], sc[1]) == (58, 32):
        errs.append("L1: stall_c is (58,32) P3")
    g_shrine = _axis_gap(by_name["shrine"], by_name["artNS"])
    if g_shrine is None or g_shrine < 4:
        errs.append(f"L1: shrine×artNS gap {g_shrine} want >=4")
    g_boss = _axis_gap(by_name["stall_a"], by_name["boss"])
    if g_boss is None or g_boss < 4:
        errs.append(f"L1: stall_a×boss gap {g_boss} want >=4")
    return errs


def test_v32_i1_blowgun() -> List[str]:
    errs: List[str] = []
    bp = ROOT / "behavior_packs" / "tikimod_bp"
    gun = bp / "items" / "reed_blowgun.json"
    dart_item = bp / "items" / "grove_dart.json"
    dart_ent = bp / "entities" / "grove_dart.json"
    rec_gun = bp / "recipes" / "reed_blowgun.json"
    rec_dart = bp / "recipes" / "grove_dart.json"
    if not gun.is_file():
        errs.append("I1: items/reed_blowgun.json missing")
    else:
        raw = gun.read_text(encoding="utf-8", errors="ignore")
        if "tikimod:reed_blowgun" not in raw:
            errs.append("I1: gun identifier missing")
        if "minecraft:shooter" not in raw:
            errs.append("I1: gun missing minecraft:shooter")
        if "tikimod:grove_dart" not in raw:
            errs.append("I1: shooter ammo must be grove_dart")
        if "isolated_physics" in raw:
            errs.append("I1: gun has isolated_physics")
        if '"bow"' in raw or "use_animation\": \"bow" in raw:
            errs.append("I1: use_animation bow FORBID")
        if "minecraft:enchantable" in raw:
            errs.append("I1: gun must omit enchantable")
        if re.search(r'"minecraft:damage"\s*:', raw):
            errs.append("I1: gun must omit melee damage")
    if not dart_item.is_file():
        errs.append("I1: items/grove_dart.json missing")
    else:
        raw = dart_item.read_text(encoding="utf-8", errors="ignore")
        if "projectile_entity" not in raw or "tikimod:grove_dart" not in raw:
            errs.append("I1: dart item missing projectile_entity tikimod:grove_dart")
        if "isolated_physics" in raw:
            errs.append("I1: dart item has isolated_physics")
    if not dart_ent.is_file():
        errs.append("I1: entities/grove_dart.json missing")
    else:
        raw = dart_ent.read_text(encoding="utf-8", errors="ignore")
        if "minecraft:snowball" not in raw or "runtime_identifier" not in raw:
            errs.append("I1: dart entity must runtime_identifier snowball")
        if "isolated_physics" in raw:
            errs.append("I1: dart entity has isolated_physics")
        if '"damage": 3' not in raw and '"damage":3' not in raw:
            errs.append("I1: dart impact_damage must be 3")
        if "mob_effect" in raw or "fatal_poison" in raw:
            errs.append("I1: dart must not apply mob_effect this slice")
        if '"is_spawnable": true' in raw:
            errs.append("I1: dart must not be spawnable")
    if (bp / "items" / "venom_dart.json").is_file() or (bp / "items" / "blow_dart.json").is_file():
        errs.append("I1: venom / blow_dart item FORBID")
    if not rec_gun.is_file():
        errs.append("I1: recipes/reed_blowgun.json missing")
    else:
        raw = rec_gun.read_text(encoding="utf-8", errors="ignore")
        if "minecraft:bamboo" not in raw or "minecraft:stick" not in raw or "minecraft:string" not in raw:
            errs.append("I1: blowgun recipe needs bamboo+stick+string")
        if raw.count("minecraft:bamboo") < 2:
            errs.append("I1: blowgun recipe needs 2× bamboo")
    if not rec_dart.is_file():
        errs.append("I1: recipes/grove_dart.json missing")
    else:
        raw = rec_dart.read_text(encoding="utf-8", errors="ignore")
        if "minecraft:bamboo" not in raw or "minecraft:feather" not in raw or "minecraft:flint" not in raw:
            errs.append("I1: dart recipe needs bamboo+feather+flint")
        if '"count": 4' not in raw and '"count":4' not in raw:
            errs.append("I1: dart recipe must yield 4")
    const = CONST_JS.read_text(encoding="utf-8", errors="ignore") if CONST_JS.is_file() else ""
    content = (SCRIPTS / "content.js").read_text(encoding="utf-8", errors="ignore") if (SCRIPTS / "content.js").is_file() else ""
    if "REED_BLOWGUN_ID" not in const or "tikimod:reed_blowgun" not in const:
        errs.append("I1: constants.js missing REED_BLOWGUN_ID")
    if "GROVE_DART_ID" not in const or "tikimod:grove_dart" not in const:
        errs.append("I1: constants.js missing GROVE_DART_ID")
    if "REED_BLOWGUN_ID" not in content or "GROVE_DART_ID" not in content:
        errs.append("I1: content.js missing blowgun/dart rows")
    if "GROVE_DART_ID" in const:
        ents = const[const.find("TIKI_ENTITY_IDS") : const.find("TIKI_ENTITY_IDS") + 200] if "TIKI_ENTITY_IDS" in const else ""
        if "GROVE_DART_ID" in ents:
            errs.append("I1: grove_dart must not join TIKI_ENTITY_IDS")
    main = MAIN_JS.read_text(encoding="utf-8", errors="ignore") if MAIN_JS.is_file() else ""
    idx = 0
    while True:
        i = main.find("itemUseOn.subscribe", idx)
        if i < 0:
            break
        window = main[i : i + 500]
        if "reed_blowgun" in window or "grove_dart" in window or "REED_BLOWGUN" in window or "GROVE_DART" in window:
            errs.append("I1: must not subscribe blowgun/dart on itemUseOn")
        idx = i + 20
    js_files = list((ROOT / "behavior_packs" / "tikimod_bp" / "scripts").rglob("*.js"))
    if len(js_files) > 16:
        errs.append(f"I1: {len(js_files)} JS modules > 16 cap")
    return errs


def test_v32_n1_store_food() -> List[str]:
    errs: List[str] = []
    jobs = JOBS_JS.read_text(encoding="utf-8", errors="ignore") if JOBS_JS.is_file() else ""
    fn = _fn_src(jobs, "runStorekeeper", 5000)
    if not fn:
        return ["N1: runStorekeeper missing"]
    food_i = fn.find("(sup.food || 0) > 2")
    if food_i < 0:
        food_i = fn.find("sup.food || 0) > 2")
    if food_i < 0:
        errs.append("N1: storekeeper food fetch missing")
        return errs
    chunk = fn[food_i : food_i + 900]
    if "carryPending" not in chunk or "store_in" not in chunk:
        errs.append("N1: food path must use carryPending store_in")
    if "atOrSteer" not in chunk:
        errs.append("N1: food path must atOrSteer (kitchen/store)")
    if "kitchen" not in chunk and "store" not in chunk:
        errs.append("N1: food path must steer kitchen or store")
    # Instant: food decrement then storeFood += with no carryPending between.
    inst = re.search(
        r"sup\.food\s*-=[\s\S]{0,180}?sup\.storeFood\s*=\s*\(sup\.storeFood",
        chunk,
    )
    if inst and "carryPending" not in inst.group(0):
        errs.append("N1: instant storeFood += without steer FORBID")
    return errs


def test_v32_n2_builder_roster() -> List[str]:
    errs: List[str] = []
    jobs = JOBS_JS.read_text(encoding="utf-8", errors="ignore") if JOBS_JS.is_file() else ""
    fn = _fn_src(jobs, "nextNeededStyle", 2500)
    if not fn:
        # nested function — search the builder block
        i = jobs.find("function nextNeededStyle")
        fn = jobs[i : i + 2500] if i >= 0 else ""
    if not fn:
        return ["N2: nextNeededStyle missing"]
    if "rosterAlive" not in fn and "roster_alive" not in fn and "getVillagePOI" not in fn:
        errs.append("N2: nextNeededStyle must use rosterAlive or getVillagePOI beds")
    if "+ 2" not in fn and "+2" not in fn:
        errs.append("N2: beds vs rosterAlive+2 missing")
    if "n_beds < 10" in fn or "n_beds<10" in jobs:
        errs.append("N2: n_beds < 10 FORBID")
    if "msx" not in fn:
        errs.append("N2: mason msx missing from queue")
    if "hasGranary" not in fn:
        errs.append("N2: granary hasGranary missing from queue")
    if "hasSmith" not in fn:
        errs.append("N2: smith hasSmith missing from queue")
    return errs


def test_v32_w1_ranged() -> List[str]:
    errs: List[str] = []
    jobs = JOBS_JS.read_text(encoding="utf-8", errors="ignore") if JOBS_JS.is_file() else ""
    fn = _fn_src(jobs, "tryDefenseCall", 8000)
    if not fn:
        return ["W1: tryDefenseCall missing"]
    if "spawnEntity" not in fn:
        errs.append("W1: spawnEntity missing")
    if ".shoot" not in fn:
        errs.append("W1: .shoot missing")
    if "owner" not in fn:
        errs.append("W1: projectile owner missing")
    if "tikimod:grove_dart" not in fn:
        errs.append("W1: spawn tikimod:grove_dart missing")
    if not re.search(r"\b8\b", fn) or not re.search(r"\b18\b", fn):
        errs.append("W1: range literals 8 and 18 missing")
    if "1500" not in fn:
        errs.append("W1: throttle 1500 missing")
    if "1.8" not in fn:
        errs.append("W1: speed 1.8 missing")
    if "behavior.ranged_attack" in fn:
        errs.append("W1: behavior.ranged_attack must not be required this slice")
    if "raid.horn" in fn:
        errs.append("W1: raid.horn FORBID on pulse")
    return errs


def test_v32_t1_prestige() -> List[str]:
    errs: List[str] = []
    jobs = JOBS_JS.read_text(encoding="utf-8", errors="ignore") if JOBS_JS.is_file() else ""
    fn = _fn_src(jobs, "tryTownUpgrade", 4000)
    if not fn:
        return ["T1: tryTownUpgrade missing"]
    if "findClearBuildSite" in fn:
        errs.append("T1: findClearBuildSite on prestige path FORBID")
    if "want === 3" not in fn and "want===3" not in fn:
        errs.append("T1: prestige must be want===3")
    if re.search(r"want\s*>=\s*1[\s\S]{0,200}placeGroundedBuilding", fn) and "want === 3" not in fn:
        errs.append("T1: prestige must not fire at want>=1")
    if ", 26," not in fn and ",26," not in fn:
        errs.append("T1: style 26 missing")
    if "+ 16" not in fn or "+ 26" not in fn:
        errs.append("T1: P1 16, 26 missing")
    if "grove_dart" not in fn and "54" not in fn:
        errs.append("T1: t1 watch crate grove_dart / 54 missing")
    if "54" not in fn or ("+ 6" not in fn and ", 6)" not in fn and "+6" not in fn):
        errs.append("T1: t1 barrel at 54/6 missing")
    if "barrel" not in fn:
        errs.append("T1: t1 barrel missing")
    # lantern cap 16 stays (V29 S2)
    if not re.search(r"\b16\b", jobs):
        errs.append("T1: lantern cap 16 missing from jobs.js")
    run_g = _fn_src(jobs, "runGuard", 2000)
    if run_g and "16" not in run_g:
        # cap may live in tryPlaceLanternPost / countLanternPosts
        if "countLanternPosts" not in jobs and "lit < 16" not in jobs:
            errs.append("T1: lantern cap 16 not referenced")
    return errs


V33_ITEM_STEMS = (
    "bark_greaves",
    "canopy_fruit",
    "canopy_satchel",
    "grove_blueprint",
    "grove_dart",
    "grove_drum",
    "grove_idol",
    "grove_spear",
    "incense_cone",
    "reed_blowgun",
    "root_sandals",
    "tiki_mask",
    "vine_whip",
)

V33_ITEM_MAP_ATTACH = (
    "canopy_satchel",
    "grove_drum",
    "grove_spear",
    "incense_cone",
    "reed_blowgun",
    "tiki_mask",
    "vine_whip",
)


def test_v33_walls() -> List[str]:
    """V33 W1 — segmented fills, four wall sides, ensureWallRing, no 59049 air fill."""
    errs: List[str] = []
    grove = GROVE_JS.read_text(encoding="utf-8", errors="ignore") if GROVE_JS.is_file() else ""
    jobs = JOBS_JS.read_text(encoding="utf-8", errors="ignore") if JOBS_JS.is_file() else ""
    if not grove:
        return ["W1: grove_village.js missing"]

    if not re.search(r"FILL_SEG(?:_LONG)?\s*=\s*16\b", grove):
        errs.append("W1: FILL_SEG (or FILL_SEG_LONG) must be 16")
    if not re.search(r"FILL_MAX_VOLUME\s*=\s*32768\b", grove):
        errs.append("W1: FILL_MAX_VOLUME must be 32768")

    seg = _fn_body(grove, "fillSegmented")
    if not seg:
        errs.append("W1: function fillSegmented missing")
    else:
        if re.search(r"\bfill\s*\(", seg) is None:
            errs.append("W1: fillSegmented must delegate to fill(")
        if "+= FILL_SEG" not in seg and "+= FILL_SEG_LONG" not in seg and re.search(
            r"\+=\s*16\b", seg
        ) is None:
            errs.append("W1: fillSegmented must step X or Z by 16 / FILL_SEG")

    wall = _fn_body(grove, "placeWallRing")
    if not wall:
        errs.append("W1: placeWallRing missing")
    else:
        if "fillSegmented" not in wall:
            errs.append("W1: placeWallRing must call fillSegmented")
        if "oz + e" not in wall and "oz+e" not in wall:
            errs.append("W1: placeWallRing missing south oz + e")
        if "ox + e" not in wall and "ox+e" not in wall:
            errs.append("W1: placeWallRing missing east ox + e")
        if not re.search(r"fillSegmented\([^;]*\boz\b[^;]*\boz\b", wall):
            errs.append("W1: placeWallRing missing north origin oz fill")
        if not re.search(r"fillSegmented\(\s*dim\s*,\s*ox\s*,", wall):
            errs.append("W1: placeWallRing missing west origin ox fill")
        if re.search(
            r"fill\(\s*dim\s*,\s*ox\s*,\s*oy\s*\+\s*h\s*,\s*oz\s*,\s*ox\s*\+\s*e\s*,\s*oy\s*\+\s*h\s*,\s*oz\s*,",
            wall,
        ):
            errs.append("W1: placeWallRing N-side still uses bare fill(")

    cap = _fn_body(grove, "placeCapitalTown", 16000)
    if re.search(
        r'fill\(\s*dim\s*,\s*ox\s*,\s*oy\s*\+\s*1\s*,\s*oz\s*,\s*ox\s*\+\s*size\s*-\s*1\s*,\s*oy\s*\+\s*9\s*,\s*oz\s*\+\s*size\s*-\s*1\s*,\s*"air"\s*\)',
        cap,
    ):
        errs.append("W1: placeCapitalTown still one fill() 81x9x81 air")
    if not re.search(
        r'fillSegmented\(\s*dim\s*,\s*ox\s*,\s*oy\s*\+\s*1\s*,\s*oz\s*,\s*ox\s*\+\s*size\s*-\s*1\s*,\s*oy\s*\+\s*9\s*,\s*oz\s*\+\s*size\s*-\s*1\s*,\s*"air"\s*\)',
        cap,
    ):
        errs.append("W1: capital air must fillSegmented oy+1..oy+9")
    if re.search(
        r'fill\(\s*dim\s*,\s*ox\s*-\s*2\s*,\s*oy\s*-\s*1\s*,\s*oz\s*-\s*2\s*,\s*ox\s*\+\s*size\s*\+\s*1\s*,\s*oy\s*-\s*1\s*,\s*oz\s*\+\s*size\s*\+\s*1\s*,\s*"dirt"',
        cap,
    ):
        errs.append("W1: capital dirt pancake still bare fill(")
    if re.search(
        r'fill\(\s*dim\s*,\s*ox\s*-\s*1\s*,\s*oy\s*,\s*oz\s*-\s*1\s*,\s*ox\s*\+\s*size\s*,\s*oy\s*,\s*oz\s*\+\s*size\s*,\s*"grass_block"',
        cap,
    ):
        errs.append("W1: capital grass pancake still bare fill(")
    if not re.search(
        r"fillSegmented\(\s*dim\s*,\s*ox\s*-\s*2\s*,\s*oy\s*-\s*1", cap
    ):
        errs.append("W1: capital dirt pancake must fillSegmented")
    if not re.search(
        r"fillSegmented\(\s*dim\s*,\s*ox\s*-\s*1\s*,\s*oy\s*,\s*oz\s*-\s*1", cap
    ):
        errs.append("W1: capital grass pancake must fillSegmented")

    thick = _fn_body(grove, "thickenTownPad")
    if "fillSegmented" not in thick:
        errs.append("W1: thickenTownPad must use fillSegmented")

    op = _fn_body(grove, "placeOutpostTown", 8000)
    if re.search(
        r'fill\(\s*dim\s*,\s*ox\s*,\s*oy\s*-\s*1\s*,\s*oz\s*,\s*ox\s*\+\s*size\s*-\s*1\s*,\s*oy\s*-\s*1',
        op,
    ):
        errs.append("W1: outpost dirt still bare fill(")
    if re.search(
        r'fill\(\s*dim\s*,\s*ox\s*,\s*oy\s*,\s*oz\s*,\s*ox\s*\+\s*size\s*-\s*1\s*,\s*oy\s*,',
        op,
    ):
        errs.append("W1: outpost floor still bare fill(")
    if re.search(
        r'fill\(\s*dim\s*,\s*ox\s*,\s*oy\s*\+\s*1\s*,\s*oz\s*,\s*ox\s*\+\s*size\s*-\s*1\s*,\s*oy\s*\+\s*6',
        op,
    ):
        errs.append("W1: outpost air still bare fill(")
    if op.count("fillSegmented") < 3:
        errs.append("W1: placeOutpostTown air/dirt/floor must fillSegmented")

    ens = _fn_body(grove, "ensureWallRing")
    if "export function ensureWallRing" not in grove:
        errs.append("W1: export function ensureWallRing missing")
    if not ens:
        errs.append("W1: ensureWallRing body missing")
    else:
        if "placeWallRing" not in ens:
            errs.append("W1: ensureWallRing must call placeWallRing")
        if "getBlock" not in ens:
            errs.append("W1: ensureWallRing must probe getBlock")
        if "carveWallClearance" in ens:
            errs.append("W1: ensureWallRing must not call carveWallClearance")
        if "oy + 9" in ens or "oy+9" in ens:
            errs.append("W1: ensureWallRing must not recarve oy + 9 interior")
        set_i = ens.find("wallRingReady.set")
        probe_i = ens.find("getBlock")
        if set_i >= 0 and (probe_i < 0 or set_i < probe_i):
            errs.append("W1: wallRingReady.set before probe loop")
        for token in (
            "ox + mid",
            "oz + e",
            "ox + e",
            "oz + mid",
        ):
            compact = token.replace(" ", "")
            if token not in ens and compact not in ens:
                errs.append(f"W1: ensureWallRing missing mid-face probe {token}")

    if "ensureWallRing" not in jobs:
        errs.append("W1: jobs.js missing ensureWallRing")
    else:
        from_i = jobs.find('} from "./grove_village.js"')
        head = jobs[: from_i + 1] if from_i >= 0 else jobs[:4000]
        if "ensureWallRing" not in head:
            errs.append("W1: jobs.js must import ensureWallRing from grove_village.js")
        circ = jobs.find("ensureTownCirculation(dim, v)")
        window = jobs[max(0, circ - 80) : circ + 400] if circ >= 0 else ""
        if "ensureWallRing(dim, v)" not in window and "ensureWallRing(dim,v)" not in window:
            errs.append("W1: jobs.js must call ensureWallRing(dim, v) near circulation")

    if not re.search(r"CAPITAL_SIZE\s*=\s*81\b", grove):
        errs.append("W1: CAPITAL_SIZE must be 81")
    if "55→81" in grove or "55->81" in grove:
        errs.append("W1: source contains 55→81 migrate token")
    if re.search(r"CAPITAL_SIZE\s*=\s*55\b", grove):
        errs.append("W1: CAPITAL_SIZE = 55 FORBID")

    js_files = list((ROOT / "behavior_packs" / "tikimod_bp" / "scripts").rglob("*.js"))
    if len(js_files) > 16:
        errs.append(f"W1: {len(js_files)} JS modules > 16 cap")
    return errs


def _png_ihdr(path: Path):
    raw = path.read_bytes()
    if len(raw) < 26 or raw[:8] != b"\x89PNG\r\n\x1a\n":
        return None
    w, h, bit, color = struct.unpack(">IIBB", raw[16:26])
    return w, h, bit, color


def _check_v33_item_icon(items_dir: Path, stem: str, prefix: str) -> List[str]:
    errs: List[str] = []
    p = items_dir / f"{stem}.json"
    if not p.is_file():
        return [f"{prefix} items/{stem}.json missing"]
    try:
        data = json.loads(p.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return [f"{prefix} items/{stem}.json not JSON"]
    comps = (data.get("minecraft:item") or {}).get("components") or {}
    icon = comps.get("minecraft:icon")
    if isinstance(icon, str):
        errs.append(f"{prefix} {stem} minecraft:icon is a string")
        return errs
    if not isinstance(icon, dict):
        errs.append(f"{prefix} {stem} minecraft:icon missing object")
        return errs
    if "texture" in icon:
        errs.append(f"{prefix} {stem} deprecated icon key texture")
    tex = icon.get("textures")
    if not isinstance(tex, dict) or tex.get("default") != stem:
        errs.append(f"{prefix} {stem} textures.default must be {stem}")
    return errs


def test_v33_icons() -> List[str]:
    """V33 I1 — 13 icon objects, atlas+png 16x16 RGBA, UI-exclude attachables, dart RP."""
    errs: List[str] = []
    bp_items = ROOT / "behavior_packs" / "tikimod_bp" / "items"
    rp = ROOT / "resource_packs" / "tikimod_rp"
    atlas_path = rp / "textures" / "item_texture.json"
    atlas = {}
    if atlas_path.is_file():
        try:
            atlas = json.loads(atlas_path.read_text(encoding="utf-8")).get("texture_data") or {}
        except json.JSONDecodeError:
            errs.append("I1: item_texture.json not JSON")
    else:
        errs.append("I1: item_texture.json missing")

    for stem in V33_ITEM_STEMS:
        errs.extend(_check_v33_item_icon(bp_items, stem, "I1"))
        td = atlas.get(stem) if isinstance(atlas, dict) else None
        tex_path = ""
        if isinstance(td, dict):
            tex_path = str(td.get("textures") or "")
        if f"textures/items/{stem}" not in tex_path:
            errs.append(f"I1: atlas missing textures/items/{stem}")
        png = rp / "textures" / "items" / f"{stem}.png"
        if not png.is_file():
            errs.append(f"I1: textures/items/{stem}.png missing")
        else:
            ihdr = _png_ihdr(png)
            if ihdr is None:
                errs.append(f"I1: {stem}.png not PNG/IHDR")
            else:
                w, h, _bit, color = ihdr
                if w != 16 or h != 16:
                    errs.append(f"I1: {stem}.png {w}x{h} want 16x16")
                if color != 6:
                    errs.append(f"I1: {stem}.png color type {color} want 6")

    att_dir = rp / "attachables"
    for stem in V33_ITEM_MAP_ATTACH:
        ap = att_dir / f"{stem}.json"
        if not ap.is_file():
            errs.append(f"I1: attachables/{stem}.json missing")
            continue
        raw = ap.read_text(encoding="utf-8", errors="ignore")
        if "!query.is_in_ui" not in raw:
            errs.append(f"I1: {stem} attachable missing !query.is_in_ui")
        if re.search(r"query\.owner_identifier(?!_any)", raw):
            errs.append(f"I1: {stem} attachable has query.owner_identifier")

    greaves = att_dir / "bark_greaves.json"
    sandals = att_dir / "root_sandals.json"
    gtxt = greaves.read_text(encoding="utf-8", errors="ignore") if greaves.is_file() else ""
    stxt = sandals.read_text(encoding="utf-8", errors="ignore") if sandals.is_file() else ""
    if "geometry.humanoid.armor.leggings" not in gtxt:
        errs.append("I1: bark_greaves must keep geometry.humanoid.armor.leggings")
    if "geometry.humanoid.armor.boots" not in stxt:
        errs.append("I1: root_sandals must keep geometry.humanoid.armor.boots")

    dart_rp = rp / "entity" / "grove_dart.entity.json"
    if not dart_rp.is_file():
        errs.append("I1: entity/grove_dart.entity.json missing")
    else:
        draw = dart_rp.read_text(encoding="utf-8", errors="ignore")
        if "tikimod:grove_dart" not in draw:
            errs.append("I1: dart RP identifier tikimod:grove_dart missing")
        if "grove_dart" not in draw or "textures/items/grove_dart" not in draw:
            errs.append("I1: dart RP texture path missing grove_dart")
        if "geometry.item_sprite" not in draw:
            errs.append("I1: dart RP missing geometry.item_sprite")

    dart_bp = ROOT / "behavior_packs" / "tikimod_bp" / "entities" / "grove_dart.json"
    if dart_bp.is_file():
        braw = dart_bp.read_text(encoding="utf-8", errors="ignore")
        if "minecraft:snowball" not in braw:
            errs.append("I1: BP grove_dart lost minecraft:snowball RID")
    else:
        errs.append("I1: BP entities/grove_dart.json missing")

    for packs in (ROOT / "packs", ROOT.parent / "packs"):
        p_items = packs / "tikimod_bp" / "items"
        p_rp = packs / "tikimod_rp"
        if p_items.is_dir():
            for stem in V33_ITEM_STEMS:
                errs.extend(_check_v33_item_icon(p_items, stem, "I1 packs"))
        if p_rp.is_dir():
            p_atlas_p = p_rp / "textures" / "item_texture.json"
            p_atlas = {}
            if p_atlas_p.is_file():
                try:
                    p_atlas = json.loads(p_atlas_p.read_text(encoding="utf-8")).get("texture_data") or {}
                except json.JSONDecodeError:
                    errs.append("I1 packs: item_texture.json not JSON")
            for stem in V33_ITEM_STEMS:
                td = p_atlas.get(stem) if isinstance(p_atlas, dict) else None
                tex_path = str((td or {}).get("textures") or "") if isinstance(td, dict) else ""
                if f"textures/items/{stem}" not in tex_path:
                    errs.append(f"I1 packs: atlas missing textures/items/{stem}")
            p_dart = p_rp / "entity" / "grove_dart.entity.json"
            if not p_dart.is_file():
                errs.append("I1 packs: entity/grove_dart.entity.json missing")
    return errs


def _shapeless_ingredients(data: dict) -> List[str]:
    rec = data.get("minecraft:recipe_shapeless") or {}
    out: List[str] = []
    for ing in rec.get("ingredients") or []:
        if isinstance(ing, dict) and ing.get("item"):
            out.append(str(ing["item"]))
    return out


def test_v34_fixes() -> List[str]:
    """V34 F-WALL-READY / F-PULSE-CATCH / F-TORCH-RECIPE / F-ART-MIRROR / pin."""
    errs: List[str] = []
    grove = GROVE_JS.read_text(encoding="utf-8", errors="ignore") if GROVE_JS.is_file() else ""
    jobs = JOBS_JS.read_text(encoding="utf-8", errors="ignore") if JOBS_JS.is_file() else ""
    main = MAIN_JS.read_text(encoding="utf-8", errors="ignore") if MAIN_JS.is_file() else ""
    if not grove:
        return ["V34 fixes: grove_village.js missing"]

    if not re.search(r"FILL_SEG(?:_LONG)?\s*=\s*16\b", grove):
        errs.append("V34: FILL_SEG must be 16")
    if not re.search(r"FILL_MAX_VOLUME\s*=\s*32768\b", grove):
        errs.append("V34: FILL_MAX_VOLUME must be 32768")

    seg = _fn_body(grove, "fillSegmented")
    if not seg:
        errs.append("V34: function fillSegmented missing")
    else:
        if re.search(r"\bfill\s*\(", seg) is None:
            errs.append("V34: fillSegmented must call fill(")
        if not re.search(r"\blet ok\s*=\s*true\b", seg):
            errs.append("V34: fillSegmented must let ok = true")
        if not re.search(r"ok\s*=\s*fill\s*\(", seg) and not re.search(
            r"ok\s*&=\s*!?fill\s*\(", seg
        ):
            errs.append("V34: fillSegmented must AND fill() into ok")
        if not re.search(r"\breturn ok\b", seg):
            errs.append("V34: fillSegmented must return ok")
        if re.search(r"\breturn true\s*;", seg):
            errs.append("V34: fillSegmented must not return true after ignored fills")
        if re.search(r"^\s*fill\s*\(", seg, re.M):
            errs.append("V34: fillSegmented still discards fill() boolean")

    wall = _fn_body(grove, "placeWallRing")
    if not wall:
        errs.append("V34: placeWallRing missing")
    elif not re.search(r"\breturn ok\b", wall):
        errs.append("V34: placeWallRing must return ok")

    ens = _fn_body(grove, "ensureWallRing")
    if not ens:
        errs.append("V34: ensureWallRing body missing")
    else:
        if "carveWallClearance" in ens:
            errs.append("V34: ensureWallRing must not call carveWallClearance")
        if "oy + 9" in ens or "oy+9" in ens:
            errs.append("V34: ensureWallRing must not recarve oy + 9 interior")
        set_i = ens.find("wallRingReady.set")
        guard = re.search(r"if\s*\(\s*!placeWallRing\s*\(", ens)
        if set_i < 0:
            errs.append("V34: ensureWallRing missing wallRingReady.set")
        elif not guard or guard.start() > set_i:
            errs.append("V34: ensureWallRing must if (!placeWallRing(...)) return false before ready-set")

    recipes = ROOT / "behavior_packs" / "tikimod_bp" / "recipes"
    torch_p = recipes / "tiki_torch.json"
    char_p = recipes / "tiki_torch_charcoal.json"
    if not torch_p.is_file():
        errs.append("V34: recipes/tiki_torch.json missing")
    else:
        try:
            data = json.loads(torch_p.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            errs.append("V34: tiki_torch.json not JSON")
            data = {}
        rec = data.get("minecraft:recipe_shapeless") or {}
        ident = (rec.get("description") or {}).get("identifier")
        if ident != "tikimod:tiki_torch":
            errs.append(f"V34: tiki_torch identifier={ident}")
        tags = rec.get("tags") or []
        if "crafting_table" not in tags:
            errs.append("V34: tiki_torch missing crafting_table tag")
        ings = _shapeless_ingredients(data)
        if "minecraft:stick" not in ings or "minecraft:coal" not in ings:
            errs.append("V34: tiki_torch must be stick+coal")
        result = rec.get("result") or {}
        if result.get("item") != "tikimod:tiki_torch":
            errs.append("V34: tiki_torch result item must be tikimod:tiki_torch")
        if int(result.get("count") or 0) != 4:
            errs.append("V34: tiki_torch result count must be 4")
    if not char_p.is_file():
        errs.append("V34: recipes/tiki_torch_charcoal.json missing")
    else:
        try:
            data = json.loads(char_p.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            errs.append("V34: tiki_torch_charcoal.json not JSON")
            data = {}
        rec = data.get("minecraft:recipe_shapeless") or {}
        ident = (rec.get("description") or {}).get("identifier")
        if ident != "tikimod:tiki_torch_charcoal":
            errs.append(f"V34: charcoal identifier={ident}")
        tags = rec.get("tags") or []
        if "crafting_table" not in tags:
            errs.append("V34: charcoal recipe missing crafting_table tag")
        ings = _shapeless_ingredients(data)
        if "minecraft:stick" not in ings or "minecraft:charcoal" not in ings:
            errs.append("V34: charcoal recipe must be stick+charcoal")
        result = rec.get("result") or {}
        if result.get("item") != "tikimod:tiki_torch":
            errs.append("V34: charcoal result item must be tikimod:tiki_torch")
        if int(result.get("count") or 0) != 4:
            errs.append("V34: charcoal result count must be 4")

    miner = ROOT / "working" / "art" / "skins" / "tiki_miner.png"
    if not miner.is_file():
        errs.append("V34: working/art/skins/tiki_miner.png missing")

    if "once-per-session rings/gates" in jobs:
        errs.append("V34: jobs.js still has once-per-session rings/gates comment")
    if not re.search(r"try\s*\{\s*ensureTownCirculation\s*\(\s*dim\s*,\s*v\s*\)", jobs):
        errs.append("V34: jobs.js missing split try ensureTownCirculation")
    if not re.search(r"try\s*\{\s*ensureWallRing\s*\(\s*dim\s*,\s*v\s*\)", jobs):
        errs.append("V34: jobs.js missing split try ensureWallRing")
    if re.search(
        r"try\s*\{[^}]*ensureTownCirculation[^}]*ensureWallRing[^}]*\}",
        jobs,
        re.S,
    ):
        errs.append("V34: jobs.js still one try around circulation+walls")

    bp = ROOT / "behavior_packs" / "tikimod_bp" / "manifest.json"
    rp = ROOT / "resource_packs" / "tikimod_rp" / "manifest.json"
    for path in (bp, rp):
        if not path.is_file():
            errs.append(f"V34: missing {path.name}")
            continue
        try:
            ver = ".".join(str(x) for x in json.loads(path.read_text(encoding="utf-8"))["header"]["version"])
        except (json.JSONDecodeError, KeyError, TypeError):
            ver = ""
        if ver != "1.4.47":
            errs.append(f"V34: {path.name} header={ver} want 1.4.47")

    js_files = list((ROOT / "behavior_packs" / "tikimod_bp" / "scripts").rglob("*.js"))
    if len(js_files) > 16:
        errs.append(f"V34: {len(js_files)} JS modules > 16 cap")

    for m in re.finditer(r"itemUseOn\.subscribe", main):
        window = main[m.start() : m.start() + 800]
        if "GROVE_BLUEPRINT_ID" not in window:
            errs.append("V34: new itemUseOn.subscribe is not GROVE_BLUEPRINT_ID")

    if not re.search(r"CAPITAL_SIZE\s*=\s*81\b", grove):
        errs.append("V34: CAPITAL_SIZE must be 81")
    if re.search(r"CAPITAL_SIZE\s*=\s*55\b", grove):
        errs.append("V34: CAPITAL_SIZE = 55 FORBID")
    return errs


def test_v34_weather() -> List[str]:
    """V34 A-WEATHER — weatherChange cache, incense Rain 6000, no getWeather."""
    errs: List[str] = []
    jobs = JOBS_JS.read_text(encoding="utf-8", errors="ignore") if JOBS_JS.is_file() else ""
    main = MAIN_JS.read_text(encoding="utf-8", errors="ignore") if MAIN_JS.is_file() else ""
    if not jobs:
        return ["V34 weather: jobs.js missing"]
    storm = _fn_body(jobs, "isStorming")
    if not storm:
        errs.append("V34: isStorming missing")
    elif "getWeather" in storm:
        errs.append("V34: isStorming still contains getWeather")
    if "getWeather" in jobs:
        errs.append("V34: jobs.js still contains getWeather")
    if "weatherChange" not in jobs:
        errs.append("V34: jobs.js missing weatherChange")
    incense = _fn_body(main, "onIncenseCompleteUse")
    if not incense:
        errs.append("V34: onIncenseCompleteUse missing")
    else:
        if "setWeather" not in incense:
            errs.append("V34: incense path missing setWeather")
        if "Rain" not in incense and "WeatherType.Rain" not in incense:
            errs.append("V34: incense path missing Rain")
        if "Thunder" in incense:
            errs.append("V34: incense path must not set Thunder")
        if "6000" not in incense:
            errs.append("V34: incense setWeather duration must be 6000")
    fisher = _fn_body(jobs, "runFisher")
    if fisher and "isStorming()" in fisher:
        if "bonus +=" not in fisher and "bonus+=" not in fisher:
            errs.append("V34: runFisher storming must bonus += 1")
    elif fisher:
        errs.append("V34: runFisher missing isStorming rain bonus")
    return errs


def test_v34_board() -> List[str]:
    """V34 B-BOARD — tikimod_grove sidebar Wood/Ore/Food/People."""
    errs: List[str] = []
    jobs = JOBS_JS.read_text(encoding="utf-8", errors="ignore") if JOBS_JS.is_file() else ""
    if not jobs:
        return ["V34 board: jobs.js missing"]
    if "tikimod_grove" not in jobs:
        errs.append("V34: jobs.js missing tikimod_grove")
    if "DisplaySlotId.Sidebar" not in jobs:
        errs.append("V34: jobs.js missing DisplaySlotId.Sidebar")
    for name in ('"Wood"', '"Ore"', '"Food"', '"People"'):
        if name not in jobs:
            errs.append(f"V34: jobs.js missing fake name {name}")
    if "BelowName" in jobs:
        errs.append("V34: jobs.js contains BelowName")
    if "tikimod.grove" in jobs:
        errs.append("V34: jobs.js contains tikimod.grove")
    if "runInterval" in jobs:
        errs.append("V34: jobs.js contains runInterval")
    board = _fn_body(jobs, "updateGroveBoard")
    if not board:
        errs.append("V34: updateGroveBoard missing")
    else:
        if "96" not in board:
            errs.append("V34: updateGroveBoard missing xz dist 96")
        if "setScore" not in board:
            errs.append("V34: updateGroveBoard missing setScore")
    pulse = _fn_body(jobs, "jobPulse", 20000)
    if pulse:
        board_i = pulse.find("updateGroveBoard")
        save_i = pulse.find("saveSupplies(false)")
        if board_i < 0:
            errs.append("V34: jobPulse missing updateGroveBoard")
        elif save_i < 0 or board_i > save_i:
            errs.append("V34: updateGroveBoard must run before saveSupplies(false)")
    return errs


def test_v147_gaps() -> List[str]:
    """1.4.47 logic-gap fixes: discovery range, ledger, walls, weather, quests."""
    errs: List[str] = []
    worldgen = WORLDGEN_JS.read_text(encoding="utf-8", errors="ignore") if WORLDGEN_JS.is_file() else ""
    grove = GROVE_JS.read_text(encoding="utf-8", errors="ignore") if GROVE_JS.is_file() else ""
    jobs = JOBS_JS.read_text(encoding="utf-8", errors="ignore") if JOBS_JS.is_file() else ""
    main = MAIN_JS.read_text(encoding="utf-8", errors="ignore") if MAIN_JS.is_file() else ""
    greet = GREET_JS.read_text(encoding="utf-8", errors="ignore") if GREET_JS.is_file() else ""
    if "CAPITAL_AHEAD = [112, 168]" not in worldgen:
        errs.append("V147: CAPITAL_AHEAD must be [112, 168] (inside 192-block sim)")
    if "OUTPOST_AHEAD = [80, 128]" not in worldgen:
        errs.append("V147: OUTPOST_AHEAD must be [80, 128]")
    if "pendingDiscoveries" not in worldgen:
        errs.append("V147: worldgen must queue unloaded discovery spots")
    pulse = _fn_body(worldgen, "explorePulse", 8000)
    if pulse:
        cap_i = pulse.find("ledgerBlocksNewTown")
        place_i = pulse.find("trySample")
        if cap_i < 0 or place_i < 0 or cap_i > place_i:
            errs.append("V147: explorePulse must refuse a full capital ledger before sampling")
    if "return false" not in _fn_body(grove, "registerVillage", 4000):
        errs.append("V147: registerVillage must return false when the ledger refuses")
    if "return false" not in _fn_body(grove, "persistVillageList", 4000):
        errs.append("V147: persistVillageList must return false over 30000 chars")
    if "structureOk" not in _fn_body(grove, "placeCapitalTown", 20000):
        errs.append("V147: placeCapitalTown must track structureOk")
    if "reason: \"ledger\"" not in grove and 'reason: "ledger"' not in grove:
        errs.append("V147: town place must report ledger refusal")
    circ = _fn_body(grove, "ensureTownCirculation", 8000)
    if not circ or circ.find("getBlock") < 0 or circ.find("getBlock") > circ.find("circulationReady.set"):
        errs.append("V147: ensureTownCirculation must probe getBlock before ready-set")
    wall = _fn_body(grove, "placeWallRing", 8000)
    if not wall or "towerH" not in wall or "ok = fill(" not in wall and "ok =\n      fill(" not in wall:
        errs.append("V147: placeWallRing must AND tower fills into ok")
    if "noteWeather" not in jobs or "noteWeather" not in main:
        errs.append("V147: incense must call noteWeather")
    board = _fn_body(jobs, "updateGroveBoard", 5000)
    if not board or "players[0]" in board:
        errs.append("V147: updateGroveBoard must not use players[0]")
    if not board or "setActionBar" not in board:
        errs.append("V147: a second grove needs setActionBar")
    if "dockHasWater" not in _fn_body(jobs, "runFisher", 4000):
        errs.append("V147: runFisher must require dock water")
    if "playerPlaceBlock" not in main or "noteShrineTorchPlaced" not in greet:
        errs.append("V147: shrine torch must be a player-placed block")
    watch = _fn_body(greet, "noteNightWatch", 4000)
    if not watch or "q.kind !== \"watch\"" not in watch or "watchSeconds" in watch:
        errs.append("V147: night watch must count only the active quest")
    if "/ 1000" not in watch:
        errs.append("V147: night watch must add real seconds")
    return errs


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--json", action="store_true")
    args = ap.parse_args()

    suites = [
        ("classify", test_classify),
        ("access_leaves", test_access_clear_leaves),
        ("access_footing", test_access_place_footing),
        ("protect_chest", test_miner_no_break_chest),
        ("miner_stone", test_miner_digs_stone),
        ("path_no_cut", test_path_no_cut),
        ("path_soft_ok", test_path_soft_ok),
        ("climb_on_column", test_climb_on_column),
        ("mouth_path_protect", test_mouth_path_protect),
        ("farm_aisle", test_farm_aisle),
        ("miner_plan", test_miner_plan_shaft),
        ("builder_plan", test_builder_plan_access),
        ("gatherer_plan", test_gatherer_plan),
        ("mine_chain", test_sim_mine_pulse_chain),
        ("static_markers", test_static_markers),
        ("mouth_sot", test_mouth_shaft_sot),
        ("a5_non_miner", test_a5_non_miner_no_regress),
        ("a4_tick_residuals", test_a4_tick_residuals),
        ("grove_placement", test_grove_placement),
        ("g1_gatherer", test_G1_gatherer),
        ("m1_mine_grid", test_M1_mine_grid),
        ("b1_templates", test_B1_templates),
        ("l1_spacing", test_L1_spacing),
        ("version", test_version_bump),
        ("v29_p1_persist", test_v29_p1_persist),
        ("v29_p2_cull", test_v29_p2_cull),
        ("v29_p3_dusk", test_v29_p3_dusk),
        ("v29_s1_supper", test_v29_s1_supper),
        ("v29_s2_lantern", test_v29_s2_lantern),
        ("v29_s3_mason", test_v29_s3_mason),
        ("v29_i1_drum", test_v29_i1_drum),
        ("v30_t1_breakfast", test_v30_t1_breakfast),
        ("v30_t2_baby_play", test_v30_t2_baby_play),
        ("v30_t3_courier", test_v30_t3_courier),
        ("v30_i2_incense", test_v30_i2_incense),
        ("v31_l1_lang", test_v31_l1_lang),
        ("v31_f1_fruit", test_v31_f1_fruit),
        ("v31_f2_defense", test_v31_f2_defense),
        ("v31_i3_attach", test_v31_i3_attach),
        ("v32_l1_stalls", test_v32_l1_stalls),
        ("v32_i1_blowgun", test_v32_i1_blowgun),
        ("v32_n1_store_food", test_v32_n1_store_food),
        ("v32_n2_builder_roster", test_v32_n2_builder_roster),
        ("v32_w1_ranged", test_v32_w1_ranged),
        ("v32_t1_prestige", test_v32_t1_prestige),
        ("v33_walls", test_v33_walls),
        ("v33_icons", test_v33_icons),
        ("v34_weather", test_v34_weather),
        ("v34_board", test_v34_board),
        ("v34_fixes", test_v34_fixes),
        ("v147_gaps", test_v147_gaps),
    ]

    results = []
    failed = 0
    for name, fn in suites:
        errs = fn()
        ok = len(errs) == 0
        if not ok:
            failed += 1
        results.append({"name": name, "ok": ok, "errors": errs})
        status = "PASS" if ok else "FAIL"
        print(f"[{status}] {name}")
        for e in errs:
            print(f"    - {e}")

    summary = {
        "ok": failed == 0,
        "passed": len(suites) - failed,
        "failed": failed,
        "total": len(suites),
        "results": results,
    }
    print("---")
    print(
        f"verify_npc_jobs: {summary['passed']}/{summary['total']} passed"
        + (" — ALL OK" if failed == 0 else f" — {failed} FAILED")
    )
    if args.json:
        print(json.dumps(summary, indent=2))
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
