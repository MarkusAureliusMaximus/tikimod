# V28 — NPC depth spec (grove spacing, needs, awareness, oracles)

**Seat:** DESIGNER R1 + R3 hypot patch · product SoT `Minecraft_Tiki_Mod_dev/`  
**Land:** this file only (no JS). ENGINEER implements after CRITIC pass.  
**Supersedes for new plants:** `CAPITAL_SIZE=55` / `OUTPOST_SIZE=33` packing in `grove_village.js`.  
**Does not supersede:** V16 farm-west / mine-east outside walls · door-aisle empty · keep interior aisle · DIG_MS=3000 · mouth `mx+2` · `collectTrunk` xz bound 2 · module cap ≤16 JS.

**Bedrock limits (R2 bound):** pickup legal 2.9.0 · trade-offer mutation **WONTFIX** · DP string 32767 / board trim <30000 · extra `getBlock` 1/dig + vein ≤16. src=`docs/R2_BEDROCK_LIMITS.md`

---

## 0. Why 55 is cramped (measured)

`test_grove_placement` civic + style pads on **55×55 / mid=27**. Axis-gap between AABBs (cells between, not origin delta):

| Pair | Gap | Feel |
|------|----:|------|
| watchtower east 33 vs market west 35 | **1** | north wall jammed |
| market east 39 vs keep west 42 | **2** | no keep-west wrap |
| pavilion south-of-keep vs keep | **1** | pavilion blocks west alley |
| pavilion vs blacksmith | **0** | touching |
| kitchen east 10 vs store west 11 | **0** | civic glued |
| store east 21 vs porch west 22 | **0** | |
| mess east 13 vs chief west 14 | **0** | south wall jammed |
| lookout east 37 vs shrine west 38 | **0** | |
| granary east 20 vs well west 21 | **0** | |

`CAPITAL_SIZE=55` was the V22 41→55 bump. Interior still packs 15 styles + keep + store + kitchen + mason + porch with 0–2 cell seams. Farm/mine hypot **36–39** outside walls is **V16 intentional**, not the cramped-inside problem.

Builder job (`jobs.js` ~5534 / 5551) picks `Math.floor(Math.random() * STYLE_COUNT)` — decorative spam, not need.

---

## 1. Replace 55 — locked numbers

| Knob | Now | **V28** | Notes |
|------|----:|--------:|-------|
| `CAPITAL_SIZE` | 55 | **81** | odd; mid=40; wall local 0..80 |
| `OUTPOST_SIZE` | 33 | **45** | odd; mid=22; wall 0..44 |
| `townHalf` | 27 / 16 | **40 / 22** | `floor(size/2)` |
| Inside walls | `< 26.4` | **`< 39.4`** | `abs < half-0.6` unchanged formula |
| Town fabric Chebyshev | ≤30 | **≤43** | `half+3` |
| Plaza moss | 9×9 r=4 | **9×9 r=4** | do not grow plaza |
| Wall height | 7 / 5 | **7 / 5** | unchanged |
| Gate | 3×3 | **3×3** | unchanged |
| Arterial | 3-wide mid±1 | **3-wide x,z 39–41 capital / 21–23 outpost** | no building AABB on arterial except plaza |
| Inner ring | 2-wide | **2-wide** | cells 2–3 inside wall |
| **Min AABB gap** (axis-overlap pair) | 0–2 | **4** | 2-wide path + 1 buffer/side |
| **Keep west corridor** | 2 (blocked) | **≥6** empty cells in x, keep z-band |
| Farm–wall gap | ~5 | **≥8** | still west of west wall |
| Mine–wall gap | 10 | **≥8** | still east of east gate |
| `forestGatherMinR` | ceil(27×1.45)+8=**48** | ceil(40×1.45)+8=**66** | formula unchanged |
| `scanBeds` r | size/2+6=33 | **46** | formula unchanged |
| `scanBeds` early-out | `>= 16` (A4 lock) | **`>= 24`** | coupled lock — rewrite A4 string in same PR |
| `scanBeds` hard cap | `found > 40` | **`found > 56`** | 18 inner + 4 porch + 4 extras + growth |
| Path `maxEdge` | 14 | **14** | waypoints every 8 still connect |
| Waypoint cap | 28 | **40** | 81 town; `PATH_NET_VERSION = 3` |
| Bed cluster `HUT` | 8 | **8** | unchanged |
| `DEFAULT_ATTACH` | 180 | **180** | `max(180, half+48)=180` still |
| Worldgen min dist | 520 / 240 | **520 / 240** | 81 ≪ 520; do not retune AHEAD |
| `DIG_MS` | 3000 | **3000** | village-shared |
| `STYLE_COUNT` | 29 | **29** | do not add a 30th style this sprint |
| Script modules | ≤16 | **≤16** | mind/board land in `jobs.js` + `poi_life.js` + `grove_village.js` |

