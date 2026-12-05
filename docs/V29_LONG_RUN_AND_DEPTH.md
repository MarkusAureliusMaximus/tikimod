# V29 — Long-run harden + NPC depth (supper, lantern, mason patrol)

**Seat:** DESIGNER R1 + **R3 hypot patch** (CRITIC fences + RESEARCHER 2.9.0 matrix) · product SoT `Minecraft_Tiki_Mod_dev/`  
**Land:** this file only (no JS). ENGINEER implements after CRITIC pass.  
**CRITIC wrap:** `verification/R2_V29_CRITIC.md` PASS-WITH-FENCES. Three must-nots bind land.  
**Does not supersede:** V28 `CAPITAL_SIZE=81` / `OUTPOST_SIZE=45` pads · door-aisle empty · keep interior aisle · `DIG_MS=3000` · mouth `mx+2` · `collectTrunk` xz bound 2 · module cap **≤16 JS** · Script **2.9.0** · no `minecraft:dweller`.  
**Does supersede:** uncapped `persistVillageList` write · `cullPathMarkers` gate **36** · shaman uncapped plaza **and day-shrine** torches · dusk rescue TP of shaft miners · night-skip counting shaft miners as `adults` · R1 text that used `itemUseOn` / pulse-`alive` claims / `isTownFabricColumn` as wall.

**Pins:** `@minecraft/server` **2.9.0** · `min_engine_version` `[1,26,0]` · pack **1.4.41** · freeze label unchanged in S1 boot line.  
**DP string cap:** **32767** bytes/key (`docs/R2_BEDROCK_LIMITS.md`). Write trim **30000**.

---

## 0. Why long sessions break (measured on disk)

| Risk | Disk now | Fail mode after hours |
|------|----------|------------------------|
| `persistVillageList` | `JSON.stringify(list)` **no length cap** (`grove_village.js` persistVillageList) | 48 fat recs → `ArgumentOutOfBoundsError` → village list stops saving; jobs attach to stale cache |
| `persistVillageBoard` | trim **>30000** → last 24 keys → `{}` | OK — copy this helper |
| `tikimod:village_pois` | `savePois` stringify **no trim**; beds **56** + wp **40** per town | 4–5 bootstrapped towns overflow 32767; silent catch → POI graph freezes |
| `tikimod:npc_poi_claims` | stringify **no trim**; `releaseStalePOIClaims` is a **no-op** (`poi_life.js:844`); drop only `entityDie` | dead ids grow if die-path misses; **unload must not** unstick beds |
| `path_marker` | spawn on miss; cull only if count **≥36**, period **45000** ms | single capital ≈ 24 leash + 5 role ≈ 29 → **never culls**; teleport-fail respawns duplicates |
| `rec.extras.push` | plant **4** style ints; builder does **not** push today | next builder-extra land without cap → list JSON bloat |
| dusk rescue | XZ dist only; **teleport(home)** includes **Y** | miner at shaft Y, wander XZ > **120** → TP to surface home; shaft empty |
| night-skip | `adults` includes shaft miners; skip if `home ≥ ceil(0.75*adults)` | 3 miners underground still count; skip fires; climb maps desync |
| shaman torches | night: 8 plaza spots, `canBuildAt` only (`jobs.js:5060`); **also day** shrine 35% (`:5030`) | plaza carpet of `tikimod:tiki_torch` |
| in-memory Maps | pulse prunes some ids; **not** `adultJobSeeded` / `carryPending` / `lastAmbientAt` | `lastAmbientAt.clear()` at size **200** resets cooldowns → ambient spam |
| `npc_mind` | V28 spec **only** — identifier absent in JS | gatherer/miner forget last tree / gallery across pulses |

`LEASH_SLOTS = 24` (jobs.js). Capital roster = **15** NPCs + **1** boss (`spawnTownRoster` 16 rows). One town fits. Two populated towns **>24** — extras already `fluidWalk` (do **not** mint `follow_slot_24` this sprint; BP event list is the bind).

---

## 1. Locked numbers (harden)

