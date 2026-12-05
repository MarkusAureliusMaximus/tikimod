# R1 RESEARCH — Blow dart gun + village-mod mechanics (grove / ranged)

**Seat:** RESEARCHER · Round 1 of 50 · session-20260831  
**Pin:** `@minecraft/server` **2.9.0** · `min_engine_version` [1,26,0] · **no Beta APIs** · **no `minecraft:dweller`** · **no 17th JS** · **no `world.afterEvents.itemUseOn`**  
**Product SoT:** `Minecraft_Tiki_Mod_dev/`  
**Opened:** 2.9.0 `node_modules/@minecraft/server/index.d.ts`, 11 BP items, `jobs.js` `tryDefenseCall`, `main.js` item wires, Microsoft shooter/throwable/projectile docs, wiki.bedrock.dev, MineColonies / Millénaire / Guard Villagers / blowgun addons.  
**next=** `Minecraft_Tiki_Mod_dev/docs/V32_GROVE_AND_RANGED.md` (DESIGNER)  
**No product JS / items JSON / PLAN.md this round.**

Existing FX/events SoT (keep **itemUseOn REJECT**): `docs/R1_BEDROCK_FX_AND_ITEM_EVENTS.md`.

---

## FACT / DISCOVERY card

| | |
|--|--|
| **FACT** | Player blowgun = item `minecraft:shooter` + ammo item `minecraft:projectile` + projectile **entity** `minecraft:projectile`. Stable item format ≥1.20.10. Engine consumes ammo. **No** `itemUseOn`. |
| **FACT** | NPC can shoot **without a player**: `dim.spawnEntity` + `EntityProjectileComponent.shoot(velocity)` + `owner = warrior` (2.9.0 d.ts sample uses `minecraft:arrow`). Wire in `jobs.js` `tryDefenseCall`. |
| **FACT** | Poison / slowness = entity `on_hit.mob_effect` **or** `projectileHitEntity` → `addEffect("poison"|"slowness", ticks)`. Both legal. **Not** fatal_poison. |
| **DISCOVERY** | Microsoft “Creating Custom Projectiles” tutorial needs **Custom Projectiles experiment** (`isolated_physics`). **Illegal** for Tiki. Use wiki **`runtime_identifier: minecraft:snowball`** (or spawn vanilla `minecraft:arrow`) instead. |
| **DISCOVERY** | Warriors already **trade fruit → 16 arrows** (`tiki_warrior_trades.json`) but combat is **melee only** (`behavior.melee_attack`). No projectile entity in the addon. |
| **DISCOVERY** | wiki: `use_animation: "bow"` is **broken** (bad 3p arms). Blowgun attachable = spear pattern, not vanilla bow pull. |
| **LOCK** | ≤16 JS. Player fire = JSON. NPC shots + FX = `jobs.js` + `main.js` only. **Keep itemUseOn REJECT.** |

---

## 0. Verdict for V32 (one screen)

| Want | Legal on 2.9.0 / no experiment? | Where it lands |
|------|----------------------------------|----------------|
| Blow dart **gun** (bow analog) | **yes** — item `minecraft:shooter` + `use_modifiers` | BP `items/` JSON. Not a JS module |
| Dart **ammo** | **yes** — item `minecraft:projectile` `{ projectile_entity }` | BP `items/` + recipe |
| Flying dart entity | **yes** — entity `minecraft:projectile` + **snowball RID** (no experiment) | BP `entities/` + RP client entity. **Not** a 17th JS |
| Player fires without script | **yes** — engine shooter consumes ammo | Optional FX in `main.js` `itemReleaseUse` / `projectileHitEntity` |
| NPC fires without player | **yes** — `spawnEntity` + `.shoot(vec)` + `owner` | `jobs.js` `tryDefenseCall` |
| NPC auto-ranged via BP | **yes** — `minecraft:shooter` **entity** + `behavior.ranged_attack` | Warrior JSON. Fights melee unless grouped. Prefer script shots |
| Poison / slow on hit | **yes** — JSON `on_hit.mob_effect` and/or Script `addEffect` | JSON preferred (works for NPC+player); Script backup in `main.js` |
| Throwable dart (no gun) | **yes** — `minecraft:throwable` | Snowball analog. **Not** the gun. Reject as primary |
| `isolated_physics` / Custom Projectiles toggle | **no** (experiment) | do not |
| `world.afterEvents.itemUseOn` | **absent** 2.9.0 d.ts | **REJECT** (keep dead `main.js` branch) |
| 17th JS (`blowdart.js`) | **no** | IDs in `constants.js`/`content.js`; events in `main.js`; NPC in `jobs.js` |

