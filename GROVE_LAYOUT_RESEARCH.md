# GROVE_LAYOUT_RESEARCH

Round 13 remaining-work. JS was not edited by RESEARCHER. Live farm/mine hypot **36–39** outside walls is **V16 intentional** (`placeFarmPlot` west / `ensureMineCamp` east of east gate). Sim farm **(6,27)** / mine **(51,27)** are inside the **55-grid stand-in** — **not** a leftover 0-bed bug. grove_perf **R12** is work/bed/meet **100/100/100**, `n_beds: 34`, `verify_npc_jobs_exit: 0`, `agents_zero_bed: []`, keep **0/1**. Sim extras **LANDED**. AHEAD **[520, 640]/[240, 320]** landed. `poi_path_sim.py` **blocked** — do not pull live farm/mine onto the 55-grid. `next= none`.

Sources: `behavior_packs/tikimod_bp/scripts/reactions/grove_village.js`, `poi_life.js`, `jobs.js`, `worldgen_villages.js`, `tools/poi_path_sim.py`, `tools/verify_npc_jobs.py` (`test_grove_placement`), `docs/V16_NATURAL_GROVE.md`, `docs/V19_NPC_HARDEN.md`, `docs/V25_POI_LIFE.md`, `grove_perf.json`. Dual-tree sibling: `../packs/tikimod_bp/scripts/reactions/`. `poi_life.js` matches. **`grove_village.js` is byte-identical** — keep L is already in `placeCapitalTown` in both trees (A4 still does not compare this file).

| Round | kind | work | bed | meet | `agents_zero_bed` | isolated (JSON) |
|------:|------|-----:|----:|-----:|-------------------|-----------------|
| 1 | baseline | 100 | **83** | 100 | **[10, 11]** | — |
| 2 | independent | 100 | **100** | 100 | **[]** | — |
| 3 | independent | 100 | **100** | 100 | **[]** | — (south-row sim, pre-live-pads) |
| 4 | independent | 100 | **100** | 100 | **[]** | **`keep_w`, `keep_e`** (`keep_isolated: true`, `n_beds: 30`) |
| 5 | independent | 100 | **100** | 100 | **[]** | **[]** (`keep_isolated: false`, `n_beds: 30`) |
| 6 | independent | 100 | **100** | 100 | **[]** | **[]** (`keep_isolated: false`, `n_beds: 30`) |
| 7 | independent | 100 | **100** | 100 | **[]** | **[]** (`keep_isolated: false`, `n_beds: 30`, `claimed_keep_w=[0]`, `claimed_keep_e=[1]`, keep_bed_hits 90/87) |
| 8 | independent | 100 | **100** | 100 | **[]** | **[]** (`keep_isolated: false`, `n_beds: 30`, `claimed_keep_w=[0]`, `claimed_keep_e=[1]`, keep_bed_hits 90/87) — farthest-claim **on disk** |
| 9 | independent | 100 | **100** | 100 | **[]** | **[]** (`keep_isolated: false`, `n_beds: 30`, `claimed_keep_w=[0]`, `claimed_keep_e=[1]`, keep_bed_hits 90/87) — extras **LANDED** on disk; JSON **notes** still say extras not landed — **do not rewrite R9** |
| 10 | independent | 100 | **100** | 100 | **[]** | **[]** (`keep_isolated: false`, keep **0/1** 90/87) — JSON notes: `CAPITAL_AHEAD [520,640]` `OUTPOST_AHEAD [240,320]` |
| 11 | independent | 100 | **100** | 100 | **[]** | **[]** (`n_beds: 34`, keep **0/1** 90/87) — `verify_npc_jobs_exit: 0` |
| 12 | independent | 100 | **100** | 100 | **[]** | **[]** (`n_beds: 34`, keep **0/1** 90/87) — `verify_npc_jobs_exit: 0` |

R2–R6 **100% bed** used south-row `claim()`. grove_perf **R7** recorded the sim keep pin. grove_perf **R9** is on disk (stale extras notes — do not rewrite). **R10** is the pre-extra sample (`n_beds: 30` — **do not rewrite R10**). **R11** extras land (`n_beds: 34` — **do not rewrite R11**). **R12** is latest: work/bed/meet **100/100/100**, keep claimants **0/1** hits **90/87**, `claimed_cabin=[2]`, `isolated_beds: []`, `agents_zero_bed: []`, `n_beds: 34`. `verify_npc_jobs_exit: 0` (`verify_pass: true`). KEEP_BEDS pin unchanged. Live farm/mine hypot **36–39** is **not** remaining. See §4 / §6 / §7.

---

## 1. Plaza / bed / work / path distances

All capital offsets use `CAPITAL_SIZE = 55`, `mid = 27`. Village record origin `(v.x, v.z)` is the plaza center (`ox + 27`, `oz + 27`). Outpost: `OUTPOST_SIZE = 33`, `mid = 16`.

### Footprint + walls

| Rule | Number | Src |
|------|--------|-----|
| Capital wall square | **55×55** | `CAPITAL_SIZE` |
| Outpost wall square | **33×33** | `OUTPOST_SIZE` |
| `townHalf` | `floor(size/2)` → capital **27**, outpost **16** | `townHalf` |
| Inside walls | `abs(x-v.x) < half-0.6` → capital **&lt; 26.4** | `isInsideTownWalls` |
| Town fabric (no gather) | Chebyshev `≤ half+3` → capital **≤ 30** | `isTownFabricColumn` |
| Wall height | capital **7**, outpost **5** | `placeWallRing(..., 7)` / `5` |
| Gate opening | **3 wide × 3 high** (mid-1..mid+1, y+1..y+3) + 3-wide dirt_path threshold | `placeWallRing` |
| Gate coords | `(v.x±half, v.z)` and `(v.x, v.z±half)` | `villageGates` |
| Skip gate steer if already at a gate | `dx²+dz² < 16` → dist **&lt; 4** | `routeViaNearestGate` |
| Forest gather min radius | `ceil(half * 1.45) + 8` → capital **48** | `forestGatherMinR` |
| Job attach when size missing | **180** | `DEFAULT_ATTACH`; jobs uses `max(180, half+48)` |
| Worldgen capital spacing | **`CAPITAL_MIN_DIST = 520`**; chance **0.09**; sample ahead **`CAPITAL_AHEAD [520, 640]`** (lo **=** min dist — discover-from-town **can** pass); **jungle/bamboo/mangrove only** | `worldgen_villages.js` |
| Worldgen outpost spacing | **`OUTPOST_MIN_DIST = 240`**; chance **0.20**; sample ahead **`OUTPOST_AHEAD [240, 320]`** (lo **=** min dist — discover-from-town **can** pass); any biome + flavor table | same |

