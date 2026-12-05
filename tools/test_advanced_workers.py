#!/usr/bin/env python3
"""
Pure offline tests for advanced_workers.js contracts (DESIGNER §11.1).
No Minecraft client. Mirrors clearAccessCell / classifiers / nextCellToward.

Usage (from Minecraft_Tiki_Mod_dev):
  python tools/test_advanced_workers.py
"""
from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any, Dict, List, Tuple

ROOT = Path(__file__).resolve().parents[1]
ADV = (
    ROOT
    / "behavior_packs"
    / "tikimod_bp"
    / "scripts"
    / "reactions"
    / "advanced_workers.js"
)
CONST = ROOT / "behavior_packs" / "tikimod_bp" / "scripts" / "constants.js"
JOBS = ROOT / "behavior_packs" / "tikimod_bp" / "scripts" / "reactions" / "jobs.js"

SOFT_SUB = [
    "leaves",
    "leaf",
    "vine",
    "snow",
    "flower",
    "tall_grass",
    "short_grass",
    "fern",
    "bamboo",
    "cobweb",
    "moss_carpet",
]

DIG_SUB = [
    "dirt",
    "gravel",
    "sand",
    "stone",
    "deepslate",
    "cobblestone",
    "ore",
]

PROTECTED_SUB = [
    "fence",
    "wall",
    "plank",
    "door",
    "chest",
    "barrel",
    "bed",
    "ladder",
    "torch",
    "tikimod:tiki_wood",
    "tikimod:tiki_torch",
    "bedrock",
    "barrier",
]


def is_protected(bid: str) -> bool:
    if not bid or bid in ("minecraft:air", "air"):
        return False
    s = bid.lower()
    if "bedrock" in s or "barrier" in s:
        return True
    return any(p in s for p in PROTECTED_SUB)


def is_soft(bid: str) -> bool:
    if not bid or bid in ("minecraft:air", "air"):
        return False
    if is_protected(bid):
        return False
    s = bid.lower()
    if "grass_block" in s:
        return False
    if "tall_grass" in s or "short_grass" in s or s.endswith(":grass"):
        return True
    return any(x in s for x in SOFT_SUB)


def is_diggable(bid: str) -> bool:
    if not bid or bid in ("minecraft:air", "air"):
        return False
    if is_protected(bid):
        return False
    s = bid.lower()
    if "bedrock" in s or "water" in s or "lava" in s:
        return False
    return any(x in s for x in DIG_SUB)


def next_cell_toward(frm: Dict[str, float], to: Dict[str, float]) -> Tuple[int, int, int]:
    dx = to["x"] - frm["x"]
    dz = to["z"] - frm["z"]
    dist = (dx * dx + dz * dz) ** 0.5 or 1.0
    step = min(1.0, dist)
    return (
        int(frm["x"] + (dx / dist) * step),
        int(frm.get("y", 64)),
        int(frm["z"] + (dz / dist) * step),
    )


class FakeDim:
    def __init__(self) -> None:
        self.cells: Dict[Tuple[int, int, int], str] = {}
        self.cmds: List[str] = []

    def set(self, x: int, y: int, z: int, bid: str) -> None:
        self.cells[(x, y, z)] = bid

    def get_block(self, x: int, y: int, z: int) -> str:
        return self.cells.get((x, y, z), "minecraft:air")

    def clear_access_cell(self, x: int, y: int, z: int, role: str) -> Dict[str, Any]:
        bid = self.get_block(x, y, z)
        if bid in ("minecraft:air", "air") or not bid:
            return {"ok": False, "kind": "none", "id": bid or "minecraft:air"}
        if is_protected(bid):
            return {"ok": False, "kind": "none", "id": bid}
        if role == "miner" and is_diggable(bid):
            self.set(x, y, z, "minecraft:air")
            return {"ok": True, "kind": "dig", "id": bid}
        if is_soft(bid):
            self.set(x, y, z, "minecraft:air")
            return {"ok": True, "kind": "soft", "id": bid}
        if ("_log" in bid or "_wood" in bid) and role in ("gatherer", "builder", "any"):
            self.set(x, y, z, "minecraft:air")
            return {"ok": True, "kind": "log", "id": bid}
        return {"ok": False, "kind": "none", "id": bid}


