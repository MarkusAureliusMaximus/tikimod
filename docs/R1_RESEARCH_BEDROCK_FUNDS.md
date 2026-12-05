# R1 RESEARCH — Bedrock 1.26 / Script 2.9.0 unused fundamentals (V34)

**Seat:** RESEARCHER · Round 1 · `session-20260901-212350`  
**Pin:** `@minecraft/server` **2.9.0** (stable) · `min_engine_version` **[1,26,0]** · pack header **1.4.45** · V34 land target **1.4.46** · **no 17th JS** · **no product JS this round** · **no Beta** · **no `minecraft:dweller`**  
**Product SoT:** `Minecraft_Tiki_Mod_dev/`  
**next=** `Minecraft_Tiki_Mod_dev/docs/V34_TWO_ADDS.md` (DESIGNER, docs only — **do not lock 2 until this file is on disk**)

Opened: 2.9.0 `node_modules/@minecraft/server/index.d.ts` (`WeatherType`, `Dimension.setWeather`, `WorldAfterEvents.weatherChange`, **no** `getWeather`; `World.scoreboard`, `DisplaySlotId`, `ScoreboardObjective.setScore`; `ItemCustomComponent` / `BlockCustomComponent` / `StartupEvent.*ComponentRegistry`; `EntityRideableComponent`; `Player.onScreenDisplay`; `World.playMusic`; `CommandResult.successCount` only); Microsoft Learn Dimension (stable vs experimental `getWeather`); `/weather` command (`query` exists, Script cannot read the text); wiki.bedrock.dev sounds; Minecraft Wiki scoreboard 16-char + sidebar 15 rows; MCPE-165064; Tiki `jobs.js` `isStorming`/`jobPulse` storm shelter/`runFisher`; `main.js` incense/drum `itemCompleteUse`; BP recipes (no `tiki_torch`); RP (no `sounds/`, no `particles/`); `STYLE_COUNT=29` style 24 `placeCanoeRack`; `working/art/skins/` 11 pngs.

Zero-legal-adds is **false**. Two recommended fit locks.

---

## Locks for DESIGNER (copy these)

| ID | Lock |
|----|------|
| **L-API** | Script **2.9.0** stable only. **Forbid** `Dimension.getWeather` (Learn: **experimental / pre-release**). **Forbid** `stopSound` / `stopAllSounds` / `poiManager` / `@minecraft/server-beta`. |
| **L-GETWX** | 2.9.0 d.ts has **zero** `getWeather`. `jobs.js:288` `world.getWeather()` is a **dead call** (always `catch` → `isStorming()===false`). `/weather query` exists as a **command** but `CommandResult` is **`successCount` only** — cannot parse rain/clear. |
| **L-SETWX** | `Dimension.setWeather(WeatherType, duration?)` is **stable**. Duration bounds **[1, 1000000]** ticks. Default duration if omitted = random 300–900 **seconds**. |
| **L-WXEVT** | `world.afterEvents.weatherChange` is **stable** and **early-execution legal**. Cache `event.newWeather`. `beforeEvents.weatherChange.cancel` — **do not** cancel vanilla weather. |
| **L-THUNDER** | Incense/shaman **must** set **`WeatherType.Rain`**, never **`Thunder`** (lightning / fire grief). |
| **L-COLD** | Cache is empty until the **first** `weatherChange` **or** a `setWeather` that fires it. Raining-at-join before any change → shelter stays off. **Do not invent** a poll. |
| **L-BOARD-ID** | Scoreboard objective id = **`tikimod_grove`** (underscore, **≤16** alphanumerics; Microsoft command type + MCPE-165064). **Forbid** `tikimod.grove` (dot). |
| **L-BOARD-SLOT** | `DisplaySlotId.Sidebar` only. **Forbid** `BelowName` (would paint NPC nametags if entity identities were used). Fake-player names **`Wood` `Ore` `Food` `People`**. One nearest village. |
| **L-JS** | **≤16** JS. No 17th file. Weather cache in **`jobs.js`**. `setWeather` in existing **`main.js`** incense handler. Board update at end of existing **`jobPulse`**. |
| **L-ITEMUSEON** | **No** new `world.afterEvents.itemUseOn` subscribe. Item custom-component **`onUseOn`** also **off** this slice (looks like the lock). |
| **L-STYLE** | **STYLE_COUNT=29** keep. **Do not** re-propose `placeCanoeRack` (already style **24**). Do not plant **P3 (58,32)**. Extras skip P1. Never 55→81. |
| **L-CC-V2** | Item/block custom components: JSON array `"minecraft:custom_components": ["tikimod:…"]` + `system.beforeEvents.startup` register. Flattened `"tikimod:foo": {}` is Custom Components **V2** (experiment). Tiki ships **no** experiments. |
| **L-ORACLE** | `test_v34_weather` + `test_v34_board`. Pack pin after land **1.4.46**. Do not invent live PASS. |