### 1.1 Migration (do **not** repeat V22 silent bump)

V22: `if capital && rec.size < CAPITAL_SIZE: rec.size = CAPITAL_SIZE` turned 41-towns into size=55 **without replanting walls**, so `isInsideTownWalls` lied.

When `CAPITAL_SIZE` becomes 81:

```
if rec.kind==capital && rec.size==null: rec.size = 81
if rec.kind==capital && rec.size < 55: rec.size = 55   # 41-era only
# NEVER bump 55 → 81
if rec.kind==outpost && rec.size==null: rec.size = 45
if rec.kind==outpost && rec.size < 33: rec.size = 33
# NEVER bump 33 → 45
```

Persist `rec.size` at **plant** time. New blueprint/worldgen → 81/45. Old 55/33 towns keep planted walls. Jobs attach / gather minR / defense midpoints follow **that rec.size**.

Optional later field `rec.wallSize` — not required if the bump rule above lands.

---

## 2. Capital 81 pad table (ENGINEER call-sites)

Local coords from terrace origin `(ox, oz)`. **AABB** is overlap-oracle rect (porch-inclusive). **Call** is the `place*` origin.

Axis-gap rule: if two AABBs overlap on one axis, the other axis must have **≥4** cells between. Diagonal (both axis-gaps ≥0) allowed. Arterial cells `x∈{39,40,41}` or `z∈{39,40,41}` forbidden except plaza `36..44²`.

| Name | Style / fn | Call (x,z) | AABB x,z,w,d | Occupies |
|------|------------|------------|--------------|----------|
| cabin | 0 | 4, 4 | 4,4,7,6 | 4–10, 4–9 |
| longhouse | 1 | 16, 4 | 16,4,11,6 | 16–26, 4–9 |
| stilt | 2 | 4, 15 | 4,15,6,6 | 4–9, 15–20 |
| farmhouse | 9 | **4, 27** | **4,25,6,7** | porch oz-2 → z 25–31, x 4–9 |
| granary | 7 | 16, 15 | 16,15,6,6 | 16–21, 15–20 |
| well | 6 | 28, 16 | 28,16,4,4 | 28–31, 16–19 |
| watchtower | 5 | 52, 4 | 52,4,4,4 | 52–55, 4–7 |
| market | 4 | 52, 13 | 52,13,5,3 | 52–56, 13–15 |
| **keep** | `placeKeep` | **67, 6** | 67,6,11,11 | 67–77, 6–16 |
| pavilion | 3 | 52, 21 | 52,21,7,7 | 52–58, 21–27 |
| blacksmith | 8 | 67, 21 | 67,21,8,7 | 67–74, 21–27 |
| plaza moss | — | mid-4 | 36,36,9,9 | 36–44, 36–44 |
| kitchen | `placeKitchen` | 4, 49 | 4,49,7,6 | 4–10, 49–54 |
| store | `placeStorehouse` | 16, 49 | 16,49,11,9 | 16–26, 49–57 |
| mess | 14 | 4, 59 | 4,59,10,8 | 4–13, 59–66 |
| chief lodge | 11 | **18, 62** | 18,62,11,9 | 18–28, 62–70 |
| porch beds | `placeBed` ×4 | 4, 72 | 4,72,13,4 | 4–16, 72–75 · **off arterial** |
| lookout | 12 | 33, 62 | 33,62,6,6 | 33–38, 62–67 |
| spirit shrine | 13 | 45, 62 | 45,62,7,7 | 45–51, 62–68 |
| twin cabin | 10 | 50, 50 | 50,50,11,5 | 50–60, 50–54 |
| mason | `placeMasonYard` | 70, 50 | 70,50,6,5 | 70–75, 50–54 |

