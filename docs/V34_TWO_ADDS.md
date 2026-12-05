# V34 SPEC — two Bedrock-legal adds + in-scope logic fixes

**Seat:** DESIGNER · docs only · **no product JS this file**  
**SoT:** `Minecraft_Tiki_Mod_dev/` · live JS lane `behavior_packs/tikimod_bp/scripts/reactions/`  
**Session:** `session-20260901-212350` · Round **1 / 50** · pack on disk **1.4.45** · land target **1.4.46** · frozen zip **tikimod-1.4.42.mcaddon** do not yank · **1.4.45** zip stays  
**Inputs:** `PLAN.md` (this session) · disk grove/jobs/items/skins/recipes/manifests · V33 `docs/V33_WALLS_AND_ICONS.md` **landed** · `docs/R1_RESEARCH_BEDROCK_FUNDS.md` **PRESENT** (root + DEV) · `verification/R1_LOGIC_SPOT.md` **PASS-WITH-FENCES**  
**Research gate:** **OPENED** — `Minecraft_Tiki_Mod_dev/docs/R1_RESEARCH_BEDROCK_FUNDS.md` + root copy on disk. Zero-legal-adds is **false**.  
**CRITIC:** `verification/R1_LOGIC_SPOT.md` **PRESENT** · verdict **PASS-WITH-FENCES** · five must-fixes folded in §2 · extras H-MODVER/H-CIRC/H-JOBCMD stay fences  
**Oracle:** `test_v34_weather` · `test_v34_board` · `test_v34_fixes` · ENGINEER wires later · do not invent PASS  
**Does not supersede:** V28 `CAPITAL_SIZE=81` / `OUTPOST_SIZE=45` / min AABB gap **4** / keep `(67,6)` / orchard `ox-25` · V29 persist 30000 · cull **24** · V30 T1–T3 · V31 lang+FX+attachables · V32 stalls/lookout/shrine/offering / reed_blowgun / grove_dart snowball RID · V33 `fillSegmented` / `ensureWallRing` / icon objects / dart RP entity  
**Does not wrap `fill()` globally. Does not 55→81. Does not add a 17th JS file. Does not add `itemUseOn`.**

**ENGINEER:** **IDLE** until CRITIC land-OPEN on **this** locked spec. Product JS stays CLOSED this round.

---

## 0. Slice lock (one screen)

| # | Lock | Number / ID |
|---|------|-------------|
| L0 | Capital / outpost | `CAPITAL_SIZE=81` · `mid=40` · `OUTPOST_SIZE=45` · **STYLE_COUNT=29** · **never** 55→81 · extras skip P1 · **never plant P3 (58,32)** · never nudge L2–L5 origins |
| L1 | JS / events | **≤16** JS · **no** 17th file · **no new** `itemUseOn` subscribe · keep existing gated `itemUseOn` in `main.js:513-518` · Script **2.9.0** · no `minecraft:dweller` · no Beta APIs |
| L2 | Fill / walls | Keep `fillSegmented` tile **16** · vol cap **32768** · `ensureWallRing` four mid-face `getBlock` then `placeWallRing` only · **no** pulse `carveWallClearance` · **no** `isTownFabricColumn` as wall |
| L3 | Adds | **exactly 2** · **A-WEATHER** (`jobs.js` + `main.js` incense) · **B-BOARD** (`jobs.js` `jobPulse`) · **no third** |
| L4 | Fixes | CRITIC five must-fixes (§2 F1–F5). **Not** a third feature. H-MODVER/H-CIRC/H-JOBCMD = fences not required this slice |
| L5 | Skins / items | Any **new** texture or item: atlas key + **16×16 RGBA** png + 1.26 icon object `{textures.default}` + lang + dual-tree. Attachable `item` bind **exactly** `"!query.is_in_ui"`. Host already has **3** skins; other NPCs stay single texture + `geometry.tiki_body` |
| L6 | Rejected re-lands | **canoeRack** (style **24** already) · wrap every `fill()` · drop dart snowball RID · string icon · `"texture"` icon key · `query.owner_identifier` · claims drop on pulse `alive` · 55→81 · `getWeather` · incense `Thunder` · `BelowName` · `tikimod.grove` |
| L7 | Pack | Land header **1.4.46**. Frozen **1.4.42** stays. Prior **1.4.45** zip stays. Root JS process mirrors **DO_NOT_EDIT** |
| L8 | Live | HUMAN unpaid. Offline I-test ≠ live G1–L1 / W1/I1/D1 |