def test_classifiers() -> List[str]:
    errs = []
    if not is_soft("minecraft:oak_leaves"):
        errs.append("leaves should be soft")
    if is_soft("minecraft:chest"):
        errs.append("chest must not be soft")
    if not is_diggable("minecraft:stone"):
        errs.append("stone diggable")
    if is_diggable("minecraft:bedrock"):
        errs.append("bedrock not diggable")
    if not is_protected("tikimod:tiki_torch"):
        errs.append("tiki_torch protected")
    if is_soft("minecraft:grass_block"):
        errs.append("grass_block not soft")
    return errs


def test_next_cell() -> List[str]:
    errs = []
    c = next_cell_toward({"x": 0.0, "y": 64, "z": 0.0}, {"x": 10.0, "y": 64, "z": 0.0})
    if c[0] != 1 or c[2] != 0:
        errs.append(f"next cell (0,0)→(10,0) expected x=1 got {c}")
    return errs


def test_clear_one_cell() -> List[str]:
    errs = []
    d = FakeDim()
    d.set(1, 64, 0, "minecraft:oak_leaves")
    d.set(1, 65, 0, "minecraft:vine")
    r = d.clear_access_cell(1, 64, 0, "gatherer")
    if not r["ok"] or r["kind"] != "soft":
        errs.append(f"soft clear fail: {r}")
    if d.get_block(1, 64, 0) != "minecraft:air":
        errs.append("leaf not air after clear")
    # second cell still present — one block per pulse semantics
    if d.get_block(1, 65, 0) != "minecraft:vine":
        errs.append("must only clear one cell per call")
    r2 = d.clear_access_cell(1, 65, 0, "gatherer")
    if not r2["ok"]:
        errs.append("second pulse should clear vine")
    return errs


def test_protect_chest() -> List[str]:
    errs = []
    d = FakeDim()
    d.set(2, 64, 0, "minecraft:chest")
    r = d.clear_access_cell(2, 64, 0, "miner")
    if r["ok"]:
        errs.append("must not clear chest")
    if d.get_block(2, 64, 0) != "minecraft:chest":
        errs.append("chest mutated")
    return errs


def test_miner_stone() -> List[str]:
    errs = []
    d = FakeDim()
    d.set(3, 64, 0, "minecraft:stone")
    r = d.clear_access_cell(3, 64, 0, "miner")
    if not r["ok"] or r["kind"] != "dig":
        errs.append(f"worksite miner dig stone: {r}")
    return errs


def is_path_soil(bid: str) -> bool:
    s = bid.lower()
    if is_protected(bid):
        return False
    return any(
        x in s
        for x in ("dirt", "gravel", "sand", "mud", "clay", "grass_block", "podzol")
    )


def clear_access_cell_path_aware(d: FakeDim, x: int, y: int, z: int, role: str) -> Dict[str, Any]:
    """Mirror R-A clearAccessCell roles: path/miner_path never stone."""
    bid = d.get_block(x, y, z)
    if bid in ("minecraft:air", "air") or not bid:
        return {"ok": False, "kind": "none", "id": bid or "minecraft:air"}
    if is_protected(bid):
        return {"ok": False, "kind": "none", "id": bid}
    if is_soft(bid):
        d.set(x, y, z, "minecraft:air")
        return {"ok": True, "kind": "soft", "id": bid}
    if role in ("path", "miner_path"):
        if is_path_soil(bid):
            d.set(x, y, z, "minecraft:air")
            return {"ok": True, "kind": "dig", "id": bid}
        return {"ok": False, "kind": "none", "id": bid}
    return d.clear_access_cell(x, y, z, role)


