# R1 RESEARCH — Vanilla villager layers vs Bedrock-legal NPC/colonist vs Tiki grove

**Seat:** RESEARCHER · **Round:** 1 / 40 · **Session:** `session-20260826-064128`  
**Product SoT:** `Minecraft_Tiki_Mod_dev/`  
**next=** `Minecraft_Tiki_Mod_dev/docs/V28_NPC_DEPTH.md` (DESIGNER)  
**No product JS land.**

---

## 0. How to read this

Facts from opened files / wiki. Java MineColonies + Millénaire are **design refs only** (cannot ship). Verification without a live client is **Python voxel + static extract**, not GameTest (beta experiment) and not BDS (this repo’s `Dedicated_Server.txt` failed to open `server.properties`).

---

## 1. Vanilla villager layers (Bedrock vs Java)

Sources: https://minecraft.wiki/w/Villager · https://wiki.bedrock.dev/entities/village-mechanic · https://minecraft.wiki/w/Iron_Golem · https://minecraft.fandom.com/wiki/Village_mechanics

### 1.1 Job-site POI / bed / meeting

| Layer | Java | Bedrock | Tiki today |
|-------|------|---------|------------|
| Job-site claim | 48-block cubic search; keep nearest ~5 POIs | Village-wide list: **16 xz / 4 y** of unclaimed job sites; unemployed claims **first on shared list** even if far / inaccessible | Script registry in `poi_life.js` (`tikimod:village_pois`). **No** `minecraft:dweller`. |
| Bed | 1 claimed bed / adult | Same; `minecraft:dweller` `inhabitant` + `can_find_poi` | 1 bed claim, farthest-from-plaza sticky (`claimPOIsForEntity`) |
| Meeting | Bell | POI type `meeting_area` | Plaza + planted `bell` (`placePlazaBell`) |
| Engine POI API from Script | none | none (BP components only) | V25: “cannot use engine village POI linking” — **confirmed**: zero `minecraft:dweller` / `minecraft:scheduler` / `minecraft:behavior.work` in BP |

Bedrock-legal **native** path (wiki.bedrock.dev):

- `minecraft:dweller` `{dwelling_type:"village", dweller_role:"inhabitant", can_find_poi:true, can_migrate:true}`
- Known POI types: `bed`, `jobsite`, `meeting_area`
- `minecraft:behavior.work` `on_arrival` → `minecraft:resupply_trades`
- `minecraft:behavior.mingle` for gather
- `minecraft:scheduler` swaps component groups by time

**Do not turn Tiki NPCs into dwellers.** `can_migrate` steals them into nearby vanilla villages. `behavior.work` restocks **trades**, it does not dig shafts or fell trees. Keep script POI for industry; optional: leave the planted bell as a visual gather cue only.

### 1.2 Schedule (ticks 0–23999)

**Bedrock employed** (wiki):

| Tick | Phase |
|------|--------|
| 0 | Work |
| 2000 | Wander |
| 8000 | Gather (bell) |
| 10000 | Work |
| 11000 | Home |
| 12000 | Sleep |
| 13000 | Home |
| 14000 | Sleep |

**Tiki** (`poi_life.js` `getSchedulePhase`):

| Tick | Phase |
|------|--------|
| 0–1000 | WAKE |
| 1000–8000 | WORK |
| 8000–10000 | MEET |
| 10000–11500 | WORK2 |
| 11500–12000 | WANDER |
| 12000–13000 | HOME |
| 13000–23000 | SLEEP |
| 23000–24000 | WAKE |

Delta vs BE: Tiki WORK starts at 1000 not 0; MEET window 8000–10000 matches BE gather 8000; Tiki has one long SLEEP 13000–23000 instead of BE sleep/home flip 12000–14000. Miners/gatherers **skip MEET** (`jobs.js` + `poi_life.js`) — intentional industry, unlike vanilla.

### 1.3 Gossip / popularity

**Java gossip types** (NBT `Gossips`): `major_negative` (kill villager, weight −5, max 100), `minor_negative` (hit, −1, max 200), `major_positive` (cure self, +5, max 20, never shared, no decay), `minor_positive` (nearby cure), `trading` (+2/trade, max 25). Decay every **20 min**. Share with cost. Reputation = Σ(value × multiplier). Prices + iron-golem hostility.