**Keep west corridor:** x **61–66** in z **6–16** empty (market ends x=56, keep starts 67 → 10 cells). East alley still `alleyX=ox+size-2` (79). Keep pad is **(67, 6) 11×11**, not `(size-13, 4)`.

**Supersede A4/placement lock:** chief lodge is **`[18, 62, 11]`**, not `[14, 44, 11]`. `test_grove_placement` must drop the 55-mid civic list (`mid, size = 27, 55`) and the `[14, 44, 11]` string.

**Builder reserve plots** (empty at plant; need-queue may fill; 10×8 / 8×6):

| Plot | AABB | Use |
|------|------|-----|
| P1 | 16,26,10,8 | extra housing |
| P3 | 58,32,8,6 | extra housing / smith overflow |

### 2.1 Capital annexes (outside walls — V16)

| Site | Call | AABB / notes | Plaza-rel hypot |
|------|------|----------------|-----------------|
| farm 7×7 | `ox-16, oz+mid-4` | local x=**-16..-10**, z=36..42; wall-gap **9** | job `(ox-13, oz+38)` → **(-53,-2) hypot 53.0** |
| orchard 9×7 | **`ox-25, oz+mid-11`** | x=**-25..-17**, z=**29..35**; corner-adjacent farm (axis-gaps 0/0, diagonal-legal) | **max** hypot **65.92 < minR 66** (R1 `ox-29` far corner 69.26 **over** minR — **do not use**) |
| lumber post | `ox-4, oz+mid` | in farm–wall gap |  |
| dock 5×4 | `ox-16, oz+mid+10` | x=-16, z=50 |  |
| grotto 6×6 | `ox-10, oz-8` | NW outside |  |
| mine camp | `ox+size+14, oz+mid` | local **95**, wall-gap **14** | chest hypot **55**; mouth `mx+2` hypot **57** |
| extras 8×8 | gate radials `size+1` | `(mid+4,82)`, `(mid-12,82)`, `(82,mid-12)`, `(82,mid+4)` | Chebyshev 42–45 **< scan r 46** |

Gather chest stays inside west of plaza (`ox+mid-8, oz+mid`).

**G1 coupling:** **every** orchard AABB cell hypot from plaza **must be < `forestGatherMinR`** (max, not nearest). `ox-29` nearest=61 **fails** this (28 cells ≥66, max 69.26). If size/minR changes, re-solve the rect, do not keep a stale call. Also skip orchard AABB in `findNearbyTree` (belt).

### 2.2 Outpost 45 pad table

| Name | Call (x,z) | AABB w×d | Occupies |
|------|------------|----------|----------|
| cabin | 3, 3 | 7×6 | 3–9, 3–8 |
| watch | 15, 3 | 4×4 | 15–18, 3–6 |
| longhouse | 24, 3 | 11×6 | 24–34, 3–8 |
| shrine | 3, 13 | 7×7 | 3–9, 13–19 |
| smith | 24, 13 | 8×7 | 24–31, 13–19 |
| store | **3, 25** | 11×9 | 3–13, 25–33 — **not** `(ox+3, oz+18)` |
| lookout | 24, 26 | 6×6 | 24–29, 26–31 |
| offering | 16, 34 | 5×5 | 16–20, 34–38 |

Farm `ox-10, oz+mid-3`. Mine `ox+size+12, oz+mid`. Orchard **`ox-15, oz+mid-15`** (AABB −15..−7, z=7..13; max hypot **39.92 < minR 40**; z-gap to farm **5**). R1 `ox-22` max 44.41 **over** minR — **do not use**. South porch: same `i<11` skip mid±1; `lx=1+i*3` still fits size 45 (`lx≤31 < 43`).

