#!/usr/bin/env python3
"""Gate B-ish local checks for TikiMod BP/RP (no Minecraft client required)."""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
# Content identifiers (not dynamic-property keys like tikimod:greeted)
# Kept in sync with the v1.4.47 behavior and resource packs.
ALLOWED_IDS = {
    "tikimod:tiki_host",
    "tikimod:tiki_chief",
    "tikimod:tiki_warrior",
    "tikimod:tiki_guard",
    "tikimod:tiki_villager",
    "tikimod:tiki_gatherer",
    "tikimod:tiki_shaman",
    "tikimod:tiki_scout",
    "tikimod:tiki_torch",
    "tikimod:tiki_mask",
    "tikimod:grove_idol",
    "tikimod:canopy_fruit",
    "tikimod:grove_spear",
    "tikimod:canopy_satchel",
    "tikimod:vine_whip",
    "tikimod:grove_blueprint",
    "tikimod:tiki_boss",
    "tikimod:tiki_wood",
    "tikimod:tiki_miner",
    "tikimod:path_marker",  # invisible job pathfinding attractor
    "tikimod:bark_greaves",
    "tikimod:root_sandals",
    "tikimod:grove_dart",
    "tikimod:grove_drum",
    "tikimod:incense_cone",
    "tikimod:reed_blowgun",
    "tikimod:tiki_torch_charcoal",  # charcoal recipe for tiki_torch
}
# Allowed non-content tikimod: strings (AI freeze memory helper, etc.)
ALLOWED_MISC = {
    "tikimod:greeted",
    "tikimod:traded",  # optional trade cooldown (G3+)
    "tikimod:home_set",  # optional dusk_return home flag (G2+)
    "tikimod:home_pos",  # dusk_return_lite home coords "x,y,z"
    "tikimod:home_vkey",  # sticky home grove so adjacent towns don't steal NPCs
    "tikimod:favor",  # optional favor 0–3 (v0.3)
    "tikimod:last_gift",
    "tikimod:village_list",
    "tikimod:act",  # entity property: job animation state
    "tikimod:walking",  # entity property: force walk anim while pathing
    "tikimod:as_",  # path_marker role events (as_mine, as_farm, …) + template prefix
    "tikimod:as_mine",
    "tikimod:as_lumber",
    "tikimod:as_farm",
    "tikimod:as_build",
    "tikimod:as_store",
    "tikimod:as_scout",
    "tikimod:as_defend",
    "tikimod:as_plaza",
    "tikimod:as_personal",
    "tikimod:follow_role",  # restore default role follow_mob after leash
    "tikimod:job_farmer",  # villager harvest_farm only when claimed farmer
    "tikimod:job_civic",  # non-farmer villagers drop harvest_farm
    "tikimod:host_quests",  # Host timber/shrine/watch quest ledger
    "tikimod:was_baby",  # baby→adult profession seed
    "tikimod:grow_role",  # intended job when a child grows
    "tikimod:path_",  # villager path group events + template prefix
    "tikimod:path_farm",
    "tikimod:path_build",
    "tikimod:path_store",
    "tikimod:path_plaza",
    "tikimod:mine_state",  # v1.3 multi-level mine progress per village
    "tikimod:town_upgrade",  # v1.7 wall/building tier progress
    "tikimod:village_offers",  # player shrine/board gifts pending
    "tikimod:village_supplies",  # persisted economy stock
    "tikimod:village_pois",  # bed/workstation/waypoint registry
    "tikimod:npc_poi_claims",  # entity bed/work claims
    "tikimod:totem_tier",
    "tikimod:player_favor",
    "tikimod:realm_settings",
    "tikimod:active_decree",
    "tikimod:companion_of",
    "tikimod:companion_until",
    "tikimod:as_companion",
    "tikimod:as_town",
    "tikimod:board_asks",
    "tikimod:build_pads",
    "tikimod:forest_day",
    "tikimod:boss_tier_",  # prefix match from event names in scripts
    "tikimod:boss_tier_0",
    "tikimod:boss_tier_1",
    "tikimod:boss_tier_2",
    "tikimod:boss_tier_3",
    "tikimod:npc_mind",  # persisted NPC job/memory state
    "tikimod:village_board",  # village request-board property
}