---

## 0. Verdict (one screen)

| Want | Legal on 2.9.0 stable? | Tiki today | V34 |
|------|------------------------|------------|-----|
| Read current weather | **no** (`getWeather` = experimental) | `world.getWeather()` **dead** `:288` | cache via `weatherChange` |
| Set weather / rain rite | **yes** `Dimension.setWeather` | unused | **ADD A** incense rain |
| Storm shelter jobs | logic **exists** `:6717-6738` | never fires | folded into A (not a 3rd add) |
| Scoreboard sidebar | **yes** `world.scoreboard` | unused | **ADD B** grove stores |
| Item custom components | **yes** startup registry | unused; idol/drum/incense already on `itemCompleteUse` | **skip** (duplicate) |
| RP `sound_definitions` + ogg | **yes** no experiment | **no** `sounds/` folder, **no** ogg on disk | skip (asset hole) |
| Custom RP `particles/` | **yes** | none; V31–V33 said skip | skip |
| Rideable / canoe entity | `EntityRideableComponent` yes; vanilla `minecraft:boat` | style 24 rack is **planks+chest**, not a boat | skip (do not re-propose rack) |
| `onScreenDisplay` titles | **yes** | unused | skip if B lands (HUD overlap) |
| `world.playMusic` | **yes** | unused | skip (stomps vanilla BGM) |
| Block custom component on torch | **yes** `onPlayerInteract` | torch JSON has **no** custom_components; **no** recipe | recipe = **fix**, not add |
| `minecraft:dweller` / `behavior.work` | legal JSON, **locked out** | unused | **forbid** |
| `@minecraft/server-ui` forms | stable 2.1.0 in `package.json` | **not** in BP manifest | skip (new module dep) |

**Pick exactly 2:** **A-WEATHER** (incense rain rite + weatherChange cache so existing shelter/fisher can see rain) + **B-BOARD** (sidebar stores).

---

## 1. Disk facts (unused vs dead)

### 1.1 Weather — dead poll, unused set, unused event

`jobs.js:286-301` `isStorming()`:

- calls **`world.getWeather()`**
- 2.9.0 `index.d.ts`: **no** `World.getWeather`, **no** `Dimension.getWeather`
- Microsoft Learn Dimension: `getWeather()` is **`::: moniker range="minecraft-bedrock-experimental"`** + “still in pre-release”
- `catch` → **`return false` always**

`jobPulse` `:6396` `const storm = isStorming()` then `:6717-6738` daytime shelter (`runNightSleep`, msg `Canopy storm — the people take shelter`, skip warriors/guards/boss/miner/gatherer, 0.55 continue). **Never taken.**

`Dimension.setWeather` — unused. `world.afterEvents.weatherChange` — unused.

Incense already grove-gated r=**32** (`main.js:299-351`) with smoke/`endrod` + shaman `tikimod:act=3`. **Hook for `setWeather`.** Drum is festival, not weather.

`runFisher` `:6051-6072` bonus **1** (or **2** if food decree), cap **64**. No rain branch.

`/weather query` (Learn + wiki, Bedrock-only): chat/command-block output. Script `runCommand` → `CommandResult.successCount` only (`index.d.ts:6253-6262`). **Cannot** seed the cache from query.

`BEDROCK_COMPAT.md` still lists `getWeather` as an “optional API” to try/catch — **stale vs 2.9.0 d.ts**.

### 1.2 Scoreboard — unused

`world.scoreboard` (`index.d.ts:21548`) unused in all 16 JS. `DisplaySlotId.Sidebar|List|BelowName`. `setScore(participant: Entity | ScoreboardIdentity | string)` — **string fake players legal** (d.ts example uses player identity; string dummy is the Bedrock command pattern).