**Supersede:** `placeStorehouse(dim, ox + 3, oy, oz + 18)` string lock → **`oz + 25`**.

### 2.3 District map (capital 81, north = −Z)

```
local z=0 wall
  NW housing          | arterial x=40 | NE keep
  cabin  longhouse    |               | watch  [corridor 61-66] KEEP
  stilt  granary well |               | market
  farmhouse           |               | pavilion     smith
                      |               |
  ======= E-W arterial z=40 · plaza 36-44 =======
                      | PLAZA/bell    |
  kitchen store       |               | twin   mason
  mess    chief lookout shrine        |
  porch (SW, off arterial)            |
local z=80 wall

WEST annex: orchard | farm | lumber | wall | … | wall | mine
```

---

## 3. Building-need rules (builders stop spamming)

`runBuilder` must **not** roll `random * STYLE_COUNT` while any need below is open. Random 15–28 extras only when queue empty **and** a reserve plot / extra radial has 4-cell gap.

### 3.1 Village board (persist `tikimod:village_board` JSON on world, keyed `x,z`)

| Need id | Trigger | Build | Style / fn |
|---------|---------|-------|------------|
| `beds` | `n_beds < roster_alive + 2` | housing on P1/P3 or extra radial | 0 cabin / 1 longhouse / 10 twin / 26 guest |
| `store` | no store POI | storehouse | `placeStorehouse` |
| `kitchen` | no bake POI **or** (`storeFood < 8` and no kitchen) | kitchen | `placeKitchen` |
| `farm` | no farm POI or `storeFood < 4` | west farm | `placeFarmPlot` (never inside walls) |
| `mine` | no mine camp / mouth | east camp | `ensureMineCamp` |
| `smith` | `storeOre ≥ 10` and no smith pad | blacksmith | style 8 |
| `mason` | wall damage **or** tier≥1 and no mason | mason yard | `placeMasonYard` |
| `granary` | `storeFood ≥ 16` and no granary | granary | style 7 |
| `watch` | defense-call in last 3d and no watchtower | watchtower | style 5 |
| `extra` | all above false and extras < 4 | radial 8×8 | style 15–28 |

Priority = table order. One build per builder pulse. Cost still `storeWood ≥ 6` (keep). Skip if `findClearBuildSite` cannot satisfy **§1 min gap + arterial ban + keep corridor**.

### 3.2 `findClearBuildSite` contract

Reject cell if:

1. AABB overlaps any planted pad (table + extras + P-plots already filled).  
2. Axis-gap to nearest pad `< 4`.  
3. Any cell on arterial (except plaza).  
4. Inside keep AABB or keep-west corridor band.  
5. `isTownFabricColumn` / wall / bed / door / chest / `tikimod:tiki_wood`.  
6. Farm/mine/orchard only in their annex bands (west / east).  

---

## 4. Awareness layers (Bedrock-legal design)

Do **not** add a 17th script. No vanilla villager POI packets (V25 already says we simulate). Wood golems **are** the golems — do not spawn iron golems.