NPC_STEMS = (
    "tiki_host",
    "tiki_chief",
    "tiki_warrior",
    "tiki_guard",
    "tiki_villager",
    "tiki_gatherer",
    "tiki_shaman",
    "tiki_scout",
    "tiki_miner",
)

REQUIRED = [
    "behavior_packs/tikimod_bp/manifest.json",
    "behavior_packs/tikimod_bp/blocks/tiki_torch.json",
    "behavior_packs/tikimod_bp/blocks/tiki_wood.json",
    "resource_packs/tikimod_rp/textures/blocks/tiki_wood.png",
    "behavior_packs/tikimod_bp/scripts/main.js",
    "behavior_packs/tikimod_bp/items/tiki_mask.json",
    "behavior_packs/tikimod_bp/items/grove_idol.json",
    "behavior_packs/tikimod_bp/items/canopy_fruit.json",
    "behavior_packs/tikimod_bp/items/grove_spear.json",
    "behavior_packs/tikimod_bp/items/canopy_satchel.json",
    "behavior_packs/tikimod_bp/items/vine_whip.json",
    "behavior_packs/tikimod_bp/items/grove_blueprint.json",
    "behavior_packs/tikimod_bp/items/bark_greaves.json",
    "behavior_packs/tikimod_bp/items/root_sandals.json",
    "behavior_packs/tikimod_bp/recipes/bark_greaves.json",
    "behavior_packs/tikimod_bp/recipes/root_sandals.json",
    "behavior_packs/tikimod_bp/recipes/grove_blueprint.json",
    "behavior_packs/tikimod_bp/scripts/reactions/grove_village.js",
    "behavior_packs/tikimod_bp/recipes/tiki_mask.json",
    "behavior_packs/tikimod_bp/recipes/grove_spear.json",
    "behavior_packs/tikimod_bp/recipes/canopy_satchel.json",
    "behavior_packs/tikimod_bp/recipes/vine_whip.json",
    "resource_packs/tikimod_rp/manifest.json",
    "resource_packs/tikimod_rp/texts/en_US.lang",
    "resource_packs/tikimod_rp/textures/items/tiki_mask.png",
    "resource_packs/tikimod_rp/textures/items/grove_idol.png",
    "resource_packs/tikimod_rp/textures/items/canopy_fruit.png",
    "resource_packs/tikimod_rp/textures/items/grove_spear.png",
    "resource_packs/tikimod_rp/textures/items/canopy_satchel.png",
    "resource_packs/tikimod_rp/textures/items/vine_whip.png",
    "resource_packs/tikimod_rp/textures/items/grove_blueprint.png",
    "resource_packs/tikimod_rp/textures/items/bark_greaves.png",
    "resource_packs/tikimod_rp/textures/items/root_sandals.png",
    "resource_packs/tikimod_rp/textures/blocks/tiki_torch.png",
    "resource_packs/tikimod_rp/textures/blocks/tiki_torch_flame.png",
    "resource_packs/tikimod_rp/textures/flipbook_textures.json",
    "resource_packs/tikimod_rp/models/entity/tiki_body.geo.json",
    "resource_packs/tikimod_rp/models/entity/tiki_mask.geo.json",
    "resource_packs/tikimod_rp/models/entity/grove_spear.geo.json",
    "resource_packs/tikimod_rp/models/entity/canopy_satchel.geo.json",
    "resource_packs/tikimod_rp/models/entity/vine_whip.geo.json",
    "resource_packs/tikimod_rp/models/entity/bark_greaves.geo.json",
    "resource_packs/tikimod_rp/models/entity/root_sandals.geo.json",
    "resource_packs/tikimod_rp/models/blocks/tiki_torch.geo.json",
    "resource_packs/tikimod_rp/animations/tiki_body.animation.json",
    "resource_packs/tikimod_rp/animation_controllers/tiki_body.animation_controllers.json",
    "resource_packs/tikimod_rp/attachables/tiki_mask.json",
    "resource_packs/tikimod_rp/attachables/grove_spear.json",
    "resource_packs/tikimod_rp/attachables/canopy_satchel.json",
    "resource_packs/tikimod_rp/attachables/vine_whip.json",
    "resource_packs/tikimod_rp/attachables/bark_greaves.json",
    "resource_packs/tikimod_rp/attachables/root_sandals.json",
    "resource_packs/tikimod_rp/textures/attachables/bark_greaves.png",
    "resource_packs/tikimod_rp/textures/attachables/root_sandals.png",
    "resource_packs/tikimod_rp/textures/models/armor/bark_greaves_2.png",
    "resource_packs/tikimod_rp/textures/models/armor/root_sandals_1.png",
    "resource_packs/tikimod_rp/textures/entity/tiki_host.png",
    "resource_packs/tikimod_rp/textures/entity/tiki_host_moss.png",
    "resource_packs/tikimod_rp/textures/entity/tiki_host_ember.png",
    "behavior_packs/tikimod_bp/entities/tiki_boss.json",
    "behavior_packs/tikimod_bp/loot_tables/entities/tiki_boss.json",
    "resource_packs/tikimod_rp/entity/tiki_boss.entity.json",
    "resource_packs/tikimod_rp/models/entity/tiki_boss.geo.json",
    "resource_packs/tikimod_rp/textures/entity/tiki_boss.png",
    "behavior_packs/tikimod_bp/items/grove_dart.json",
    "behavior_packs/tikimod_bp/items/grove_drum.json",
    "behavior_packs/tikimod_bp/items/incense_cone.json",
    "behavior_packs/tikimod_bp/items/reed_blowgun.json",
    "behavior_packs/tikimod_bp/recipes/grove_dart.json",
    "behavior_packs/tikimod_bp/recipes/grove_drum.json",
    "behavior_packs/tikimod_bp/recipes/incense_cone.json",
    "behavior_packs/tikimod_bp/recipes/reed_blowgun.json",
    "behavior_packs/tikimod_bp/recipes/tiki_torch_charcoal.json",
    "behavior_packs/tikimod_bp/entities/grove_dart.json",
    "resource_packs/tikimod_rp/entity/grove_dart.entity.json",
    "resource_packs/tikimod_rp/textures/items/grove_dart.png",
    "resource_packs/tikimod_rp/textures/items/grove_drum.png",
    "resource_packs/tikimod_rp/textures/items/incense_cone.png",
    "resource_packs/tikimod_rp/textures/items/reed_blowgun.png",
    "resource_packs/tikimod_rp/attachables/grove_drum.json",
    "resource_packs/tikimod_rp/attachables/incense_cone.json",
    "resource_packs/tikimod_rp/attachables/reed_blowgun.json",
    "resource_packs/tikimod_rp/models/entity/grove_drum.geo.json",
    "resource_packs/tikimod_rp/models/entity/incense_cone.geo.json",
    "resource_packs/tikimod_rp/models/entity/reed_blowgun.geo.json",
]
for stem in NPC_STEMS:
    REQUIRED.append(f"behavior_packs/tikimod_bp/entities/{stem}.json")
    REQUIRED.append(
        f"behavior_packs/tikimod_bp/trading/economy_trades/{stem}_trades.json"
    )
    REQUIRED.append(f"resource_packs/tikimod_rp/entity/{stem}.entity.json")
    REQUIRED.append(f"resource_packs/tikimod_rp/textures/entity/{stem}.png")


