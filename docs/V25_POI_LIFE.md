# Tiki POI Life System (v2.5+) — Villager-like without vanilla POI

## Goal

Mimic **Bedrock villager life** as closely as Script + BP allow:

| Vanilla villager | Tiki equivalent |
|------------------|-----------------|
| Claim bed | Claim bed POI (1 per adult) |
| Claim workstation | Claim workstation by profession |
| Day schedule (work / meet / wander / sleep) | Time-of-day phase machine |
| Path to POI via navigation | path_marker + follow_mob + path graph hops |
| Prefer dirt paths | `preferred_path` + graph along dirt_path |
| Restock / work at site | Presence checks + job scripts (mine/farm/gather) |
| Social gather | Plaza MEET phase |
| Sleep at night | Path to claimed bed + sleep act |

We **cannot** use engine village POI linking. We simulate it with a registry + claims + schedule.

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│  world time → SCHEDULE PHASE                            │
│  SLEEP | WAKE | WORK | MEET | WORK2 | WANDER | HOME     │
└──────────────────────────┬──────────────────────────────┘
                           ▼
┌─────────────────────────────────────────────────────────┐
│  POI registry (per village, persisted DP)               │
│  beds[]  works[]  waypoints[]                           │
│  claims: entityId → { bedId, workId }                   │
└──────────────────────────┬──────────────────────────────┘
                           ▼
┌─────────────────────────────────────────────────────────┐
│  Goal resolver                                          │
│  phase + role + claims → { x,y,z, kind }                │
│  path graph A* → next hop (waypoint or final POI)       │
└──────────────────────────┬──────────────────────────────┘
                           ▼
┌─────────────────────────────────────────────────────────┐
│  Movement                                               │
│  place path_marker at hop/goal                          │
│  BP follow_mob + fluid assist + walking anim            │
└──────────────────────────┬──────────────────────────────┘
                           ▼
┌─────────────────────────────────────────────────────────┐
│  Job scripts (only in WORK phases, at site)             │
│  miner dig / farmer tend / gatherer fell / deposit walk │
└─────────────────────────────────────────────────────────┘
```

## Schedule (Bedrock day ticks)

| Time (approx) | Phase | Behavior |
|---------------|-------|----------|
| 0–1000 | WAKE | Leave bed → workstation |
| 1000–8000 | WORK | Profession job at workstation |
| 8000–10000 | MEET | Path to plaza (social / bell analog) |
| 10000–11500 | WORK2 | Return to work |
| 11500–12000 | WANDER | Free random_stroll, soft plaza bias |
| 12000–13000 | HOME | Path to claimed bed |
| 13000–23000 | SLEEP | At bed → sleep act; warriors may patrol |

Storm / defense can override (existing logic).

## Workstation map

| Role | Workstation type | Default source |
|------|------------------|----------------|
| miner | mine | mx,my,mz / mine post |
| gatherer | lumber | gx / lumber post |
| farmer | farm | fx,fy,fz |
| storekeeper | store | storehouse |
| baker | bake | kitchen |
| mason | mason | mason yard |
| fisher | fish | dock |
| builder | build | plaza edge / active site |
| scout | scout | trail / wall |
| warrior | defend | wall midpoints |
| host/chief/shaman/guard | plaza | village center |

## Path graph

1. Nodes = all POIs + waypoints every ~8 blocks on dirt paths between major sites  
2. Edges = walkable if dist ≤ 10 and no solid wall between (coarse)  
3. A* on graph → next hop toward goal  
4. Marker placed on hop so BP pathfinds one segment at a time (more reliable than 40-block straight shots)

## Files

- `scripts/reactions/poi_life.js` — registry, schedule, claims, path graph  
- `scripts/reactions/jobs.js` — consumes schedule goals before jobs  
- `tools/poi_path_sim.py` — offline A* + agent schedule simulator  
- Entity BP: follow_mob, preferred_path, doors (already v2.4/2.5)

## Testing

1. Plant capital → POIs register (content log)  
2. Day: NPCs leave beds → work sites  
3. Midday: gather at plaza  
4. Night: return to **claimed** beds  
5. Offline: `python3 tools/poi_path_sim.py`  

## Future

- Bell block as MEET anchor  
- Restock trades when WORK at workstation  
- Baby “play” phase  
- Path repair job for builders along graph edges  