| Knob | Now | **V29** |
|------|----:|--------:|
| DP write trim | board only 30000 | **all world JSON keys 30000** |
| `MAX_VILLAGES` | 48 | **48** (unchanged) |
| `rec.extras` length | 4 at plant | **≤8** |
| `cullPathMarkers` min count | 36 | **24** |
| cull period | 45000 ms | **45000** |
| Role markers / village | 5 (plaza/mine/lumber/store/farm) | **5** |
| Hard marker cap | none | **24 + 5×popVillages** then force untagged/dupes |
| Dusk soft XZ | 48 (`DUSK_HOME_DIST`) | **48** |
| Dusk rescue XZ | 120 (48×2.5) | **120** |
| Miner dusk skip | none (Y still TPs) | skip TP if miner and `loc.y ≤ home.y - 6` |
| Night-skip shaft exclude | none | miner with `loc.y < v.y - 8` **not** in `adults` or `home` |
| Climb hop ΔY | ≤2.0 | **≤2.0** |
| Climb hop gap | 300 ms | **300** |
| Climb backoff | 3 fails → 8 s | **keep** |
| `DIG_MS` | 3000 | **3000** |
| Chat budget | 15000 ms / village | **15000** |
| Baby cap | tikiCount **≥22** skip | **22** |
| Script modules | 16 | **≤16** |
| `PATH_NET_VERSION` | 3 | **3** (no bump) |
| `CAPITAL_SIZE` / `OUTPOST_SIZE` | 81 / 45 | **81 / 45** |

### 1.1 World JSON keys — same trim contract

Apply the **board** pattern (`stringify > 30000` → drop oldest → else `"{}"` last resort **never** for `village_list`).

| Key | Module | Trim if >30000 |
|-----|--------|----------------|
| `tikimod:village_list` | grove_village.js | slim recs §1.2; then `dropFarthestOutpost`; **never drop last capital**; refuse write if still >30000 (keep **previous** cache). Set `villageListCache` **after** a successful `setDynamicProperty` — disk today caches **before** the write |
| `tikimod:village_board` | grove_village.js | already last-24 / `{}` — **keep** |
| `tikimod:village_pois` | poi_life.js | persist **≤4 LRU** villages (last `bootstrapVillagePOIs`); per village beds **slice(0,32)**, works **24**, waypoints **40** |
| `tikimod:npc_poi_claims` | poi_life.js | trim **byte cap only** (stringify >30000 → drop oldest **dead** keys). Drop a claim **only** on `entityDie` (`releaseDeadPOIClaim`). **REJECT:** pulse `alive` / `getEntities` missing → unclaim. `releaseStalePOIClaims` stays a no-op |
| `tikimod:village_supplies` | jobs.js | already live-key filter; still trim if >30000 (drop farthest vkeys) |
| `tikimod:mine_state` | mining.js | slim numeric fields only (already); trim oldest vkeys if >30000 |
| `tikimod:board_asks` / `build_pads` / `forest_day` / `town_upgrade` | grove_village.js | same 30000 |
| grove_rites offer/favor/totem/decree/settings | grove_rites.js | same 30000 |

Do **not** store voxel grids or building templates in DP. `tikimod:npc_mind` stays **per-entity** (V28 blob, ≤512 chars).

### 1.2 Slim village rec (encode path only)

`persistVillageList` must encode a **slim** copy, not the live object graph:

Keep: `x,y,z,kind,size,gx,gy,gz,mx,my,mz,fx,fy,fz,sx,sy,sz,kx,ky,kz,msx,msy,msz,dockX,dockY,dockZ,lumberX,lumberZ,bellX,bellY,bellZ,bossX,bossY,bossZ,grottoX,grottoY,grottoZ,offerX,offerY,offerZ,statusX,statusY,statusZ,boardX,boardZ,biome,spec,orchardX,orchardZ,extras`.

Drop on encode: transient job claims, nested Maps, duplicate derived hypot fields.

`extras`: array length **≤8**. Old `number[]` (style ints) legal. New pushes `{s:style,x,z}`. If length >8 → `slice(-8)`.