| L | Name | Vanilla analog | Tiki now | V28 |
|---|------|----------------|----------|-----|
| 0 | Body | path / open door | path_marker + climb SNAP + stuck unblock | keep |
| 1 | Clock | schedule | V25 WAKE/WORK/MEET/WORK2/WANDER/HOME/SLEEP | keep ticks |
| 2 | Claim | bed + jobsite POI | 1 bed + 1 work / adult | keep farthest-from-plaza |
| 3 | Presence | work at station | no dig/fell until near site | keep |
| 4 | Quota | restock | supplies wood/ore/food | **carry≥8 → deposit before next fell/dig** |
| 5 | Board | gossip / wants | request sign + chief chat | **shared need queue §3; MEET host reads board** |
| 6 | Memory | job site memory | none | **`tikimod:npc_mind` DP** lastTree / lastShaftY / lastGalleryDir / lastDepositMs |
| 7 | Social | gossip | plaza MEET | announce board 1 line / 15s (V19 budget) — **not** fake chatter |
| 8 | Threat | panic / raid | defense call, wall/plaza | keep; stamp `board.threat` |
| 9 | Weather | go indoor | storm bed bias | keep |
| 10 | Dusk | sleep | dusk return + sleep act | keep |
| 11 | Haul | restock chests | storekeeper shelves | keep; miners haul ingots to **surface chest** |
| 12 | Pickup | `minecraft:behavior.pickup` | `tryPickupNearby` despawn, no `addItem` | **legal 2.9.0:** `addItem` on gatherer/miner/villager/scout after fell/ore; cap 4; **not** G1/M1 proof (setblock spawns no items) |
| 13 | Raid / golem | iron golem / raids | warriors + keep | keep; no iron golem; **no** `minecraft:dweller` (can_migrate steals) |
| 14 | Trade restock | villager restock | economy_trade_table, no resupply | **WONTFIX** Script 2.9.0 — zero Merchant/offer API; do not add dweller/work to fake restock |

### 4.1 `tikimod:npc_mind` (per entity DP, small JSON)

```
{ lastTree:{x,y,z,logId}|null, lastShaftY:n, lastGalleryDir:0-3,
  carry:{wood:0,ore:0,food:0}, boardTask:null|"beds"|"wood"|...,
  lastDepositMs:0, panicUntil:0 }
```

DP string cap **32767** (R2). `tikimod:npc_mind` is **per-entity**, not a world map of 16×48 NPCs. `tikimod:village_board` is world JSON keyed like `mine_state`; if stringify > **30000**, drop oldest completed orders. Do not store voxels/templates in DP. Gossip = two numbers on the entity (`pos`/`neg`), not a transcript.

### 4.2 Gatherer awareness (any tree, not orchard)

- `isLog` already matches `_log` / `_wood` / `stem` (not `stripped_bamboo`, not `tikimod:`).  
- **Tighten:** `pumpkin_stem` / `melon_stem` must be **false** (R1 G1-neg). Nether `stem` optional, not G1.  
- `findNearbyTree` has **no biome/species gate**. Keep it that way.  
- `collectTrunk` `|dx|≤2, |dz|≤2` **stays** (2×2 jungle/dark oak; do not walk into neighbor trees).  
- **`inOrchardAABB(v, x, z)`** (forestry.js, **§6 lock**): true if `(x,z)` is inside the planted orchard rect (`orchardX/Z` ± footprint 9×7, or rec fields). `findNearbyTree` **must call it and continue** before returning a log — even when hypot ≥ `forestGatherMinR`. Plant rect still max-hypot < minR (§2.1); the helper is the belt when minR/size drift.  
- `forestFellCount` cap 6 (10 if board wood) then orchard tend — cap must **not** be the only path when a wild tree exists this pulse (`runGatherer` searches wild **first**).  
- Prefer a tree whose `(x,z) ≠ lastTree` when two candidates exist.  
- After fell: `addItem` log (L12) then replant matching sapling (`LOG_TO_SAPLING`); deposit if `carry.wood ≥ 8`.  
- Overworld species that **must** fell: oak, birch, spruce, jungle, acacia, dark_oak, mangrove, cherry, pale_oak.

### 4.3 Miner awareness

Phase machine stays in `mining.js`. Memory: continue `lastGalleryDir` until `BRANCH_MAX`. Ore increment is **not** a chat line — see M1. Haul still surface chest. `y ≤ -60` never.

### 4.4 Builder awareness

Need id from board → walk to site → `placeGroundedBuilding` / civic fn → fingerprint must match B1. No random style while queue non-empty.

---

## 5. Oracle shapes (offline · no live client)

Wire into **`Minecraft_Tiki_Mod_dev/tools/verify_npc_jobs.py`** (product SoT). Harness root `tIKIMOD/tools/verify_npc_jobs.py` `ROOT=parents[1]` → missing `behavior_packs/` — **do not silently retarget I-test**; LEAD owns harness. Live G1/M1/B1/L1 = **DEFER** (agents cannot plant). PASS = offline functions below all empty-err. Do not invent live PASS.