**Bedrock:** village **popularity** table (approx): cure +10, first join +5, attack −1, kill −2, baby attack −3, kill golem −5. Range about −30..30. Bad reputation makes naturally-spawned iron golems hostile (≤ −15 popularity or ≤ −100 reputation). BE price: discounts yes; some sources say BE will not raise above default.

**Tiki:** per-player **favor 0–100** (`grove_rites.js` gifts / host stick). **No** NPC-to-NPC gossip graph. **No** golem hostility from favor. Request board is stock-chat, not a memory.

### 1.4 Restock

- Work at claimed job-site restocks exhausted trades **≤ 2× / day**.
- Java: must **path to job-site**. `LastRestock`, `RestocksToday`; two restocks in 10 min then wait ≥ 10 min.
- Bedrock extra: sources claim **linked bed required** to restock (does not have to sleep).
- Tiki: `minecraft:economy_trade_table` on gatherer/miner/villager/chief/host/scout/shaman/guard/warrior. **No** script `resupply_trades` / work-gated restock. Trades are always-on tables.

### 1.5 Raids / panic / golems

| Layer | Java | Bedrock | Tiki |
|-------|------|---------|------|
| Panic | Flee hostiles (LOS, range by type) | **Run circles around a bed** on raid or bell ring | BP `minecraft:behavior.panic` (fire/lava/campfire/lightning) + `avoid_mob_type` monster/zombie/illager dist 12. Script `tryDefenseCall` nudges warriors to wall mids. **No** raid-wave / bell-panic-to-bed. |
| Iron golem | Gossip+panic summon (5 villagers / 3 if panic) | Village: **≥20 beds, ≥10 villagers, 75% worked last day, 100% bed-linked**, player sim volume, spawn 16×6×16 around center, max 2 | Tiki **are** wood golems. No extra iron-golem summon. Roster has warrior/guard/boss. |
| Raid | Villagers hide; one rings bell | Panic circles | Defense chat + wall bias if **outside** walls; inside → plaza hold (`V19_NPC_HARDEN.md`) |

### 1.6 Pickup / share / nutrition

Vanilla: 8 hidden slots; pick bread/carrot/potato/beetroot; farmers harvest/plant; share food if surplus ≥ 24; breeding willingness from food.

Tiki gatherer/miner BP: `minecraft:behavior.pickup_items` max_dist 4, `can_pickup_any_item: true`. Script `tryPickupNearby` on forage. Chief has `share_items`. Babies spawn from gather-chest food ≥ 8 (`entity_born`, no `minecraft:breedable` — crash history). **No per-NPC saturation / hunger gating work.**

### 1.7 Preferred path (BE-only)

Dirt path cost **0**; cobble/planks/stone_bricks cost 1; other 3; jump expensive. Tiki miner JSON: `preferred_path` + `annotation.open_door` + `using_door_annotation` + `blocks_to_avoid` fire/lava/campfire. Matches vanilla BE pathing layer.

### 1.8 Farmer / librarian extras (BE)

Farmers plant/harvest. Librarians may inspect bookshelves (BE, verify). Tiki farmer is a **claimed villager role** tending west plot → food shelf, not vanilla farmer AI.

---

## 2. Tiki systems vs those layers (inventory)

| Vanilla layer | Tiki module | Gap vs “aware colony” |
|---------------|-------------|------------------------|
| Job-site POI | `poi_life.js` ROLE_WORK map + bootstrap | Script-only; shared mine POI for multi-miner |
| Schedule | `getSchedulePhase` | Close to BE; industry skips MEET |
| Gossip | favor ledger (player↔grove) | No NPC↔NPC memory |
| Restock | economy_trade_table always on | No work-at-station restock |
| Raid | `tryDefenseCall` + night warrior | No raid-to-bed / bell panic |
| Golem spawn | roster warriors | n/a (they *are* golems) |
| Panic | BP panic + avoid_mob | Fire-centric; not raid-circle |
| Pickup | BP pickup + script forage | Forage loot table is **random jungle items**, not world drops |
| Work that changes the world | `mining.js` / `forestry.js` / builder in `jobs.js` | See §§4–6: loot tables + random styles |

Already-present “awareness” (do not re-land as new): sticky goals ~35s, job claims, storm shelter, dusk return XZ, request board chat, chief decrees, status board, social glance, uncrowd, night watch, gift wave, circulation graph, climb SNAP, no-cut path.