### 1.3 Path marker leak

`placePathMarker` / `placeLeashMarker` may spawn on teleport fail (jobs.js spawn after `pathMarkers.delete`). V29:

1. `cullPathMarkers` runs if count **≥24** (not 36).  
2. Always delete **untagged** markers.  
3. Dedup `tikislot:N` and `tikiv:VK + tikirole:R` (keep first valid).  
4. After `prunePoiCache`, remove markers whose `tikiv:` is not in `liveKeys`.  
5. Never spawn a second marker for an occupied slot — if `slotMarkers.get(slot)` invalid, search `maxDistance` **48** (not 128) then spawn **one**.  
6. World cap: `24 + 5 * popVillages`. If over, remove untagged then oldest untagged-by-keep-set.

`LEASH_SLOTS=24` stays. Overflow NPCs: `fluidWalk` only (existing comment).

### 1.4 Dusk vs shaft (dusk_return_lite.js + jobs.js)

`tryDuskReturn` today: XZ `distSq`; rescue `entity.teleport(home)` **with home Y**.

V29 order inside `tryDuskReturn` **before** teleport:

1. Hired (`tikimod:companion_of`) skip — keep.  
2. If `typeId` is `tikimod:tiki_miner` **and** `loc.y <= home.y - 6`: `duskHandledDay.set(id, day); return` — **no TP**.  
3. If `|loc.y - home.y| > 8` **and** type is miner: same skip (covers hall at y=0 vs surface 64).  
4. Else existing soft **48** / rescue **120** XZ rules.  
5. Rescue TP allowed only when XZ >120 **and** `|loc.y - home.y| ≤ 8`.

`atOrSteer` already skips gate leash when `kind` starts with `mine` or `|dy|>2`. Keep.

HOME/SLEEP in jobs: if miner and `loc.y < mouth.sy - 4`, goal = climb toward `mouth.sy` (existing climb assist), **not** bed, until `loc.y >= mouth.sy - 2`. Then bed.

`tryVillageNightSkip`: miners with `loc.y < v.y - 8` excluded from **both** `adults` and `home`. Warriors/guards still awake (existing). Skip still requires player within **70** XZ and `adults≥3`.

### 1.5 Pulse Map hygiene (jobs.js + dusk_return_lite.js)

Each job pulse, for entity-id Maps: delete ids not in `alive` (extend the existing loop):

`adultJobSeeded`, `carryPending`, `pathStep`, `scoutTrail`, `equippedTools` (already), `expandStep`, `seedsGiven` (already), `lastWave` (already).

Village-key Maps: delete keys not in `liveKeys` (extend existing `chestCache` loop):

`lastMarketAt`, `lastQuotaAt`, `lastRequestAt`, `courierStep`, `brushPathStep`, `canopyBridgeStep`, `slowBuildStep`, `lastBellAt`, `nightSkipDone`, `shaftEnterMsgAt`, `lastMineDeliverAt` (vk), `lastFarmAt`, `outpostRoadStep`.

`dusk_return_lite.js`: if `lastAmbientAt.size > 200` or `lastGuardAlertAt.size > 200`, **prune** entries older than `ROLE_AMBIENT_COOLDOWN_MS` — **do not `.clear()`** (that re-opens spam). `duskHandledDay` prune `d < day-1` stays; also prune ids not seen this poll when size >200.

Debug only: `world.getDynamicPropertyTotalByteCount()` at most **1 / 120 s**, log if `> 200000`. Not a job-tick tax.

---

## 2. Three NPC systems (existing modules only)

No 17th script. `world.afterEvents` stay in `main.js` (FRAMEWORK). Jobs still 10 s pulse (`DUSK_POLL_TICKS=200`).

### 2.1 S1 — Mess supper (jobs.js + poi_life.js + grove_village.js)

Vanilla analog: villager mingle / feast. Tiki: **mess hall dinner** during MEET.