Voxel helper: `dict[(x,y,z)] -> block_id` — no numpy.

### 5.1 G1 — gatherer fells non-jungle wild trees

```
def test_G1_gatherer() -> list[str]:
```

**G1-S static (forestry.js source):**

- `LOG_TO_SAPLING` keys include  
  `oak_log, birch_log, spruce_log, jungle_log, acacia_log, dark_oak_log, mangrove_log, cherry_log, pale_oak_log`.  
- `findNearbyTree` chunk has **no** `jungle`-only biome/id filter.  
- `collectTrunk` still contains `Math.abs(cx - ox) > 2` (keep 2×2 bound).  
- `fellTreeImmediate` chunk has no `teleport`.  
- `isLog("minecraft:pumpkin_stem")` and `melon_stem` are **false** (substring `stem` is too wide).  
- `function inOrchardAABB` (or `export function inOrchardAABB`) present.  
- `findNearbyTree` body contains `inOrchardAABB` (call before `return { x, y: by, z`).

**G1-G grid:** FakeDim:

1. Capital plaza (0,0), `minR = 66`.  
2. Column `oak_log` ×6 + leaves at r=`minR+3` (wild oak).  
3. Column `birch_log` ×6 + leaves at a second angle, same r.  
4. Orchard AABB **§2.1** (`ox-25..-17`, z `29..35` on an 81 local grid, plaza 40,40) filled with `jungle_sapling` + one grown `jungle_log`.  
5. Wall ring logs at r=40.  
6. Assert `isLog` true for oak/birch/spruce/acacia/dark_oak/mangrove/cherry/pale_oak columns.  
7. Assert sapling **false**.  
8. Assert `findNearbyTree` returns wild oak **or** birch, never orchard, never wall, never tiki_wood.  
9. Repeat with **only** spruce (no oak) → returns spruce.  
10. `collectTrunk` on 2×2 jungle at origin returns ≤ cells with `|dx|≤2,|dz|≤2`; a third tree at dx=5 is **not** in the list.  
11. **Belt probe (hypot ≥ minR inside orchard AABB):** extra skip-rect covering local (−29,34) 9×7 (the dead `ox-29` pad) with one grown `jungle_log` at (−29, 34) — hypot **69.26 ≥ 66**. Assert `inOrchardAABB` true for that cell and `findNearbyTree` does **not** return it. Wild oak at r=`minR+3` still found. This is the assert minR-alone cannot satisfy.

PASS if G1-S ∧ G1-G. Live fell DEFER.

### 5.2 M1 — miner tunnels + ore increment

```
def test_M1_mine_grid() -> list[str]:
```

**M1-S static (mining.js):** `DIG_MS`, `HALL_FLOOR_Y = 0`, `HALL_LEN = 30`, `HALL_W = 5`, `MIN_MINE_Y = -54`, `LEVEL_SPACING = 15`, `mineShaftMouth` uses `mx+2`, haul writes surface chest. **`sup.ore +=` / `pickLoot` alone = FAIL.** Dig path must `getId`/`getBlock` the cell **before** air and increment ore only if that `typeId` contains `_ore` (iron_ore, deepslate_*_ore, …). M1-S fails if `sup.ore` appears with no `_ore` typeId check on the same dig function.

**M1-G voxel** (port the **geometry**, not the whole JS VM):

- Fill stone box x=0..24, z=0..24, y=-54..64. Sprinkle `iron_ore` at y=0, x=8..18, z=8..12.  
- Mouth ladder at (10,64,10).  
- Apply `N` shaft slices: 2×2 air + ladder on (10,y,10), y from 63 down.  
- At y=0 apply one hall slice: 5-wide × 5-high × step along +X; furnace/chest **not** in aisle z=mid.  
- Apply one **3×3** gallery slice along +X at y=0, length `BRANCH_MAX`.  
- Break any `iron_ore` in carved cells → `ore_broken += 1`; `sup.ore += 1`.  
- Haul step: if `sup.ingots>0`, chest at campAnchor `+= 1`.