### Plaza (meet)

Live capital (`placeCapitalTown`):

| Piece | Local (from `ox,oz`) | Plaza-relative | Size |
|-------|----------------------|----------------|------|
| Moss plaza | `mid-4 .. mid+4` X and Z | **9×9** cobble, radius **4** | 9×9 |
| Bell + torch | `(mid, y, mid)` | **(0, 0)** — meet target | 1 |
| Campfire | `(mid, mid+2)` | **2 south** of center (never on boss pad) | 1 |
| Boss pad | `mid-2..mid+2`, `mid-6..mid-4` | **5 north**; torch at `(0, -5)` | 5×3 |
| Plaza corner torches | `(±4, ±4)` | 4 corners of cobble | — |
| Offering altar | `(mid, mid+6)` | **6 south** | — |
| Status board | `(mid-4, mid+7)` | **(-4, +7)** | — |

Sim plaza (`build_capital`): `for dz in range(-3,4)` × `dx in range(-3,4)` → **7×7** (radius **3**), node at `(27, 27)`. Smaller than live.

Meet reach: `poi_life` MEET goal = plaza POI. `jobs.js` arriveR MEET **6**; `atOrSteer` plaza **6**. Sim counts meet if hypot **&lt; 4**. Wander live: `r = 4 + random*10` (radius **4–14**); sim: `4 + random*8` (**4–12**). Miners/gatherers **skip MEET** (stay on work) in both `poi_life.js` and `jobs.js`.

### Work sites (capital, from plaza)

| Site | Plant | POI used by `bootstrapVillagePOIs` | ΔXZ from plaza | hypot |
|------|-------|-------------------------------------|----------------|-------|
| Farm stand | `placeFarmPlot(ox-12, oz+mid-4)` 7×7; job cell aisle **north of water** | `(fx,fz)=(v.x-36, v.z-2)` | **-36, -2** | **36.1** (west, **outside** wall — **V16**) |
| Farm aisles | N–S local x=3, E–W local z=3; ring path; water at cross | walkers must stand on dirt_path, not crop | — | — |
| Gather chest | `(ox+mid-8, oz+mid)` | lumber fallback `gx` | **-8, 0** | **8** |
| Lumber post | `(ox-4, oz+mid)` just outside west gate | `lumberX,lumberZ` | **-31, 0** | **31** |
| Orchard | `(ox-22, oz+mid-6)` 9×7 | record `orchard*` | **~-45, -3** | **45.1** |
| Mine camp | `(ox+size+10, oz+mid)` = east of east gate | work POI = **mouth `mx+1`**, not chest | **+38 chest / +39 mouth** | **38–39** (**outside** wall — **V16**) |
| Mine post | `(mx-2, mz+2)` | `minePost*` | **+36, +2** | **36.1** |
| Storehouse | `(ox+mid-16, oz+mid+6)` 11×9 | `(sx,sz)=(v.x-11, v.z+10)` ore aisle | **-11, +10** | **14.9** |
| Build | plaza rim | `(v.x+8, v.z+8)` | **+8, +8** | **11.3** |
| Kitchen / bake | `(ox+4, oz+mid+5)` 7×6; rec `kx=ox+3` of hut | **seeded** — `v.kx != null ? v.kx : v.kitchenX` (and kz) | **-20, +7** | **21.2** |
| Mason | `(ox+size-12, oz+mid+10)` 6×5; rec `msx=ox+3` of yard | **seeded** — `v.msx != null ? v.msx : v.masonX` (and msz) | **+19, +12** | **22.5** |
| Dock / fish | `(ox-16, oz+mid+10)` | `dockX` **does** match rec | **-41, +11** | **42.5** |
| Scout | north wall | `(v.x, v.z-(size/2-2))` → **z-25.5** | **0, -25.5** | **25.5** |
| Defend | four wall midpoints | `±(size/2-2)` ≈ **±25.5** | cardinal | **25.5** |

`jobs.js` already used `v.kx` / `v.msx`. Capital rec still writes **`kx`/`kz`/`msx`/`msz`**, not `kitchenX`/`masonX`. Alias is in **both** `poi_life.js` trees. Bakers/masons get a `bake`/`mason` work POI. Do **not** land the alias again.

Sim work nodes (55-grid stand-in, plaza at 27,27): farm **(6,27)** dist **21**; mine **(51,27)** dist **24**; store **(16,35)** dist **13.6**; lumber **(19,27)** dist **8**. Live farm/mine hypot **36–39** sit **outside** walls (`isInsideTownWalls` capital **&lt; 26.4**) — **V16 intentional** (`placeFarmPlot(ox-12, …)` / `ensureMineCamp(ox+size+10, …)` + plaza→mine tour). Sim farm **(6,27)** / mine **(51,27)** stay **inside** the 55-grid because nodes no-op off `1..53` (same stand-in as extras at `size-2`, not `size+1`). **Not** a leftover 0-bed bug (R1 was 10 cells vs 12 `claim()`; R12 bed **100**, `agents_zero_bed: []`). Work reach is not the R1 failure (baseline **100%**). Sim `ROLE_WORK["builder"]` is `"plaza"`; live `ROLE_WORK.builder` is `"build"`. Do **not** pull live farm/mine inside walls. `poi_path_sim.py` **blocked**.