Bedrock objective name: **alphanumeric + underscore, max 16** (Learn command type; MCPE-165064 still open vs Java). Sidebar shows **up to 15** rows (wiki).

### 1.3 Items / recipes / skins (not fundamentals — fold as fixes)

| Gap | Disk |
|-----|------|
| `tikimod:tiki_torch` recipe | **absent**. 14 recipes; wood/items present; torch is a **block** (`blocks/tiki_torch.json` format **1.21.40**, light **14**). Lang keys exist. |
| `minecraft:custom_components` | **zero** JSON hits in BP |
| RP `sounds/` / `sound_definitions.json` | **absent** |
| RP `particles/` | **absent** (prior specs) |
| `working/art/skins/tiki_miner.png` | **absent** (11 pngs). RP `textures/entity/tiki_miner.png` **present** (shipped 12 entity pngs). |
| BP module/dep versions | header **[1,4,45]** vs data/script/dep **[1,4,14]** |

### 1.4 Already used (do not re-land as V34 “new”)

| API | Where |
|-----|--------|
| `dim.getBiome` | `grove_village.js:1130` |
| `EntityWaypoint` / `LocationWaypoint` | `jobs.js:1782+` scout locator |
| `dim.playSound` / `spawnParticle` | `jobs.js` `playFx` |
| `itemCompleteUse` idol/fruit/drum/incense | `main.js` |
| `playerInteractWithBlock` board/shrine/blueprint | `main.js:531` |
| `STYLE_COUNT=29` incl. style **24** canoe rack | `grove_village.js:1850,2100` — rack is jungle_planks + chest + torch, **not** a boat |

---

## 2. Candidates (8 named · 2 recommended)

### C1 — **A-WEATHER** incense rain rite + weatherChange cache · **RECOMMEND**

**Legal:** `WeatherType` + `Dimension.setWeather` + `WeatherChangeAfterEvent` (2.9.0 d.ts:3002, 7924, 21359, 22486). Learn: https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/weathertype?view=minecraft-bedrock-stable · https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/dimension?view=minecraft-bedrock-stable (`setWeather` **not** in experimental moniker).

**Land (existing JS only):**

1. `jobs.js` module-scope `let lastWeather = null;`  
   `world.afterEvents.weatherChange.subscribe((ev) => { lastWeather = ev.newWeather; });`  
   Rewrite `isStorming()` to `lastWeather === WeatherType.Rain || lastWeather === WeatherType.Thunder || lastWeather === "Rain" || lastWeather === "Thunder"`. **Delete** `world.getWeather()`.
2. `main.js` `onIncenseCompleteUse` after grove r=32 pass:  
   `player.dimension.setWeather(WeatherType.Rain, 6000)` · **6000 ticks = 5 min**. Keep existing particles + shaman act. Incense cooldown **20000** ms + BP **20** s **KEEP**.
3. `runFisher`: if `isStorming()` then `bonus += 1` (still `Math.min(64, …)`). Decree + rain may be **3**; cap still **64**.
4. Existing shelter `:6717-6738` **KEEP** numbers (0.55, 60000 ms chat, skip miner/gatherer/guard/warrior/boss).

**Must-not:** Thunder · `getWeather` · `beforeEvents.weatherChange.cancel` · `DoWeatherCycle` gamerule flip · 17th JS · new item.

**Oracle `test_v34_weather`:** `isStorming` body has **no** `getWeather`; file contains `weatherChange`; `main.js` incense path contains `setWeather` and `Rain`; incense path has **no** `Thunder`.

### C2 — **B-BOARD** grove stores sidebar · **RECOMMEND**

**Legal:** `World.scoreboard.addObjective` / `setObjectiveAtDisplaySlot` / `ScoreboardObjective.setScore` (d.ts:19247+, example `updateScoreboard.ts`). Learn DisplaySlotId: https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/displayslotid?view=minecraft-bedrock-stable  
Objective id format: https://learn.microsoft.com/en-us/minecraft/creator/reference/content/commandsreference/examples/commandtypes/type_objectivename (alphanumeric+underscore, max **16**). Wiki sidebar ≤15 rows.

**Land:**