**Add count this round:** **2** (A-WEATHER + B-BOARD). Not zero. §2 fixes are **not** add 3. Do not substitute canoeRack / particles / custom components / dweller.

---

## 1. Product review (grove / jobs / items / skins)

Disk-only. Product SoT = `Minecraft_Tiki_Mod_dev/behavior_packs/tikimod_bp/` + `resource_packs/tikimod_rp/`. Root `grove_village.js` / `jobs.js` = process mirrors, ignore for product claims.

### 1.1 Grove — walls already V33; residual is ready-on-fail

| Site | File:line | What disk does | Spec read |
|------|-----------|----------------|-----------|
| `cmd()` | `grove_village.js:40-47` | `try runCommand` · `catch` warn · **return false** | **KEEP swallow** (V33). Unloaded `/fill` is all-or-nothing. Repair path is `ensureWallRing` |
| `fill()` | `:66-74` | one `/fill` via `cmd()` · **returns boolean** | **KEEP** 1:1 for hut/tower boxes |
| `fillSegmented` | `:80-106` | tiles X then Z step **16** · volume guard **32768** · calls `fill(...)` and **discards boolean** · **returns void** | Matches V33 “return void”. Residual: caller cannot know a tile failed |
| `ensureWallRing` | `:391-421` | four mid-face `getBlock` · any null → return false **without** marking ready · else `placeWallRing` then `wallRingReady.set(key, true)` **unconditionally** | Probe = **loadedness**, not wall-exists (V33 R6 fence). If `placeWallRing` tiles fail after probes pass, session **never retries** |
| `placeWallRing` | `:2137-2140` | four `fillSegmented` N/S/W/E per height | **KEEP** four sides. Capital h=**7** · outpost h=**5** |
| Capital air | `:2500` | `fillSegmented` 81×9×81 air | **KEEP**. No bare 59049 `fill(` |
| Plant clearance | `:2120-2123` / capital call `:2501` | plant-time only · pulse body has **no** `carveWallClearance` | **KEEP** |
| `STYLE_COUNT` | `:1850` | **29** · style 24 canoe rack `:1773` | **KEEP 29**. Do not re-propose canoe rack |
| `itemUseOn` | `main.js:513-518` | gated `if (world.afterEvents.itemUseOn)` blueprint-only | **KEEP**. No new subscribe |

`cmd()` swallow is **not** a V34 feature. The in-scope fix is **do not mark `wallRingReady` when any ring tile `cmd()` returned false** (§2 F-WALL-READY).

### 1.2 Jobs — pulse catch + wall import

| Site | File:line | What disk does | Spec read |
|------|-----------|----------------|-----------|
| import | `jobs.js:60` | `ensureWallRing` from `grove_village.js` | **KEEP** |
| pulse | `jobs.js:6645-6649` | `try { ensureTownCirculation; ensureWallRing } catch (_) { /* once-per-session rings/gates */ }` | CRITIC: comment is **false** (ready maps already once/session). Circulation throw **skips** wall that tick. **Must-fix F-PULSE-CATCH** (split tries; delete success-comment) |
| jobs `cmd` | `jobs.js:1854-1860` | same swallow, **no** `console.warn` | CRITIC H-JOBCMD **fence**. Not one of the five must-fixes |
| workers `setBlockCmd` | `advanced_workers.js:251-263` | catch `return false` | Twin fence. Do not wrap `fill()` |
| `playFx` | `jobs.js:3414-3430` | whitelist includes happy/flame/heart/crit/crop/totem/angry/sand/smoke/spore/endrod/fang/campfire/redstone/water_drip | V31 un-remap **already landed**. Not a V34 add |
| Waypoints | `jobs.js:20-22, 1786+` | `EntityWaypoint` / `WaypointTexture` **already imported and used** | Do not re-propose Script waypoints as a “new fundamental” |
| Torch place | many `setBlock(..., "tikimod:tiki_torch")` | NPC/shaman/buildings plant the **block** | Player craft path **missing** (§2 F-TORCH-RECIPE) |

