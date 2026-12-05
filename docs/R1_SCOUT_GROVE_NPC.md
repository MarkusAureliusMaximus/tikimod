# R1 SCOUT — Grove 81 AABB + NPC jobs (V32)

**Seat:** SCOUT (writer) · product SoT `Minecraft_Tiki_Mod_dev/`  
**Land:** this file only (no product JS, items, packs, or `PLAN.md`).  
**Measured:** `grove_village.js` `placeCapitalTown` / `placeOutpostTown`, `jobs.js` builder / storekeeper / warriors, `poi_life.js`, `tools/verify_npc_jobs.py` `test_grove_placement`, `docs/V28_NPC_DEPTH.md`. Root `grove_village.js` / `jobs.js` / `poi_life.js` are **byte-eq** packs copies (121178 / 197310 / 27493 B).  
**Axis-gap:** cells between AABBs on the non-overlapping axis; overlap both axes = −1; diagonal = `None` (allowed). Min legal when one axis overlaps: **4**. src=`tools/verify_npc_jobs.py:1384-1408`  
**Oracle subset:** `test_grove_placement` / `test_L1_spacing` / `test_B1_templates` each returned **0 errs** on this disk. That list is `buildings[]` + keep/store/kitchen/mason/porch. It **does not** include plaza stalls, plaza moss, offering court, arterial 39–41, P1/P3, or extras. **Do not read empty-err as V28 L1 arterial/stall PASS.**

---

## 1. Capital 81 AABB

`CAPITAL_SIZE = 81`, `OUTPOST_SIZE = 45`. src=`grove_village.js:10-12`  
`mid = floor(size/2) = 40`. Terrace origin `(ox, oz)`; local wall `0..80`. Arterial is 3-wide `mid±1` → local **x∈{39,40,41}** and **z∈{39,40,41}**. src=`grove_village.js:2381-2401`

Style w×d (harness map = function fills): 0 cabin 7×6, 1 longhouse 11×6, 2 stilt 6×6, 3 pavilion 7×7, 4 stall **5×3** (`ox..ox+4`, `oz..oz+2`), 5 watch 4×4, 6 well 4×4, 7 granary 6×6, 8 smith 8×7, 9 farmhouse porch-inclusive **6×7 origin z−2**, 10 twin 11×5, 11 chief 11×9, 12 lookout 6×6, 13 shrine 7×7, 14 mess 10×8. src=`tools/verify_npc_jobs.py:1439-1454` · `grove_village.js:1164-1543`

### 1.1 Planted pads (`placeCapitalTown`)

| Name | Call (x,z) | AABB x,z,w,d | Occupies |
|------|------------|--------------|----------|
| cabin | 4,4 style 0 | 4,4,7,6 | 4–10, 4–9 |
| longhouse | 16,4 style 1 | 16,4,11,6 | 16–26, 4–9 |
| stilt | 4,15 style 2 | 4,15,6,6 | 4–9, 15–20 |
| farmhouse | 4,27 style 9 | **4,25,6,7** | 4–9, 25–31 |
| granary | 16,15 style 7 | 16,15,6,6 | 16–21, 15–20 |
| well | 28,16 style 6 | 28,16,4,4 | 28–31, 16–19 |
| watch | 52,4 style 5 | 52,4,4,4 | 52–55, 4–7 |
| market | 52,13 style 4 | 52,13,5,3 | 52–56, 13–15 |
| pavilion | 52,21 style 3 | 52,21,7,7 | 52–58, 21–27 |
| smith | 67,21 style 8 | 67,21,8,7 | 67–74, 21–27 |
| twin | 50,50 style 10 | 50,50,11,5 | 50–60, 50–54 |
| mess | 4,59 style 14 | 4,59,10,8 | 4–13, 59–66 |
| chief | **18,62** style 11 | 18,62,11,9 | 18–28, 62–70 |
| lookout | 33,62 style 12 | 33,62,6,6 | 33–38, 62–67 |
| shrine | 45,62 style 13 | 45,62,7,7 | 45–51, 62–68 |
| keep | `size-14, 6` = **67,6** | 67,6,11,11 (`s=10` inclusive) | 67–77, 6–16 |
| store | 16,49 | 16,49,11,9 | 16–26, 49–57 |
| kitchen | 4,49 | 4,49,7,6 (`x2=ox+6`, `z2=oz+5`) | 4–10, 49–54 |
| mason | 70,50 | 70,50,6,5 | 70–75, 50–54 |
| porch | 4,72 (4 beds) | 4,72,13,4 | 4–16, 72–75 |
| plaza moss | mid−4 | 36,36,9,9 | 36–44, 36–44 |
| **stall_a** | **mid+6, mid+6 = 46,46** | 46,46,5,3 | 46–50, 46–48 |
| **stall_b** | **mid+6, mid+11 = 46,51** | 46,51,5,3 | 46–50, 51–53 |
| **stall_c** | **mid+12, mid+6 = 52,46** | 52,46,5,3 | 52–56, 46–48 |
| offering | mid, mid+6 = 40,46 | fill ±2 → **38,44,5,5** | 38–42, 44–48 |