**Prefer:** JSON shooter gun + one dart ammo + one dart entity (snowball RID). NPC volley from existing defense pulse. Poison/slow on the **entity** so Script is FX-only.

---

## 1. Three legal ways to make a dart (and which is the gun)

Sources:

- https://learn.microsoft.com/en-us/minecraft/creator/documents/custom_projectiles?view=minecraft-bedrock-stable
- https://learn.microsoft.com/en-us/minecraft/creator/reference/content/itemreference/examples/itemcomponents/minecraft_shooter?view=minecraft-bedrock-stable
- https://learn.microsoft.com/en-us/minecraft/creator/reference/content/itemreference/examples/itemcomponents/minecraft_throwable?view=minecraft-bedrock-stable
- https://learn.microsoft.com/en-us/minecraft/creator/reference/content/itemreference/examples/itemcomponents/minecraft_projectile?view=minecraft-bedrock-stable
- https://wiki.bedrock.dev/items/item-components
- https://wiki.bedrock.dev/items/throwable
- https://wiki.bedrock.dev/entities/projectiles
- https://wiki.bedrock.dev/entities/non-mob-runtime-identifiers
- 2.9.0 d.ts `EntityProjectileComponent` (~L11960–12110), `WorldAfterEvents.projectileHitEntity` (~L22461)

Name collision: **item** `minecraft:projectile` ≠ **entity** `minecraft:projectile` ≠ **entity** `minecraft:shooter`.

### 1.1 `minecraft:shooter` (item) — **the gun analog — PICK THIS**

Bow/crossbow pattern. Requires `minecraft:use_modifiers`. Ammo items **must** have item `minecraft:projectile`. Durability ticks **only while shooting**, not melee (Microsoft). Format ≥ **1.20.10**. **Not** an experiment.

```json
"minecraft:use_modifiers": { "use_duration": 72000, "movement_modifier": 0.35 },
"minecraft:shooter": {
  "ammunition": [{
    "item": "tikimod:grove_dart",
    "search_inventory": true,
    "use_offhand": true,
    "use_in_creative": true
  }],
  "max_draw_duration": 0.45,
  "scale_power_by_draw_duration": false,
  "charge_on_draw": false
}
```

| Knob | Bow default | Blowgun feel |
|------|-------------|--------------|
| `max_draw_duration` | ~1–1.5 s | **0.35–0.5 s** (short puff) |
| `scale_power_by_draw_duration` | true | **false** (binary breath) |
| `charge_on_draw` | false (bow) / true (crossbow) | **false** |
| `search_inventory` | must be **true** in Survival (wiki) | true |
| `use_offhand` | optional | **true** (dart in offhand, like TheMobo pack) |

`use_duration: 72000` is the Microsoft bow sample (hold forever; fire on release at `max_draw_duration`). Do **not** copy food `use_duration: 1.2` from idol/drum — that would auto-complete like a drink.

wiki.bedrock.dev: custom shooters can still **play use** with **no ammo** (MCPE-228331). Script cannot cancel that on 2.9.0 via `itemUseOn`. Optional: `beforeEvents.itemUse.cancel` if empty — **only if** DESIGNER wants a dry-fire block; default leave engine.

### 1.2 `minecraft:throwable` (item) — snowball analog — **not the gun**