No `WeatherType` / `scoreboard` / `DisplaySlotId` / `rideable` identifiers in product scripts (grep empty). `jobs.js:286-301` `isStorming()` calls **dead** `world.getWeather()` (2.9.0 d.ts: **absent**; always `catch` → false). Storm shelter `:6717-6738` **never taken**. That is **A-WEATHER**, not a candidate anymore.

### 1.3 Items / recipes / icons

| Bucket | Disk count | Fact |
|--------|-----------:|------|
| BP `items/*.json` | **13** | bark_greaves, canopy_fruit, canopy_satchel, grove_blueprint, grove_dart, grove_drum, grove_idol, grove_spear, incense_cone, reed_blowgun, root_sandals, tiki_mask, vine_whip |
| Icon schema | **13/13** | `"minecraft:icon": { "textures": { "default": "<stem>" } }` · example `reed_blowgun.json:12-16` · no string icon · no deprecated `"texture"` |
| RP atlas | **13** keys | `textures/item_texture.json` stems match item files |
| RP `textures/items/*.png` | **13** | all **16×16 RGBA** (measured) |
| RP attachables | **9** | **7** `item` bind exactly `"!query.is_in_ui"` (satchel, drum, spear, incense, reed_blowgun, mask, whip). **2** armor-layer (bark_greaves, root_sandals) **no** `item` map — V33 L7 KEEP |
| Dart RP | present | `entity/grove_dart.entity.json` · texture `textures/items/grove_dart` · `geometry.item_sprite` · BP RID `minecraft:snowball` KEEP |
| BP recipes | **14** | 13 item recipes + `tiki_wood.json`. **No** `tiki_torch.json` |
| Blocks | **2** | `tikimod:tiki_torch` (light **14**, geo `geometry.tiki_torch`) · `tikimod:tiki_wood` |
| Torch obtain | trades + `/give` + NPC `setBlock` | Host trades give 6 · villager trades give 4. **No crafting recipe** |
| `working/art/items/` | **10** pngs | **Missing vs shipped RP:** `grove_blueprint.png`, `grove_dart.png`, `reed_blowgun.png` (source-art gap; RP pngs exist) |

`tikimod:tiki_torch` is a **block**, not one of the 13 items. A recipe is JSON-only (no 17th JS, no `itemUseOn`). Fold as **fix**, not add.

### 1.4 Skins / NPC textures

| Bucket | Disk | Fact |
|--------|------|------|
| RP `textures/entity/` | **12** pngs | host, host_ember, host_moss, chief, warrior, guard, villager, gatherer, shaman, scout, miner, boss |
| Size | all **64×64 RGBA** | measured; not 16×16 (entity skins, correct) |
| Host variants | `tiki_host.entity.json:9-12` | `default` / `moss` / `ember` + `controller.render.tiki_host` |
| Other NPCs | one texture each | `tiki_miner.entity.json:10` → `textures/entity/tiki_miner` · shared `geometry.tiki_body` (boss uses `tiki_boss.geo`) |
| `working/art/skins/` | **11** pngs | **missing `tiki_miner.png`**. Shipped RP **has** `tiki_miner.png` **64×64 RGBA** — live miner skin is **not** missing; source-art tree is |
| Lang | `en_US.lang` | `entity.tikimod:tiki_miner.name=Tiki Miner` · `pack.description` already **1.4.45** |
| Silent-png ban | — | png-exists ≠ live look. Live skin/item rows = HUMAN |