**Script module cap:** `scripts/` is **16 files** (`verify_npc_jobs.py` fails if >16). New layers fold into `jobs.js` / `poi_life.js` / `forestry.js` / `mining.js` / `grove_village.js` — **no new module**.

---

## 3. Bedrock-legal NPC / colonist mods (design, not copy)

| Pack | What it layers | Legal notes | Steal for Tiki |
|------|----------------|-------------|----------------|
| **Living Villager NPC** (VillagerEnjoyer, CurseForge, stable Script v1, no Beta API, 1.26.20+) | 14 personalities, sneak-interact dialogue, honor bar per player, job quests, merchant caches | Stable API — same constraint as Tiki | Personality is **flavor**. Honor ≈ existing favor. Quests ≈ `ceremonial_greeting.js` `tryHostQuest`. Do not add chat spam (V19 chat budget). |
| **Jerry’s Colonies** (Jerryeatsbeans, MCPE 1.21 ads) | Job-block roles; automated farm/mine/gather/build; upgradable buildings | Addon, not Java | Same **surface** as Tiki. Depth = **need-driven jobs + real block IO**, not more role names. |
| **Odyssey NPCs** (RomanCraftOfficial, stable API, 1.26.x) | Quests, shops, patrols, factions, companions, menu UI | Collect-quest **delta tracker** (chest/craft/trade without chat spam) | Request-board **item delta** instead of timed chat. Patrols ≈ warrior night. |
| **nox7/minecraft-bedrock-npc-pack** (archived village-system → npc-pack) | Schedule + jobs; merchant visits; tavern-before-bed; **unloaded-chunk manager**; **chunked async** block work so main tick yields | Official Script API | Tick-budget: large scans already need pulse/DIG_MS. Unloaded chunks: Tiki already must not drop POI claims (`releaseStalePOIClaims` no-op). |
| **Helpful Villagers** (MR-SIR2525) | Convert unskilled→builder via crafting table; heal with food; share crops ~65s | Bedrock addon | Food-heal; share already on chief. |
| **NPC Pathmaker** | Waypoint routes, lava/pits as walls | **Requires Beta APIs** | **Illegal for ship pack** (Tiki pins stable `@minecraft/server` 2.9.0). Path graph already in `poi_life.js`. |
| **NPC Expansion / Talking Villagers** | Skins, voice lines | Surface | Skip voice spam. |
| **Vanilla BP villager clone** | dweller+scheduler+work | Legal BP | **Wrong** for custom industry (see 1.1). |

**Pattern of “sophisticated” Bedrock NPC packs:** (1) stable Script, no beta; (2) per-player reputation; (3) job routines that **mutate blocks**; (4) UI/board instead of chat; (5) yield on big scans. Tiki has 1–3 partial; weak on **need-driven construction** and **world-true mine/fell**.

---

## 4. Java design refs only

### 4.1 MineColonies (https://minecolonies.com/wiki)

Layers that make it feel “aware”:

1. **Request system** — citizen asks item → Warehouse → Courier. If missing, **craft chain** (stairs → planks → logs) then player if no crafter.
2. **Work orders** — BUILD / UPGRADE / REPAIR / REMOVE queued; builder searches orders; cannot build above **own hut level**; must build own hut first.
3. **Housing cap** — tavern then residences; extra citizens require houses.
4. **Needs / happiness** — saturation (>14 food happier), house level, **guard coverage** (2 guards / 3 citizens), colony vs individual happiness.
5. **Miner** — shaft **first to hut-gated Y**, **then** branch nodes; **vein-follow** when ore is seen; needs pick/cobble/planks/fences/torches; 3×3-ish nodes in modern design; platforms every ~3–4 Y; GUI picks active level.
6. **Forester** — wood for construction, not decoration spam.
7. **Builder AI** — blueprint → resource bucket → place **one block**, not `placeVariedBuilding` all-at-once.

Tiki analogs: storehouse + storekeeper + scout courier (partial); request board **chat** (not item graph); builders `placeGroundedBuilding` **random `STYLE_COUNT`** (`jobs.js` ~5534); mine is phase machine (shaft → hall → 3×3) but **loot is RNG** (`pickLoot`), not vein-follow.