Dart **is** the thrown thing. `do_swing_animation`, `launch_power_scale`, min/max draw. Needs item `minecraft:projectile` → entity id.

Use if we ever want a **hand-tossed** dart. Does **not** consume a separate gun, does **not** look like a blowpipe. **Reject as primary.**

### 1.3 Custom projectile **entity** — required for both 1.1 and 1.2

Entity `minecraft:projectile` with `on_hit.impact_damage` + `remove_on_hit` + optional `mob_effect`. Collision ~0.25.

| Path | Experiment? | Tiki |
|------|-------------|------|
| Microsoft sample `isolated_physics: true` | **Custom Projectiles toggle** (Microsoft: “these examples currently require…”) | **REJECT** |
| wiki throwable: `"runtime_identifier": "minecraft:snowball"` | none | **PICK** — entity actually *shoots*, not just spawns |
| Spawn vanilla `minecraft:arrow` from Script | none | Legal NPC fallback; **looks like an arrow** |

wiki non-mob RID table: snowball/arrow/egg **can** be projectiles. Without a projectile RID, `minecraft:projectile` often **spawns a limp entity**.

`is_spawnable: false`, `is_summonable: true`. Do **not** add dart to `TIKI_ENTITY_IDS`.

### 1.4 Script spawn + `shoot` — NPC (and optional player backup)

2.9.0 official sample (`shootArrow.ts` in d.ts):

```
const arrow = dim.spawnEntity('minecraft:arrow', loc);
const projectileComp = arrow.getComponent('minecraft:projectile');
projectileComp.shoot(velocity); // optional { uncertainty }
```

Also on the component (writable, not restricted-execution): `owner`, `gravity`, `airInertia`, `hitEntitySound`, `hitParticle`, `stopOnHit`.

`spawnEntity` throws `LocationInUnloadedChunkError` / `LocationOutOfWorldBoundariesError` — same try/catch as `playFx`.

`Entity.getHeadLocation()` / `getViewDirection()` exist on **Entity** (not Player-only). `Dimension.getEntitiesFromRay` + `Entity.getEntitiesFromViewDirection` exist for LOS.

Player gun should **not** depend on this path (engine shooter is enough). NPC **must** use it (or BP `ranged_attack`).

### 1.5 What 2.9.0 item events fire (keep itemUseOn REJECT)

Confirmed: **zero** `itemUseOn` hits in `node_modules/@minecraft/server/index.d.ts`. Dead `if (world.afterEvents.itemUseOn)` in `main.js` stays (V31 pin).

| Event | Blowgun? |
|-------|----------|
| `itemStartUse` / `itemReleaseUse` / `itemStopUse` | Chargeable shooter **yes** — FX / puff sound in `main.js` |
| `itemCompleteUse` | Only if use duration finishes (food/idol). Shooter with 72000 should **not** complete |
| `itemUse` | Successful use; not needed if shooter works |
| `projectileHitEntity` / `projectileHitBlock` | **yes** — poison backup + particle. `event.source` = owner if set |
| `entityHitEntity` | Melee only (spear/whip today). Not darts |
| `itemStartUseOn` | Block-use; **not** the gun |

Item custom components (`onUse` / `onHitEntity`) are stable (`system.beforeEvents.startup` + JSON array `minecraft:custom_components`). **Do not add** unless shooter JSON fails — V29 rule still holds.

---

## 2. Can NPCs shoot without a player?

**Yes.** Two legal paths; pick **script** for V32 so melee warriors stay melee at close range.

### 2.1 Script (recommended) — `jobs.js` only

Today `tryDefenseCall` (jobs.js ~2505): cooldown **20 s**, `getEntities` family `monster` r=28, inside-breach → `setAct(WORK)` and **BP melee**; outside → path to **wall midpoints**. **No projectile.**

Add, on **outside** (and optionally inside if target dist > ~6):