src=`grove_village.js:2415-2457` (buildings + keep + store + **three** `placeMarketStall` + kitchen/mason/offering) · keep fill `s=10` src=`grove_village.js:2266-2268` · stall fence `ox..ox+4, oz..oz+2` src=`grove_village.js:1292-1295` · offering `x±2,z±2` src=`grove_village.js:2219-2223` · porch src=`grove_village.js:2498-2502`

**Keep-west corridor** x **61–66**, z **6–16**: market east 56, keep west 67 → **10** empty cells. No planted AABB in that band.

**Harness civic list** (what the oracle actually pairs): keep/store/kitchen/mason/porch + `buildings[]`. **Omits** stall_a/b/c, plaza moss, offering, arterial, P1/P3, extras. src=`tools/verify_npc_jobs.py:1464-1479`

### 1.2 Named collisions / gap < 4 (including omitted stalls)

Recomputed with the same `_rects_overlap` / `_axis_gap` as the harness.

| Pair | Kind | Gap / overlap | Occupies |
|------|------|---------------|----------|
| **stall_b × twin** | **OVERLAP** | x=50 ∩ z=51–53 | stall_b 46–50,51–53 × twin 50–60,50–54 |
| stall_a × twin | GAP **1** | z-gap (x-over at 50) | 46–50,46–48 vs 50–60,50–54 |
| stall_c × twin | GAP **1** | z-gap | 52–56,46–48 vs 50–60,50–54 |
| stall_a × stall_b | GAP **2** | z-gap (same x 46–50) | 46–48 vs 51–53 → cell 49–50 between |
| stall_a × stall_c | GAP **1** | x-gap (same z 46–48) | 46–50 vs 52–56 → cell 51 |
| stall_a × offering | GAP **3** | x-gap (z-over 46–48) | stall 46–50 vs offering 38–42 |
| **plaza × offering** | **OVERLAP** | z=44, x=38–42 | plaza 36–44,36–44 × offering 38–42,44–48 |
| **offering × artNS** | **OVERLAP** | offering x 38–42 covers **39–41** | non-plaza pad **on arterial** |
| offering × artEW | GAP **2** | z 44–48 vs arterial z 39–41 | |
| **lookout × artNS** | GAP **0** | lookout x 33–38 adjacent to arterial x 39–41 | 33–38,62–67 vs 39–41,0–80 |
| shrine × artNS | GAP **3** | shrine x 45–51 vs arterial 39–41 | 45−42 = 3 |
| plaza × artNS / artEW | OVERLAP | plaza **allowed** on arterial (V28) | 36–44² |
| P3 × artEW | GAP **1** | reserve 58–65,32–37 vs z 39–41 | empty at plant (see §1.7) |

Harness-only pairs (no stalls/plaza/offering/arterial): **zero** overlap and **zero** gap&lt;4 — matches `test_grove_placement` empty-err. The stall/arterial rows are the land V28 L1 item-4 would catch if the oracle included them. src=`docs/V28_NPC_DEPTH.md:90,369-371` · `tools/verify_npc_jobs.py:1470-1491`

Stall roof `fill(ox, oy+3, oz-1, ox+4, …, oz+2)` hangs **one cell north** of the 5×3 AABB (not in harness w×d). src=`grove_village.js:1300`

### 1.3 Lookout vs arterial 39–41