Do **not** add a 4th host skin or extra NPC geos this slice. A-WEATHER / B-BOARD ship **no** new textures.

### 1.5 Manifest hygiene (not a feature)

BP+RP **header** version **[1,4,45]** · `min_engine_version` **[1,26,0]** · Script dep **2.9.0**.

BP **modules** data+script still **[1,4,14]** (`manifest.json:22-26, 32-36`). BP dep on RP uuid still **[1,4,14]** (`:43-47`). RP resources module **[1,4,14]**. `metadata.generated_with.tikimod` still **["1.4.44"]**.

Bedrock allows module version ≠ header. Fold as land-time bump to **[1,4,46]** with the header, not as an add.

JS module count **16** (constants, content, main + 13 reactions). **LOCK ≤16.**

---

## 2. Fixes (not a third feature)

Folded from `verification/R1_LOGIC_SPOT.md` **must-fix list** (five items). Land with V34 **after** §3 locks (2 or explicit zero) **and** CRITIC land OPEN. These are **not** add A/B.

### F-WALL-READY — `fillSegmented` / `placeWallRing` AND-boolean + ready only on true

CRITIC §2–§3. **Problem:** `fillSegmented` `:96` / `:100-102` discards `fill()` boolean and returns void. `ensureWallRing` `:419-421` then `wallRingReady.set` after void `placeWallRing`. Mid-face probe can pass while other tiles fail → **ready=true → never retry**.

**Change (same file, not a 17th module):**

1. `fillSegmented` **returns boolean**: AND of every delegated `fill()` (`ok &= fill(...)`). `true` iff every tile succeeded; `false` if any returned false. Still do not throw. Still do not retry inside the helper. Do **not** wrap `fill()` in another try.
2. `placeWallRing` returns that AND of the four ring `fillSegmented` calls this height-loop (all heights). Gates/`set` failures do **not** fail the ring — KEEP `set` swallow.
3. `ensureWallRing`: `if (!placeWallRing(...)) return false` **before** `wallRingReady.set`. Probe-fail still returns false without setting. Session key still `${WALL_RING_VERSION}:${tier}:${x},${z}`.
4. **Do not** wrap hut `fill()`. **Do not** pulse `carveWallClearance`. **Do not** recarve `oy+9` interior. **Do not** treat `isTownFabricColumn` as wall-should-be.
5. Keep tile **16** on X **and** Z · vol cap **32768** · inclusive counts.

This **amends** V33 “return void” for `fillSegmented` only. `cmd()` catch **KEEP** (CRITIC: must not crash the pulse; do not drop the boolean).

### F-PULSE-CATCH — split `jobs.js:6645-6649` (required)

CRITIC must-fix 3. Comment `/* once-per-session rings/gates */` is **false** — `wallRingReady` / `circulationReady` already once/session.

**Change:**

```
try { ensureTownCirculation(dim, v); } catch (_) { /* circulation optional this pulse */ }
try { ensureWallRing(dim, v); } catch (_) { /* wall helper is non-throwing; keep pulse alive */ }
```

Circulation throw **must not** skip `ensureWallRing` that tick. Delete the success-as-once-per-session comment. Do not remove catch (pulse must not die).

Optional (CRITIC: not required this slice): give `ensureTownCirculation` the same four-probe ready gate (H-CIRC). **Skip** unless leftover after A/B land.

### F-TORCH-RECIPE — pick CRITIC **A** (JSON recipe, not trade-only)

CRITIC must-fix 5 option A. Survival craft is impossible; trades + script place exist. **Not** trade-only lock (B).