| Knob | Value |
|------|------:|
| Phase | `PHASE.MEET` only (ticks **8000–10000**) |
| Trigger | `storeFood ≥ 4` **and** village has mess POI |
| Cost | **1** `storeFood` per village per day index |
| Cooldown | 1 supper / village / `dayIndex()` (absoluteTime/24000) |
| Path nearR | **6** |
| FX | `mob.villager.yes` + `minecraft:heart_particle` on NPCs within **12** of mess |
| Chat | 1 line, still under **15000** ms budget |
| Cap attendees steered | **8** civic: host, chief, baker, storekeeper, farmer, 2 villagers, shaman. **This sprint: no miners/gatherers** (industry skip MEET at `jobs.js:548`) |

**Mess POI**

- Capital pad (V28 table): mess style 14 call **(4, 59)** AABB 10×8. Persist `rec.messX = ox+4+5`, `rec.messZ = oz+59+4` (stand at interior, not door aisle). Door aisle stay air.  
- Outpost: no mess building — **skip S1** (do not invent a hall).  
- `bootstrapVillagePOIs`: `registerPOI(v, "mess", rec.messX, rec.y+1, rec.messZ)` when set.  
- `ROLE_WORK.baker` stays `bake`. Supper is a **MEET overlay**, not a new workstation claim.

**Flow (one pulse) — run inside the existing MEET block**, not before the industry skip.

1. If phase ≠ MEET → return.  
2. If `lastSupperDay[vk] === day` → return.  
3. If no mess POI or `storeFood < 4` → return.  
4. Steer the **civic 8** to mess (kind `mess`, skipGate false). Do **not** hook miners/gatherers this sprint.  
5. When **baker or storekeeper** `nearR≤6` **and** ≥3 NPCs in r=12: `storeFood -= 1`, stamp day, FX, chat `§6The mess hall fills — fruit and bread under the beams.§r`.  
6. Act WAVE 1 pulse then existing MEET plaza is **not** required that block (supper replaces plaza for those 8). Bell (`ringPlazaBell`) still allowed if already due.

Do **not** spawn item entities. Do **not** `fill()` tables every pulse.

### 2.2 S2 — Inner-ring lantern walk (jobs.js `runShaman` + `runGuard`)

Vanilla analog: golem / villager lanterns. Tiki: **capped torch circuit** on the inner ring (V28: 2-wide, cells 2–3 inside wall).

| Knob | Value |
|------|------:|
| Posts | **8** (N, NE, E, SE, S, SW, W, NW) at Chebyshev `half-3` from plaza, Y = `v.y+1` |
| Cap | **16** `tikimod:tiki_torch` in column scan r=`half+2`, y=`v.y`..`v.y+3` |
| Place / pulse | **1** |
| Relight | if cell is air under existing torch-post and count ≥16: FX only, no 17th torch |
| Sound / particle | `fire.ignite` + `minecraft:basic_flame_particle` |
| Night | shaman walks next post (time/400 % 8) — **replace** current 8 plaza-corner `setBlock` (`jobs.js:5060`) |
| Day | shaman stays shrine (keep); **delete** day shrine `setBlock` tiki_torch (`jobs.js:5030`, 35%) |
| Guard | night: after gate stand, if shaman busy and post count <8, guard may place **1** on a dark post (`getBlock` air) |

**Count rule:** `getBlock` at most **8 + 1** cells per pulse (the 8 posts + feet). Do **not** O(r²) scan the whole town for torches. Cap is **posts occupied** (0–8) plus at most **8** extra plaza/shrine torches already planted = 16. If 8 posts lit, shaman **walks** the circuit with FX, places **zero**.

Shaman `setBlock(..., "tikimod:tiki_torch")` at random plaza **forbidden** once S2 lands. Scout trail torches (`step % 8`) stay but **do not** increment the inner-ring cap (different band).

Protected: never replace bed/door/chest/ladder/`tiki_wood`/wall log.

### 2.3 S3 — Mason ring patrol + path stitch (jobs.js `runMason` + advanced_workers.js)

Vanilla analog: iron golem village roam + villager work at stonecutter. Tiki: mason **walks inner ring**, repairs **one** cell.