### Paths

Live capital:

- Cross: **3-wide** N–S (`mid-1..mid+1`, `z+3 .. size-4`) and E–W (`x+3 .. size-4`, `mid-1..mid+1`).
- Inner ring: **2-wide**, cells **2–3** inside the wall (`placeTownCirculation`).
- Outer ring: **2-wide** at wall-**3..2** / `e+2..e+3`.
- Gate aprons: 3-wide through each gate; forest radials **18** blocks beyond walls on axes.
- Tour paths (`placeCapitalTown`): plaza→mine, plaza→lumber, lumber→farm, farm north strip, store apron, dock, **plus keep east-alley L already on disk in both trees** (`alleyX=ox+size-2`; see §4).
- `layPathCell` **refuses** to overwrite log/plank/chest/**bed**/**door**/ladder/furnace/tiki_wood/water/lava.
- `layTourPath` fills an **axis-aligned rectangle**. A door-X-to-mid call **would** cover the keep interior (aisle `kz+1`, beds). That through-pad rect is **gone**. Landed L paths **around** the pad.

Keep vs circulation (`layKeepAlleyPath` is on disk in `placeCapitalTown` **and** `ensureTownCirculation` line 276; **not** rings+gate air only):

| Cell | Local | Notes |
|------|-------|-------|
| Keep pad (locked) | `placeKeep(ox+size-13, oy, oz+4)` = **`(42, 4)`**, **11×11** in `test_grove_placement` | `s=10` walls `x=42..52`, `z=4..14` |
| South-facing doors | `doorSouth(kx+4)` / `(kx+5)` at `kz` | local **`(46,4)` / `(47,4)`** — north **face**, not south wall |
| Interior aisle | `(doorX, kz+1)` | **`(46,5)` / `(47,5)`** — must stay empty |
| North approach | `doorSouth` clears `z-1..z-3` | local **`z=3,2,1`** at x=46/47 (already dirt_path) |
| Beds | `kx+1/+7, kz+7` along Z | local **`(43,11)` / `(49,11)`** |
| East inner ring | `x = e-3..e-2` = **51–52**, `z=2..52` | **overlaps keep interior/east wall** `z=4..14`; `layPathCell` skips log/plank → **hole** |
| East alley | `x=53` (keep east wall 52, town wall 54) | **both trees** NS `alleyX=ox+size-2` z=`keepOz-3`..`mid+1`; `layKeepAlleyPath` from `placeCapitalTown` **and** `ensureTownCirculation` (**line 276**) |
| West gap | market `[35,3]` 5×3 ends **x=39**; keep starts **x=42** | **x=40–41** corridor, no keep tour |
| E–W arterial / east gate | `z=mid=27`; gate `(54, 27)` 3-wide | existing plaza→mine tour is this axis, **south of the keep** |

Path graph (`poi_life.js` / mirrored in `poi_path_sim.py`):

| Rule | Number |
|------|--------|
| Final hop if hypot to goal | **&lt; 6** |
| Intermediate edge `maxEdge` | **14** |
| Start/goal edge cap | **`maxEdge*2` = 28** |
| Plaza→work waypoint stride | **8** (store–mine / farm–mine **10**; gate–mine / gate–farm **6**) |
| Waypoint dedup | skip if within **3** XZ |
| Spine builds only if `waypoints.length < 24` | then **work/gate first** |
| Hard cap | `slice(0, 28)` after bootstrap; `addBedClusterWaypoints` no-ops at **≥28** |
| Sim A* prefers PATH/PLAZA cost | **0.7** vs other **1.2** |
| Docs/V25 “edge ≤ 10” | **stale** — code is **14** |
| `PATH_NET_VERSION` | **2** — persisted spines with `version < 2` are cleared and rebuilt so the 28-cap cannot drop keep spokes on old groves |

`ensurePathNetwork` builds plaza + **works** + **gates** first, then `addBedClusterWaypoints`. Cluster join radius on disk is **`HUT = 8`** (same-building bunks; 14 merged cabin into longhouse/stilt). Beds are also hop-graph nodes via `graphNodes` (`data.beds`). Bed-to-bed spacing must stay **≤ 14** or a bed is an island unless a spoke/strip waypoint bridges it.

Sim graph extras **on disk** (`build_capital`): mid PATH every 8; NS spine `range(8, size-4, 8)`; south-row `wp_bed` at `z=size-6`; **NE keep strip** `for x in (43, 49): for z in range(19, mid+1, 8)` → `(43,19)(43,27)(49,19)(49,27)`. Keep bed `(43,11)` → `(43,19)` = **8 ≤ 14**.

### Beds (live plant vs sim plant)

`placeBed` writes a **foot+head pair** (2 blocks). `registerPOI` dedups same type within **1.5 XZ / 2 Y** → **1 POI per bed**.

Capital `placeBed` calls (18 beds), plaza-relative **measured** from foot cells:

| Source | Count | Foot (local ox,oz) | Plaza-relative | hypot | Y |
|--------|------:|--------------------|----------------|------:|---|
| Cabin style 0 `[3,3]` | 1 | `(ox+4, oz+6)` | **(-23,-21)** | **31.1** | oy+1 |
| Longhouse `[13,3]` | **4** | sides, along X | **(-13,-23) (-13,-20) (-6,-23) (-6,-20)** | **26.4–20.9** | oy+1 |
| Stilt `[3,12]` | 1 | `(ox+4, oz+15)` | **(-23,-12)** | **25.9** | **oy+4** |
| Farmhouse `[3,22]` | 1 | cabin 6×5 | **(-23,-3)** | **23.2** | oy+1 |
| Twin cabin `[40,31]` | 2 | two 5×5 rooms | **(14,6)** / **(20,6)** | **15.2 / 20.9** | oy+1 |
| Lookout `[32,43]` | 1 | deck, along X | **(8,17)** | **18.8** | **oy+6** |
| Chief lodge `[14,44]` | 2 | sides at `oz+3` | **(-12,+20)** / **(-5,+20)** | **23.3 / 20.6** | oy+1 |
| Keep NE `(size-13, 4)` | 2 | `kx+1/+7, kz+7` | **(16,-16)** / **(22,-16)** | **22.6 / 27.2** | oy+1 |
| Sleeping porch | **4** | `(23+i*3, 36)`, i=0..3 | **(-4,-1,+2,+5 ; +9)** | **9.1–10.3** | oy+1 |
| **Total planted** | **18** | | | | |