Lookout call `(33, 62)` AABB **33,62,6,6** occupies **x 33–38**, z 62–67. src=`grove_village.js:2433` · `placeLookout` `x2=ox+5` src=`grove_village.js:1445-1447`

N–S arterial AABB **39,0,3,81** occupies x **39–41**. z-overlap true; x-gap `39 - (33+6) = 0`. **Named gap 0.** Lookout does **not** occupy 39–41 (V28 L1 item-4 “occupies arterial” string would not fire); it **fails the min AABB gap 4** against the arterial strip. Shrine on the same row is gap **3**.

### 1.4 Kitchen / store / mess / chief

| Pair | Occupies | Axis-gap |
|------|----------|---------:|
| kitchen × store | 4–10,49–54 vs 16–26,49–57 | **5** (z-over) |
| kitchen × mess | 4–10,49–54 vs 4–13,59–66 | **4** (x-over) |
| store × mess | 16–26,49–57 vs 4–13,59–66 | diagonal (`None`) |
| store × chief | 16–26,49–57 vs 18–28,62–70 | **4** (x-over) |
| mess × chief | 4–13,59–66 vs 18–28,62–70 | **4** (z-over) |
| lookout × chief | 33–38,62–67 vs 18–28,62–70 | **4** (z-over) |
| lookout × shrine | 33–38,62–67 vs 45–51,62–68 | **6** |

Kitchen/store/mess/chief are **≥4** (tight 4 on three pairs). src=`grove_village.js:2431-2450,2927-2929,1918-1921,1516-1518,1414-1416`

### 1.5 Extras 8×8 on gate radials

Four `placeGroundedBuilding(..., 8, 8)` at:

| Local origin | Occupies | vs wall 0–80 |
|--------------|----------|--------------|
| (mid+4, size+1) = **(44, 82)** | 44–51, 82–89 | outside; 1 cell (81) past wall z=80 |
| (mid−12, size+1) = **(28, 82)** | 28–35, 82–89 | same |
| (size+1, mid−12) = **(82, 28)** | 82–89, 28–35 | outside east |
| (size+1, mid+4) = **(82, 44)** | 82–89, 44–51 | outside east |

src=`grove_village.js:2573-2587` · `placeGroundedBuilding` src=`grove_village.js:614-618`

Comment claims hypot &lt; `scanBeds` r=46. Origin Chebyshev from plaza (40,40) is **42**. `scanBeds` uses square `r = size/2+6 = 46` in x **and** z. src=`poi_life.js:344-351`  
South extra far z=89: `|89−40|=49 > 46` → **z=87..89 miss the bed scan** (3 of 8 depth). Style 15–28 is `random`; footprint may be smaller or larger than the 8×8 settle (style 25 lantern walk is `ox..ox+8` = 9 wide). src=`grove_village.js:1705-1706,2583`

### 1.6 P1 / P3 reserve empty at plant?

V28 table: P1 `16,26,10,8` (16–25, 26–33) housing; P3 `58,32,8,6` (58–65, 32–37) housing/smith overflow. src=`docs/V28_NPC_DEPTH.md:120-125`

**Empty at plant:** `placeCapitalTown` has **no** call at those origins (no `[16, 26, …]`, no `[58, 32, …]`). Farmhouse AABB 4–9,25–31 is gap **6** in x from P1; granary 16–21,15–20 is gap **5** in z. P3 vs pavilion 52–58,21–27 is gap **4** in z (x-over at 58).

**Builder never fills them:** `findClearBuildSite` starts at `r = half+4` (**outside** walls) and `markBuildPad` refuses `isInsideTownWalls`. src=`grove_village.js:2187-2190,3417-3419`  
P3 vs E–W arterial is gap **1** — if anyone later plants the V28 rect it would still be gap&lt;4 vs z 39–41.

---

## 2. Outpost 45 pads

`OUTPOST_SIZE = 45`, `mid = 22`, arterial **x/z 21–23**. src=`grove_village.js:12,2996-3040`

| Name | Call | AABB | Occupies |
|------|------|------|----------|
| cabin | 3,3 style 0 | 7×6 | 3–9, 3–8 |
| watch | 15,3 style 5 | 4×4 | 15–18, 3–6 |
| longhouse | 24,3 style 1 | 11×6 | 24–34, 3–8 |
| shrine | 3,13 style 13 | 7×7 | 3–9, 13–19 |
| smith | 24,13 style 8 | 8×7 | 24–31, 13–19 |
| store | **3,25** | 11×9 | 3–13, 25–33 |
| lookout | 24,26 style 12 | 6×6 | 24–29, 26–31 |
| offering | 16,34 | harness 5×5 | 16–20, 34–38 |