| Knob | Value |
|------|------:|
| Presence | first pulse: mason yard (`msx,msy,msz`) nearR **5** (keep) |
| Then | circuit same 8 posts as S2, one hop / pulse |
| Wall repair | if cell is air **on the wall ring** Chebyshev `max(\|x-v.x\|,\|z-v.z\|) == townHalf(v)`: `set` **1** `jungle_log`, cost `storeOre ≥ 1` → `storeOre -= 1` |
| Path stitch | else if arterial dirt_path missing (`x` or `z` in mid±1): `placeAccessFloor` **1** cell, `PATH_FLOOR_MS=1200` |
| Pace | wall repair uses `DIG_MS=3000` village-shared; skip if cooldown hot |
| Skip | gate 3-wide (`villageGates`); door aisle; keep-west band x **61–66** z **6–16** (capital 81); mine mouth; y≤-60 |
| Never | `isTownFabricColumn` as “should-be-wall” — that helper is Chebyshev **`≤ half+3`** (whole town + 3 envelope). Filling it plants logs in interiors. **REJECT.** |
| FX | `dig.stone` + `minecraft:critical_hit_emitter` (Working; do not remap to happy) |

`runMason` today: presence then `storeOre += 1` + cobble into chest every pulse — **unbounded ore** long-run. V29:

- Cobble deposit only if `storeOre < 64` **and** mason at yard (not on ring).  
- `storeOre += 1` at most **1 / 15000** ms / village (chat budget clock).  
- Ring patrol when `storeOre ≥ 2` (has material to repair).

Reuse `placeAccessFloor` / `isProtectedWorkerId` from `advanced_workers.js` (`jobs.js` already imports `placeAccessFloor`). Wall predicate: `townHalf` equality + skip list. Do **not** call `isTownFabricColumn` for S3 repair.

---

## 3. Item + FX (2.9.0 legal · no new JS file)

Src: `docs/R1_BEDROCK_FX_AND_ITEM_EVENTS.md`. `main.js` already subscribes `itemCompleteUse` (idol) and blueprint `playerInteractWithBlock` + `itemUse`. Extend **those** handlers. **Do not** subscribe `world.afterEvents.itemUseOn` — **absent** on 2.9.0; the existing `if (world.afterEvents.itemUseOn)` branch is dead. Block-use = `playerInteractWithBlock` or `itemStartUseOn`.

**Allowed particles (Working wiki; spawn raw, un-remap in `jobs.js` `BEDROCK_PARTICLES`):** `minecraft:villager_happy`, `minecraft:heart_particle`, `minecraft:basic_flame_particle`, `minecraft:critical_hit_emitter`, `minecraft:crop_growth_emitter`, `minecraft:totem_particle`. Rites already spawn `totem_particle` unmapped.  
**Do not spawn (leak/broken):** `mobflame_emitter`, `colored_flame_particle`.  
**Sounds:** `dig.stone`, `dig.wood`, `fire.ignite`, `mob.villager.yes`, `random.levelup`, `note.bell`, `random.eat`, `random.pop`. `Dimension.playSound` pitch **≥0.01**, volume **≥0**.  
**Item events (2.9.0, no beta):** `itemCompleteUse`, `itemUse`, `playerInteractWithBlock`, `entityHitEntity`. **Not** `itemUseOn`. `entityItemPickup` optional, not G1 proof.

### 3.1 Upgrade existing items

