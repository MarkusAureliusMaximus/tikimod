# V2.7 / Pack 1.4.5 — Advanced workers + access clear

Design seal (DESIGNER R13). Full vault spec:
`(internal session notes)`

## Goal map

| User need | Design response |
|-----------|-----------------|
| NPCs operate correctly | Keep POI schedule + jobs; add stuck unblock + access corridors |
| Clear **individual** blocks (mine/gather/farm) | `clearAccessCell` one cell per pulse |
| Place/break to get somewhere | soft clear + dirt_path floor + one support block |
| Grove farm / fish / mine access | Builder `access_farm` / `access_fish` / `access_mine` |
| Advanced miner / builder / gatherer | New `scripts/reactions/advanced_workers.js` |
| Version for import | **1.4.5** · freeze **v2.7** |

## Module

`behavior_packs/tikimod_bp/scripts/reactions/advanced_workers.js`

Exports (contract):

- `isSoftClearId` / `isDiggableId` / protect via existing `isProtectedId` policy  
- `clearAccessCell(dim,x,y,z,role)`  
- `placeAccessFloor` / `ensureHeadroom` / `clearTowardGoal`  
- `runAccessCorridor` · `runMineAccessClear` · `runGathererAccessClear` · `tryStuckUnblock`

Wire from `jobs.js` only (mining phase machine stays in `mining.js`).

## Pace

| Op | Cooldown |
|----|----------|
| Dig cell | 3000 ms (shared DIG_MS) |
| Soft clear | 800 ms |
| Path place | 1200 ms |
| Stuck clear | only if stuck ≥ 35 s |

## Never break

Chests, beds, doors, gates, fences, walls, ladders, rails, furnaces, tiki_torch, tiki_wood, bedrock (y≤-60).

## Ship checklist

1. Land module + wire  
2. Bump BP/RP manifests + `FREEZE_VERSION`  
3. `npm run validate`  
4. Rebuild `tikimod.mcaddon`  
5. Smoke: path to farm/mine appears; dig FX; no wall holes  
