# V30 — Next slice after 1.4.41 (dawn kitchen, baby play, courier hops)

**Seat:** DESIGNER R9 + **R11 C1 hypot** (`verification/R10_V30_CRITIC.md` REJECT live-FIFO) · product SoT `Minecraft_Tiki_Mod_dev/`  
**Land:** this file only (no JS). ENGINEER lands T1–T3; **skip `saveClaims`**. RESEARCHER may patch §4 numbers in-place.  
**Shipped (do not re-land):** pack **1.4.41** · V29 persist 30000 · cull **24** · dusk miner Y-skip · S1 mess civic · S2 8-post lantern cap **16** · S3 wall `== townHalf` · grove_drum · `tikimod:npc_mind` write on miner/gatherer.  
**Does not supersede:** V28 81/45 pads · V29 three must-nots · `DIG_MS=3000` · mouth `mx+2` · `collectTrunk` ±2 · `PATH_NET_VERSION=3` · module cap **≤16 JS** · Script **2.9.0** · no `minecraft:dweller`.  
**Does supersede:** baby pulse `continue` with no play · courier 40-step lerp with no dest POI · fisher uncapped `storeFood +=`.  
**Does not supersede:** `saveClaims` refuse-write after dead-id omit (C1 live-FIFO **REJECT** — must-not-2).

**Pins:** `@minecraft/server` **2.9.0** · pack target **1.4.42** · freeze S1 boot line **unchanged**.  
**DP trim:** **30000** write / **32767** hard. Entity `npc_mind` **≤512**.

---

## 0. Disk leftovers (1.4.41)

| Gap | Disk | V30 |
|-----|------|-----|
| `saveClaims` | omit `deadClaimIds`, then `if (encoded.length > 30000) return` (`poi_life.js:176`) | **keep refuse-write**. Optional: also omit claims whose `vkey` is **not** in `listVillages()` (grove gone). **REJECT** deleting live keys / pulse-`alive` / Object.keys FIFO |
| Babies | `isBaby` → IDLE + `continue` (`jobs.js:6163`) | play hops §2.2 |
| Courier | `t = (step%40)/40` lerp, transfer at `%40===0` (`jobs.js:5376`) | 3 hops: home gate → mid → dest plaza |
| Fisher | `storeFood += bonus` every pulse, no cap (`jobs.js:5802`) | cap **64** (baker already idles at **30**) |
| `lastTree` | write after fell; deposit zeros it | prefer ≠ lastTree when two wild logs |
| Spear hit FX | `basic_flame_particle` (`main.js:325`) | `critical_hit_emitter` (Working) |
| Mason path FX | `villager_happy` on stitch | `critical_hit_emitter` |
| New item | 10 items (drum landed) | **`tikimod:incense_cone`** JSON only |
| RP particles/ | still none | optional; Script Working IDs first |

Must-nots still bind: **no** `itemUseOn` · claims **≠** pulse `alive` · S3 **never** `isTownFabricColumn` as wall.

---

## 1. Locked numbers

| Knob | 1.4.41 | **V30** |
|------|-------:|--------:|
| Pack | 1.4.41 | **1.4.42** |
| JS modules | 16 | **≤16** |
| `LEASH_SLOTS` | 24 | **24** (no `follow_slot_24`) |
| Claims write | refuse if >30000 | **keep refuse-write** (this slice **does not** edit `saveClaims`) |
| `deadClaimIds` cap | 256 / keep 128 | **keep** |
| Fisher `storeFood` | unbounded | **< 64** then idle at dock |
| Baker food idle | >30 | **keep 30** |
| Breakfast phase | none | `PHASE.WAKE` only (tod **23000–1000**) |
| Breakfast cost | — | **1** `storeFood` if `≥ 2` |
| Breakfast cooldown | — | 1 / village / day index |
| Baby play hops | 0 | **3** (plaza, well/`v.x+4`, porch/`v.x-6`) |
| Baby play nearR | — | **4** |
| Baby pop cap | tikiCount **≥22** skip spawn | **22** keep |
| Courier hops | 40 lerp | **3** |
| Courier dist | 60–400 | **60–400** keep |
| Courier cooldown | none (20% / pulse) | **90000** ms / village |
| Courier wood | 1 if storeWood ≥2 | **1** if `storeWood ≥ 4` |
| Incense cooldown | — | BP **20** s + script **20000** ms |
| Incense village r | — | **32** |
| Hit FX throttle | 400 ms | **400** keep |
| Chat budget | 15000 ms | **15000** |
| `DIG_MS` | 3000 | **3000** |
| Extra `getBlock` / pulse | S2 ≤9 | T1/T2 **0** extra grid; T3 **0** |