| Item | Now | V29 |
|------|-----|-----|
| `tikimod:canopy_fruit` | food 4 / sat 0.6, no script | same `itemCompleteUse` subscriber as idol: `random.eat` + `crop_growth_emitter`; if player XZ < **48** of a village, `regeneration` **40** ticks amp **0**. Cooldown **8000** ms / player |
| `tikimod:grove_idol` | regen **100** ticks + 1 happy particle | **4** `basic_flame_particle` at ±0.6 xz + `totem_particle` at head; regen **100** keep; cooldown **25000** keep |
| `tikimod:grove_spear` | damage 6, no hit FX, **no** `use_modifiers` | `entityHitEntity` if damager holds spear: `critical_hit_emitter` at hit loc. Throttle **400** ms. Do **not** add `use_modifiers` (would block swings) |
| `tikimod:vine_whip` | damage 4, no `use_modifiers` | `entityHitEntity` + `evocation_fang_particle` (Working), pitch 1.15, throttle **400** ms |
| `tikimod:tiki_mask` | grotto/plaza rite exists | on complete rite: extra **4** happy particles (no new effect amp) |
| `tikimod:canopy_satchel` | chest 3 | gatherer already equips; after deposit (`carry.wood` dump) 1 `random.pop` at gatherer |
| `tikimod:grove_blueprint` | plant | unchanged |
| `tikimod:bark_greaves` / `root_sandals` | armor | unchanged stats; optional step `heart_particle` **forbidden** (spam) |

### 3.2 New item — `tikimod:grove_drum` (JSON + main.js wire)

Call supper / plaza without a 17th module.

| Field | Value |
|-------|-------|
| ID | `tikimod:grove_drum` |
| Stack | **1** |
| Use | `itemCompleteUse` only. **Copy idol JSON:** `minecraft:food` (`can_always_eat`, `using_converts_to` self) + `use_modifiers` + `use_animation` + BP `cooldown`. Without food+duration, complete-use **never fires** |
| Cooldown | category `grove_drum`, **20** s BP + script **20000** ms |
| Near village r | **32** |
| Effect | `ringPlazaBell` (existing 28000 ms gate) **and** if MEET-window or `storeFood≥4`, stamp supper eligible (S1 may fire same pulse) |
| FX | `note.bell` + `villager_happy` |
| Recipe | 3 `jungle_planks` + 1 `leather` + 1 `tikimod:canopy_fruit` (shapeless or 2×2) |
| Trade | gatherer table: **1** drum for **8** emerald, `max_uses` **4** (no Script restock — L14 WONTFIX) |

RP: item texture + lang `item.tikimod:grove_drum.name=Grove Drum`. No attachable required this sprint (held as icon). Geometry optional.

`constants.js` + `content.js` row. **Not** a new script file.

### 3.3 Job FX pass (jobs.js `playFx` only)

| Event | Sound | Particle | Cap |
|-------|-------|----------|-----|
| S1 supper | `mob.villager.yes` | heart | 8 NPCs × 1 |
| S2 torch place | `fire.ignite` | flame | 1 / pulse |
| S3 repair | `dig.stone` | `critical_hit_emitter` | 1 / pulse |
| Fell (existing) | `dig.wood` | `crop_growth_emitter` ok as dust stand-in; or keep happy | keep |
| Dig (existing) | `dig.stone` | flame | keep |
| Climb first (existing 60 s) | — | — | keep |
| Fruit eat | `random.eat` | `crop_growth_emitter` | player |

Watchdog: extra `getBlock` ≤ **9** / shaman pulse (S2 posts). Vein BFS still **≤16**. No second forest ring on the same gatherer pulse (V28 §7.10).

---

## 4. Module map (≤16 — do not add)

| File | V29 work |
|------|----------|
| `scripts/main.js` | fruit / drum on existing `itemCompleteUse`; spear/whip `entityHitEntity`. **No** `itemUseOn`. Dead `itemUseOn` branch may be deleted |
| `scripts/constants.js` | `GROVE_DRUM_ID`, drum cooldown **20000** |
| `scripts/content.js` | drum row |
| `reactions/index.js` | no new reaction id |
| `reactions/jobs.js` | S1–S3, marker cull 24, Map prune, night-skip exclude, mason ore cap, supper overlay, satchel pop |
| `reactions/poi_life.js` | mess POI; `savePois` 30000 + LRU **4**; claims byte-cap + `entityDie` only |
| `reactions/dusk_return_lite.js` | miner Y skip; ambient prune not clear |
| `reactions/grove_village.js` | slim persist; extras ≤8; messX/Z on capital plant; 30000 list |
| `reactions/advanced_workers.js` | mason calls `placeAccessFloor` (already exported) |
| `reactions/forestry.js` | no change unless `npc_mind.lastTree` (V28 leftover — land if not present, still this file) |
| `reactions/mining.js` | mine_state 30000 trim; `npc_mind.lastShaftY` if missing |
| `reactions/grove_rites.js` | favor/offer 30000 trim |
| `reactions/grove_awaken.js` | idle |
| `reactions/ceremonial_greeting.js` | idle |
| `reactions/favor_notice.js` | idle |
| `reactions/worldgen_villages.js` | idle |