src=`grove_village.js:3031-3040` · harness list src=`tools/verify_npc_jobs.py:1493-1504`

Interior pad×pad: **no overlap, no gap&lt;4** (harness subset). Wall-fit: all `1 ≤ x` and `x+w ≤ 44`. Store string lock `ox + 3, oy, oz + 25` is on disk.

**Named gap&lt;4 vs arterial / plaza** (harness omits arterial):

| Pair | Gap |
|------|----:|
| watch × artNS | **2** |
| longhouse × artNS | **0** |
| shrine × artEW | **1** |
| smith × artNS | **0** |
| smith × artEW | **1** |
| smith × plaza 20–24² | **0** |
| store × artEW | **1** |
| lookout × artNS | **0** |
| lookout × artEW | **2** |
| lookout × plaza | **1** |
| offering × artNS | **0** |

Outpost extra `placeGroundedBuilding(ox+size+3, oz+18, extraStyle, …, 8, 8)` sits at local **(48, 18)** outside the east wall. src=`grove_village.js:3155-3157`

---

## 3. Builder: `nextNeededStyle`, `findClearBuildSite`, `tryTownUpgrade`

### 3.1 `nextNeededStyle` — `n_beds < 10` vs roster

Need-queue is a nested function inside the villager-builder path:

```
needBeds = (village.n_beds || 0) < 10
if needBeds → { id: "beds", style: 0 }
sx==null → store style 0
kx==null → kitchen style 0
fx==null → farm style 0
mx==null → mine style 0
storeOre≥10 && hasSmith!==true → smith style 8
else null → Math.floor(Math.random() * STYLE_COUNT)
```

src=`jobs.js:5998-6010,6051-6056,6072-6076`

**`village.n_beds` is never assigned** anywhere in SoT JS (`n_beds =` count = 0). So `(n_beds \|\| 0) < 10` is **always true**. Builder **always** returns `{ id: "beds", style: 0 }` (cabin). V28 trigger is `n_beds < roster_alive + 2`. src=`docs/V28_NPC_DEPTH.md:189` · `poi_life.js` keeps beds on POI `data.beds`, early-out `>= 24`, hard cap `found > 56` src=`poi_life.js:339-359` — **not** copied onto `v.n_beds`.

Missing vs V28 §3.1: mason / granary / watch / extra ids. Store/kitchen/farm/mine branches return **style 0**, not `placeStorehouse` / `placeKitchen` / `placeFarmPlot` / `ensureMineCamp`. `village.hasSmith` is **never written** (only read). Capital plant already sets `sx,kx,fx,mx` so those branches would be dead even if beds were satisfied.

House cost: idle if `storeWood < 2`; place if `>= 6`. src=`jobs.js:6021-6057`  
`writeVillageBoard` stamps `{ task: need0.id }` keyed `x,z`. src=`jobs.js:6011-6015` · `grove_village.js:813-814`

### 3.2 `findClearBuildSite`

Ring `r = half+4 .. half+16` step 3, 12 angles, skip hypot&lt;10, then `siteLooksClear` every **2** cells (chest/bed/furnace/plank/log/tiki_wood/door/bell/ladder/barrel). Fallback `(v.x+half+6, v.z+8)` = local **(86, 48)** east of wall. src=`grove_village.js:2150-2210`

**Does not** check: AABB gap ≥4, arterial ban, keep-west 61–66, planted pad table, P1/P3. V28 contract src=`docs/V28_NPC_DEPTH.md:202-211`.

### 3.3 `tryTownUpgrade` prestige

`nextTownUpgradeNeed`: want 1/2/3 from mineDepth or ore/wood thresholds; cost `8+want*6` wood, `6+want*8` ore. src=`grove_village.js:2124-2147`

On fire: deduct store, `upgradeWalls`, plaza ring if want≥2, then **if want≥1** `findClearBuildSite(dim, v, 10, 8)` + `placeGroundedBuilding` style from `[11,14,13,21,22,26,8,19,7,12][want % 10]`. src=`jobs.js:5726-5764`  
Prestige is another **outside-wall 10×8**, not P1/P3, no gap oracle. Storekeeper pulse is the caller. src=`jobs.js:5988-5991`

