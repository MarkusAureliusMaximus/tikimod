# TikiMod: Minecraft Bedrock Add-On

A Minecraft **Bedrock** add-on that grows living jungle **grove villages**: carved-wood tiki NPCs who walk a waypoint road, hold jobs, trade, gather resources, raise walls, and defend the village with a giant tiki boss. The art direction is original carved wood — not a replica of any real-world culture.

Current version: **1.4.47**.

## Features

- **Grove villages**: a capital (81 blocks on a side) and outposts (45) generated from a Grove Blueprint, with stalls, a lookout, a shrine, an orchard, a dock, and a segmented wall ring.
- **Nine NPC roles** (`tiki_host`, `tiki_chief`, `tiki_warrior`, `tiki_guard`, `tiki_villager`, `tiki_gatherer`, `tiki_shaman`, `tiki_scout`, `tiki_miner`) plus the **Giant Tiki Boss** village defender.
- **Daily life and jobs**: wake/work/meet/wander/home/sleep schedule, path markers, forestry, mining, a fisher who needs water at the dock, a baker, and a mason; role-specific trade tables and greeting/favor reactions.
- **Grove economy sidebar** (`tikimod_grove`: Wood, Ore, Food, People), shrine offerings, and village-board requests.
- **Items**: tiki mask (wearable, 3D attachable), grove idol, canopy fruit, grove spear, canopy satchel, vine whip, reed blowgun + grove darts, grove drum, incense cone (calls rain near a grove), bark greaves, root sandals, grove blueprint, and tiki torches.

More detail is in [docs/DESIGN.md](docs/DESIGN.md). [docs/LEARN_MODDING.md](docs/LEARN_MODDING.md) is a step-by-step add-on guide for kids and parents.

## Screenshots

These are asset previews from the project's `working/previews` folder, not in-game captures.

NPC skins:

![NPC skin preview](docs/screenshots/npc_skin_preview.png)

Tiki faces:

![Tiki faces](docs/screenshots/tiki_faces_preview.png)

Early concept art for the roster and items (concept image, not in-game):

![Concept roster](docs/screenshots/concept_grove_roster.jpg)

## Requirements

- **Minecraft Bedrock Edition 1.26.0 or newer** (Windows, consoles, or mobile). The packs were developed against 1.26.40+ and smoke-tested on Bedrock Dedicated Server 1.26.34.3.
- Script API module `@minecraft/server` **2.9.0**, declared as a stable (non-`beta`) dependency in the behavior pack manifest.
- Both packs must be active on the world: **Tiki Mod Behaviors** and **Tiki Mod Resources**.
- **World Experiments:** none required. Entities are marked `is_experimental: false`, and the scripts do not use Beta APIs. If a world refuses to load the behavior pack, turn on **Beta APIs** under Experiments and try again.

## Install the .mcaddon (Windows)

1. Build `tikimod.mcaddon` from source (see below), or use a build you already made. The file is gitignored, so it is not in the repo.
2. On Windows, double-click `tikimod.mcaddon`. Minecraft should open and import both packs. You can also import from inside Minecraft (Settings → Global Resources, or the Import button on a world's Resource Packs / Behavior Packs screens).
3. Create a world (Creative is the fastest test) or edit an existing one.
4. In **Edit World**, activate both packs:
   - Resource Packs → My Packs → **Tiki Mod Resources**
   - Behavior Packs → My Packs → **Tiki Mod Behaviors** (Minecraft may offer to turn on the matching resource pack)
5. Leave Experiments off unless the pack fails to load, as noted above. Save and enter the world.
6. If you are updating a world that already had TikiMod, save and quit, import the new `.mcaddon`, re-activate both packs, and open the world again so it picks up the new scripts.

To found a grove, craft or `/give @s tikimod:grove_blueprint` and use the blueprint on a block.

## Build the .mcaddon from source

Python 3, or `zip`, is enough to pack. Node.js is optional (editor types only).

```bash
bash tools/pack-mcaddon.sh          # writes tikimod.mcaddon (gitignored)
```

## Run the tests

```bash
python3 tools/verify_npc_jobs.py        # 51 job/village logic checks
python3 tools/test_advanced_workers.py  # worker wiring checks
python3 tools/validate-packs.py         # pack JSON, UUIDs, and content IDs
```

`npm install && npm run validate` runs the same pack validator after installing optional `@minecraft/server` types for editors. Offline checks are not a substitute for playing the world in Minecraft.

## Layout

| Path | Role |
|--|--|
| `behavior_packs/tikimod_bp` | Entities, items, blocks, recipes, trades, and the Script API code (`scripts/reactions/*`) |
| `resource_packs/tikimod_rp` | Models, textures, attachables, animations, language strings |
| `tools/` | Pack builder, validators, offline tests, and asset generators |
| `working/` | Blockbench models, art sources, and previews |
| `docs/` | Design notes, the learning guide, and screenshots |
| root `*.js` | Mirror copies of the reaction scripts used by the offline checks |

## Known limits

- Rain already falling when the script loads is not noticed until the next weather change.

## License

MIT, see [LICENSE](LICENSE). Copyright (c) 2026 Markus Peterson.

Minecraft is a trademark of Mojang Studios and Microsoft. TikiMod is an unofficial fan add-on and is not affiliated with, endorsed by, or associated with Mojang or Microsoft.
