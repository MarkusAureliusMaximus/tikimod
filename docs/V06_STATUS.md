# TikiMod v0.6 status — Epic pass (attachables · animations · tools)

**Tone:** jungle grove village fantasy — carved living wood. **Not** a real-world culture replica.  
**For:** family build with a young creator — see [LEARN_MODDING.md](./LEARN_MODDING.md).

**Freeze:** `v0.6` · prior [V05_STATUS.md](./V05_STATUS.md)

---

## Ship list

| Feature | Status |
|---------|--------|
| Walk + idle animations on all 8 NPCs | **On disk** |
| Mask attachable (3D on head) | **On disk** |
| Grove spear item + attachable + recipe + warrior trade | **On disk** |
| Canopy satchel (chest armor) + attachable + recipe + gatherer trade | **On disk** |
| Vine whip item + attachable + recipe + scout trade | **On disk** |
| Asset tools (`generate_skins`, `generate_item_icons`, `generate_attachable_geo`) | **On disk** |
| Learning guide | [LEARN_MODDING.md](./LEARN_MODDING.md) |
| `npm run validate` | Target **PASS** |
| BDS S1 script load | Re-smoke after sync |

---

## New content IDs

| ID | Kind |
|----|------|
| `tikimod:grove_spear` | Weapon (6 dmg, durability 220) |
| `tikimod:canopy_satchel` | Chest armor (prot 3) |
| `tikimod:vine_whip` | Weapon (4 dmg, durability 140) |

---

## RP structure (v0.6)

```
animations/tiki_body.animation.json
animation_controllers/tiki_body.animation_controllers.json
attachables/{tiki_mask,grove_spear,canopy_satchel,vine_whip}.json
models/entity/{tiki_mask,grove_spear,canopy_satchel,vine_whip}.geo.json
textures/attachables/*.png
textures/items/{grove_spear,canopy_satchel,vine_whip}.png
```

---

## Generators

```bash
python3 tools/generate_skins.py
python3 tools/generate_item_icons.py
python3 tools/generate_attachable_geo.py
npm run validate
./tools/pack-mcaddon.sh
```

---

## Soft residuals

1. Attachable scale/offset may need in-client tuning (Blockbench polish later).  
2. Animations are Molang procedural (not Blockbench keyframed cinematic).  
3. Client beauty still HUMAN residual on this host.  
4. S2 summon soft residual may persist.