1. Per warrior, find nearest monster (`getEntities` already ran).
2. Skip if dist < melee (~3) or > ~18.
3. Optional LOS: `warrior.getEntitiesFromViewDirection({ maxDistance: 18 })` or `dim.getEntitiesFromRay(head, dir)`.
4. `const dart = dim.spawnEntity("tikimod:grove_dart", { x, y: head.y, z })`.
5. `comp.owner = warrior` (no self-hit; `projectileHitEntity.source` set).
6. `comp.shoot({ x: nx*spd, y: ny*spd, z: nz*spd }, { uncertainty: 2 })`.
7. Per-warrior shot gate **≥1500 ms**; village defense gate stays 20 s for the **call**, not for every dart.
8. `setAct(WORK)`; sound `random.bow` volume 0.4 (existing R1 palette).

Cap: **1 dart / warrior / pulse**, max **2 warriors** shoot per call (48 groves × volley = watchdog). Unloaded: try/catch, skip.

Does **not** consume player ammo (NPC has no inventory — jobs.js comment “warrior/chief have no inventory”). Flavor: grove “has darts” at tier ≥1, or always. Do **not** invent a 17th ammo ledger file; a `WeakMap` in `jobs.js` is enough.

### 2.2 BP `behavior.ranged_attack` + entity `minecraft:shooter`

Microsoft (same custom-projectiles page, **mobs** section):

- `minecraft:behavior.ranged_attack` **requires** entity `minecraft:shooter` `{ "def": "tikimod:grove_dart" }`.
- Alt: `minecraft:behavior.fire_at_target` `{ "projectile_def": "tikimod:grove_dart" }` — documented next to the **experiment** tutorial; do **not** assume it is experiment-free. Prefer `ranged_attack` if JSON auto-fire is wanted later.

Warrior **already** has `behavior.melee_attack` priority 3 + `nearest_attackable_target`. Dual melee+ranged without component groups = they shoot **and** run in. Guard Villagers split sword vs crossbow; MineColonies splits Knight vs Archer by **weapon in chest**. Tiki: keep melee default; script darts on wall call = archer **mode** without a second NPC type.

**Do not** add `behavior.ranged_attack` this slice unless DESIGNER drops script shots.

### 2.3 Illegal / useless NPC ideas

| Idea | Why not |
|------|---------|
| NPC “uses” the blowgun item | Items are player-use; no `entity.useItem` in 2.9.0 |
| `/summon` arrow as the only dart | Looks vanilla; ok as **dev fallback** only |
| Player must hold the gun for NPCs to fire | Breaks “without player” |
| `runCommand("execute as @e …")` every pulse | Watchdog; Script `shoot` is the API |

---

## 3. Poison / slow — legal vs illegal

### 3.1 Legal

| API | Where | Notes |
|-----|-------|-------|
| Entity projectile `on_hit.mob_effect` | dart entity JSON | wiki.bedrock.dev/entities/projectiles: `effect`, `duration` (seconds in wiki table), `amplifier`, `visible`. Microsoft newer schema also documents an `effects` **array**. Prefer **one** `poison` + one `slowness` if the engine accepts two `mob_effect` keys — if not, poison on JSON, slowness on Script |
| `Entity.addEffect("poison", ticks, { amplifier, showParticles })` | `main.js` `projectileHitEntity` | 2.9.0 sample uses Poison / Slowness strings. Duration is **ticks** in Script (idol regen = 100 ticks) |
| `on_hit.impact_damage` `{ damage: 1–3, knockback: true, filter }` | JSON | Keep dart **weak** (1–2). Spear melee is 6 |
| `applyDamage(n, { damagingProjectile, damagingEntity })` | Script backup | `EntityApplyDamageByProjectileOptions` in 2.9.0 — only if JSON impact fails under snowball RID |

Suggested numbers (DESIGNER may retune):

| | Damage | Poison | Slowness |
|--|-------:|--------|----------|
| Grove dart | 2 | 6 s (Script 120 ticks) amp 0 | 4 s amp 0 |
| Venom dart (optional 3rd item) | 1 | 8 s amp 0 | 6 s amp 1 |