---

## 2. Three NPC systems (existing modules)

No 17th file. `afterEvents` stay in `main.js`. Pulse `DUSK_POLL_TICKS=200`.

### 2.1 T1 — Dawn kitchen (jobs.js + poi_life `PHASE.WAKE`)

Vanilla analog: villager wake → workstation. Tiki: **baker breakfast** before WORK.

| Knob | Value |
|------|------:|
| Phase | `WAKE` only (not MEET — S1 supper stays 8000–10000) |
| Trigger | capital with kitchen (`kx`) **and** `storeFood ≥ 2` |
| Who | baker (`hasClaim` baker, same pattern as supper) + host/chief/farmer/villager/shaman if on surface (`loc.y ≥ v.y - 4`) |
| Steer | kitchen `kx,ky,kz` kind `bake`, nearR **6** |
| Fire | baker `nearR≤6` **and** ≥2 civics in r=10 → `storeFood -= 1`, stamp `lastBreakfastDay[vk]=day` |
| FX | `campfire_smoke_particle` at kitchen + `heart_particle` on attendees (cap **6**) |
| Chat | `§6The kitchen wakes — bread and fruit before the grove works.§r` under 15000 ms |
| Outpost | skip if no `kx` |

Do **not** hook miners/gatherers (industry skip). Do **not** consume supper’s `lastSupperDay`. Map prune `lastBreakfastDay` with village liveKeys.

### 2.2 T2 — Baby play (jobs.js baby branch)

Replace bare `continue` with a **play overlay**. Still no jobs, no defense, no climb, no dusk TP change.

| Knob | Value |
|------|------:|
| Gate | `isBaby(e)` **and** `nearestVillage` non-null |
| Hops | 3: plaza `(v.x, v.z)` · well `(v.x+4, v.z+4)` · porch `(v.x-6, v.z)` Y=`v.y+1` |
| Index | `floor(absoluteTime/400) % 3` |
| Move | `atOrSteer` kind `play`, nearR **4**. Personal leash only (counts toward 24) |
| Act | WAVE if near hop else IDLE + walking |
| FX | `heart_particle` if `random < 0.15`, **1** / pulse / village max |
| Never | `setBlock` · pickup · `storeFood` · climb · gate skip (babies stay inside walls: if Chebyshev > `townHalf-2`, steer plaza) |

Grow path unchanged (`tikimod:was_baby` / `grow_role`).

### 2.3 T3 — Courier three hops (jobs.js `runCourierLeg`)

Replace 40-step lerp.

| Hop | Goal | nearR |
|----:|------|------:|
| 0 | Home **east or west gate** (`villageGates`, pick toward dest) | 5 |
| 1 | Midpoint `((v.x+dest.x)/2, (v.z+dest.z)/2)`, Y surface `v.y+1` | 6 |
| 2 | Dest plaza `(best.x, best.z)` | 6 |

| Knob | Value |
|------|------:|
| Dest pick | nearest other village, dist **60–400** keep |
| Advance | on `nearEnough` increment hop 0→1→2; at hop 2 transfer **1** wood, `random.pop` + `spore_blossom_shower_particle`, `writeNpcMind({ lastCourierVk })`, hop reset, cooldown **90000** |
| Carry | `ACT.CARRY` whole trip; hideHaul at reset |
| Skip | dest kind capital or outpost both OK; **no** dusk TP of courier if `kind==courier` and XZ on road (`dusk_return_lite`: skip TP if `getDynamicProperty npc_mind` has `lastCourierVk` **and** `|loc.y-home.y|≤8` **and** distSq > soft — actually: if carrying, treat as hired-like skip until hop 2 done). Simpler: **no dusk change** this sprint if that races miners. **Do not** touch miner Y-skip. |
| Cooldown | `lastCourierAt[vk] + 90000` |