**Change (JSON only, dual-tree):** two shapeless recipes (coal and charcoal are different items — cannot OR in one ingredient):

```
identifier: tikimod:tiki_torch
tags: ["crafting_table"]
ingredients: minecraft:stick + minecraft:coal
result: tikimod:tiki_torch × 4
```

```
identifier: tikimod:tiki_torch_charcoal
tags: ["crafting_table"]
ingredients: minecraft:stick + minecraft:charcoal
result: tikimod:tiki_torch × 4
```

Do **not** add a torch **item** JSON (block already in creative / torch group). Do **not** add `minecraft:loot` this slice (CRITIC noted missing loot; that is a fence, not must-fix 5). Do **not** Imagine a new icon — terrain `tiki_torch` exists. Lang `tile.tikimod:tiki_torch.name` already present.

### F-ART-MIRROR — copy shipped miner png (required); item sources optional same copy

CRITIC must-fix 4. `working/art/skins/tiki_miner.png` **ABSENT**; RP `textures/entity/tiki_miner.png` **PRESENT**; `working/blockbench/tiki_miner.bbmodel` **PRESENT** and already points at RP.

**Change:** byte-copy `resource_packs/tikimod_rp/textures/entity/tiki_miner.png` → `working/art/skins/tiki_miner.png`. **Do not Imagine** a new miner. Do not treat 11 working skins as 12 shipped.

Same-family (CRITIC extra, not must-fix 4): also byte-copy RP `textures/items/{grove_blueprint,grove_dart,reed_blowgun}.png` → `working/art/items/`. Product RP pngs **unchanged**.

### F-MANIFEST-MODVER — fence H-MODVER, land-time only

CRITIC extra fence, **not** one of the five must-fixes. Header **[1,4,45]** loads; modules+BP→RP dep **[1,4,14]** match each other. When header goes **1.4.46**, bump BP data+script modules, BP→RP dependency, **and** RP resources module **together** to **[1,4,46]** (CRITIC: do not bump BP dep to header without RP module). `metadata.generated_with.tikimod` → **["1.4.46"]**. Do not bump `min_engine_version` off **[1,26,0]**. Do not change uuids. Script **2.9.0** stays.

### Not-fixes (fences, do not “repair” into features)

| Named item | Disposition |
|------------|-------------|
| `cmd()` swallow `grove_village.js:40-47` | **KEEP** · CRITIC fence · AND the boolean at ready-set |
| Center trees remain | **NOT A FAIL** · V33 L5 |
| Dart may look like snowball in flight | **KEEP RID** · V33 L8 |
| Root process-mirror `CAPITAL_SIZE=55` | **DO_NOT_EDIT** · H-ROOT55 |
| H-CIRC circulation no load probes | **SKIP this slice** |
| H-JOBCMD silent `jobs.js:1854-1860` | **SKIP this slice** |
| Torch block missing `minecraft:loot` | **SKIP this slice** |
| Live G1–L1 unpaid | **HUMAN** · do not invent PASS |

---

## 3. Two adds — LOCKED

**Count:** **exactly 2.** Source: `docs/R1_RESEARCH_BEDROCK_FUNDS.md` C1+C2. Skipped C3–C8 (sounds/particles/custom-components/boat/titles/torch-block-cc). **No third.**

| # | ID | Module | Player-visible | New item/skin? | Oracle |
|---|----|--------|----------------|----------------|--------|
| A | **A-WEATHER** | `jobs.js` + `main.js` incense | incense → rain **6000** ticks; existing shelter can fire; fisher **+1** in rain | no | `test_v34_weather` |
| B | **B-BOARD** | `jobs.js` `jobPulse` | sidebar Wood/Ore/Food/People | no | `test_v34_board` |

### 3.1 A-WEATHER — incense rain rite + weatherChange cache