`scanBeds` (disk now): radius `size/2+6` → capital **33**; Y `for (let dy = 0; dy <= 6; dy++)` so **lookout `oy+6` is in range**; early-out when `beds.length >= 16`; hard cap `found > 40`; step=2 after 8 known. Stilt `oy+4` still in range. All 18 inner beds hypot **≤ 31.1 &lt; 33**. Capital **extras** are **LANDED** on gate radials (hypot **29.3 / 31.4 / 31.4 / 29.3**, Chebyshev **29**). Hammock (19) / guest lodge (26) feet Chebyshev **≤ 32** — **inside** the scan square. Do **not** raise r. Do **not** touch `>= 16` early-out.

Outpost planted beds (disk now): cabin **1** + longhouse **4** + lookout **1** + south porch **`for (let i = 0; i < 11; i++)`** `lx = 1+i*3` at `oz+size-4`, skip `lx` in **mid±1** (south-gate column). `i=0..10` → lx **1,4,7,10,13,16,19,22,25,28,31**; skip **16**; **10** porch beds. Watchtower/shrine/smith plant **0**. **Total 16**. Same `spawnTownRoster` as capital. **Not** `i=0..2`.

Roster (`spawnTownRoster`): **16** entities (host, chief, guard, warrior, 2 gatherers, **3** miners, 4 villagers, shaman, scout, boss). Boss sleeps on pad. Warrior/guard patrol at night but **still claim a bed slot**.

Sim (`build_capital`, disk now): `n_beds=12` default; **`for i in range(max(12, n_beds))`** at `(4+i*2, size-6)` including **(24,49)** and **(26,49)** (i=10,11). Plus **4** porch `for i in range(4): plant_bed(23+i*3, 36)` → **(23,36)(26,36)(29,36)(32,36)**. Plus **live capital foot cells**:

| Live bed | Plaza-rel | Sim cell `(x,z)` |
|----------|-----------|------------------|
| cabin | (-23,-21) | **(4, 6)** |
| keep_w / keep_e | (16,-16) / (22,-16) | **(43, 11)** / **(49, 11)** |
| longhouse | | **(14,4)(14,7)(21,4)(21,7)** |
| stilt | | **(4, 15)** |
| farmhouse | | **(4, 24)** |
| twin cabin | | **(41, 33)(47, 33)** |
| lookout | | **(35, 44)** |
| chief lodge | | **(15, 47)(22, 47)** |
| porch (already) | | `(23+i*3, 36)` |

`plant_bed` refuses WALL/PLAZA and the 3-wide plaza arterial (`mid-1..mid+1` on **both** axes). It also **no-ops** unless `1 <= bx < size-1` and `1 <= bz < size-1` (on a 55-grid that is **1..53**). Default run: **12 south + 4 porch + 14 live pads + 4 inner-gate extras = 34** BED nodes (`grove_perf.json` R12 `n_beds: 34`; R10 was `n_beds: 30` pre-extra — **do not rewrite R10**; **do not rewrite R11**). Dist from plaza (27,27): south-row hypot **~22.0–31.8**; porch hypot **~9.1–10.3**; keep hypot **22.6 / 27.2**; cabin **31.1**; extras hypot **< 33**. `run_sim` calls `build_capital(55, n_agents)` then `claim()` 1:1. Live capital **18 inner + 4 extras**. Live extras at **`size+1`** (local **(31,56)(15,56)(56,15)(56,31)**) are **off the 55-grid** — a naive `plant_bed(31, 56)` **silently drops**. Sim extras **are on disk** at **`size-2`**: `(31,53)(15,53)(53,15)(53,31)`. **Keep/cabin pads are on disk.**

Schedule (identical live + sim): WAKE 0–1000, WORK 1000–8000, MEET 8000–10000, WORK2 10000–11500, WANDER 11500–12000, HOME 12000–13000, SLEEP 13000–23000, WAKE 23000–24000. Sim 400 steps × 40 ticks = 16000 → reaches SLEEP, so bed hits are counted.

Arrival: live sleep/home **2.8** (`jobs.js`); `atOrSteer` bed **3** / **2.5** (`runNightSleep`); sim bed hit hypot **&lt; 3**. Fallback with **no claimed bed**: plaza (`poi_life` + sim `goal_for`); `runNightSleep` also `findNearbyBed(..., 36)` with **`for (let dy = 0; dy <= 6; dy++)`** — stilt **oy+4** and lookout **oy+6** are visible. (Unrelated `jobs.js` `dy<=2` is brush-clear, not beds.)

---

## 2. Door aisle clearance (`test_grove_placement`)

Every house door is **south-facing on the north wall** (`doorSouth` at `oz`). +Z is south. NPCs walk **+Z through the door**.

`doorSouth` itself:

1. Places a real `jungle_door` (direction=2, lower+upper) so `navigation.open_door` works.
2. Clears **3** approach cells at **`z-1, z-2, z-3`**: dirt_path at `y-1`, air at `y` and `y+1`.
3. Interior first cell is **`(doorX, oz+1)`** — the aisle. Furniture here blocks pathing into the hut.

`test_grove_placement` fails if grove_village.js contains any of:

