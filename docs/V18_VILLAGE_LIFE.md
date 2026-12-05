# V1.8 — Village life pack (all 8 + buildings)

Plant a **new Grove Blueprint capital** (or explore for an outpost) to see the full layout.

## The 8 features

| # | Feature | What you see |
|---|---------|----------------|
| 1 | **Worksite posts** | Fence + sign + torch at lumber (composter) and mine (blast furnace) |
| 2 | **Warehouse shelves** | Storehouse aisles: wood (log marker) · ore (cobble) · food (hay) |
| 3 | **Farmer** | Villagers near the west farm plot tend wheat → food shelf |
| 4 | **Request board** | Sign outside store; script chat: “Need wood / ore / food” when stock is low |
| 5 | **Profession gear** | Miner pick · gatherer canopy satchel · warrior/guard spear (loot + script equip) |
| 6 | **Outpost roads** | Dirt path + torch stubs toward other registered villages |
| 7 | **Quiet night** | No industry chatter after dusk (`msgNear` gated); defense still speaks |
| 8 | **Defense call** | Monsters near town → warriors nudged to wall midpoints + alert chat |

## Economy (unchanged spine)

```
Gatherer → gather chest + wood/food
Miner     → mine chest + ore
Storekeeper → shelves storeWood / storeOre / storeFood
Farmer   → food shelf
Builder  → paths, torches, occasional full house, tier upgrades
```

## Building styles (0–14)

| Style | Building |
|------:|----------|
| 0 | Cabin cabin (gable) |
| 1 | Longhouse |
| 2 | Stilt hut |
| 3 | Pavilion shrine |
| 4 | Market stall |
| 5 | Watchtower |
| 6 | Well |
| 7 | Granary |
| 8 | Blacksmith |
| 9 | Farmhouse |
| 10 | Twin cabin |
| 11 | Chief lodge |
| 12 | Lookout platform |
| 13 | Spirit shrine |
| 14 | Mess hall |

Capitals place **all** styles; outposts a subset. Builders and tier upgrades can add more outside the wall.

## Teleports

- **Only** gatherer tree spirit-climb is a full teleport.
- Micro-nudge ≤1.25 blocks, throttled.
- Dusk rescue only if lost (see `dusk_return_lite`).

## Pack version

- BP/RP **1.3.2**, freeze **v1.8**, Script `@minecraft/server` **2.8.0**
- `min_engine_version` **1.21.70**