| Knob | Value |
|------|-------|
| Objective id | `tikimod_grove` (13 chars) |
| Display name | `Grove stores` |
| Slot | `DisplaySlotId.Sidebar` · `ObjectiveSortOrder.Descending` |
| Fake players | `Wood` `Ore` `Food` `People` |
| Source | nearest village to first overworld player within **96**; else skip write |
| Values | `storeWood` / `storeOre` / `storeFood` / `popByVillage` (already counted in `jobPulse`) |
| When | once per `jobPulse` (already `DUSK_POLL_TICKS=200`) — 4 `setScore` |
| No players | skip (do not throw) |

**Must-not:** `BelowName` · binding `e.scoreboardIdentity` on tiki NPCs · one row per village (48-village overflow) · `runInterval` (`BEDROCK_COMPAT.md` forbids; pack uses `runTimeout` chain).

**Oracle `test_v34_board`:** `tikimod_grove` present; `DisplaySlotId.Sidebar` present; fake names `Wood`/`Ore`/`Food`/`People` present; **no** `BelowName`; **no** `tikimod.grove`.

### C3 — RP `sound_definitions` grove drum · legal, **not pick**

wiki.bedrock.dev/concepts/sounds · Learn add-custom-sounds. Path `RP/sounds/sound_definitions.json` format_version **1.14.0** or **1.20.20** + `.ogg`. Trigger `dim.playSound("tikimod.drum", pos)`. **No ogg on disk.** Vanilla `note.bd` / `note.didgeridoo` already cover drum. Client restart to load new sounds. Skip unless DESIGNER supplies ogg **before** land.

### C4 — Custom RP particles `tikimod:*` · legal, **not pick**

Folder `RP/particles/`. V31–V33 explicitly **none**. Working vanilla IDs already in `playFx`. Skip.

### C5 — Item custom components · legal, **not pick**

`system.beforeEvents.startup` → `event.itemComponentRegistry.registerCustomComponent("tikimod:…", { onCompleteUse, onUse, … })` (d.ts:20890, 20239, 24370). JSON array `minecraft:custom_components`. Idol/drum/incense **already** fire on `itemCompleteUse`. `onUseOn` ≈ forbidden `itemUseOn`. Skip this slice.

### C6 — Vanilla boat at canoe rack · legal-ish, **not pick**

`EntityRideableComponent` + `dim.spawnEntity("minecraft:boat", loc)` (`vanilla-data` `Boat = "minecraft:boat"`). Style **24** already plants a rack (`grove_village.js:1774`). PLAN: **do not re-propose canoeRack**. Detecting the rack at interact (planks+chest+torch) is **ambiguous** vs other huts. Skip. Do **not** add style 30.

### C7 — `Player.onScreenDisplay.setTitle` · legal, **not pick**

d.ts:16552, 19722. Overlaps B-BOARD HUD. Skip if B lands.

### C8 — Block custom component on `tikimod:tiki_torch` · legal, **not pick**

`onPlayerInteract` / `onRandomTick` (d.ts:22744). **Do not** `onTick` every torch (watchdog; prior FX research). Missing **recipe** is the real torch gap → **fix**, not this add.

---

## 3. Recommended pair (exactly 2)

| # | ID | Module | Player-visible | New item/skin? |
|---|----|--------|----------------|----------------|
| 1 | **A-WEATHER** | `jobs.js` + `main.js` incense | incense → rain 5 min; villagers shelter; fisher +1 in rain | no |
| 2 | **B-BOARD** | `jobs.js` `jobPulse` | sidebar Wood/Ore/Food/People | no |

If DESIGNER must drop one: drop **B** (HUD vanity) before **A** (dead storm logic + unused stable setWeather). **Do not** invent a third. **Do not** substitute canoeRack / particles / custom components / dweller.

---

## 4. Fixes to fold (not a 3rd feature)

| Bug | File:line | Fold how |
|-----|-----------|----------|
| `world.getWeather` dead | `jobs.js:288` | **A-WEATHER** rewrite `isStorming` |
| `fillSegmented` ignores `fill()` boolean | `grove_village.js:80-106` (`cmd` returns bool `:40-47`) | optional: return `ok` AND of tiles; **do not** wrap hut `fill()`. CRITIC owns severity. |
| `ensureWallRing` catch swallow | `jobs.js:6645-6649` | keep swallow; do not make it an add |
| No `tiki_torch` recipe | `behavior_packs/tikimod_bp/recipes/` (14 files, wood yes, torch no) | JSON shaped recipe in same slice as A/B if DESIGNER wants; **not** a Script fundamental. Pattern suggestion: stick + coal/charcoal + `tikimod:tiki_wood` → 4 torches (match vanilla torch-ish). Dual-tree + oracle `test_v34_torch_recipe` **only if** counted inside B’s test file, **not** a 3rd add id. Prefer: fold torch recipe under B-BOARD oracle **or** leave to CRITIC-fix list without a new test name. **Researcher preference:** recipe is a **fix** in the spec appendix, **not** add 2. |
| `working/art/skins/` missing miner | vs RP `textures/entity/tiki_miner.png` | copy RP → working art; **not** a new skin add. Host already has 3 variants. |
| BP module version `[1,4,14]` vs header 1.4.45 | `manifest.json:22-37` | bump on 1.4.46 land with pack header |