- `'ox + 3, oy + 1, oz + 1, "blast_furnace|furnace|crafting_table|smoker"'` — smith/kitchen in the door cell
- `'oreX, oy + 1, oz + 1, "oak_fence"'` — store ore fence in the double-door
- `'ox + 3, oy + 1, oz - 1, "barrel"'` — barrel on the **outside** 3-block approach
- `'ox + 2, oy + 1, oz + 2, ox + 7, oy + 1, oz + 2, "jungle_fence"'` — mess tables one block inside the doors
- `'ox + 1, oy + 6, oz + 1, "bed"'` — lookout/stilt bed on the ladder hatch

It also asserts civic pads do not overlap inside 55×55 (keep, store, kitchen, mason, porch) and outpost pads do not hit the wall; chief lodge **must** stay at `[14, 44]`. Keep pad assert is **`("keep", size - 13, 4, 11, 11)`** — do not move the keep to “fix” the east-ring hole.

Live comments that already encode the rule:

- Longhouse: bunks **along X on the sides**, not the center door column `ox+5`.
- Blacksmith: furnaces on the **back wall** (`z2-1`), never `(ox+3, oz+1)`.
- Kitchen: appliances on **back wall**; aisle `(ox+3, oz+1)` empty.
- Farmhouse porch: approach `(ox+3, oz-1..oz-3)` empty (composter/barrel on **side** posts).
- Mess hall: tables at **`oz+3` and `oz+5`** (two blocks inside).
- Store: aisle fences on wood/ore-label/food **flanks**, never double-door cells `ox+5` / `ox+6` at `oz+1`.
- Guest lodge: beds at **`oz+3`**, chest at `oz+4`, door at `ox+3`.
- Lookout: bed at **`(ox+3, oy+6, oz+1)` along X**, off ladder `(ox+1, oz)`.
- Keep: doors `kx+4`/`kx+5` at `kz`; interior `(kx+4/+5, kz+1)` empty; beds at **`kz+7`**, chests at **`kz+3`** (not the aisle).

**Do not** plant new beds at `(doorX, oy+1, oz+1)` or on the 3-block north approach. Keep tour must not stamp dirt_path into `(46,5)` / `(47,5)` or overwrite door/bed cells (`layPathCell` already refuses those, but a fat rect still wrecks interior planks/air that `pathSoilOk` would convert).

---

## 3. Why simulated agents #10 / #11 **missed** beds (past tense)

**Was assignment vs count. Not path graph. Not schedule. Now fixed in sim.**

R1 `grove_perf.json` (`kind: baseline`): `bed_pct: 83`, `agents_zero_bed: [10,11]`. At that time `build_capital` planted **`range(10)`** south-row cells and `claim()` walked 12 agents:

```python
# R1 (gone from disk):
for i in range(10):
    bx, bz = 4 + i * 2, size - 6   # 10 BED cells
claim(): beds = [n for n in nodes if n.kind == "bed"]  # len 10
for a in agents:                   # 12 agents, ids 0..11
    if bi < len(beds):
        a.bed = beds[bi]; bi += 1  # agents 10 and 11 never got a.bed
```

`goal_for` on `sleep`/`home`: if `a.bed` is None → plaza. Reach counter only increments when `a.bed` is set, so those two stayed at **0 bed hits**. 10/12 = **83.33%**. Work/meet stayed **100%** because every agent still had a workstation and the plaza node.

Refuted as causes for the R1 leftover pair:

- **Path graph** — agents 0–9 did reach (south-row spacing **2 &lt; maxEdge 14**; start may hop 28). If the graph were broken, more than two ids would be zero, and not specifically the last two.
- **Schedule** — 400 steps reach SLEEP (tick 13000+). Meet already 100%.
- **Live hut count** — capital already planted **18** beds vs roster **16**. The R1 sim flattened to a 10-bed south row and never planted the live porch.

**Disk now (`tools/poi_path_sim.py`) — keep south-row / porch / live pads / NE strip; add 4 inner-gate extras after the live-pad loop:**

```python
def build_capital(size: int = 55, n_beds: int = 12):
    for i in range(max(12, n_beds)):
        plant_bed(4 + i * 2, size - 6)   # i=10,11 → (24,49)(26,49)
    for i in range(4):
        plant_bed(23 + i * 3, 36)        # live capital porch
    for bx, bz in (
        (4, 6),      # cabin
        (43, 11),    # keep_w
        (49, 11),    # keep_e
        # longhouse, stilt, farmhouse, twin, lookout, chief …
    ):
        plant_bed(bx, bz)
    # NE keep strip (after south-row wp_bed):
    for x in (43, 49):
        for z in range(19, mid + 1, 8):
            nodes.append(Node(f"wp_keep{x}_{z}", x, z, "wp"))
```

`run_sim` → `build_capital(55, n_agents)` → **12** south-row + **4** porch + **14** live pads + **4** inner-gate extras = **34** nodes; `claim()` pins KEEP_BEDS then cabin then leftover. R7–R12: `claimed_keep_w=[0]`, `claimed_keep_e=[1]`, `claimed_cabin=[2]`; agents 3–11 south-row. R2–R12 `bed_pct: 100`, `agents_zero_bed: []`. Do **not** re-open `range(10)`.

Live residuals that **were** real and are **already patched** (do not re-patch):

- Outpost porch is no longer 3 bunks: `i < 11` skip mid±1 → **10** porch + 6 hut = **16** vs roster **16**.
- `scanBeds` dy **0..6** — lookout `oy+6` registers.
- `findNearbyBed` dy **0..6** — stilt **oy+4** and lookout visible.
- `addBedClusterWaypoints` after the work/gate spine in `poi_life.js` (dual-tree too). **Do not land this again.**
- `PATH_NET_VERSION = 2` rebuilds persisted 28-cap spines. **Do not land this again.**
- `v.kx || v.kitchenX` / `v.msx || v.masonX`. **Do not land this again.**

Still true (not the R1 83%):

