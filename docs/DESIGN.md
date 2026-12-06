# TikiMod design notes

A short overview of how the v1.4.47 packs are put together. For a file-by-file intro, see [LEARN_MODDING.md](LEARN_MODDING.md).

## Packs and API

The add-on is a behavior pack plus a resource pack, with Script API entry `behavior_packs/tikimod_bp/scripts/main.js`.

| | |
|--|--|
| Pack version | 1.4.47 |
| Minimum engine | 1.26.0 (developed against 1.26.40+) |
| Script module | `@minecraft/server` **2.9.0** (stable, no `-beta` suffix) |
| Experiments | None required. Entities are marked `is_experimental: false`. The scripts avoid pre-release calls such as `Dimension.getWeather`. |

## Founding a grove

Craft or `/give` a **Grove Blueprint** (`tikimod:grove_blueprint`) and use it on a block. The script plants a grove village, walks NPCs onto a waypoint road, and can spawn the Giant Tiki Boss as a defender.

- A **capital** is 81 blocks on a side; an **outpost** is 45.
- Layout is generated in script (stalls, lookout, shrine, orchard, dock, and a segmented wall ring). It is not a vanilla jigsaw structure.

## Village life

- Daily rhythm: wake, work, meet, wander, home, sleep. NPCs travel with a personal path marker and `follow_mob`.
- Jobs include forestry, mining, a fisher who needs water at the dock, a baker, and a mason.
- Each role has its own trade table, greetings, and a small favor system.
- The sidebar objective `tikimod_grove` tracks Wood, Ore, Food, and People.
- Players can leave shrine offerings and fulfill requests on the village board.
- An **incense cone** used near a grove calls rain. Rain already falling when the script loads is not noticed until the next weather change.
- A **reed blowgun** fires **grove darts**.

## Roster

Nine NPC roles: host, chief, warrior, guard, villager, gatherer, shaman, scout, and miner, plus the Giant Tiki Boss.

Items include the tiki mask, grove idol, canopy fruit, grove spear, canopy satchel, vine whip, grove drum, bark greaves, root sandals, tiki torches (stick plus coal or charcoal), and tiki wood.

## Source layout

| Path | Role |
|--|--|
| `behavior_packs/tikimod_bp/scripts/reactions/` | Product Script API code |
| `behavior_packs/tikimod_bp/` | Entities, items, blocks, recipes, trades |
| `resource_packs/tikimod_rp/` | Models, textures, attachables, animations, language strings |
| `tools/` | Packer, validators, offline tests, asset generators |
| `working/` | Blockbench models, art sources, and previews |
| root `*.js` | Mirror copies used by the offline checks; edit the copies under `scripts/reactions/` |

Offline tests (`tools/verify_npc_jobs.py`, `tools/test_advanced_workers.py`, `tools/validate-packs.py`) are not a substitute for playing a world in Minecraft.
