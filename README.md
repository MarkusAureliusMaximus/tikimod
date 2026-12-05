# TikiMod: Minecraft Bedrock Add-On

A Minecraft **Bedrock** add-on (behavior pack + resource pack + Script API) that grows living jungle **grove villages**: carved-wood tiki NPCs who walk a waypoint road, hold jobs, trade, gather resources, raise walls and defend the village with a giant tiki boss. Original carved-wood art direction, not a replica of any real-world culture.

Current version: **1.4.47** · `@minecraft/server` **2.9.0** · minimum engine **1.26.0**.

## Features

- **Grove villages**: a capital and outposts generated from a blueprint, with stalls, a lookout, a shrine, an orchard, a dock and a segmented wall ring.
- **Nine NPC roles** (`tiki_host`, `tiki_chief`, `tiki_warrior`, `tiki_guard`, `tiki_villager`, `tiki_gatherer`, `tiki_shaman`, `tiki_scout`, `tiki_miner`) plus the **Giant Tiki Boss** village defender.
- **Daily life and jobs**: wake/work/meet/wander/home/sleep schedule, path markers, forestry, mining, a fisher who needs water at the dock, a baker and a mason; role-specific trade tables and greeting/favor reactions.
- **Grove economy sidebar** (`tikimod_grove`: Wood, Ore, Food, People).
- **Items**: tiki mask (wearable, 3D attachable), grove idol, canopy fruit, grove spear, canopy satchel, vine whip, reed blowgun + grove darts, grove drum, incense cone (calls rain near a grove), bark greaves, root sandals, grove blueprint, tiki torches.

## Screenshots

These are asset previews from the project's `working/previews` folder, not in-game captures.

NPC skins:

![NPC skin preview](docs/screenshots/npc_skin_preview.png)

Tiki faces:

![Tiki faces](docs/screenshots/tiki_faces_preview.png)

Early concept art for the roster and items (concept image, not in-game):

![Concept roster](docs/screenshots/concept_grove_roster.jpg)

## Install

1. Build the add-on: `bash tools/pack-mcaddon.sh` (writes `tikimod.mcaddon`, gitignored).
2. Double-click the `.mcaddon` (or import both packs under Settings → Global Resources).
3. Create a world (Creative is fastest), turn on both TikiMod packs, and open the world.

See [docs/LOAD_IN_MINECRAFT.md](docs/LOAD_IN_MINECRAFT.md) and [docs/LEARN_MODDING.md](docs/LEARN_MODDING.md) (a step-by-step modding guide for kids and parents).

## Offline checks

```bash
python3 tools/verify_npc_jobs.py        # 51 job/village logic checks
python3 tools/test_advanced_workers.py  # worker wiring checks
npm install && npm run validate         # pack JSON, UUIDs, ID allow-list (needs @minecraft/server types)
```

Offline checks are not a substitute for playing the world in Minecraft.

## Layout

| Path | Role |
|--|--|
| `behavior_packs/tikimod_bp` | Entities, items, blocks, recipes, trades and the Script API code (`scripts/reactions/*`) |
| `resource_packs/tikimod_rp` | Models, textures, attachables, animations, language strings |
| `tools/` | Pack builder, validators, offline tests and asset generators |
| `working/` | Blockbench models, art sources and previews |
| `docs/` | Design notes and per-version status docs (`DEV_HISTORY.md` is the original development README) |
| root `*.js` | Mirror copies of the reaction scripts used by the offline checks |

## Known limits

- Rain already falling when the script loads is not noticed until the next weather change.
- `npm run validate` flags newer item IDs against an older allow-list.

## License

MIT, see [LICENSE](LICENSE). Copyright (c) 2026 Markus Peterson. Minecraft is a trademark of Mojang/Microsoft; this is an unofficial fan add-on.