Dead disk: `jobs.js:286-301` `world.getWeather()` is **not** on 2.9.0 stable (`index.d.ts` zero hits). `catch` → `isStorming()===false` always. Shelter `:6717-6738` never taken. `Dimension.setWeather` + `world.afterEvents.weatherChange` unused. Incense already grove-gated r=**32** (`main.js:299-351`).

**Legal:** `WeatherType` + `Dimension.setWeather(WeatherType, duration?)` duration **[1, 1000000]** ticks · `WeatherChangeAfterEvent` early-execution legal. **Forbid** `Dimension.getWeather` (Learn experimental / pre-release). **Forbid** `/weather query` as a cache seed (`CommandResult.successCount` only).

**Land:**

1. `jobs.js` import `{ WeatherType }` (keep existing `world`). Module-scope `let lastWeather = null;`. Subscribe once:

   `world.afterEvents.weatherChange.subscribe((ev) => { lastWeather = ev.newWeather; });`

2. Rewrite `isStorming()`:

   `return lastWeather === WeatherType.Rain || lastWeather === WeatherType.Thunder || lastWeather === "Rain" || lastWeather === "Thunder";`

   **Delete** `world.getWeather()`. Keep the function name + call at `jobPulse:6396`.

3. `main.js` import `{ WeatherType }`. In `onIncenseCompleteUse` **after** grove r=32 pass (after `:323` `near` true), **before** or with existing particles:

   `player.dimension.setWeather(WeatherType.Rain, 6000)`

   Wrap in try/catch (do not crash the handler). **6000 ticks = 5 minutes**. Incense cooldown **20000** ms + BP **20** s **KEEP**. Keep `campfire_smoke_particle` + `endrod` + shaman `tikimod:act=3`.

4. `runFisher` (`:6052-6073`): start from existing `bonus` (food decree **2** else **1**). If `isStorming()` then `bonus += 1`. Still `Math.min(64, storeFood + bonus)`. Decree+rain may be **3**; cap **64**.

5. Storm shelter `:6717-6738` **KEEP** numbers: daytime only, skip warrior/guard/boss/miner/gatherer, `Math.random() < 0.55`, chat `Canopy storm — the people take shelter` under **60000** ms. Do not retune.

**Cold start (L-COLD):** `lastWeather` is `null` until the first `weatherChange` **or** a `setWeather` that fires it. Raining-at-join before any change → shelter stays off. **Do not invent** a poll. **Do not** `beforeEvents.weatherChange.cancel`. **Do not** flip `DoWeatherCycle`.

**Must-not A:** `Thunder` on incense path · `getWeather` · 17th JS · new item · new `itemUseOn` · `stopSound` / `stopAllSounds`.

### 3.2 B-BOARD — grove stores sidebar

`world.scoreboard` unused in all 16 JS. Objective id must be alphanumeric+underscore **≤16** (MCPE-165064). Sidebar **≤15** rows.

**Land in `jobs.js` only** (import `DisplaySlotId` + `ObjectiveSortOrder` from `@minecraft/server`):

| Knob | Value |
|------|-------|
| Objective id | `tikimod_grove` (**13** chars) |
| Display name | `Grove stores` |
| Slot | `DisplaySlotId.Sidebar` · `ObjectiveSortOrder.Descending` |
| Fake players | `Wood` `Ore` `Food` `People` (strings, **not** entity identities) |
| Source village | nearest to **first overworld player** with xz dist **≤ 96**; else **skip write** (do not throw) |
| Values | `getSup(v).storeWood` / `storeOre` / `storeFood` / `popByVillage.get(vkey(v)) \|\| 0` |
| When | once per `jobPulse`, after village loop, **before** `saveSupplies(false)` (`:6900`) |
| No players | skip |
| Create | `addObjective` if missing; `setObjectiveAtDisplaySlot` Sidebar each successful write |

Helper unexported `updateGroveBoard(dim, popByVillage)` in `jobs.js`. Four `setScore` calls. Floor numbers. Missing sup fields → **0**.