Filter: do **not** hit `family: tiki` if JSON `filter` supports it; else Script: skip if `isTikiEntity(hit.typeId)`.

### 3.2 Illegal / reject

- `fatal_poison` (Bedrock parrot-cookie killer).
- Education `potion_effect` / chemical projectile fields (wiki: Education toggle).
- Wither / levitation / TNT darts (kitchen-sink blowgun mods).
- `@minecraft/server-admin`, GameTest, `-beta`.
- Applying effects in `beforeEvents` (restricted-execution; `spawnEntity` / `addEffect` throw).

---

## 4. Recipes (bamboo + reed + feather analog)

Jungle already: bamboo (gatherer **sells** 12 bamboo), sugar cane at water, feathers, flint (spear recipe), spider eyes, vines.

Existing spear: flint + 2 sticks. Whip: vine + stick. Do **not** collide.

| Item | Pattern (recommend) | Why |
|------|---------------------|-----|
| `tikimod:reed_blowgun` | `# B #` / `B S B` / `# F #` — **B** bamboo, **S** sugar_cane, **F** feather | Tube (bamboo) + reed liner + mouth-fletch. Matches TheMobo 3 bamboo+feather and Ambient Additions bamboo+leather without stealing leather from satchel/sandals |
| `tikimod:grove_dart` ×4 | shapeless **bamboo + flint + feather** | Ammo. Count 4 so crafting is not stingy |
| Optional `tikimod:venom_dart` ×4 | shapeless **grove_dart×4 + spider_eye** | Poison craft. Still within “max 4 items including gun+dart” |

**search_inventory true** so darts do not have to be offhand-only.

Warrior trade today: fruit×4 → arrow×16. Swap or add: fruit×4 → grove_dart×8; emerald×10 → reed_blowgun. Trade JSON only — not a JS file.

Repair blowgun: bamboo `repair_amount` ~40 (spear uses jungle_planks 55).

---

## 5. Durability / enchant slot

Microsoft: shooter durability **only** on shot, not melee.

| | Spear today | Blowgun recommend |
|--|-------------|-------------------|
| `max_durability` | 220 | **160** (between whip 140 and spear 220) |
| `enchantable.slot` | `sword` | **`none`** default |
| `enchantable.value` | 14 | omit if none |

Slot `bow` is legal (Microsoft list: `none|…|bow|crossbow|spear|…`). Bow enables Power / Punch / Infinity / Flame / Unbreaking / Mending. **Infinity on a blowgun likely skips dart consume** (vanilla bow rule). **Reject `bow` unless DESIGNER accepts Infinity cheese.** `crossbow` enables Multishot (3 darts / 1 ammo) — kitchen-sink. `none` still allows grindstone-unenchanted identity; Unbreaking can wait.

Dart: stack **16** (not 64 — ammo has weight). No durability. No enchant.

---

## 6. Wire **without** a 17th JS file

JS modules today = **16** (`main.js`, `constants.js`, `content.js`, `reactions/index.js` + 12 reactions). Root `jobs.js` / `grove_village.js` are process-mirrors — do not grow a 17th live module.

| File (existing) | Blowgun work |
|-----------------|--------------|
| `constants.js` | `REED_BLOWGUN_ID`, `GROVE_DART_ID`, optional venom |
| `content.js` | registry rows `scripted: false` for gun/ammo (engine shooter); `true` only if `main.js` handles hit FX |
| `main.js` | Optional: `itemReleaseUse` puff (`random.bow` + `critical_hit_emitter`); `projectileHitEntity` if JSON effect missing. **No new `itemUseOn`.** Keep dead branch |
| `jobs.js` | `tryDefenseCall` spawn+shoot (§2.1) |
| BP items / recipes / trades / entity / RP textures+attachable | JSON/png only |

Player fire **does not need** Script. NPC fire **does**. Poison **should not need** Script.