`expandVillage` / `placeSlowBuildStructure` also plant at `half+6+(step%10)` or player-marked **outside** pads. src=`jobs.js:3975-4006`

---

## 4. Storekeeper: wood/ore walk vs food instant

`runStorekeeper` src=`jobs.js:5632-5720`

| Shelf | Presence | Mutate |
|-------|----------|--------|
| **wood** | `atOrSteer` lumber chest `(gx,gy,gz)` then pending `store_in` + steer to `sx,sy,sz` | `sup.wood` → `storeWood` + `putOnShelf(..., "wood")` after walk |
| **ore** | `atOrSteer` mine chest `(mx,my,mz)` then pending + steer to store | `sup.ore` → `storeOre` + shelf `"ore"` |
| **food** | **no** `atOrSteer` | if `sup.food > 2`: subtract, `storeFood += n`, **`putOnShelf` immediately** |

Food branch src=`jobs.js:5698-5703`. Wood fetch src=`jobs.js:5662-5677`. Ore fetch src=`jobs.js:5680-5696`. `putOnShelf` picks `woodX` / `oreX` / `foodX`. src=`jobs.js:2455-2462` · storehouse rows ox+2 / ox+5 / ox+8 src=`grove_village.js:1940-1957`

Return timber to mine **does** walk (`atOrSteer` mouth) when `sup.wood < 2` and `storeWood > 4`. src=`jobs.js:5705-5716`

---

## 5. Warriors melee only

| Layer | Disk |
|-------|------|
| BP combat | `minecraft:behavior.melee_attack` priority 3; **no** `behavior.ranged_attack` / `bow` in `tiki_warrior.json` (nor any other `tiki_*.json`) | src=`behavior_packs/tikimod_bp/entities/tiki_warrior.json:777-781` |
| Damage | `minecraft:attack` damage **5** | src=`tiki_warrior.json:669-671` |
| Gear | loot `tikimod:grove_spear` only | src=`behavior_packs/tikimod_bp/loot_tables/entities/tiki_warrior_gear.json:1-18` |
| Script day | `runWarrior` → `runWallPatrol` (four wall midpoints) | src=`jobs.js:5396-5398,5373-5393` |
| Defense | `tryDefenseCall`: inside breach **“let BP melee fight — do NOT pull warriors to walls”**; outside → wall midpoints | src=`jobs.js:2543-2586` |
| Roster | warriors **and** guards pushed to `defenseByV` | src=`jobs.js:6407-6415` |

Trade table still **sells arrows ×16** (and iron_sword / spear / shield) with **no bow behavior** on the entity. src=`behavior_packs/tikimod_bp/trading/economy_trades/tiki_warrior_trades.json:16,36`

---

## 6. Other roles — one-line organic gaps

Caps src=`jobs.js:200-212`. Pulse switch src=`jobs.js:6498-6531`.

| Role | Disk | Gap |
|------|------|-----|
| Farmer | `MAX_FARMERS=1`; harvest **walks** to food shelf (`pending.kind==="food"`) | only one farmer; outpost kitchen is spec-only |
| Baker | kitchen `atOrSteer`; `putOnShelf` bread **without** store walk; idle `storeFood>30` | same instant-shelf pattern as storekeeper food |
| Mason | yard cobble + wall repair; skips keep-west aisle + gates + mouth | `isKeepWestAisle` lx 61–66 src=`jobs.js:1667-1671,5888` |
| Fisher | dock; `storeFood` cap 64; `putOnShelf` cod **without** walk | src=`jobs.js:5931-5945` |
| Gatherer | `MAX_GATHERERS=3`; wild tree then lumber chest walk | orchard skip is forestry `inOrchardAABB` (not re-measured here) |
| Miner | `digMineTunnel` + `advanceMine`; mouth `mx+2` | industry in `mining.js`, not a grove pad issue |
| Scout | trail orbit `half+2+(i%8)` + courier | no combat / no ranged |
| Guard | east/west gates; night lanterns cap 8/16 | melee BP same as warrior; script is hang, not hunt |
| Shaman | day `shrineSpot` = **grotto** or plaza+2,+4 — **not** spirit shrine (45,62) | src=`jobs.js:5425-5445` |
| Host | plaza r=12 greet / market | no stall AABB claim |
| Chief | board / plaza / wall tour | board `task` is write-only from builder; chief does not dispatch builds |
| Boss | pad lock `bossZ = mid-5` north of plaza | src=`grove_village.js:2409-2413,2550-2552` |
| Villager assign | farm→baker→mason→fisher→storekeeper→builder else idle | src=`jobs.js:5826-5833` |
| POI | `scanBeds` r=46, early-out ≥24, cap 56; extras far z can miss (§1.5) | src=`poi_life.js:339-359` |