`courierStep` becomes hop 0..2 (not 40). Prune map with liveKeys.

---

## 3. Item + job FX

### 3.1 New item — `tikimod:incense_cone`

JSON + `main.js` existing `itemCompleteUse` filter. **Not** a script module.

| Field | Value |
|-------|-------|
| Stack | **16** |
| Copy drum/idol | `minecraft:food` (`can_always_eat`, `using_converts_to` self) + `use_modifiers` duration **1.2** + `use_animation` drink + BP cooldown category `incense_cone` **20** s |
| Script | `itemCompleteUse` only. Cooldown map **20000** ms / player |
| Near village r | **32** else message `§7The resin wants grove air.§r` |
| FX | `campfire_smoke_particle` + `endrod` at player (try/catch unloaded chunk) |
| Side | nearest shaman in r=16 `setAct WAVE` once |
| Recipe | 1 `tikimod:canopy_fruit` + 1 `charcoal` + 1 `jungle_leaves` (shapeless) |
| Trade | shaman table **4** emerald, `max_uses` **4** (no Script restock) |

RP: `textures/items/incense_cone.png` (16×16 resin cone, gold-brown, no text). `item_texture.json` + lang `item.tikimod:incense_cone.name=Incense Cone`. No attachable this sprint.

`constants.js` `INCENSE_CONE_ID` + `content.js` row.

### 3.2 Retune existing FX (jobs.js `playFx` / main.js)

| Event | Sound | Particle |
|-------|-------|----------|
| T1 breakfast | `mob.villager.yes` | `campfire_smoke_particle` + heart |
| T2 baby | — | heart (rare) |
| T3 deposit | `random.pop` | `spore_blossom_shower_particle` |
| Baker bread (existing) | — | `campfire_smoke_particle` (replace happy) |
| Fisher catch | `bucket.fill_water` if in allow-list else `random.pop` | `water_drip_particle` (Working) |
| Spear hit | `random.bowhit` keep | **`critical_hit_emitter`** |
| Whip hit | `dig.vines` keep | `evocation_fang_particle` |
| Mason stitch | `dig.stone` | `critical_hit_emitter` |

`playSound` pitch **≥0.01**, volume **≥0**. `spawnParticle` try/catch `LocationInUnloadedChunkError`.

**Forbidden:** `mobflame_emitter` · `colored_flame_particle` · `itemUseOn` · `Dimension.stopSound` · dweller.

### 3.3 `lastTree` prefer (forestry.js)

`findNearbyTree`: if two legal wild logs this pulse, skip the one matching `npc_mind.lastTree` xz within **2**. Still skip `inOrchardAABB`. `collectTrunk` ±2 stays.

---

## 4. 2.9.0 event pin (seed · RESEARCHER may patch)

Legal **afterEvents** for this slice: `itemCompleteUse`, `itemUse`, `playerInteractWithBlock`, `entityHitEntity`.  
**Absent:** `afterEvents.itemUseOn`. Dead branch may stay or be deleted; **do not add**.  
Register custom components only on `system.beforeEvents.startup` if incense cannot hang on `itemCompleteUse` — default **do not** add custom components.  
Working particles used above are on the wiki Working list (`docs/R1_BEDROCK_FX_AND_ITEM_EVENTS.md`). `water_drip_particle` / `campfire_smoke_particle` / `endrod` / `spore_blossom_shower_particle` / `critical_hit_emitter` / `evocation_fang_particle` / `heart_particle`.  
If RESEARCHER strikes any ID, ENGINEER falls back to `villager_happy` / `basic_flame_particle` without a 17th module.

---

## 5. Module map (≤16)

| File | V30 |
|------|-----|
| `main.js` | incense on existing `itemCompleteUse`; spear particle retune; **no** `itemUseOn` |
| `constants.js` / `content.js` | `INCENSE_CONE_ID` |
| `jobs.js` | T1–T3, fisher cap 64, baker smoke, baby play, courier hops, Map prune |
| `poi_life.js` | **idle** this slice — no `saveClaims` edit |
| `forestry.js` | lastTree prefer |
| `dusk_return_lite.js` | **no change** (miner Y-skip stays) |
| others | idle |

JSON/RP: `items/incense_cone.json`, recipe, texture, lang, shaman trade row.

---

