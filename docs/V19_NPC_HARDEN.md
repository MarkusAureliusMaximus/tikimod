# V1.9 / pack 1.3.4 — NPC logic harden + extensions

## Hardening (core)

| Feature | Behavior |
|---------|----------|
| **Sticky goals** | Each NPC keeps a goal ~35s (`setGoal` / `atOrSteer`) instead of thrashing |
| **Villager job claims** | 1 farmer · 1 storekeeper · 2 builders (stable roles) |
| **Persistent supplies** | `tikimod:village_supplies` world property (wood/ore/food + store*) |
| **Stuck recovery** | If XZ frozen ~2.5 min → micro-nudge to goal or plaza |
| **Chat budget** | ~1 industry line per village per 15s (defense/force still free) |
| **Presence checks** | No dig/fell/farm/store until near the worksite |
| **Defense smart** | Outside walls → wall bias; **inside** → plaza hold (no wall yank) |
| **Night roles** | Warriors awake · 1 night scout on ring · shaman lights · boss pad rest |
| **Boss pad lock** | Soft pull to `bossX/Z` if off pad |

## Extensions

| Feature | Behavior |
|---------|----------|
| **Courier** | Scout may ferry store wood toward another village on the road |
| **Storm watch** | Rain/thunder → non-combat soft shelter (bed bias) |
| **Tool vanity** | Occasional dig/nick FX + quiet line on mine/fell |
| **Adult job seed** | First adult pulse claims a role (incl. grown babies) |
| **Gift reaction** | Shrine/board gifts wave nearest host/villager/shaman |

## Day / night table

| Role | Day | Night |
|------|-----|-------|
| Miner / gatherer / most | Work | Sleep → beds |
| Villager | Claimed farm/store/build | Sleep |
| Scout | Trails + courier | **One** night watch; others sleep |
| Warrior / guard | Idle + combat | Awake + defense |
| Shaman | Idle | Torches / ceremony |
| Boss | Pad guard | Rest on pad |

## Teleports (unchanged)

- Full TP: gatherer tree climb only  
- Dusk rescue if lost  
- Else micro-nudge ≤1.25 blocks  

## Test tips

- New or existing capital works (supplies load from world prop after first pulse).  
- Watch villagers: same farmer/storekeeper over many minutes.  
- Rain: people peel toward beds.  
- Gift wood at request barrel → nearby NPC waves.
