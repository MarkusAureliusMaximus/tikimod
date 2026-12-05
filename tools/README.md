# TikiMod asset tools

Run from the project root:

```bash
cd "."
python3 tools/generate_skins.py            # 64×64 NPC UV skins
python3 tools/generate_item_icons.py       # 16×16 inventory icons
python3 tools/generate_attachable_geo.py   # 3D meshes for equipped items
python3 tools/generate_blockbench_geo.py   # body mesh (Blockbench-style bones)
npm run validate
./tools/pack-mcaddon.sh
```

| Tool | Writes into |
|------|-------------|
| `generate_skins.py` | `resource_packs/tikimod_rp/textures/entity/` |
| `generate_item_icons.py` | `resource_packs/tikimod_rp/textures/items/` |
| `generate_attachable_geo.py` | attachable `.geo.json` meshes |
| `generate_blockbench_geo.py` | `tiki_body.geo.json` (`geometry.tiki_body`) with leftArm/rightArm/… |
| `generate_bbmodels.py` | kid-friendly Blockbench projects in `working/blockbench/` |
| `launch-skin-editor.sh` | zenity menu → open a role skin in Blockbench |
| `validate-packs.py` | (read-only checks) |
| `pack-mcaddon.sh` | `tikimod.mcaddon` |
| `bds-smoke.sh` | BDS development packs + S1 script load |

Teaching notes: [docs/LEARN_MODDING.md](../docs/LEARN_MODDING.md).