## 6. Coupled locks

| Old | V30 |
|-----|-----|
| `saveClaims` live-FIFO | **REJECT.** Keep omit-`deadClaimIds` + refuse-write. Optional orphan `vkey` ∉ village list only |
| baby `continue` | play overlay §2.2 |
| courier `% 40` lerp | hops 0..2 §2.3 |
| fisher unbounded food | `< 64` |
| spear flame | `critical_hit_emitter` |
| claims = pulse `alive` | **still REJECT** |
| `itemUseOn` | **still REJECT** |
| S3 `isTownFabricColumn` as wall | **still REJECT** |

**Do not break:** V29 S1 civic-only · S2 8-post cap 16 · S3 `== townHalf` + skip gates/aisle/keep-west/mouth · dusk miner `loc.y ≤ home.y-6` · cull 24 · extras ≤8 · list slim 30000 · cache after write · `releaseStalePOIClaims` no-op · G1/M1/B1/L1 · S1 boot log · 81/45.

---

## 7. Offline oracles (`tools/verify_npc_jobs.py`)

Live DEFER. PASS = empty errs. Keep V29 `test_v29_*`.

### C1 — claims refuse-write (static) · **not landed this slice**

- Pass if `saveClaims` still omits `deadClaimIds` then `return` when `encoded.length > 30000` (disk keep).  
- **Fail** if it deletes claim ids that are not in `deadClaimIds` and whose `vkey` is still in the village list (live FIFO / pulse-`alive`).  
- ENGINEER **skips** this function. Do not wire an oracle that requires live-key delete.

### T1 — breakfast (static)

- `jobs.js` contains `lastBreakfastDay` or `PHASE.WAKE` breakfast / kitchen consume `storeFood`.  
- Fail if breakfast uses `PHASE.MEET` (collision with S1).

### T2 — baby play (static)

- Baby branch contains `atOrSteer` or kind `play`.  
- Fail if `isBaby` block is still only `setAct IDLE` + `continue` with no steer.

### T3 — courier hops (static)

- `runCourierLeg` hop cap **3** or `hop < 3`.  
- Fail if `step % 40` lerp remains the transfer gate.

### I2 — incense (static)

- `tikimod:incense_cone` in constants **and** `items/incense_cone.json` has `food` + `use_modifiers`.  
- `itemCompleteUse` handles incense. Fail if new `itemUseOn` subscribe.

---

## 8. ENGINEER order

1. **Skip `saveClaims`** (C1 closed).  
2. Fisher `storeFood < 64`.  
3. T1 dawn kitchen + `lastBreakfastDay` prune.  
4. T2 baby play hops.  
5. T3 courier 3 hops + 90000 cooldown. **No** `dusk_return_lite.js` edit.  
6. `lastTree` prefer.  
7. Incense JSON/RP/recipe/trade + main.js completeUse. **No** `itemUseOn`.  
8. Particle retunes (spear, baker, mason stitch, fisher).  
9. DEV `python tools/verify_npc_jobs.py` then dual-tree `packs/`.  
10. **No pack-header bump** this land. 1.4.42 later ship. Do not rewrite S1 boot line. Do not edit root JS mirrors.

---

## 9. Operator (after 1.4.42 ship)

Ship **1.4.41** stays the current home zip until 1.4.42 packs. Live G1–L1 still unpaid.

| ID | Watch | PASS |
|----|-------|------|
| **T1** | `/time set 23000`, food on shelf | Crowd at **kitchen**, smoke, food −1 |
| **T2** | Baby in capital | Walks plaza/well/porch, hearts, no torch spam |
| **T3** | Two villages, wood ≥4 | Scout walks gate → mid → other plaza, 1 wood moves |
| **I2** | `/give incense_cone`, use in town | Smoke + endrod; shaman waves |
| **C-live** | Long play | New bed claims still persist after many deaths |

---

## 10. Non-goals

17th JS · dweller · `itemUseOn` · pulse-`alive` unclaim · **live-FIFO `saveClaims`** · S3 fabric-as-wall · `follow_slot_24` · `CAPITAL_SIZE` retune · trade restock · `mobflame_emitter` · Mode C blobs · process-mirror 55 JS · expanding `poi_path_sim.py` · dusk courier hired-skip · pack bump this land.