### 4.2 Millénaire

Culture villages; **reputation with leader** unlocks player house plots; **project list** — building starts only if **resources + free footprint**; specialized producers before goods exist; marriage → labor; player-controlled village: player **picks building + location**, NPCs still gather and construct.

Tiki analog: favor + Grove Blueprint plant-all-at-once capital. Runtime extras are random styles on `findClearBuildSite` ring, not a project list.

### 4.3 Portable “sophistication stack” (Bedrock-legal)

Priority for DESIGNER (tick-cheap first):

| P | Layer | Bedrock-legal how | Tiki hook |
|---|--------|-------------------|-----------|
| P0 | **Work orders** for builders | JSON list on village DP: `{need:"housing", style:0, pad}` | Replace `Math.random()*STYLE_COUNT` |
| P1 | **Need rules** | beds < adults → house; storeFood low → kitchen/farm; no smith furnace → style 8; else prestige | `nextTownUpgradeNeed` already exists for walls — extend to buildings |
| P2 | **Miner reads block** | `getId` before `set air`; if `ore`/`raw_` put **that** item in mine chest; else cobble; optional 3×3 vein BFS cap 16 | `mining.js` `advanceMine` / `pickLoot` |
| P3 | **Gatherer any overworld log** | Keep `isLog`; **tighten** stem filter; search wild **before** orchard cap | `forestry.js` + `runGatherer` |
| P4 | **Restock at WORK POI** | On WORK phase + hypot to workstation < 3, fire trade refresh if API allows; else document “tables always on” | economy_trade_table has no script restock on stable 2.9 — **may be BP-only** `minecraft:behavior.work` which we will not add. Treat as **wontfix** unless Designer finds a stable event. |
| P5 | **Gossip lite** | Per-NPC Map playerId→{pos,neg} decay every 24000 ticks; MEET phase share to neighbor; favor already 0–100 | fold into `jobs.js` trySocialGlance |
| P6 | **Raid override** | If monster near town: civilians HOME/bed; warriors walls (partially exists) | `tryDefenseCall` |
| P7 | **Hunger gate** | If storeFood==0, WORK speed / DIG skip (not chat) | supplies DP |
| P8 | **Uncramped layout** | Raise `CAPITAL_SIZE`; min AABB gap | `grove_village.js` — wait DESIGNER numbers |

---

## 5. Gatherer — any tree? (G1)

### 5.1 Code (opened)

`forestry.js`:

- `LOG_TO_SAPLING` keys: oak/birch/spruce/jungle/acacia/dark_oak/mangrove/cherry/pale_oak **logs** + oak_wood + jungle_wood + stripped_jungle_log.
- `isLog`: `LOG_SET.has(id)` **OR** (`_log` OR `_wood` OR `stem`) AND not `stripped_bamboo`.
- `findNearbyTree`: startR = `max(36, minR)`; ring r+=3, 24 angles; soil dirt/grass/podzol/mud/moss/rooted; height ≥ 4 logs; canopy leaves; skip `tikimod:`; skip `inOtherGrove`; skip town fabric neighbors; skip logNeighbors≥5 (wall lines).
- `forestGatherMinR` = `ceil(half*1.45)+8` → capital **48**.
- `collectTrunk`: BFS 6-dir + diagonals xz; **abort if `abs(cx-ox)>2` or `abs(cz-oz)>2`** (5×5 column, comment says “2×2 jungle”); y oy-1..oy+32; cap 80; skip townish.
- `fellTreeImmediate`: air the trunk, leaf decay if no live log, plant matching sapling.
- `depositWood`: preferred logId else jungle_log else oak_log.

`jobs.js` `runGatherer`:

- First `findNearbyTree` from plaza with minR=`forestGatherMinR` (wild, **not orchard**).
- Daily cap `forestFellCount`: 6 (or 10 if board wood ask) then **orchard tend** (`jungle_sapling` only) — “wild canopy rests today”.
- Forage phases 6/8: **random jungle loot table** (bamboo/vine/cocoa/melon/canopy_fruit/berries/jungle_sapling/moss) — **not** world tree species.
- `MAX_GATHERERS = 3`.

### 5.2 Facts vs user “any tree”