Attachable: copy `grove_spear` (already 3D in hand). **Do not** copy Microsoft 4-frame bow pull (wiki: `use_animation: "bow"` is broken; 3p arms glitch). Optional RP `animation.bow.wield` only if DESIGNER wants pull — extra geo frames are cost, not a mechanic.

---

## 7. Similar mods/addons — **one mechanic each** (not assets)

Steal loops, not art.

| Source | Mechanic | Maps onto Tiki |
|--------|----------|----------------|
| **MineColonies** Guard Tower — https://minecolonies.com/wiki/buildings/guardtower | Tower **level** expands patrol radius (80→200). Sword in hut → Knight, **bow → Archer**. Guard **lives in the tower** (frees a house bed). Border towers expand colony radius | Bind 1–2 warriors to **watchtower / lookout** (styles 5 / 12 already planted, unused as posts). Wall-tier ↑ → dart range / shot count ↑. Do **not** add a 10th NPC |
| **MineColonies** Town Hall + Warehouse — https://minecolonies.com/wiki/buildings/townhall | TH **levels 1–5**; Warehouse + **Courier** haul hut↔warehouse | Grove already has `town_upgrade` tiers 0–3 + storehouse + haul. Map TH levels → **plaza/store/walls** fields already on the upgrade blob `{ tier, walls, store, plaza }` |
| **Millénaire** — https://www.millenaire.org/ · walls changelog | Palisade → **stone walls** as the village grows; builders can get **stuck on walls**; Indian **morning campfire on / night off** | Tiki walls already log→cobble→stone brick→tiki battlements (`placeWallRing`). Deepen: mason spends a pulse **on the ring** (V29 S3 already). Campfire analog = dawn kitchen + S2 torch circuit (exists) |
| **Guard Villagers** — https://modrinth.com/mod/guard-villagers-(fabricquilt) · CurseForge seymourimadeit | Sneak+weapon **converts** unemployed → guard. Crossbow stays on **patrol point** and snipes; melee walks. **Bell + Hero** rallies follow. Offhand **food** self-heals | Tiki already sneak-hires warrior at Kin. Map: warrior at wall midpoint = sniper (script darts); inside = melee. Drum already rallies (completeUse). Offhand fruit heal = optional, not a new item |
| **Palisades / RealismCraft palisade** — https://realismcraft.com/wiki/palisade | Cheap **log palisade** that stacks with a spike top; later replaced by stone | Tiki **tier 0 is already this**. Do not add a palisade *block ID*. Spend design on **using** watchtower corners as posts |
| **Better Villages** — https://www.feed-the-mods.com/better-villages/ | Biome-true layout; **fenced fields + gates**; streets that read as a town | Tiki farm is west-outside-walls (V16). Mechanic: **gate frames already at tier ≥1**. Missing: field **fence** so farm reads as a paddock, not a dirt patch |
| **Indigenous / forest kingdom** (1.21 Fabric sketch) | Courtyard + **watchtower** + storage lodge + market + farmland inside palisade | Capital already has those **styles**. Mechanic: station scout on lookout, warrior on watchtower — **claim workstation = that building**, not only wall midpoint |
| **Blowguns** (jason13) — https://www.curseforge.com/minecraft/mc-mods/blowguns | 2 bamboo gun; dart from 1 bamboo; **pouch**; Extra/Focused/Quick Breath enchants | Pouch **REJECT** (satchel exists). Enchants **REJECT** (`none`). Recipe bamboo analog **KEEP** |
| **Ambient Additions blowgun** | Bamboo+leather gun; needle ammo; **sedation** for capture | Slowness = our “tranquilizer”. No crate/capture system |
| **TheMobo Blowgun datapack** — https://modrinth.com/datapack/blowgun | 3 bamboo+feather gun; dart = nugget+stick+feather; **offhand ammo**; sneak-to-blow | Offhand ammo = `use_offhand: true`. Do not require sneak (Bedrock shooter is use-button) |
| **Biomes O’ Plenty** (legacy poison dart) | Tiny damage + **4 s stillness** | Slowness amp 1 = stillness analog. Keep damage low |