**Must-not B:** `DisplaySlotId.BelowName` · `e.scoreboardIdentity` on tiki NPCs · one row per village · `tikimod.grove` (dot) · `system.runInterval` · `@minecraft/server-ui` · `Player.onScreenDisplay` titles this slice.

### 3.3 Explicitly not adds

C3 RP sounds · C4 particles folder · C5 item custom components · C6 boat at canoe rack · C7 titles · C8 torch block custom component · canoeRack style 24 · §2 fixes.

---

## 4. ENGINEER land map (after CRITIC land OPEN on **this** spec)

Edit **DEV** first. Dual-tree `packs/` after DEV green. Recopy harness → root `tools/verify_npc_jobs.py`. **Never** edit root JS mirrors.

| File | Change |
|------|--------|
| `reactions/jobs.js` | A-WEATHER cache + `isStorming` rewrite + fisher +1 · B-BOARD helper at end of `jobPulse` · F-PULSE-CATCH split tries |
| `scripts/main.js` | A-WEATHER `setWeather(WeatherType.Rain, 6000)` in incense handler |
| `reactions/grove_village.js` | F-WALL-READY (boolean AND + ready-set). No new helper file |
| BP `recipes/tiki_torch.json` + `tiki_torch_charcoal.json` | F-TORCH-RECIPE (CRITIC A) |
| BP+RP `manifest.json` + DEV `package.json` | header **1.4.46** + F-MANIFEST-MODVER (both trees together) |
| `working/art/skins/tiki_miner.png` | F-ART-MIRROR byte-copy from RP entity png |
| `working/art/items/` three V32 pngs | optional same-copy |
| DEV `tools/verify_npc_jobs.py` | `test_v34_weather` · `test_v34_board` · `test_v34_fixes` · pin **1.4.46** |
| `packs/tikimod_bp` + `packs/tikimod_rp` | byte-match DEV after green |

`≤16` JS. JSON/png do not count.

---

## 5. Key decisions

| Decision | Rationale |
|----------|-----------|
| Exactly 2: A-WEATHER + B-BOARD | Research C1+C2 · 8 candidates · zero-legal-adds false · fit ≤16 JS / no itemUseOn |
| Fixes folded, not add 3 | CRITIC five must-fixes + PLAN H-REVIEW. CRITIC land OPEN still required before JS |
| Amend `fillSegmented` to return boolean | V33 void return is why `ensureWallRing` can stick ready on a failed side |
| Torch recipe is a fix | Block+lang+geo already ship; missing craft is obtainability, not a new item |
| Art mirror is copy-from-RP | Shipped miner/item pngs exist; Imagine regen would desync identities |
| Keep `cmd()` swallow | CRITIC: must not crash the pulse; callers that mark ready must AND the boolean |
| F-PULSE-CATCH required | CRITIC must-fix 3 · comment was false · circulation throw skipped walls |
| Torch pick A (recipe) not B (trade-only) | CRITIC offered A or B; survival craft is the named obtain gap |
| Keep existing `itemUseOn` gate | PLAN lock is **no new subscribe**, not “delete the dead branch” |
| No canoeRack | Style 24 already on disk |
| H-CIRC / H-JOBCMD / missing torch loot | CRITIC extra fences · **not** the five must-fixes |

---

## 6. Oracle shapes (ENGINEER wires later · not this round)

Add to DEV `tools/verify_npc_jobs.py` (then recopy root). Stdlib only. Do not mark VERIFIER PASS until they run.

Scan SoT: `GROVE_JS` = `behavior_packs/tikimod_bp/scripts/reactions/grove_village.js`.

### 6.1 `test_v34_fixes` → List[str]

Fail if any:

