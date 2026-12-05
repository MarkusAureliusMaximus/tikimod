# V1.7 — Buildings, storehouse, town tiers

## Buildings (no more all-square boxes)

| Style | Description |
|-------|-------------|
| Cabin | Log corners, plank walls, **gable roof** N–S |
| Longhouse | Long hall, center posts, **gable E–W**, bunks |
| Stilt hut | Raised floor, ladder access, **hip roof** |
| Pavilion | Open shrine columns + hip **tiki_wood** roof |
| Market stall | Awning, barrels, counter |

Keep: multi-floor + **gable roof** + ladder stairwell + battlement torches.

## Storehouse

Large vault south-west of plaza:

- Multi-chest + barrel grid + loft storage  
- Loading dock path  
- Village record `sx,sy,sz`  

**Storekeeper** (villager near store):

- Moves virtual + physical goods from **mine** / **gather** stock → **storehouse**  
- Builders spend `storeWood` / `storeOre` for paths and upgrades  

## Upgrade tiers

Driven by **mine shaft depth** + **storehouse stock**:

| Tier | Unlock-ish | Effect |
|------|------------|--------|
| 0 | Start | Wood walls, base town |
| 1 | depth ≥15 or ore ≥15 | Cobble walls, gate frames, extra building |
| 2 | depth ≥30 or ore/wood high | Stone brick walls, plaza stone ring |
| 3 | depth ≥45 or big stock | Tiki battlements, prestige builds |

Costs pull from storehouse stock when upgrading.

## Test tip

Plant a **new** Grove Blueprint capital to see full building variety + storehouse.