---

## 8. Organic villager-like loops — have vs missing

V25 schedule already: WAKE → WORK → MEET → WORK2 → WANDER → HOME → SLEEP. `applyScheduleAndPath` commutes, then clock-in, then field-task. **No dweller.**

| Loop | Vanilla / colony analog | Tiki today | Gap? |
|------|-------------------------|------------|-------|
| **Work commute** | Path to job site at morning | **Have** — WAKE/WORK path to claimed workstation, then free field-task | Fine. Do not add a 17th “commute.js” |
| **Rest at job site** | Villager stands / works at POI, not instantly roaming | Clock-in then **leave** for trees/shafts. Industry **skips MEET** | Missing: 1–2 pulse **idle at station** after clock-in (pose WORK, no job script) so the lumber post is occupied |
| **Gossip / meet** | Mingle + gossip reputation | MEET plaza + `trySocialGlance` wave r=2.8 / 16 s. **No** reputation gossip | Missing: 2 NPCs **face each other** 3 s + `mob.villager.haggle` (R1 sound table). Not a new system — extend glance |
| **Schedule** | Bedrock day ticks | **Have** (`poi_life.js`) | Fine |
| **Haul visible items** | Villager holds crop/job item | **Have** — `showHaul` mainhand log/wheat/iron + `HAUL` nameTag | Fine. Dart haul not needed |
| **Claim workstation** | 1 job site / adult | **Have** — `claimJob` + POI registry | Fine. Bind warrior claim to **watchtower** if DESIGNER wants Guard-Tower analog |
| **Panic / bell** | Bell meeting; raid villagers hide; golem fight | `ringPlazaBell` on MEET (28 s). Defense = chat + `villager_angry` + warriors to walls. Warrior BP `behavior.panic` = **fire only**. Civilians **do not flee** | Missing: on defense call, non-warriors `setGoal` bed/plaza **once** (panic commute). Do **not** ring `raid.horn` (R1 forbid) |

V32 ranged should **not** invent gossip/rest as new modules. If DESIGNER wants one life beat with the gun, pick **panic-to-bed on defense** (jobs.js, existing call) or **warrior claims watchtower**.

---

## 9. Grove upgrade analogs (already half-built)

`tikimod:town_upgrade` blob: `{ tier, walls, store, plaza }` (grove_village.js). `placeWallRing` materials:

| Tier | Walls | Colony analog |
|-----:|-------|----------------|
| 0 | jungle_log palisade + short corner towers | Millénaire palisade / RealismCraft palisade |
| 1 | cobble base + log, **gate frames + torches** | Better Villages gates |
| 2 | stone_bricks, taller towers | Millénaire stone walls |
| 3 | tiki_wood battlements | Prestige / TH max |

Buildings already in the capital kit (V18): **watchtower (5)**, **granary (7)**, **lookout (12)**, storehouse shelves, plaza bell. Warriors **do not path to style 5** — they path to Chebyshev wall midpoints.

| Analog | Do not build | Do instead |
|--------|--------------|------------|
| Town hall levels | New TH block / GUI | Drive `st.tier` (already mine-depth + store cost) |
| Wall upgrades | New palisade item | Existing `upgradeWalls`; mason S3 repair |
| Guard posts | New hut entity | Claim watchtower / corner tower as defend POI; script darts from Y+tower |
| Storage silos | New silo block | Granary style + store shelves already; courier haul exists in mining.js |

Ranged unlock suggestion (DESIGNER): **tier ≥1** warriors volley darts from walls; tier 0 melee only. Matches “bow in the chest” without a chest UI.

---

## 10. Extra items that **fit** (max 4 including gun+dart)

**11 items today:** mask, idol, fruit, spear, satchel, whip, blueprint, greaves, sandals, drum, incense.