**Assert:**

1. Shaft column: ≥ `2×2×depth` air cells with ladder on origin column.  
2. Gallery at y=0: for each of 3×3 in the main run, block is air (or ore-replaced-air).  
3. `ore_broken ≥ 1` **and** `sup.ore ≥ 1` (string increment without voxel break = **FAIL**).  
4. After haul, `chest[(mx,my,mz)] ≥ 1` **or** documented skip if haul not in the N-step budget — then assert haul function writes chest in source (M1-S) **and** voxel haul path exists as a callable.  
5. No set at `y ≤ -60`.

PASS if M1-S ∧ M1-G. Chat-only “miners cut a gallery” is **not** M1.

### 5.3 B1 — builder buildings match templates

```
def test_B1_templates() -> list[str]:
```

**B1-S:** `STYLE_COUNT = 29`; `placeVariedBuilding` wraps `% STYLE_COUNT`; door-aisle forbidden strings stay absent (existing list).

**B1-F fingerprints** (must-cells relative to call origin; air-forbid at door aisle). Housing styles need a bed; smith needs furnace on **back wall**.

| Style | w×d | Must (dx,dy,dz, id substring) | Forbid |
|------:|-----|-------------------------------|--------|
| 0 cabin | 7×6 | (1,1,d-3, `bed`) or `placeBed`; (`floor(w/2)`,1,0, `door`) | (doorX,1,1) solid furniture |
| 1 longhouse | 11×6 | four `placeBed`; door at (5,1,0); furnace/campfire **not** at (5,1,1) | aisle (5,1,1) furniture |
| 2 stilt | 6×6 | bed at y+4; ladder at (2,*,0) | bed at (1,6,1) hatch |
| 8 smith | 8×7 | `blast_furnace` or `furnace` at z2-1; `anvil` | `ox+3, oy+1, oz+1` furnace |
| 11 chief | 11×9 | double/triple `doorSouth`; `placeBed` ×2 | — |
| 14 mess | 10×8 | tables at oz+3 and oz+5 (not oz+2) | `'ox + 2, oy + 1, oz + 2, ox + 7'` fence |
| kitchen fn | 7×6 | smoker/furnace at z2-1 | aisle (3,1,1) |
| keep fn | 11×11 | doors (4,1,0)+(5,1,0); beds (1,1,7)+(7,1,7); aisle (4,1,1) air | path through (4/5, 1) |

Oracle may **static-match** the `set(`/`placeBed(` source lines (same technique as current door-aisle test) **plus** a 1-building voxel for cabin+smith as smoke. Full 29-function Python port is **not** required this sprint.

**B1-N need:** `jobs.js` `runBuilder` contains a need-queue symbol (`needBeds` / `village_board` / `nextNeededStyle`) and **does not** `random * STYLE_COUNT` on the first house path while needs exist. Static: if both random calls remain and no need-queue identifier, **FAIL**.

### 5.4 L1 — grove spacing not cramped

```
def test_L1_spacing() -> list[str]:
```

1. Parse `export const CAPITAL_SIZE = 81` and `OUTPOST_SIZE = 45`. Fail if still 55/33.  
2. Parse capital `const buildings = [ ... ]` + civic pads from this table (keep, store, kitchen, mason, porch). Use style w×d map already in `test_grove_placement` (extend farmhouse AABB to porch-inclusive **6×7 origin z-2**).  
3. Fail AABB overlap. Fail axis-gap `< 4` for axis-overlapping pairs.  
4. Fail if any non-plaza pad occupies arterial 39–41.  
5. Fail if keep AABB ≠ `(67, 6, 11, 11)` (or documented equivalent `size-14, 6`).  
6. Fail if any pad intersects keep-west band x=61–66, z=6–16.  
7. Fail if `placeFarmPlot(dim, ox - 16` missing (not `ox - 12`).  
8. Fail if `ensureMineCamp` / `mx = ox + size + 14` missing (not `+ 10`).  
9. Fail if capital orchard call is not `ox - 25` **and** `oz + mid - 11`. Fail if **any** orchard cell hypot from plaza ≥ `forestGatherMinR` (66 at size 81). **Do not** lock `ox - 29`.  
10. Outpost: store at `oz + 25`; orchard `ox - 15` and `oz + mid - 15`; pads in §2.2; size 45 wall fit (`x+w ≤ 44`); orchard max hypot < 40.  
11. **Remove** asserts: `[14, 44, 11]`, `mid, size = 27, 55`, `ox + 3, oy, oz + 18`, `ox - 29`, `ox - 22`.

