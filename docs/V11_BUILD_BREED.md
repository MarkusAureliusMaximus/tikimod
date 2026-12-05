# TikiMod v1.1 — Builders, tunnels & babies

## Side question answer

**Can NPC AIs build structures?**  
**Yes** (in Bedrock add-ons), with scripts:

| Capability | How we do it |
|------------|----------------|
| Expand the village over time | Villager / Chief / Host place paths, fences, wood, torches in a growing ring |
| Mine tunnels + supports | Miner digs a westbound 2-high tunnel; every 3 blocks places **jungle fence** posts + **log beam** + torch |
| Fill chests | Gatherer/miner deposit items into labeled village chests |

They won’t match vanilla villager pathfinding perfection, but the town **visibly grows** and the mine **gets longer**.

**Babies like villagers?**  
**Yes.** Adult Tikis (not the boss) are **breedable**:

1. Hold **Canopy Fruit** (or apple / sweet berries / glow berries)  
2. Feed **two adults of the same role** (e.g. two villagers)  
3. Hearts → **baby** (smaller scale ~0.55)  
4. Baby grows up after ~1200s (or feed fruit to speed if ageable feed works)

Boss does **not** breed (defender titan).

---

## Test (after full restart)

```
/give @s tikimod:grove_blueprint
/give @s tikimod:canopy_fruit 16
```

1. Plant capital → wait for chat about builders / miners  
2. Watch **west gather chest** & **east mine chest** fill  
3. Follow miner west of mine chest into **timbered tunnel**  
4. Feed two `tiki_villager` canopy fruit → baby  
5. Night → NPCs cluster near beds  

---

## Files
- `scripts/reactions/jobs.js` — expand + tunnel + gather/mine/sleep  
- `entities/tiki_*.json` — `breedable` + `tiki_baby` group (except boss)