- Warrior/guard/boss still **consume** `claimPOIsForEntity` bed slots even though they do not sleep there.
- Keep NE beds are **16.76** from the east gate (`maxEdge` **14**). Without a keep spoke **or** the sim NE strip they are hop-graph islands. **Both bridges are on disk.** Live dirt_path L is also on disk: `ensureTownCirculation` **does** call `layKeepAlleyPath` (278/282) — **not** rings+gate air only. `CIRCULATION_VERSION=2` retags keys. Farthest-from-plaza claim is **ON DISK**. Live extras-inside-r=33 is **LANDED** (gate radials, Chebyshev **29**). Worldgen **`CAPITAL_AHEAD [520, 640]`** / **`OUTPOST_AHEAD [240, 320]`** is **LANDED** (not 64–96 / 48–80). Sim inner-gate extras are **on disk** (`n_beds` **34**, grove_perf **R12**). Live extras stay at **`size+1`**. Live farm/mine hypot **36–39** is **V16**, not a 0-bed leftover. Not keep_e, not AHEAD, not `n_beds: 30`.

---

## 4. Recommended remaining ENGINEER work

Do **not** put extra beds in door aisles (`oz+1` on the door X), on the 3-wide mid arterial (`x or z in mid-1..mid+1` at plaza), or on WALL cells. Keep `test_grove_placement` strings absent.

**Already landed — do not re-patch:**

| Landed | File | Disk |
|--------|------|------|
| Sim ≥12 south-row + 4 porch | `tools/poi_path_sim.py` | `range(max(12, n_beds))` + `(23+i*3, 36)` |
| Sim live pads | `tools/poi_path_sim.py` | cabin **(4,6)**; keep **(43,11)/(49,11)**; lh/stilt/farmhouse/twin/lookout/chief |
| Sim NE keep strip | `tools/poi_path_sim.py` | `wp_keep{43,49}_{19,27}` — on disk; do not re-plant |
| Outpost south porch | `grove_village.js` | `i < 11`, `lx=1+i*3`, skip mid±1 |
| Lookout scan | `poi_life.js` `scanBeds` | `dy = 0; dy <= 6` |
| Nearby-bed fallback | `jobs.js` `findNearbyBed` | `dy = 0; dy <= 6` |
| Bed-cluster spokes | `poi_life.js` `addBedClusterWaypoints` | after work/gate; `HUT=8`; dual-tree same |
| Path-net rebuild | `poi_life.js` | `PATH_NET_VERSION = 2` |
| Bake/mason POI keys | `poi_life.js` | `v.kx != null ? v.kx : v.kitchenX`; `v.msx != null ? v.msx : v.masonX` |
| R2/R3 sim reach | `grove_perf.json` | bed **100**, zero_bed **[]** — **south-row claim** |
| R4 hop sample | `grove_perf.json` | **`isolated_beds: ["keep_w","keep_e"]`** — **pre-strip** |
| R5 hop sample | `grove_perf.json` | **`isolated_beds: []`**, `keep_isolated: false`, bed **100**, `agents_zero_bed: []` — sim graph only |
| R6 hop sample | `grove_perf.json` | work/bed/meet **100/100/100**, **`isolated_beds: []`** — **pre** keep-`claim()` |
| R7 keep-claim sample | `grove_perf.json` | `claimed_keep_w: [0]`, `claimed_keep_e: [1]`, keep_bed_hits **90/87**, work/bed/meet **100/100/100**, `isolated_beds: []` — **on disk; do not re-append R7** |
| R8 farthest-claim sample | `grove_perf.json` | work/bed/meet **100/100/100**, keep claimants **0/1** hits **90/87**, `isolated_beds: []`, `agents_zero_bed: []` — **on disk; do not re-append R8** |
| Sim keep `claim()` | `tools/poi_path_sim.py` | reserved KEEP_BEDS then cabin; `claimed_keep_w/e` in return — **do not re-land** |
| Live farthest-from-plaza claim | both `poi_life.js` trees | `claimPOIsForEntity` max `distXZ` to plaza — **ON DISK; do not re-pick** |
| Circulation key | both `grove_village.js` trees | `CIRCULATION_VERSION = 2`; key ``2:x,z`` — **do not bump again** |
| Keep east-alley L | both `grove_village.js` trees | `layKeepAlleyPath` from `ensureTownCirculation` **276** and `placeCapitalTown` **2340** — **do not add another call** |
| Capital extras inside scan r=33 | both `grove_village.js` trees | gate radials `[ox+mid+4, oz+size+1]`, `[ox+mid-12, oz+size+1]`, `[ox+size+1, oz+mid-12]`, `[ox+size+1, oz+mid+4]`; hypot **29.3 / 31.4 / 31.4 / 29.3**; Chebyshev **29 < 33** — **LANDED; do not move extras again** |
| grove_perf R9 | `grove_perf.json` | extras-not-landed **notes** — **do not rewrite R9** |
| grove_perf R10 | `grove_perf.json` | AHEAD land sample; work/bed/meet **100/100/100**, keep **0/1** 90/87; `n_beds: 30` pre-extra — **do not rewrite R10** |
| grove_perf R11 | `grove_perf.json` | `n_beds: 34`, work/bed/meet **100/100/100**, keep **0/1** 90/87, `agents_zero_bed: []`; `verify_npc_jobs_exit: 0` — **do not rewrite R11** |
| grove_perf R12 | `grove_perf.json` | `n_beds: 34`, work/bed/meet **100/100/100**, keep **0/1** 90/87, `agents_zero_bed: []`; `verify_npc_jobs_exit: 0` — **do not rewrite R12** |
| Live farm/mine hypot | `grove_village.js` | farm **36.1** / mine **38–39** **outside** walls — **V16 intentional**; sim `(6,27)`/`(51,27)` is 55-grid stand-in — **not** a 0-bed bug; **do not pull inside walls** |
| Sim inner-gate extras | `tools/poi_path_sim.py` | `(31,53)(15,53)(53,15)(53,31)` → **34** beds — **LANDED; do not re-plant** |
| Worldgen AHEAD | both `worldgen_villages.js` trees | `CAPITAL_AHEAD [520, 640]`; `OUTPOST_AHEAD [240, 320]`; **no** `nearPlayerTown` — **LANDED; do not retune** |