Sim 55-grid in `poi_path_sim.py` stays **blocked** this sprint (LEAD). Do not expand that sim to 81 until a later round. L1 is **source-parse + AABB**, not live plant.

---

## 6. Coupled locks (same ENGINEER PR as layout)

| Old lock | V28 |
|----------|-----|
| `test_grove_placement` `mid, size = 27, 55` | `40, 81` + table §2 |
| chief `[14, 44, 11]` | `[18, 62, 11]` |
| outpost store `(ox+3, oz+18)` | `(ox+3, oz+25)` |
| keep `(size-13, 4)` | `(67, 6)` i.e. `size-14, 6` |
| A4 `beds.length >= 16` | `>= 24` |
| A4 `found > 40` | `found > 56` |
| `PATH_NET_VERSION = 2` | **3** (rebuild spines for 40-cap) |
| waypoint `slice(0, 28)` | `slice(0, 40)` |
| size migrate `< CAPITAL_SIZE` bump | §1.1 (no 55→81) |
| builder `random * STYLE_COUNT` first | need-queue §3 |
| orchard `ox-29` / `ox-22` | capital **`ox-25, oz+mid-11`** · outpost **`ox-15, oz+mid-15`**. L1 **must not** require `ox - 29`. |
| orchard skip (none on disk) | **`inOrchardAABB`** in `forestry.js`; `findNearbyTree` calls it before every log return. G1-S fails if the identifier is missing. G1-G item 11: hypot≥66 log inside orchard AABB is skipped. |
| M1 `sup.ore` / `pickLoot` without sample | Dig cell **`typeId` contains `_ore`** before air. M1-S **FAIL** if `sup.ore` increments with no `_ore` check. M1-G already FAIL without voxel break. |

Do **not** break: door-aisle forbid strings · keep interior `(kx+4/+5, kz+1)` empty · campfire south / boss pad north · farm aisle job stand · `CIRCULATION_VERSION` (no extra bump unless keys change) · `layKeepAlleyPath` call sites (update X to new keep) · mouth `mx+2` · DIG_MS · collectTrunk bound 2 · module count ≤16.

---

## 7. ENGINEER order (after CRITIC; still no JS this round)

1. Constants + migrate rule §1.1.  
2. `placeCapitalTown` / `placeOutpostTown` pads + annexes.  
3. `test_grove_placement` + L1 oracle.  
4. `scanBeds` / path-net caps (coupled).  
5. G1-G FakeDim + species list.  
6. M1-G voxel shaft/gallery/ore.  
7. Builder need-queue + B1-N.  
8. `npc_mind` entity DP + `village_board` trim <30000; L12 `addItem` on the four inventory types; **skip L14** (wontfix).  
9. Dual-tree `packs/` only after DEV SoT green on `Minecraft_Tiki_Mod_dev/tools/verify_npc_jobs.py`.  
10. M1 extra ore `getId` = 1 getBlock / dig; vein BFS ≤16. No second forest ring on the same gatherer pulse.

---

## 8. Acceptance map (PLAN.md IDs)

| ID | Offline PASS means | Live |
|----|--------------------|------|
| G1 | `test_G1_gatherer` empty errs | DEFER |
| M1 | `test_M1_mine_grid` empty errs | DEFER |
| B1 | `test_B1_templates` empty errs | DEFER |
| L1 | `test_L1_spacing` empty errs | DEFER |

Python-mirror of chat strings ≠ world proof. G1/M1/B1/L1 credit only the functions in §5.