---

## 5. Explicit rejects (do not land)

- `Dimension.getWeather` (experimental)
- `minecraft:dweller` / `behavior.work` / `minecraft:scheduler` restock
- new `itemUseOn` subscribe / item `onUseOn`
- 17th JS file
- `STYLE_COUNT` 30 / new canoeRack building / plant P3
- `BelowName` scoreboard
- Thunder from incense
- RP particles folder this slice
- `@minecraft/server-ui` (not in BP manifest)
- `world.playMusic` (BGM stomp)
- `runInterval`
- `TickingAreaManager` (sim cost vs worldgen 520-ahead)
- `Player.camera` attach (steals view)
- `StructureManager.place` (duplicates grove plant)
- Custom Components V2 flattened keys (experiment)

---

## 6. Oracle shapes (ENGINEER later)

`test_v34_weather` — source contains: `weatherChange`, `setWeather`, `WeatherType` or `"Rain"`, **not** `getWeather` in `isStorming`, incense path **not** `Thunder`.

`test_v34_board` — source contains: `tikimod_grove`, `DisplaySlotId.Sidebar`, `Wood`, `Ore`, `Food`, `People`; **not** `BelowName`; **not** `tikimod.grove`.

Pin after land: pack **1.4.46**. Frozen zip **1.4.42** stays. Prior **1.4.45** zip stays.

---

## 7. Cites

| Claim | src |
|-------|-----|
| `WeatherType` Clear/Rain/Thunder | `node_modules/@minecraft/server/index.d.ts:3002-3020` · https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/weathertype?view=minecraft-bedrock-stable |
| `Dimension.setWeather` stable, duration [1,1000000] | `index.d.ts:7909-7924` · Learn Dimension `setWeather` (stable moniker) |
| `getWeather` experimental only | Learn Dimension `::: moniker range="minecraft-bedrock-experimental"` getWeather · **absent** from 2.9.0 d.ts |
| `weatherChange` after-event, early-execution | `index.d.ts:21359-22486` · https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/weatherchangeaftereventsignal?view=minecraft-bedrock-stable |
| `/weather query` Bedrock command; Script result = successCount | https://learn.microsoft.com/en-us/minecraft/creator/commands/commands/weather?view=minecraft-bedrock-stable · `index.d.ts:6253-6262` |
| Scoreboard API + Sidebar | `index.d.ts:519-537, 19247-19494, 21548` · https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/displayslotid?view=minecraft-bedrock-stable |
| Objective id ≤16 alphanumeric+underscore | https://learn.microsoft.com/en-us/minecraft/creator/reference/content/commandsreference/examples/commandtypes/type_objectivename · MCPE-165064 |
| Item/block custom components startup | `index.d.ts:20890, 20214-20239, 22744, 24370` |
| sound_definitions RP | https://wiki.bedrock.dev/concepts/sounds · https://learn.microsoft.com/en-us/minecraft/creator/documents/addcustomsounds?view=minecraft-bedrock-stable |
| Dead `world.getWeather` | `behavior_packs/tikimod_bp/scripts/reactions/jobs.js:286-301, 6396, 6717-6738` |
| Incense hook | `scripts/main.js:299-351` |
| No torch recipe | `behavior_packs/tikimod_bp/recipes/` (14 files, no `tiki_torch.json`) |
| Canoe rack style 24 | `grove_village.js:1774-1786, 2100` |
| Miner working-art miss | `working/art/skins/` vs `resource_packs/tikimod_rp/textures/entity/tiki_miner.png` |

**next=** `Minecraft_Tiki_Mod_dev/docs/V34_TWO_ADDS.md`