def main() -> int:
    errs: list[str] = []
    os_cwd = Path.cwd()
    try:
        # operate relative to project root
        import os

        os.chdir(ROOT)

        json_files = list(Path("behavior_packs").rglob("*.json")) + list(
            Path("resource_packs").rglob("*.json")
        )
        for p in sorted(json_files):
            try:
                json.loads(p.read_text(encoding="utf-8"))
                print(f"JSON OK  {p}")
            except Exception as e:  # noqa: BLE001
                errs.append(f"JSON FAIL {p}: {e}")

        uuids: list[tuple[str, str]] = []
        for man in [
            Path("behavior_packs/tikimod_bp/manifest.json"),
            Path("resource_packs/tikimod_rp/manifest.json"),
        ]:
            data = json.loads(man.read_text(encoding="utf-8"))
            uuids.append((f"{man}:header", data["header"]["uuid"]))
            for m in data["modules"]:
                uuids.append((f"{man}:{m.get('type')}", m["uuid"]))
        ids = [u for _, u in uuids]
        if len(ids) != len(set(ids)):
            errs.append(f"Duplicate UUIDs: {ids}")
        else:
            print(f"UUID unique count={len(ids)}")

        bp = json.loads(Path("behavior_packs/tikimod_bp/manifest.json").read_text())
        rp = json.loads(Path("resource_packs/tikimod_rp/manifest.json").read_text())
        rp_header = rp["header"]["uuid"]
        dep_uuids = [d.get("uuid") for d in bp.get("dependencies", []) if "uuid" in d]
        if rp_header not in dep_uuids:
            errs.append("BP does not depend on RP header UUID")
        else:
            print(f"BP→RP dep OK ({rp_header})")

        entry = next(
            (m.get("entry") for m in bp["modules"] if m.get("type") == "script"), None
        )
        if not entry or not Path("behavior_packs/tikimod_bp", entry).is_file():
            errs.append(f"Script entry missing: {entry}")
        else:
            print(f"Script entry OK: {entry}")

        content = ""
        for p in Path("behavior_packs/tikimod_bp").rglob("*"):
            if p.suffix in {".json", ".js"}:
                content += p.read_text(encoding="utf-8", errors="ignore")
        found = sorted(set(re.findall(r"tikimod:[a-z0-9_]+", content)))
        print("IDs found:", found)
        extra = [
            i
            for i in found
            if i not in ALLOWED_IDS
            and i not in ALLOWED_MISC
            and not i.startswith("tikimod:follow_slot_")
            and not i.startswith("tikimod:as_slot_")
        ]
        if extra:
            errs.append(f"Extra tikimod IDs beyond thin slice: {extra}")
        missing = ALLOWED_IDS - set(found)
        if missing:
            errs.append(f"Missing thin-slice IDs: {missing}")

        for r in REQUIRED:
            if not Path(r).exists():
                errs.append(f"missing {r}")
            else:
                print(f"exists {r}")

        # AI freeze markers — scan ALL pack scripts (F1 multi-file; not main.js only)
        scripts_root = Path("behavior_packs/tikimod_bp/scripts")
        js_files = sorted(scripts_root.rglob("*.js")) if scripts_root.is_dir() else []
        if not js_files:
            errs.append(
                "no scripts/**/*.js found under behavior_packs/tikimod_bp/scripts"
            )
        else:
            print(f"Script modules scanned: {len(js_files)}")
            for p in js_files:
                print(f"  script {p.relative_to(scripts_root)}")
        js_all = "\n".join(
            p.read_text(encoding="utf-8", errors="ignore") for p in js_files
        )
        for name in (
            "grove_awaken",
            "ceremonial_greeting",
            "curious_gaze",
            "entitySpawn",
            "playerInteractWithEntity",
            "onTikiHostSpawn",
            "onTikiHostInteract",
            "GREET_COOLDOWN_MS",
        ):
            if name not in js_all:
                errs.append(f"script missing freeze marker {name}")
        # Must NOT keep temp R2 proximity "4th reaction" (any module)
        for banned in ("PROXIMITY_WAVE", "onTikiHostProximity", "runInterval"):
            if banned in js_all:
                errs.append(f"script still has non-freeze AI residue: {banned}")
        # Script module budget (poi_life + industry stack)
        if len(js_files) > 16:
            errs.append(f"too many script modules: {len(js_files)} > 16")
        # M1 AI markers + freeze version (v1.8 village life)
        for m1 in ("dusk_return_lite", "favor_notice", "v1.8"):
            if m1 not in js_all:
                errs.append(f"script missing v1.8 freeze marker {m1}")
        for feat in (
            "ensureMineCamp",
            "claimJob",
            "trySpawnBaby",
            "tryMarketDay",
            "buildJobPaths",
            "runNightSleep",
            "announceWoodQuota",
            "placeStorehouse",
            "placeVariedBuilding",
            "tryTownUpgrade",
            "runStorekeeper",
            "town_upgrade",
            "placeFarmPlot",
            "placeWorksitePost",
            "placeRequestBoard",
            "runFarmer",
            "putOnShelf",
            "announceRequests",
            "tryDefenseCall",
            "buildOutpostRoad",
            "ensureProfessionTools",
            "tryMoonCeremony",
            "tryMarketFestival",
            "placeSpiritMarker",
            "tryMaskRites",
            "tryPlayerVillageOffer",
            "scanVillageGifts",
            "creditPlayerGift",
            "placeMineShrine",
            "placeGrottoShrine",
            "placeVineBridgeSegment",
            "applyBossTier",
            "setGoal",
            "atOrSteer",
            "placeLeashMarker",
            "assignLeashSlot",
            "showHaul",
            "hideHaul",
            "tryHostQuest",
            "noteNightWatch",
            "tickMinecartShuttle",
            "ringPlazaBell",
            "syncScoutLocator",
            "tryVillageNightSkip",
            "checkStuck",
            "seedAdultJob",
            "assignVillagerRole",
            "runCourierLeg",
            "runNightScoutWatch",
            "isStorming",
            "toolVanity",
            "village_supplies",
            "CHAT_BUDGET_MS",
            # v2.7 advanced workers + one-cell access
            "clearAccessCell",
            "clearTowardGoal",
            "runAccessCorridor",
            "runMineAccessClear",
            "tryStuckUnblock",
            "advancedMinerPlan",
            "advancedBuilderPlan",
            "advancedGathererPlan",
            "clearPathAccess",
        ):
            if feat not in js_all:
                errs.append(f"script missing v1.9 feature marker {feat}")
        if "tiki_boss" not in js_all and "TIKI_BOSS_ID" not in js_all:
            errs.append("script missing giant tiki boss (TIKI_BOSS_ID)")
        if "isTikiEntity" not in js_all:
            errs.append("script missing isTikiEntity helper for boss")
        if "startJobsPulse" not in js_all:
            errs.append("script missing jobs pulse")
        if "startWorldgenVillages" not in js_all:
            errs.append("script missing worldgen villages")
        if "grove_village" not in js_all and "placeGroveVillage" not in js_all:
            errs.append("script missing grove_village placer")
        # v1.3 industry markers
        for ind in ("advanceMine", "fellTreeImmediate", "LEVEL_SPACING", "mine_state"):
            if ind not in js_all:
                errs.append(f"script missing v1.3 industry marker {ind}")
        # Role AI markers (v0.5+)
        for marker in ("ROLE_GREETINGS", "role_ai"):
            if marker not in js_all:
                errs.append(f"script missing role AI marker {marker}")
        # G2 roster marker
        if "isTikiNpc" not in js_all and "TIKI_NPC_IDS" not in js_all:
            errs.append("script missing G2 roster filter (isTikiNpc / TIKI_NPC_IDS)")

        # Entry must still contain load log (S1 smoke greps main.js loaded)
        main_js = Path("behavior_packs/tikimod_bp/scripts/main.js")
        if main_js.is_file():
            main_text = main_js.read_text(encoding="utf-8", errors="ignore")
            if "main.js loaded" not in main_text:
                errs.append("main.js missing load log marker 'main.js loaded'")

        # All NPC entities: look_at_player + role AI accents + no combat comps
        ent_dir = Path("behavior_packs/tikimod_bp/entities")
        entity_files = sorted(ent_dir.glob("tiki_*.json")) if ent_dir.is_dir() else []
        if len(entity_files) < 10:
            errs.append(f"expected ≥10 tiki_*.json entities (NPCs + miner + boss), found {len(entity_files)}")
        for ep in entity_files:
            entity = ep.read_text(encoding="utf-8")
            if "minecraft:behavior.look_at_player" not in entity:
                errs.append(f"{ep.name} missing R3 curious_gaze look_at_player")
            if "look_distance" not in entity:
                errs.append(f"{ep.name} look_at_player missing look_distance")
            stem = ep.stem
            is_hunter = stem in ("tiki_warrior", "tiki_guard", "tiki_boss")
            if not is_hunter:
                if "minecraft:behavior.panic" not in entity:
                    errs.append(f"{ep.name} missing panic behavior")
                if "minecraft:behavior.avoid_mob_type" not in entity:
                    errs.append(f"{ep.name} missing avoid_mob_type")
            if "minecraft:home" not in entity:
                errs.append(f"{ep.name} missing home restriction")
            # Neutral roster: all may melee-retaliate via hurt_by_target.
            # Only hunters proactively target monsters (never players).
            if "minecraft:behavior.follow_owner" in entity:
                errs.append(f"{ep.name} banned follow_owner component")
            if "minecraft:behavior.hurt_by_target" not in entity:
                errs.append(f"{ep.name} missing hurt_by_target (neutral self-defense)")
            if "minecraft:behavior.melee_attack" not in entity:
                errs.append(f"{ep.name} missing melee_attack (neutral retaliate)")
            # Hunters: monster scan OK. Civilians must NOT hunt unprovoked.
            if is_hunter:
                if "minecraft:behavior.nearest_attackable_target" not in entity:
                    errs.append(f"{ep.name} hunter missing nearest_attackable_target")
            else:
                if "minecraft:behavior.nearest_attackable_target" in entity:
                    errs.append(
                        f"{ep.name} civilian must not have nearest_attackable_target "
                        "(neutral: only fight if attacked)"
                    )
            # No entity should list player as a hunt family in nearest_attackable
            if (
                "nearest_attackable_target" in entity
                and '"value": "player"' in entity
                and "nearest_attackable" in entity
            ):
                # crude: if player appears near nearest_attackable block
                idx = entity.find("nearest_attackable_target")
                chunk = entity[idx : idx + 800]
                if '"value": "player"' in chunk or '"value":"player"' in chunk:
                    errs.append(f"{ep.name} must not hunt players unprovoked")
        if entity_files:
            print(f"R3 curious_gaze + role AI BP OK on {len(entity_files)} entities")
        for ep in entity_files:
            if ep.stem == "tiki_boss":
                continue
            et = ep.read_text(encoding="utf-8")
            # breedable hard-crashes Bedrock 1.26 pack load (BDS + mcpelauncher) —
            # do NOT require minecraft:breedable / behavior.breed until redesigned.
            if "minecraft:breedable" in et or "minecraft:behavior.breed" in et:
                errs.append(
                    f"{ep.name} has breedable/breed (banned: causes native crash on 1.26)"
                )
            if "tiki_baby" not in et:
                errs.append(f"{ep.name} missing tiki_baby component group")
        if "expandVillage" not in js_all and "digMineTunnel" not in js_all:
            errs.append("jobs missing village expand / mine tunnel builders")
        if "runGatherer" not in js_all and "runHost" not in js_all:
            errs.append("jobs missing per-class role runners")
        if "tikimod:act" not in js_all:
            errs.append("jobs missing act property for animations")
        boss_bp = Path("behavior_packs/tikimod_bp/entities/tiki_boss.json")
        if boss_bp.is_file():
            bt = boss_bp.read_text(encoding="utf-8")
            if "minecraft:economy_trade_table" in bt:
                errs.append("tiki_boss must not be a trader (iron-golem style)")
            if "minecraft:behavior.melee_attack" not in bt:
                errs.append("tiki_boss missing melee_attack")
            if "height" not in bt:
                errs.append("tiki_boss missing collision height")
            else:
                # accept large boss (≥2.5 golem)
                pass
            if "geometry.tiki_boss" not in Path("resource_packs/tikimod_rp/entity/tiki_boss.entity.json").read_text(encoding="utf-8"):
                errs.append("tiki_boss client entity missing geometry.tiki_boss")

        # Working items: fruit food, mask wearable, idol use, tools
        fruit = Path("behavior_packs/tikimod_bp/items/canopy_fruit.json")
        if fruit.is_file():
            ft = fruit.read_text(encoding="utf-8")
            if "minecraft:food" not in ft:
                errs.append("canopy_fruit missing minecraft:food")
        mask = Path("behavior_packs/tikimod_bp/items/tiki_mask.json")
        if mask.is_file():
            mt = mask.read_text(encoding="utf-8")
            if "minecraft:wearable" not in mt:
                errs.append("tiki_mask missing minecraft:wearable")
        idol = Path("behavior_packs/tikimod_bp/items/grove_idol.json")
        if idol.is_file():
            it = idol.read_text(encoding="utf-8")
            if "minecraft:cooldown" not in it:
                errs.append("grove_idol missing minecraft:cooldown")
        spear = Path("behavior_packs/tikimod_bp/items/grove_spear.json")
        if spear.is_file():
            st = spear.read_text(encoding="utf-8")
            if "minecraft:damage" not in st:
                errs.append("grove_spear missing minecraft:damage")
            if "minecraft:hand_equipped" not in st:
                errs.append("grove_spear missing hand_equipped")
        satchel = Path("behavior_packs/tikimod_bp/items/canopy_satchel.json")
        if satchel.is_file():
            sat = satchel.read_text(encoding="utf-8")
            if "slot.armor.chest" not in sat:
                errs.append("canopy_satchel missing chest wearable slot")

        # v0.6 animations wired on client entities
        for stem in NPC_STEMS:
            ep = Path(f"resource_packs/tikimod_rp/entity/{stem}.entity.json")
            if not ep.is_file():
                continue
            et = ep.read_text(encoding="utf-8")
            if "controller.animation.tiki_body.move" not in et:
                errs.append(f"{stem}.entity.json missing walk/idle animation controller")
            if '"animate"' not in et:
                errs.append(f"{stem}.entity.json missing scripts.animate")

        # Attachable identifiers match item IDs
        for attach_id, path in (
            ("tikimod:tiki_mask", "resource_packs/tikimod_rp/attachables/tiki_mask.json"),
            ("tikimod:grove_spear", "resource_packs/tikimod_rp/attachables/grove_spear.json"),
            ("tikimod:canopy_satchel", "resource_packs/tikimod_rp/attachables/canopy_satchel.json"),
            ("tikimod:vine_whip", "resource_packs/tikimod_rp/attachables/vine_whip.json"),
            ("tikimod:bark_greaves", "resource_packs/tikimod_rp/attachables/bark_greaves.json"),
            ("tikimod:root_sandals", "resource_packs/tikimod_rp/attachables/root_sandals.json"),
        ):
            ap = Path(path)
            if ap.is_file() and attach_id not in ap.read_text(encoding="utf-8"):
                errs.append(f"{path} missing identifier {attach_id}")

        # Geo id freeze (G1)
        geo_path = Path("resource_packs/tikimod_rp/models/entity/tiki_body.geo.json")
        if geo_path.is_file():
            geo_txt = geo_path.read_text(encoding="utf-8")
            if "geometry.tiki_body" not in geo_txt:
                errs.append("entity geo missing identifier geometry.tiki_body")
            if '"texture_width": 64' not in geo_txt and '"texture_width":64' not in geo_txt:
                errs.append("entity geo texture_width not 64")
            for bone in ("leftArm", "rightArm", "leftLeg", "rightLeg", "head", "body"):
                if f'"name": "{bone}"' not in geo_txt and f'"name":"{bone}"' not in geo_txt:
                    errs.append(f"entity geo missing Blockbench-style bone {bone}")

        # Torch not full_block
        torch_bp = Path("behavior_packs/tikimod_bp/blocks/tiki_torch.json")
        if torch_bp.is_file():
            ttxt = torch_bp.read_text(encoding="utf-8")
            if "minecraft:geometry.full_block" in ttxt:
                errs.append("tiki_torch still uses full_block geometry")
            if "geometry.tiki_torch" not in ttxt:
                errs.append("tiki_torch missing geometry.tiki_torch")

        # Type packages are optional editor aids; the pack checks above do not import them.
        for pkg in ("@minecraft/server", "@minecraft/server-ui"):
            if not (Path("node_modules") / pkg).exists():
                print(f"WARN optional node_modules/{pkg} not installed (npm install for editor types)")
            else:
                print(f"npm OK {pkg}")

        print("---")
        if errs:
            print("VALIDATE FAIL")
            for e in errs:
                print(" ", e)
            return 1
        print("VALIDATE PASS")
        return 0
    finally:
        import os

        os.chdir(os_cwd)


if __name__ == "__main__":
    sys.exit(main())