| Species | `isLog` | sapling map | `findNearbyTree` soil/leaf | `collectTrunk` ±2 |
|---------|---------|-------------|----------------------------|-------------------|
| oak/birch/spruce/acacia/jungle 1×1 | yes | yes | yes if height≥4 + leaves | yes |
| jungle 2×2 / dark_oak 2×2 | yes | dark_oak yes | yes | 2×2 fits in ±2 |
| mangrove | yes (log) | propagule | mud ok | trunk yes; roots are `mangrove_roots` **not** logs — not felled as wood |
| cherry / pale_oak | yes | yes | yes | 1×1 ok |
| crimson/warped stem | **yes** (`stem`) | fallback oak sapling | nether soil fails overworld check | n/a in grove |
| **pumpkin_stem / melon_stem / attached_*** | **yes** (`includes("stem")`) | oak sapling | farmland ≠ dirt → usually skip | **filter bug** if on dirt |
| bamboo | no (unless stripped_bamboo excluded only) | — | — | forage plants jungle_sapling anyway |
| mushroom_stem | yes substring | oak | — | |

**G1 is not “jungle-only” in `isLog`.** It **is** orchard/jungle-biased in: forage loot, orchard fallback saplings, mine timber `jungle_log`, `LOG_TO_SAPLING` missing stripped_* except jungle, and **daily fell cap** that **stops wild felling**.

`collectTrunk` ±2 is **not** a species filter; it can miss wide mangrove/azalea canopies and can **bleed** into a second trunk 2 blocks away.

### 5.3 G1 oracle (no live client)

Python voxel in product `tools/verify_npc_jobs.py` (DEV SoT):

1. Mirror `isLog` / `collectTrunk` / `saplingFor` (pure functions).
2. **G1-pos:** for each id in  
   `oak_log, birch_log, spruce_log, acacia_log, dark_oak_log, mangrove_log, cherry_log, pale_oak_log, jungle_log`  
   plant column y=64..69 + leaves at top + grass under, tree at xz (80,0) with village at (0,0) size 55 (minR 48). Assert find returns that species, fell → air + matching sapling, wood≥4.
3. **G1-2x2:** jungle_log 2×2 at (80,0); collectTrunk length ≥ 8.
4. **G1-neg-stem:** `pumpkin_stem` `isLog` must be **false** after fix (today would fail this oracle — **product change**).
5. **G1-neg-orchard:** grid of jungle_sapling only inside r<40 → `findNearbyTree` None.
6. **G1-jobs-wire:** static: `runGatherer` calls `findNearbyTree` **before** orchard block; `forestFellCount` cap must not be the only path when `hasTree`.

Live DEFER: content-log line with `logId`. Do not invent PASS.

---

## 6. Miner — 3×3 tunnels + actual ore (M1)

### 6.1 Code (opened)

`mining.js`:

- `DIG_MS=3000` shared/village; `MIN_MINE_Y=-54`; never `y<=-60`.
- Shaft: **2×2** air + ladder `facing_direction=5` at (sx,y,sz); west cobble backing; **chest is sx-2, never written**.
- Landing: 3×3 pad east, barrel + torch off walk.
- Shallow: `tunnelMain2x2` (2 wide × 2 high + cobble floor).
- Deep y≤0: `tunnelMain3x3` (w −1..1, h 0..2 air = **3 wide × 3 high**, cobble floor; supports jungle_fence + log + torch).
- Sides: `tunnelSide1x2` 2×2 spur.
- Hall: y=0, `HALL_W=5` `HALL_LEN=30` `HALL_H=5`, furnace/blast_furnace, chests every 5, rails.
- Levels: `LEVEL_SPACING=15`, `BRANCH_MAX=14`.
- **`pickLoot(level, deepY)` is a Math.random table** (cobble/coal/raw_iron/… relics). **Does not `getBlock` the cell being cleared.**
- `sup.ore += 1` on dig pulses regardless of block id.
- Smelt: virtual ore → ingots + `putInChest` via jobs hauler to **surface mine chest**.

### 6.2 Vs MineColonies / user “actually mining”

MC miner: **sees ore → mines the vein**. Tiki: **paints air + rolls a loot table**. Offline `test_sim_mine_pulse_chain` only increments a Python `shaft` counter — **not** a 3×3 voxel.

### 6.3 M1 oracle (no live client)

Python voxel cube of `stone` 16×80×16, mouth at y=64:

