#!/usr/bin/env python3
"""Patch Tiki NPC + path_marker entities for personal-leash pathing.

Bedrock follow_mob can only filter on type-family, so each NPC gets a
dedicated slot family (marker_slot_0..11). Native navigation.walk then
paths to that NPC's own dummy instead of a shared village:role marker.
"""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ENT = ROOT / "behavior_packs" / "tikimod_bp" / "entities"

LEASH_SLOTS = 24

HOME_RADIUS = {
    "tiki_miner.json": 128,
    "tiki_gatherer.json": 128,
    "tiki_scout.json": 128,
    "tiki_villager.json": 96,
    "tiki_warrior.json": 80,
    "tiki_guard.json": 64,
    "tiki_shaman.json": 64,
    "tiki_host.json": 48,
    "tiki_chief.json": 48,
}

WORKER_FILES = list(HOME_RADIUS.keys())


def follow_slot_group(slot: int) -> dict:
    return {
        "minecraft:behavior.follow_mob": {
            "priority": 5,
            "speed_multiplier": 1.14,
            "stop_distance": 1.65,
            "search_range": 128,
            "preferred_actor_type": "tikimod:path_marker",
            "use_home_position_restriction": False,
            "filters": {
                "all_of": [
                    {
                        "test": "is_family",
                        "subject": "other",
                        "value": f"marker_slot_{slot}",
                    }
                ]
            },
        }
    }


def villager_extra_groups() -> list[str]:
    return ["path_farm", "path_build", "path_store", "path_plaza"]


def patch_worker(path: Path) -> None:
    data = json.loads(path.read_text(encoding="utf-8"))
    ent = data["minecraft:entity"]
    comps = ent.setdefault("components", {})
    groups = ent.setdefault("component_groups", {})
    events = ent.setdefault("events", {})

    comps["minecraft:persistent"] = {}
    comps.pop("minecraft:despawn", None)

    home = comps.get("minecraft:home")
    if isinstance(home, dict):
        home["restriction_type"] = "random_movement"
        home["restriction_radius"] = HOME_RADIUS[path.name]

    nav = comps.get("minecraft:navigation.walk")
    if isinstance(nav, dict):
        nav["can_path_over_water"] = True
        nav["can_walk"] = True
        nav["can_pass_doors"] = True
        nav["can_open_doors"] = True
        nav["can_jump"] = True
        nav["avoid_damage_blocks"] = True
        nav["can_path_from_air"] = True

    fr = comps.get("minecraft:follow_range")
    if isinstance(fr, dict):
        fr["value"] = 96
        fr["max"] = 128

    base_follow = comps.get("minecraft:behavior.follow_mob")
    if isinstance(base_follow, dict):
        base_follow["search_range"] = 128
        base_follow["use_home_position_restriction"] = False
        base_follow["stop_distance"] = 1.65

    extra_remove = villager_extra_groups() if path.name == "tiki_villager.json" else []

    for i in range(LEASH_SLOTS):
        groups[f"follow_slot_{i}"] = follow_slot_group(i)

    all_slots = [f"follow_slot_{i}" for i in range(LEASH_SLOTS)]
    for i in range(LEASH_SLOTS):
        events[f"tikimod:follow_slot_{i}"] = {
            "add": {"component_groups": [f"follow_slot_{i}"]},
            "remove": {
                "component_groups": [g for g in all_slots if g != f"follow_slot_{i}"]
                + extra_remove
            },
        }
    events["tikimod:follow_role"] = {
        "remove": {"component_groups": all_slots}
    }

    # Only the claimed farmer should use vanilla harvest_farm_block.
    # On builders/storekeepers it steals them off their leash mid-commute.
    if path.name == "tiki_villager.json":
        harvest = comps.pop(
            "minecraft:behavior.harvest_farm_block",
            {
                "priority": 6,
                "speed_multiplier": 0.95,
                "max_seconds_before_search": 2.0,
                "search_cooldown_max_seconds": 12.0,
                "search_count": 20,
                "search_height": 2,
                "search_range": 12,
                "goal_radius": 1.5,
            },
        )
        groups["job_farmer"] = {"minecraft:behavior.harvest_farm_block": harvest}
        events["tikimod:job_farmer"] = {
            "add": {"component_groups": ["job_farmer"]}
        }
        events["tikimod:job_civic"] = {
            "remove": {"component_groups": ["job_farmer"]}
        }

    path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    print(f"patched worker {path.name}")


def patch_marker(path: Path) -> None:
    data = json.loads(path.read_text(encoding="utf-8"))
    ent = data["minecraft:entity"]
    comps = ent.setdefault("components", {})
    groups = ent.setdefault("component_groups", {})
    events = ent.setdefault("events", {})

    comps["minecraft:persistent"] = {}
    comps.pop("minecraft:despawn", None)

    existing_roles = [
        "as_mine",
        "as_lumber",
        "as_farm",
        "as_build",
        "as_store",
        "as_scout",
        "as_defend",
        "as_plaza",
        "as_personal",
    ]
    for i in range(LEASH_SLOTS):
        name = f"as_slot_{i}"
        groups[name] = {
            "minecraft:type_family": {
                "family": ["inanimate", "path_marker", f"marker_slot_{i}"]
            }
        }

    all_groups = existing_roles + [f"as_slot_{i}" for i in range(LEASH_SLOTS)]
    for i in range(LEASH_SLOTS):
        name = f"as_slot_{i}"
        events[f"tikimod:as_slot_{i}"] = {
            "add": {"component_groups": [name]},
            "remove": {"component_groups": [g for g in all_groups if g != name]},
        }
    # Keep existing role events removing the new slot groups too
    for role in existing_roles:
        ev = events.get(f"tikimod:{role}")
        if not isinstance(ev, dict):
            continue
        remove = ev.setdefault("remove", {}).setdefault("component_groups", [])
        for g in all_groups:
            if g != role and g not in remove:
                remove.append(g)

    path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    print(f"patched marker {path.name}")


def main() -> int:
    for name in WORKER_FILES:
        patch_worker(ENT / name)
    patch_marker(ENT / "path_marker.json")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