Mirror sibling `../packs/tikimod_bp/scripts/reactions/` if a dual-tree JS file changes.

### Remaining this round — none for RESEARCHER (farm/mine hypot **accepted**; verify **0**)

**No FIRST remaining on layout.** Live farm/mine hypot **36–39** outside walls is **V16 intentional**, not a leftover 0-bed bug (R1 was 10 south-row cells vs 12 `claim()`; R12 bed **100**, `agents_zero_bed: []`, `n_beds: 34`). Sim farm **(6,27)** / mine **(51,27)** are the **55-grid stand-in** (nodes must stay in `1..53`). Do **not** pull live farm/mine inside walls. `poi_path_sim.py` **blocked**. ENGINEER idle — no JS. `next= none`.

Plaza 7×7 vs 9×9 and `ROLE_WORK` builder `"plaza"` vs `"build"` stay as sim-vs-live notes, not land. Not remaining: sim extras / `n_beds: 30` / farm-mine hypot. Disk extras `(31,53)(15,53)(53,15)(53,31)` already yield `n_beds: 34` in grove_perf **R12** (bed **100**, `agents_zero_bed: []`, keep **0/1** 90/87, `isolated_beds: []`). R12 `verify_npc_jobs_exit` is **0**. Do **not** re-plant. Do **not** expand the 55-grid. Live extras stay at **`size+1`**.

Later (not first): jungle-only + chance **0.09 / 0.20** density; pavilion `[38,16]` still blocks a west keep wrap (east alley is enough). `scanBeds` early-out stays `>= 16` (A4). Worldgen AHEAD remains **[520, 640] / [240, 320]**. No `nearPlayerTown`.

Do not re-introduce through-pad keep rect. Keep pad stays `(size-13, 4)` 11×11. Interior (46,5)/(47,5) empty. Do not invent a shared-bed fallback that counts plaza as a bed hit. Do not move live extras off the gate radials. Do not retune AHEAD. Do not edit `poi_path_sim.py`.

### Leave alone this round

- `poi_life.js` — farthest-from-plaza bed claim **ON DISK**. `PATH_NET_VERSION=2`, kx/msx, spokes, `scanBeds >= 16` A4 lock. Do not re-pick claim. Do **not** raise scan radius (extras already inside r=33).
- `tools/poi_path_sim.py` — **blocked**. Inner-gate extras **ON DISK** `(31,53)(15,53)(53,15)(53,31)`. KEEP_BEDS pin stays. Farm **(6,27)** / mine **(51,27)** stay 55-grid stand-ins. Do **not** re-plant. Do **not** expand the 55-grid. Do **not** pull live farm/mine (hypot **36–39**) inside walls. grove_perf **R12** already has `n_beds: 34`.
- `grove_village.js` extras — **LANDED** gate radials hypot **29.3–31.4**, Chebyshev **29 < 33**. Inner beds capital **18** / outpost **16** vs roster **16**. No more porch loops. Do not add keep beds. Do not slide the keep. **Do not** re-plant `layKeepAlleyPath` call sites. **Do not** move extras again. **Do not** pull farm/mine inside walls.
- `jobs.js` MEET arrive **6**, sleep **2.8**, bed steer **3 / 2.5**. Industry skip of MEET is intentional (V19 miners keep digging). Pulse already calls `ensureTownCirculation` — do not add a second call site.
- `worldgen_villages.js` — AHEAD **LANDED** `[520, 640]` / `[240, 320]`. Do **not** retune. Do not put 64–96 / 48–80 back. Do not re-add `nearPlayerTown`.

---

## 5. Rules ENGINEER must not break

1. South-door interior `(doorX, oz+1)` empty; approach `oz-1..oz-3` path+air only. Keep aisle is `(kx+4/+5, kz+1)`.
2. Civic pads inside 55×55 must not overlap (`test_grove_placement`).
3. Chief lodge stays `[14, 44]`; outpost store stays `(ox+3, oz+18)`.
4. Campfire stays **south** of center; boss pad **north**.
5. Farm job stand stays on the **aisle**, not the water/crop cell.
6. Bed POI spacing **≤ 14** from another graph node (bed, waypoint, or work).
7. `STYLE_COUNT = 29`; do not reintroduce the forbidden furniture strings.
8. Keep pad stays **`(size-13, 4)`** / 11×11. Do not slide the keep to patch the east inner-ring hole.
9. Live farm stays west of west wall (`placeFarmPlot(ox-12, …)`, hypot **36.1**); live mine stays east of east gate (`ox+size+10`, hypot **38–39**). Do **not** pull them inside the 55-grid. Sim `(6,27)` / `(51,27)` is the stand-in. `poi_path_sim.py` is **blocked**.

---

## 6. Better grove placements (`worldgen_villages.js`)

Worldgen is **scripted exploration**, not vanilla structures. Pulse every `DUSK_POLL_TICKS * 3` = **600 ticks (~30s)**. Gate: `getRealmSettings().worldgenOutposts` (default on). Cap `MAX_VILLAGES = 48`. Ground Y from `resolveTownGroundY` / `findBuildSurfaceY` — **never player Y**.

| Knob | Disk / hole | Effect |
|------|-------------|--------|
| `CAPITAL_MIN_DIST` | **520** | no second capital (or any village) closer than 520 XZ |
| `CAPITAL_CHANCE` | **0.09** | 9% per player per pulse, then jungle check |
| `CAPITAL_AHEAD` | **[520, 640]** **LANDED** | sample ≥ min dist; discover-from-town **can** pass |
| Capital biome | `isJungleBiomeId` | id contains **jungle** or **bamboo** or **mangrove** — plains never get a capital |
| `OUTPOST_MIN_DIST` | **240** | vs every existing village |
| `nearPlayerTown` | **gone** | pulse no longer skips just because the player is in a town |
| `OUTPOST_CHANCE` | **0.2** | `if (Math.random() > 0.2) continue` → **20%** proceed |
| `OUTPOST_AHEAD` | **[240, 320]** **LANDED** | sample ≥ min dist |
| Outpost biome | any + `biomeTableFor` | flavor materials/spec; not jungle-locked |
| Footprint | capital **55**, outpost **33** | passed into `sampleGroundSpot` |