1. Port `placeShaftLevel` / `tunnelMain3x3` / `placeHallSlice` cell writes.
2. Run N pulses of the **real phase fields** (`phase, shaft, hallStep, branch, dir, level`) copied from `advanceMine` control flow (not `advanced_miner_plan` alone — that file’s plan helper is a **different** state machine than `mining.js`).
3. Assert:
   - shaft cells air at (sx, y, sz) and (sx+1,y,sz) for y from surface down to 0;
   - ladder command recorded;
   - chest cell **unchanged**;
   - at y=0, hall volume air width 5 for `hallStep` slices;
   - at first industrial gallery, **3×3 air** (w=3,h=3) along dir.
4. **Ore-true (requires ENGINEER land):** seed `iron_ore` on gallery path; after dig, that cell air **and** chest/sup contains `raw_iron` (or `iron_ore`), **not** a random relic. Until land, oracle **fails** “actual ore” — do not PASS M1 on RNG `pickLoot`.
5. Static already: `tunnelMain3x3`, `MIN_MINE_Y`, mouth `mx+2`. Keep.

GameTest `assertBlockPresent` would prove this **in-engine** but `@minecraft/server-gametest` is **experimental / Beta APIs** (learn.microsoft.com GameTest getting started). **Cannot ship in product pack** (BEDROCK_COMPAT: stable 2.9.0, no beta). Separate test pack = HUMAN.

BDS: `Dedicated_Server.txt` shows 1.26.34.3 then **Error opening file: server.properties** — not a working harness this session.

---

## 7. Builder — correct buildings (B1)

### 7.1 Plant-time templates (capital)

`placeVariedBuilding` styles 0–28 (`STYLE_COUNT=29`). Capital **plants a fixed pad list**, not a need queue:

```
[3,3,0] cabin 7×6
[13,3,1] longhouse 11×6
[3,12,2] stilt 6×6
[3,22,9] farmhouse
[15,20,7] granary
[38,23,8] blacksmith
[38,16,3] pavilion 7×7
[35,3,4] market
[30,3,5] watchtower 4×4×8
[21,16,6] well
[40,31,10] twin cabin
[32,43,12] lookout
[38,42,13] shrine
[4,43,14] mess
[14,44,11] chief lodge  LOCKED
keep (size-13, 4) = (42,4) 11×11  LOCKED
store (mid-16, mid+6) 11×9
kitchen (4, mid+5) 7×6
mason (size-12, mid+10) 6×5
```

Signatures (opened `placeCabin` / `placeLonghouse` / `placeBlacksmith` via STYLE map):

| Style | Must-have relative blocks (oracle keys) |
|------|------------------------------------------|
| 0 cabin | `jungle_door` south at `(floor(w/2),1,0)`; bed `(1,1,d-3)`; chest; log corners; **not** furniture in door aisle |
| 1 longhouse | 4 beds along X sides; door `(5,1,0)`; no bed on `ox+5` aisle |
| 8 smith | furnaces on **back wall**, never `(ox+3, oz+1)` (`test_grove_placement` already string-bans this) |
| 3 pavilion | columns + carved_pumpkin — **not housing** |

### 7.2 Runtime builders (`jobs.js`)

- `placeGroundedBuilding(..., Math.floor(Math.random()*STYLE_COUNT), ...)` — **random 0–28**, including wells/pavilions, **not** “needed housing”.
- `placeSlowBuildStructure`: uses `listBuildPads` if any, else catalog 15+ extras / vine arch / gazebo / bamboo.
- `expandVillage`: access corridors first (`advancedBuilderPlan`), then bless tree, slow-build, brush paths.
- Wood gate: idle if `storeWood < 2`; house if ≥6.

**B1 “correct building” ≠ random style.** Need a **work-order** + **footprint signature check**.

### 7.3 B1 oracle

1. **Template replay:** Python dict voxel; execute the same `set`/`fill` offsets extracted from each `placeX` function (or a frozen signature table DESIGNER owns). Assert door/bed/chest/furnace keys.
2. **Capital AABB:** no overlap of pads (existing `test_grove_placement` civic overlap) **plus** min gap (new L1).
3. **Need-build:** given `{adults:16, beds:12, hasSmith:false}` next order is housing style ∈ {0,1,2,9,10,11,26} not {3,6,15…}. **Fails today** — ENGINEER land.
4. Runtime place vs template: same signature function after `placeGroundedBuilding` in voxel.