`npc_mind` (V28): land in jobs read/write on gatherer/miner if still missing. Entity DP, not world map.

JSON/RP (not JS modules): `items/grove_drum.json`, recipe, `item_texture.json`, `en_US.lang`, gatherer trade row.

---

## 5. Coupled locks (same ENGINEER PR)

| Old | V29 |
|-----|-----|
| `persistVillageList` bare stringify | 30000 + slim + never drop last capital; cache **after** write |
| `cullPathMarkers` `< 36` return | `< 24` return |
| `lastAmbientAt.clear()` | prune-by-age |
| shaman plaza **and day shrine** `setBlock` tiki_torch | S2 8-post / cap 16; strip `:5030` and `:5060` |
| `runMason` `storeOre += 1` every pulse | +1 / 15000 ms, cap 64, then ring |
| S3 wall via `isTownFabricColumn` | Chebyshev **`== townHalf(v)`** + skip gates / aisle / keep-west / mouth. **REJECT** fabric-as-wall |
| dusk `teleport(home)` for deep miner | skip if miner Y ≤ home.y-6 |
| night-skip shaft miners in `adults` | exclude `loc.y < v.y-8` |
| `rec.extras` unbounded future push | length ≤8 |
| `savePois` all villages | LRU **4**, beds persist **32** |
| claims = pulse `alive` | **REJECT.** Byte cap + `entityDie` only |
| idol completeUse only | + fruit + drum on **same** `itemCompleteUse`; spear `entityHitEntity` |
| `itemUseOn` subscribe | **REJECT** (not in 2.9.0) |

**Do not break:** V28 pad table · `stampVillageSize` no 55→81 · `inOrchardAABB` · mouth `mx+2` · climb ΔY≤2 · `DIG_MS` · door-aisle forbids · keep corridor x 61–66 · `PATH_NET_VERSION=3` · waypoint cap 40 · `scanBeds` ≥24 / >56 · G1/M1/B1/L1 oracles · S1 boot log string · no dweller · no `runInterval` · `releaseStalePOIClaims` no-op.

---

## 6. Offline oracles (extend `tools/verify_npc_jobs.py`)

Live client DEFER. PASS = empty err lists.

### P1 — persist trim (static)

- `grove_village.js` `persistVillageList` contains `30000` (or shared helper name used by board).  
- `poi_life.js` `savePois` contains `30000` **or** LRU/slice identifiers (`slice(0, 32)` beds / waypoints 40).  
- Fail if `persistVillageList` is still only `JSON.stringify(list)` + `setDynamicProperty` with no length check.  
- Fail if `villageListCache = list` still runs **before** `setDynamicProperty` in that function.

### P2 — marker cull (static)

- `cullPathMarkers` gate is **24** not **36** (`length < 24` or `all.length < 24`).

### P3 — dusk shaft (static)

- `dusk_return_lite.js` `tryDuskReturn` contains `tiki_miner` **and** a `home.y` / `loc.y` compare before `teleport`.  
- Fail if the only `teleport` is unconditional after XZ rescue.

### S1 — supper (static)

- `poi_life.js` `registerPOI` / bootstrap contains `"mess"`.  
- `jobs.js` contains `storeFood` decrement on a mess/supper path **or** identifier `lastSupperDay` / `mess`.  
- `grove_village.js` capital plant assigns `messX` or `oz + 59`.

### S2 — lantern (static)

- `runShaman` night path contains cap **16** or post count **8**.  
- Fail if night shaman still `setBlock` tiki_torch with only `canBuildAt` and `Math.random` (no cap).  
- Fail if day shrine still `setBlock(..., "tikimod:tiki_torch")` (`:5030` pattern).