**AHEAD land is on disk** (both trees). Do not retune 520/240. Capitals still `continue` after a successful place. Jungle-only + chance **0.09/0.20** are the remaining density knobs if a later round wants more groves, not a bed-path hole.

Capital extras (`placeCapitalTown` after the inner pads) — **LANDED** gate radials, do not move:

| Extra pad | Local | Plaza-rel | hypot | Cheby | `scanBeds` r=33 |
|-----------|-------|-----------|------:|------:|-----------------|
| south of south gate (E) | `(mid+4, size+1)` | (4, 29) | **29.3** | **29** | **hit** |
| south of south gate (W) | `(mid-12, size+1)` | (-12, 29) | **31.4** | **29** | **hit** |
| east of east gate (N) | `(size+1, mid-12)` | (29, -12) | **31.4** | **29** | **hit** |
| east of east gate (S) | `(size+1, mid+4)` | (29, 4) | **29.3** | **29** | **hit** |

Style `15 + random*(STYLE_COUNT-15)` can be hammock (19) foot pad+(1,2) or guest lodge (26) feet pad+(1,3)/(4,3). Worst guest Chebyshev **32** (hypot can be **33.8** on the west-south pad) — scan is Chebyshev `x,z in [v±r]`, so feet **register**. Old corner pads `(8, size+4)` / `(size+6, 8)` / `(size+6, size-14)` / `(22, -10)` hypot **36.8–38.9** are **gone**.

---

## 7. Measured live hop graph (union-find, `maxEdge` 14)

Disk `addBedClusterWaypoints` uses **`HUT = 8`** (not 14). Greedy clusters, farthest 4 spokes, stride 8, cap 28:

| d from plaza | n | members |
|-------------:|--:|---------|
| 31.1 | 1 | cabin |
| 25.9 | 1 | stilt |
| 24.8 | 2 | keep_w, keep_e |
| 23.5 | 4 | lh_nw, lh_sw, lh_ne, lh_se |
| 23.2 | 1 | farmhouse *(5th; skipped if only 4 spokes)* |
| 21.7 | 2 | chief_w, chief_e |
| 18.8 | 1 | lookout |
| 18.0 | 2 | twin_w, twin_e |
| 10.3 | 1 | porch3 |
| 9.1 | 3 | porch0, porch1, porch2 |

Keep **is** in the farthest-4 with HUT=8 (3rd). Fresh capital + `PATH_NET_VERSION=2` lands a keep spoke. Old research that joined on **14** merged cabin+longhouse+stilt and listed keep as 2nd; that join radius is **gone**.

Keep vs nearest gate/work (all **&gt; 14** without a spoke/strip):

| Bed | Neighbor | dist |
|-----|----------|-----:|
| keep_e (22,-16) | defend_e (25.5, 0) | **16.38** |
| keep_e | gate_e (27, 0) | **16.76** |
| keep_w (16,-16) | scout/defend_n (0, -25.5) | **18.61** |
| keep_w | gate_e / gate_n | **19.42** |

Results:

| Graph | Isolated beds |
|-------|----------------|
| Capital work/gate spine only (23 wp) | **keep_w, keep_e** |
| Capital + bed spokes (28 wp, HUT=8, keep in top 4) | **none** (live hop graph) |
| Outpost beds+works, **zero** waypoints | **none** (cabin 17 hypot still ≤14 from lumber_gx) |
| Sim live pads, **no** NE strip (R4 `grove_perf.json`) | **keep_w, keep_e** (2/30); cabin connected via stilt→farmhouse→`wp_x` |
| Sim live pads **+ NE keep strip** (R5 JSON) | **none** (`isolated_beds: []`) |

Miner at mine (39,0) → cabin (-23,-21) hypot **65.5** (needs the graph). Miner → keep_e hypot **23.3** (start/goal 28 would skip hops if the agent is at the mine; farm (-36,-2) → keep_e hypot **59.7** needs hops). Hop graph is connected (R5–R12 `isolated_beds: []`, `keep_isolated: false`, work/bed/meet **100/100/100**). Fresh `placeCapitalTown` groves have the east-alley L. Old capitals get it on the **first** `ensureTownCirculation` pulse after script reload (`layKeepAlleyPath` is in that function — **not** rings+gate air only). `CIRCULATION_VERSION=2` retags keys so old session entries miss once and re-lay the L. Do not bump again. Live farthest-from-plaza claim is **ON DISK**; leftover beds are the plaza porch, not keep_e. grove_perf **R10** is pre-extra (`n_beds: 30` — **do not rewrite**). grove_perf **R11** extras land (`n_beds: 34` — **do not rewrite**). grove_perf **R12** is latest: `n_beds: 34`, work/bed/meet **100/100/100**, `agents_zero_bed: []`, keep **0/1**, `verify_npc_jobs_exit: 0`. Disk sim extras are **LANDED**. AHEAD knobs are **LANDED**. Live farm/mine hypot **36–39** outside walls is **V16 intentional**; sim farm **(6,27)** / mine **(51,27)** are 55-grid stand-ins — **not** a leftover 0-bed bug. Do **not** retune worldgen. Do **not** edit `poi_path_sim.py`. `next= none`.

DISCOVERY: live farm/mine hypot 36-39 outside walls is V16 intentional; sim farm (6,27)/mine (51,27) 55-grid stand-in not a 0-bed bug; R12 100/100/100 n_beds 34 verify 0 zero_bed [] keep 0/1; poi_path_sim blocked; ENGINEER idle | src=grove_perf.json | next= none