`test_grove_placement` today is **string-absent furniture** + pad coords — not geometry.

---

## 8. Grove spacing (L1)

Opened `grove_village.js` + `GROVE_LAYOUT_RESEARCH.md`:

- `CAPITAL_SIZE=55` (wall square), `OUTPOST_SIZE=33`, mid 27 / 16.
- Inside walls: `abs < half-0.6` → **<26.4**.
- Plaza live **9×9** moss; sim **7×7**.
- Farm hypot **36.1** west **outside**; mine mouth **38–39** east **outside** — V16 intentional. Do not pull in.
- Keep ↔ market gap **x=40–41** (2 blocks). Pavilion `[38,16]` blocks a west keep wrap.
- 3-wide arterials on mid. Inner ring 2-wide cells 2–3 inside wall — **overlaps keep interior** (path cell skip logs).
- Worldgen: capital min dist **520**, jungle/bamboo/mangrove; outpost **240**.

**Vanilla villages** space houses along roads typically **8–16** (jigsaw). **MineColonies** roads 3–5 between hut AABBs. **55×55** with keep 11×11 + store 11×9 + 15 styles + kitchen/mason/mess/lookout is **packed civic**, not a cramped farm/mine (those are outside).

### 8.1 Numbers for DESIGNER (research, not a decree)

Odd sizes so `mid = floor(size/2)` stays integer center:

| Size | mid | inner (size-2) | vs 55 extra per side | Notes |
|------|-----|----------------|----------------------|--------|
| 55 | 27 | 53 | 0 | current |
| **73** | 36 | 71 | +9 | +18 width; one extra ring of 8×8 pads |
| **81** | 40 | 79 | +13 | two extra rings; closer to vanilla hamlet |

Layout rules to encode in L1 oracle (independent of final size):

1. Building AABB Chebyshev **gap ≥ 4** (3-wide dirt_path + 1).
2. Plaza moss **radius ≥ 5** (11×11) if size≥73.
3. Keep east alley **≥ 4** clear (today alley at `size-2`).
4. Farm still **west of west wall**; mine **east of east gate** (offsets scale with size: farm `ox-12`, mine `ox+size+10`).
5. Chief lodge stays **south of store**; keep stays **NE** (do not slide keep to “fix” packing — GROVE_LAYOUT_RESEARCH lock).
6. `scanBeds` r = `size/2+6`; extras must remain inside that Chebyshev.
7. Path graph `maxEdge=14` still binds bed spacing — larger town needs **more waypoints** or raise cap 28 (today `slice(0,28)`). **If size grows, PATH_NET cap must grow** or keep/cabin isolate again.

Sim `poi_path_sim.py` is **blocked** at 55-grid; nodes no-op outside `1..53`. Expanding live size **without** unblocking sim is OK if L1 oracle is AABB math, not the 55 stand-in.

---

## 9. Bedrock Script API constraints (1.26 / `@minecraft/server` 2.9.0)

Opened `docs/BEDROCK_COMPAT.md` + Microsoft Learn Dimension APIs + wiki.bedrock.dev/scripting/script-server:

| API | Status | Use for oracles / features |
|-----|--------|----------------------------|
| `Dimension.getBlock` | stable | `undefined` if **chunk unloaded** — live verify needs loaded volume |
| `setBlockType` / `setBlockPermutation` / `fillBlocks` | stable in 1.26 docs | Tiki still uses `runCommand setblock` / `fill` |
| `/setblock destroy` drops | **Script cannot** replicate destroy-drops | fell/mine = air + spawn item / chest insert |
| `system.runTimeout` | required | project **forbids `runInterval`** |
| `system.runJob` generators | wiki: time-slice large loops | plant-time fills already huge; job pulse must stay DIG_MS 3000 |
| Dynamic properties | stable | village list, mine state, POI, supplies, forest day — JSON size limits apply |
| `world.structureManager` | stable 1.26 | could dump a planted capital to `.mcstructure` **in a running world** — not offline |
| `@minecraft/server-gametest` | **experimental** | assertBlockPresent — **not in ship pack** |
| `@minecraft/server-admin` / net | BDS only | not family Windows host |
| `minecraft:dweller` / scheduler | BP stable | legal but wrong (1.1) |
| Module count | pack rule ≤16 JS | at cap |

