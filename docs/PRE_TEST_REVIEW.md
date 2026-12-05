# Pre-test review (v1.8 / pack 1.3.2)

See also **`docs/V18_VILLAGE_LIFE.md`** for the feature matrix and 15 building styles.

## Economy flow (makes sense)

```
Gatherer ──wood/food──► gather chest + sup.wood/food
Miner ──────ore────────► mine chest  + sup.ore
Farmer ────food───────► food shelf + sup.storeFood
                              │
                    Storekeeper (villager @ storehouse)
                              │
                              ▼
              storeWood / storeOre / storeFood
              shelves: wood aisle | ore aisle | food aisle
                              │
              ┌───────────────┼────────────────┐
              ▼               ▼                ▼
          Builders      Town upgrades     Mine buffer
     (paths + full     (walls tier 1–3)  (wood returned
      custom houses)    prestige builds)  if mine dry)
```

## Teleports (Bedrock Script limits)

| When | Type |
|------|------|
| Gatherer tree climb | Full TP (only intentional “spirit climb”) |
| Micro-nudge | ≤1.25 blocks, ≥12s apart, only if &gt;6 blocks away |
| Dusk rescue | Full TP **only** if &gt;2.5× home range (lost) |
| Defense wall bias | Micro-nudge only (no snap across town) |
| Everything else | **No TP** — BP stroll / combat / home |

## Role summary

| Role | Day | Night |
|------|-----|-------|
| Miner | Mine mouth; slow dig; pickaxe; mine chest | Sleep (bed-directed soft move) |
| Gatherer | Outer trees; satchel; job chests | Sleep |
| Villager @ farm | Farmer → food shelf | Sleep |
| Villager @ store | Storekeeper → shelf aisles | Sleep |
| Villager other | Builder paths / custom houses / upgrades | Sleep |
| Shaman | Idle stroll | **Lights plaza torches** (air only) |
| Scout | Outer dirt_path trails | Sleep |
| Host | Greet + market day when stock high | Sleep |
| Warrior/guard | BP combat + defense wall bias | **Stay awake** + defense call |
| Chief | Idle + BP home | Sleep |
| Boss | Idle on pad | Sleep pose on pad |

## v1.8 checklist (the 8 + buildings)

- [x] Worksite posts (mine + lumber)
- [x] Warehouse shelves (wood / ore / food)
- [x] Farmer + farm plot
- [x] Request board + script needs
- [x] Profession gear (loot tables + script equip)
- [x] Outpost↔village dirt_path roads
- [x] Quiet night (no industry chat after dusk)
- [x] Defense call (warriors to walls)
- [x] 15 custom building styles on capital / outpost / upgrades

## Bedrock compatibility

- `@minecraft/server` 2.8.0, no `runInterval`
- Bedrock block ids (`dirt_path`, `standing_sign`, `grass_block`)
- Safe particles/sounds with fallbacks
- No Java mods / commands
- No `breedable` (babies = script spawn when food is plentiful)

## Still optional later

- Richer attachable cosmetics / profession clothing meshes  
- Expanded host market unlocks from player favors  
- Avoid: full A* pathfinding, Java-style villagers, `breedable`