def test_path_role_no_stone() -> List[str]:
    """R-A residual: miner_path must not clear stone; worksite miner may."""
    errs = []
    d = FakeDim()
    d.set(5, 64, 0, "minecraft:stone")
    r = clear_access_cell_path_aware(d, 5, 64, 0, "miner_path")
    if r["ok"]:
        errs.append(f"miner_path must not dig stone: {r}")
    if d.get_block(5, 64, 0) != "minecraft:stone":
        errs.append("stone mutated by path role")
    d2 = FakeDim()
    d2.set(5, 64, 0, "minecraft:dirt")
    r2 = clear_access_cell_path_aware(d2, 5, 64, 0, "miner_path")
    if not r2["ok"]:
        errs.append(f"miner_path should clear dirt: {r2}")
    d3 = FakeDim()
    d3.set(5, 64, 0, "minecraft:oak_leaves")
    r3 = clear_access_cell_path_aware(d3, 5, 64, 0, "path")
    if not r3["ok"] or r3["kind"] != "soft":
        errs.append(f"path should soft-clear leaves: {r3}")
    d4 = FakeDim()
    d4.set(5, 64, 0, "minecraft:stone")
    r4 = clear_access_cell_path_aware(d4, 5, 64, 0, "miner")
    if not r4["ok"]:
        errs.append(f"worksite miner still digs stone: {r4}")
    return errs


def test_static_wire() -> List[str]:
    errs = []
    if not ADV.is_file():
        errs.append("missing advanced_workers.js")
        return errs
    text = ADV.read_text(encoding="utf-8", errors="ignore")
    for m in (
        "clearAccessCell",
        "placeAccessFloor",
        "ensureHeadroom",
        "clearTowardGoal",
        "runMineAccessClear",
        "runAccessCorridor",
        "tryStuckUnblock",
        "runGathererAccessClear",
        "isSoftClearId",
        "isDiggableId",
        "isPathApproachRole",
        "isPathSoilId",
        "miner_path",
        "advancedMinerPlan",
        "advancedBuilderPlan",
        "advancedGathererPlan",
    ):
        if m not in text:
            errs.append(f"advanced_workers missing {m}")
    jobs = JOBS.read_text(encoding="utf-8", errors="ignore") if JOBS.is_file() else ""
    for m in (
        "advanced_workers.js",
        "clearAccessCell",
        "tryStuckUnblock",
        "runAccessCorridor",
        "runMineAccessClear",
        "runGathererAccessClear",
        "miner_path",
        "advancedGathererPlan",
        "runGatherer",
    ):
        if m not in jobs:
            errs.append(f"jobs.js not wired: {m}")
    # Gatherer must USE plan (not void-discard) — CRITIC residual
    if "gPlan = advancedGathererPlan" not in jobs and "gPlan=advancedGathererPlan" not in jobs:
        if "advancedGathererPlan(" not in jobs or "strip_access" not in jobs:
            errs.append("gatherer plan not wired (void-discard residual)")
    if "advanced_jobs.js" in jobs:
        errs.append("jobs.js still imports removed advanced_jobs.js")
    const = CONST.read_text(encoding="utf-8", errors="ignore") if CONST.is_file() else ""
    if 'FREEZE_VERSION = "v2.7"' not in const and "v2.7" not in const:
        errs.append("FREEZE_VERSION not v2.7")
    # module budget
    scripts = ROOT / "behavior_packs" / "tikimod_bp" / "scripts"
    n = len(list(scripts.rglob("*.js"))) if scripts.is_dir() else 0
    if n > 16:
        errs.append(f"script modules {n} > 16")
    if n < 15:
        errs.append(f"script modules unexpectedly low: {n}")
    # version
    bp = json.loads(
        (ROOT / "behavior_packs" / "tikimod_bp" / "manifest.json").read_text(
            encoding="utf-8"
        )
    )
    ver = ".".join(str(x) for x in bp["header"]["version"])
    if ver != "1.4.47":
        errs.append(f"BP version {ver} want 1.4.47")
    return errs


def main() -> int:
    suites = [
        ("classifiers", test_classifiers),
        ("next_cell", test_next_cell),
        ("one_cell", test_clear_one_cell),
        ("protect_chest", test_protect_chest),
        ("miner_stone", test_miner_stone),
        ("path_role_no_stone", test_path_role_no_stone),
        ("static_wire", test_static_wire),
    ]
    failed = 0
    for name, fn in suites:
        errs = fn()
        ok = not errs
        if not ok:
            failed += 1
        print(f"[{'PASS' if ok else 'FAIL'}] {name}")
        for e in errs:
            print(f"    - {e}")
    print("---")
    print(
        f"test_advanced_workers: {len(suites) - failed}/{len(suites)} passed"
        + (" — ALL OK" if failed == 0 else f" — {failed} FAILED")
    )
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