Tick budget already: job pulse ~10s, DIG_MS 3000 shared, chat 1/15s/village, scanBeds step=2, findNearbyTree 24 angles × r-step 3.

---

## 10. Verification without a live client — decision

```
LIVE CLIENT     = HUMAN only (LOCK)
GAMETEST/BETA   = cannot ship; optional later test pack
BDS THIS REPO   = not running (server.properties missing)
STRUCTURE DUMP  = needs running world
PYTHON VOXEL    = only paid offline proof for G1/M1/B1/L1
STATIC MARKERS  = existing verify_npc_jobs — necessary, not sufficient
PLAN-STRING     = advanced_miner_plan ≠ mining.js world writes
```

Wire new tests into **`Minecraft_Tiki_Mod_dev/tools/verify_npc_jobs.py`** (ROOT=`parents[1]` → `Minecraft_Tiki_Mod_dev/behavior_packs/...` **exists**).

Harness root `tIKIMOD/tools/verify_npc_jobs.py` ROOT=`parents[1]` → **`tIKIMOD/behavior_packs/` ABSENT** (sibling is `packs/`). I-test on harness copy may fail pathing before product regressions. **Do not silently swap I-test to DEV.** Escalate path to LEAD.

Oracle credit: `oracle_credit_only=True` — voxel tests must **run** and exit 0; do not claim live G1/M1/B1/L1.

---

## 11. Suggested oracle IDs (for DESIGNER V28)

| ID | Offline shape | Pass condition | Live |
|----|---------------|----------------|------|
| **G1** | voxel 9 species + 2×2 jungle + neg pumpkin_stem + neg orchard-only | all species found+felled; stem false; orchard None | DEFER logId |
| **M1a** | voxel shaft+3×3+hall geometry | air volumes + chest KEEP | DEFER |
| **M1b** | voxel seeded iron_ore → chest | **blocked until** `getId` land | DEFER |
| **B1a** | style 0/1/8/11 signature replay | door/bed/furnace keys | DEFER |
| **B1b** | need-queue | housing if beds<adults | blocked until work orders |
| **L1** | AABB gap + plaza r + farm/mine outside + size | gap≥4 (or DESIGNER number); farm/mine hypot > half | DEFER |

---

## 12. What “aware” looks like without fake chat

Do **not** add more `msgNear` industry lines (V19 budget). Awareness = **observable world**:

- Dawn: leave claimed bed → claimed workstation (already).
- Work: miner **opens stone/ore cells you can walk**; gatherer **stump + sapling of that species**; builder **places the building the board asked for**.
- Meet: plaza clustering (already) + gossip share (silent DP).
- Dusk: HOME (already) + defense override to beds.
- Hungry grove: work slows when storeFood=0.
- Request board: **item delta** / next work order on the sign (`writeSign` exists), not a new chat spam.

---

## Sources (opened)

- `Minecraft_Tiki_Mod_dev/behavior_packs/tikimod_bp/scripts/reactions/{forestry,mining,grove_village,jobs,poi_life}.js`
- `Minecraft_Tiki_Mod_dev/behavior_packs/tikimod_bp/entities/tiki_gatherer.json`
- `Minecraft_Tiki_Mod_dev/tools/verify_npc_jobs.py`
- `Minecraft_Tiki_Mod_dev/docs/{V16,V17,V18,V19,V20,V21,V25,V27,BEDROCK_COMPAT}.md`
- `Minecraft_Tiki_Mod_dev/GROVE_LAYOUT_RESEARCH.md`
- https://minecraft.wiki/w/Villager
- https://wiki.bedrock.dev/entities/village-mechanic
- https://wiki.bedrock.dev/scripting/script-server
- https://learn.microsoft.com/en-us/minecraft/creator/documents/scripting/world-apis
- https://learn.microsoft.com/en-us/minecraft/creator/documents/gametestgettingstarted
- https://minecolonies.com/wiki/systems/request
- https://minecolonies.com/wiki/buildings/miner
- https://minecoloniesmoddesign.fandom.com/wiki/Miner_AI
- CurseForge Living Villager NPC / Odyssey NPCs; Jerry’s Colonies writeup; github.com/nox7/mc-bedrock-villager-system