---

## 7. Door-aisle furniture

`doorSouth` punches the wall, plants a jungle_door, and clears **3 cells south** (`z−i`) path + headroom. Interior aisle is **(doorX, oz+1)**. src=`grove_village.js:1100-1121`

Harness forbids these exact strings (absent on disk — `test_grove_placement` / `test_B1_templates` empty-err):

- `ox + 3, oy + 1, oz + 1` blast_furnace / furnace / crafting_table / smoker
- `oreX, oy + 1, oz + 1, "oak_fence"`
- `ox + 3, oy + 1, oz - 1, "barrel"`
- mess fence fill `ox + 2, oy + 1, oz + 2 .. ox + 7`
- lookout hatch `ox + 1, oy + 6, oz + 1, "bed"`

src=`tools/verify_npc_jobs.py:1418-1430,1841-1850`

On-disk aisle handling:

| Building | Door | Furniture |
|----------|------|-----------|
| Smith | `ox+3` | furnaces at **`z2-1`**, comment “never in the door aisle (ox+3, oz+1)” | src=`grove_village.js:1376-1380` |
| Kitchen | `ox+3` | smoker/furnace/table at **`z2-1`** | src=`grove_village.js:2938-2942` |
| Mess | `ox+4/+5` | tables at **oz+3 and oz+5** (not oz+2) | src=`grove_village.js:1531-1535` |
| Store | `ox+5/+6` | fences at woodX / **ox+4** / foodX, **oz+1** — flanks, not door cells | src=`grove_village.js:1931-1962` |
| Longhouse | `ox+5` | bunks `placeBed(..., oz+1, "x")` at **ox+1** and **x2−2** (sides) | src=`grove_village.js:1210-1217` |
| Cabin | `ox+floor(w/2)` | chest at **`x2-1, oz+1`** (east of door, still south interior row) | src=`grove_village.js:1180,1186` |
| Lookout | ladder `ox+1, oz` | bed **`ox+3, oy+6, oz+1, "x"`** (off hatch) | src=`grove_village.js:1469-1481` |
| **Market stall** | **no `doorSouth`** | barrel/chest/barrel at **oz+1** across the 5×3 | src=`grove_village.js:1301-1303` |

Organic remain: stall **is** furniture-in-oz+1 (open stall); store `ox+4` fence is **1 cell** from door `ox+5`; cabin chest sits on the south interior row off-center.

---

## DISCOVERY

Capital **81** harness subset is gap≥4; the **three plaza stalls** the harness omits **overlap twin** (stall_b) and sit gap 1–2 from each other / twin / stall_c. Lookout AABB **33–38** is **gap 0** vs arterial **39–41**; shrine gap **3**; offering **occupies** arterial x 39–41 and **overlaps plaza**. Kitchen/store/mess/chief are ≥4 (three pairs **=4**). Extras 8×8 at `size+1` gate radials; south far cells miss `scanBeds` r=46. P1/P3 exist only in V28 — **empty at plant**, builder sites **outside** walls. Outpost interior pads clean; **arterial gaps 0–2** on longhouse/smith/lookout/store/offering. Builder `n_beds < 10` with **`n_beds` never written** → permanent cabin queue, not `roster_alive+2`. `findClearBuildSite` / prestige skip V28 gap+arterial+P-plots. Storekeeper **walks wood/ore**, **instants food**. Warriors **melee_attack + grove_spear only** (trades still sell arrows). Door-aisle forbid strings absent; stall oz+1 remains.

**next=** `Minecraft_Tiki_Mod_dev/docs/V32_GROVE_AND_RANGED.md`