### S3 — mason (static)

- `runMason` contains `placeAccessFloor` **or** `townHalf` equality used as wall ring.  
- Fail if S3 repair calls `isTownFabricColumn` as the should-be-wall test.  
- `storeOre += 1` not on an unguarded per-pulse path (cooldown or cap 64 in same function).

### I1 — drum/fruit (static)

- `constants.js` `GROVE_DRUM_ID` or `tikimod:grove_drum`.  
- `main.js` `itemCompleteUse` handles fruit **or** drum in addition to idol.  
- BP `items/grove_drum.json` has `minecraft:food` **and** `use_modifiers`.  
- Fail if `main.js` **adds** a new `itemUseOn` subscribe (existing dead `if (world.afterEvents.itemUseOn)` may be removed).

G1/M1/B1/L1 **unchanged** from V28.

---

## 7. ENGINEER order

1. Shared 30000 persist helper in `grove_village.js`; wire `persistVillageList`; cache **after** successful write.  
2. `savePois` trim + LRU 4. Claims: byte-cap + `entityDie` only — **do not** filter by pulse `alive`.  
3. Marker cull 24 + liveKey despawn.  
4. Dusk miner Y skip + night-skip exclude + Map prune + ambient prune-by-age.  
5. Mason **ore cap** (`+1 / 15000 ms`, `< 64`).  
6. Capital `messX/Z` + mess POI + S1 overlay **inside MEET**; no miner/gatherer attendees.  
7. S2 8-post / cap 16 — strip **day** `:5030` **and** night `:5060` uncapped `setBlock`.  
8. S3 patrol: wall Chebyshev **`== townHalf`**; skip gates / aisle / keep-west / mouth; `placeAccessFloor` on arterial; **never** `isTownFabricColumn` as wall.  
9. Fruit/drum on existing `itemCompleteUse` (drum copies idol `food`+`use_modifiers`); spear/whip `entityHitEntity`. Un-remap Working particles in `jobs.js`. **No** `itemUseOn`.  
10. `npc_mind` if still missing (V28).  
11. `python tools/verify_npc_jobs.py` (DEV SoT). Dual-tree `packs/` only after green.  
12. Pack triple **1.4.41**. Do **not** rewrite S1 boot line.

Root process-mirror `grove_village.js` still `CAPITAL_SIZE=55` — **out of product SoT**; do not “fix” by editing repo-root JS as if it were the pack.

---

## 8. Acceptance (operator when home)

| ID | Watch | PASS | FAIL |
|----|-------|------|------|
| **P-live** | Play **>30 min**, one capital | No script errors in content log; NPCs still path; board/sign still write | Watchdog hang; villages “forget”; marker dummies pile up |
| **S1** | MEET (sun high-mid), food on shelf | Crowd at **mess** (SW halls), hearts, food ticks down 1 | Everyone plaza only; food 0-spam |
| **S2** | Night | 8 inner-ring torches, shaman walks them, **no** plaza carpet | Torches flood plaza |
| **S3** | Break one dirt_path on arterial **or** one inner wall log | Mason walks over, one cell returns | Mason stands at yard minting cobble forever |
| **Dusk-shaft** | Miner mid-ladder at sunset | Stays on column / climbs; **not** snapped to bed Y | Miner pops onto plaza |
| **I1** | Eat fruit in town; use drum; swing spear | Hearts / bell / flame | No FX; drum plants a village |

Live G1–L1 still **DEFER** until `docs/OPERATOR_NPC_DEPTH.md` marked.

---

## 9. Non-goals this sprint

- 17th JS module · dweller / `behavior.work` restock (L14 WONTFIX) · `CAPITAL_SIZE` retune · 30th building style · iron golem · GameTest · `runInterval` · process-mirror 55 file · Mode C packaging blobs · `world.afterEvents.itemUseOn` · POI-claim drop on chunk unload · S3 wall-fill via `isTownFabricColumn`.