1. `function fillSegmented` body has no `return` of a boolean (must not stay void-only). Must still call `fill(` and keep `FILL_SEG` **16** / `FILL_MAX_VOLUME` **32768**.
2. `ensureWallRing` body calls `wallRingReady.set` in a path that does not consult `placeWallRing`’s return (must not set ready when ring fills failed).
3. `ensureWallRing` body calls `carveWallClearance` or contains interior `oy + 9` recarve.
4. BP `recipes/tiki_torch.json` missing, or result item not `tikimod:tiki_torch`, or not tagged `crafting_table`, or missing stick+coal ingredients (shapeless). Charcoal twin `tiki_torch_charcoal.json` required same land.
5. `working/art/skins/tiki_miner.png` missing.
6. `jobs.js` still has a **single** `try` that calls both `ensureTownCirculation` and `ensureWallRing` (must be split). Body still contains the exact comment `once-per-session rings/gates` **FAIL**.
7. Header version not **1.4.46** after land (this assert is **land-time**; baseline today is **1.4.45** — do not fail the R1 I-test baseline on this).
8. JS file count **> 16**.
9. New `itemUseOn.subscribe` whose filter is not `GROVE_BLUEPRINT_ID`.
10. `CAPITAL_SIZE` not `81` or assignment `CAPITAL_SIZE = 55` in **product** grove.

**Do not** fail R1 session baseline 47/47 for missing `test_v34_*` — those tests are created at land.

### 6.2 `test_v34_weather` → List[str]

Fail if any:

1. `isStorming` function body still contains `getWeather`.
2. `jobs.js` missing `weatherChange`.
3. `main.js` incense path (`onIncenseCompleteUse`) missing `setWeather`.
4. Incense path missing `Rain` (or `WeatherType.Rain`).
5. Incense path contains `Thunder` (or `WeatherType.Thunder` as the **set** argument). Comparing cache to Thunder inside `isStorming` is **legal**.
6. `setWeather` duration not **6000** on the incense path.

### 6.3 `test_v34_board` → List[str]

Fail if any:

1. `jobs.js` missing exact id `tikimod_grove`.
2. Missing `DisplaySlotId.Sidebar`.
3. Missing fake names `Wood`, `Ore`, `Food`, `People`.
4. Contains `BelowName`.
5. Contains `tikimod.grove` (dot form).
6. Contains `runInterval`.

### 6.4 Still required (inherited)

`test_v33_walls` · `test_v33_icons` · `test_version_bump` want **1.4.46** after land · 16 JS · no dweller.

---

## 7. Must-nots (land reject)

1. Land JS before CRITIC land OPEN on **this** locked spec.  
2. 17th JS file. New `itemUseOn` subscribe. Item `onUseOn` custom component. `minecraft:dweller`. Beta APIs. `Dimension.getWeather`.  
3. 55→81. Plant P3 `(58,32)`. Nudge V32 stall/offering/lookout/shrine origins. Extras on P1. Style 30 / canoeRack re-land.  
4. Pulse `carveWallClearance`. `isTownFabricColumn` as wall-should-be. Claims drop on pulse `alive`.  
5. Drop dart `runtime_identifier: minecraft:snowball`. String/`texture` icon. `query.owner_identifier`.  
6. Yank frozen `tikimod-1.4.42.mcaddon`. Delete `tikimod-1.4.45.mcaddon`. Edit root JS process mirrors.  
7. Invent live PASS. Treat 47/47 as full_goal.  
8. Incense `setWeather(Thunder)`. `beforeEvents.weatherChange.cancel`. `DisplaySlotId.BelowName`. `tikimod.grove`. `runInterval`.  
9. Count §2 fixes as add A or B. A third gameplay add.

---

## 8. Operator / pack (after land, later rounds)

- Operator card `docs/OPERATOR_1.4.46.md` with **empty** live marks.  
- Ship `tikimod-1.4.46.mcaddon` after I-test including `test_v34_*`.  
- Frozen **1.4.42** stays. Prior **1.4.45** stays.

PHASE: design LOCKED · A-WEATHER + B-BOARD · CRITIC five must-fixes folded · ENGINEER IDLE until CRITIC land OPEN
