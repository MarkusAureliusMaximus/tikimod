# TikiMod v0.7 — Village · Advanced AI · Blockbench-style body

**For family playtest tonight.** Freeze `v0.7`.

## What is “Blockbench-style”?

[Blockbench](https://www.blockbench.net) is the free app used to model Minecraft mobs (cubes on bones).  
Our body model now uses the same bone names and joint pivots Blockbench expects:

`root → waist → body → head / leftArm / rightArm`  
`root → leftLeg / rightLeg`

So later you can open `resource_packs/tikimod_rp/models/entity/tiki_body.geo.json` in Blockbench and edit with a mouse.

Generator: `python3 tools/generate_blockbench_geo.py`

## Grove village

| How | Detail |
|-----|--------|
| Item | `tikimod:grove_blueprint` (glint paper map) |
| Craft | 8 paper ring + grove idol center |
| Trade | Chief sells blueprint for 12 emeralds |
| Use | Hold blueprint → **use on a block** on open flat ground |
| Result | ~17×17 plaza: path, fence, 4 huts, campfire, tiki torches, totem, barrels |
| Bonus | Spawns host, guard, villager, gatherer after a short delay |
| Cooldown | 60s per player |

Script: `scripts/reactions/grove_village.js`

## Advanced AI

| Role | Behavior |
|------|----------|
| **Warrior / Guard** | Hunt **monsters** (melee), open doors, home leash, trade |
| **Host / Chief / Shaman** | Flee monsters, open doors, trade, home leash |
| **Villager / Gatherer / Scout** | Flee monsters, **pick up items**, open doors, inventory, trade |
| **All** | Look at player & other tiki, stroll, dusk home tug, role greetings |

## Validate / smoke

```bash
npm run validate          # PASS expected
./tools/bds-smoke.sh      # S1 script load v0.7
./tools/pack-mcaddon.sh
```

## Quick test (after full Minecraft restart)

```
/give @s tikimod:grove_blueprint
# stand on flat grass, use on ground
/summon tikimod:tiki_warrior
# spawn a zombie nearby — warrior should engage
/time set night
# NPCs tug home if they wandered far
```

## Soft residuals

- Village is **script-built** (not a binary `.mcstructure` worldgen feature yet).  
- Hut roofs are slabs (simple).  
- Defender AI targets monster families only — not players.  
- Attachable / skin beauty still human eyeball residual.