**Recommend 2.** Optional 3rd. **No 4th.**

| # | ID | Why it fits | Verdict |
|---|----|-------------|---------|
| 1 | `tikimod:reed_blowgun` | Jungle tube weapon; gun analog | **YES** |
| 2 | `tikimod:grove_dart` | Ammo; bamboo+flint+feather | **YES** |
| 3 | `tikimod:venom_dart` | Spider-eye tip; poison/slow | **OPTIONAL** — skip if JSON `mob_effect` on the one dart is enough |
| 4 | — | — | **NONE** |

**REJECT (kitchen sink):** dart pouch (satchel), extra Breath enchants, TNT/magma/wither/levitation darts, Noxen plant, fishing net, kava bowl, war horn (drum exists), fern cloak (4 armor slots filled), palisade *block*, kitchen tools, second spear, conch, quiver.

If DESIGNER insists on a 4th jungle toy, the only non-redundant one is a **placeable lookout banner** (visual guard post). Still weaker than wiring the existing watchtower. Default **no**.

---

## 11. Illegal / out of pin

- `minecraft:dweller`, `behavior.work`, `minecraft:scheduler` for restock or “work particles”.
- `@minecraft/server` `-beta` / GameTest / `Dimension.stopSound`.
- **Custom Projectiles experiment** / `isolated_physics`.
- Custom Components **V2** flattened params (experiment).
- `world.afterEvents.itemUseOn` (absent). Do not add a subscribe. Dead `if` may stay.
- 17th `scripts/**/*.js`.
- Inventing VERIFIER **PASS**.
- Player-required NPC shooting.
- `fatal_poison`, Education chemicals, raid-horn on pulse.
- Infinity-capable `enchantable.slot: bow` without a DESIGNER accept.
- Process-mirror 55-file `jobs.js` at repo root as the live edit target — live path is `behavior_packs/tikimod_bp/scripts/reactions/jobs.js`.

---

## 12. ENGINEER one-liners (after DESIGNER V32)

1. BP entity `tikimod:grove_dart`: snowball **RID**, `minecraft:projectile` `on_hit.impact_damage` 2 + `mob_effect` poison + `remove_on_hit`. No `isolated_physics`.
2. BP item `tikimod:grove_dart`: stack 16, `minecraft:projectile.projectile_entity` = that entity. Recipe bamboo+flint+feather ×4.
3. BP item `tikimod:reed_blowgun`: `use_modifiers` 72000, `shooter` ammo dart `search_inventory`+`use_offhand`, draw **0.45 s**, **no** power-scale, durability 160, **enchant none**, repair bamboo. Attachable copy spear.
4. `jobs.js` `tryDefenseCall`: outside-wall warriors `spawnEntity`+`shoot` toward nearest monster; `owner=warrior`; 1 shot / warrior / ≥1.5 s; try/catch unloaded.
5. `main.js`: optional `projectileHitEntity` slowness if JSON skipped; `itemReleaseUse` puff. **No `itemUseOn`.**
6. Warrior trade: fruit→darts (keep or replace arrows).
7. Do **not** add `behavior.ranged_attack` unless script volley is cut.
8. Do **not** add venom item if one dart already poisons.
9. RP: item textures + dart sprite (snowball billboard) + blowgun attachable. No `particles/` folder required (Working IDs).
10. Constants + content registry only — **16 JS**.

---

## 13. Binding

- Script **2.9.0** · no dweller · no 17th JS · **itemUseOn REJECT** · no invent PASS.
- Module cap 16 — ranged is JSON + `jobs.js` + `main.js`.
- Keep R1 FX event table; blowgun uses `itemReleaseUse` / `projectileHitEntity`, not completeUse.
- DESIGNER V32: pick gun JSON knobs, whether venom is a 3rd ID, whether warriors claim watchtowers, whether defense panic-flees civilians.

**next=** `Minecraft_Tiki_Mod_dev/docs/V32_GROVE_AND_RANGED.md`
