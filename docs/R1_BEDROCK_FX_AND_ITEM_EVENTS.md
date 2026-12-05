# R1 RESEARCH — Bedrock 2.9.0 FX + item events (tiki jobs / items)

**Seat:** RESEARCHER · Round 1 · session-20260831  
**Pin:** `@minecraft/server` **2.9.0** · `min_engine_version` [1,26,0] · **no Beta APIs** · **no `minecraft:dweller`**  
**Product SoT:** `Minecraft_Tiki_Mod_dev/`  
**next=** `Minecraft_Tiki_Mod_dev/docs/V29_LONG_RUN_AND_DEPTH.md` (DESIGNER)  
**No product JS this round.**

Opened: 2.9.0 `node_modules/@minecraft/server/index.d.ts`, wiki.bedrock.dev vanilla-particles + sounds, Microsoft item-custom-component + Dimension docs, Tiki `jobs.js` `playFx`, `main.js` item wires, 9 BP items, RP (no `particles/` folder, no `sound_definitions.json`, no `particle_effects` on entities).

---

## 0. Verdict for V29 (one screen)

| Want | Legal on 2.9.0? | Where it lands (≤16 JS) |
|------|-----------------|-------------------------|
| Job particles/sounds that are not all “happy villager” | **yes** — wiki **Working** IDs | `jobs.js` `playFx` / `BEDROCK_PARTICLES` |
| Player item use FX (idol/fruit/spear/whip/blueprint) | **yes** — `afterEvents.itemCompleteUse` / `itemUse` / `playerInteractWithBlock` / `entityHitEntity` | `main.js` (already subscribed for idol + blueprint) |
| Item custom components (`onUse` / `onConsume` / `onHitEntity`) | **yes** stable — register on `system.beforeEvents.startup` | `main.js` + item JSON. **Not** a 17th module |
| Custom RP particles (`tikimod:*`) + custom oggs | **yes**, no experiment | RP files only (not JS count) |
| Animation-keyed particles on work/mine | **yes** RP `particle_effects` | RP entity + animation JSON |
| Script-mutate trades / restock | **no** (R2) | — |
| `minecraft:dweller` / `behavior.work` for FX | **do not** | R1 layers: `can_migrate` steals NPCs |
| `Dimension.stopSound` / `stopAllSounds` | **not in 2.9.0 d.ts** | do not call |
| `world.afterEvents.itemUseOn` | **not in 2.9.0 d.ts** | dead branch in `main.js` |

**Prefer:** un-remap vanilla working particles in existing `playFx` + extend `main.js` item filters. Custom RP particle JSON only if DESIGNER wants a grove-gold spark that vanilla does not have.

---

## 1. Script APIs that exist in 2.9.0 d.ts

### 1.1 Particles

```
Dimension.spawnParticle(effectName: string, location: Vector3, molangVariables?: MolangVariableMap): void
Player.spawnParticle(...)  // that player only
```

Throws: `LocationInUnloadedChunkError`, `LocationOutOfWorldBoundariesError`.  
Cannot run in restricted-execution (before-event) mode.

`MolangVariableMap`: `setColorRGB` / `setColorRGBA` / `setFloat` / `setSpeedAndDirection` / `setVector3`. Official sample uses `minecraft:colored_flame_particle` + `variable.color`. **Do not copy that sample** — wiki lists `colored_flame_particle` as **Broken** (needs host context `/particle` cannot supply). Custom RP particles may use molang; vanilla working list particles do not need it.

Use **`dim.spawnParticle`** for NPC jobs (all nearby players see it). `player.spawnParticle` is first-person vanity only.

Fallback: `dim.runCommand("particle <id> x y z")` — also silent if ID missing (server does not know client particles). Prefer Script; keep try/catch.

### 1.2 Sounds

```
Dimension.playSound(soundId: string, location: Vector3, soundOptions?: WorldSoundOptions): SoundInstance
Player.playSound(soundId: string, soundOptions?: PlayerSoundOptions): SoundInstance
```

`WorldSoundOptions` in 2.9.0 = `{ pitch?: number, volume?: number }` only.  
Throws: volume `< 0.0`, pitch `< 0.01`.

IDs are **Bedrock sound events** (`dig.wood`, `random.orb`), **not** Java `minecraft:block.anvil.use`.

`SoundInstance.stop()` exists. Looping (`loop: -1`) is **not** on `WorldSoundOptions` — job one-shots cannot leak a loop via this API. Do not invent `stopSound` on Dimension (absent from 2.9.0).

`world.playSound` is deprecated (Jayly: use Dimension). Tiki already uses `dim.playSound`.

Command fallback already in `playFx`: `playsound <id> @a x y z volume pitch`.

### 1.3 Item / combat events (WorldAfterEvents)

| Event | Fires when | Tiki today |
|-------|------------|------------|
| `itemCompleteUse` | Chargeable / food **finishes** use duration | `main.js` idol only |
| `itemStartUse` / `itemStopUse` / `itemReleaseUse` | Chargeable hold / release | unused |
| `itemUse` (+ `beforeEvents.itemUse.cancel`) | Successful use (air or item) | blueprint air-fallback; idol fallback if completeUse missing |
| `itemStartUseOn` / `itemStopUseOn` | Use item / place block on a block. **Not hoe/axe** | unused. **No** `itemUseOn` property |
| `playerInteractWithBlock` | Interact with block; `isFirstEvent`, `itemStack`, `beforeItemStack` | blueprint / shrine / board / sneak-stick pad |
| `playerInteractWithEntity` | Interact with entity | unused for items (host/chief have other paths) |
| `entityHitEntity` / `entityHitBlock` | Melee hit | unused — spear/whip FX land here |
| `entityHurt` | Damage taken | unused |
| `entityItemPickup` | Pickup (R2: legal) | unused |
| `playerInventoryItemChange` | Inv add/remove | unused — satchel/mask equip sting |
| `playerHotbarSelectedSlotChange` | Hotbar slot | unused |
| `playerBreakBlock` | Player broke a block | unused |

`ItemCompleteUseAfterEvent`: `{ itemStack, source: Player, useDuration }`.

### 1.4 Item custom components (stable, no beta)

`system.beforeEvents.startup` → `event.itemComponentRegistry.registerCustomComponent(name, impl)`.

`name` **must be namespaced** (`tikimod:…`). d.ts: put the id in item JSON under **`minecraft:custom_components`**. Flattened `"tikimod:foo": {}` is Custom Components **V2** (Microsoft: experiment + Beta APIs). **Tiki ships no experiments — use the array form.**

`ItemCustomComponent` callbacks: `onUse`, `onUseOn`, `onCompleteUse`, `onConsume`, `onHitEntity`, `onMineBlock`, `onBeforeDurabilityDamage`.

`worldInitialize` **does not exist** in 2.9.0. Do not copy old register samples.

**V29 default:** do **not** add custom components unless a new behavior cannot hang on existing `afterEvents` in `main.js`. Idol + blueprint already work without them. Spear/whip hits = `entityHitEntity` (no extra JSON). Fruit eat = extend the existing `itemCompleteUse` subscriber.

### 1.5 Other legal FX knobs

- `Entity.addEffect` — idol already (`regeneration`, 100 ticks).
- `Entity.playAnimation(name, options?)` — legal; Tiki already drives pose via `tikimod:act` + RP controller. Do not dual-drive.
- Block custom component `onTick` / `onPlayerInteract` — legal for `tikimod:tiki_torch`. Torch already light 14 + flipbook; **do not** script-tick flame particles on every torch (48 villages × many torches = watchdog).

---

## 2. Particles — wiki.bedrock.dev Working list (Script-safe)

Source: https://wiki.bedrock.dev/particles/vanilla-particles (Bedrock-OSS wiki). Same IDs for `/particle` and `spawnParticle`.

### 2.1 Use these (proven in-world, no molang host)

Tiki-relevant subset of **Working**:

| ID | Look | Job / item |
|----|------|------------|
| `minecraft:villager_happy` | green sparkles | trade, gift, pickup success |
| `minecraft:villager_angry` | storm cloud | defense, stuck, failed trade |
| `minecraft:heart_particle` | hearts | breed-of-age, gift, social |
| `minecraft:basic_flame_particle` | small flame | smelt, torch place, shaman fire |
| `minecraft:candle_flame_particle` | tiny candle | shrine pulse (quieter than basic_flame) |
| `minecraft:blue_flame_particle` | soul-ish flame | grotto / mask rite |
| `minecraft:basic_smoke_particle` | puff | mine strike, furnace |
| `minecraft:campfire_smoke_particle` | lazy smoke | dusk / kitchen / bed |
| `minecraft:campfire_tall_smoke_particle` | column | festival, boss tier |
| `minecraft:critical_hit_emitter` | crit stars | miner dig, spear hit, tool vanity |
| `minecraft:crop_growth_emitter` | bone-meal burst | farm tend, fruit eat |
| `minecraft:totem_particle` | totem burst | idol complete, town tier, rites |
| `minecraft:falling_dust_sand_particle` | sand motes | fell tree (wood dust stand-in) |
| `minecraft:falling_dust_gravel_particle` | grit | miner waste |
| `minecraft:mycelium_dust_particle` | spores | forest floor |
| `minecraft:spore_blossom_shower_particle` | pink fall | scout trail, canopy |
| `minecraft:spore_blossom_ambient_particle` | sparse spores | plaza idle (rare) |
| `minecraft:honey_drip_particle` | drip | fruit, kitchen |
| `minecraft:lava_drip_particle` | orange drip | smelt / forge |
| `minecraft:water_drip_particle` | water drip | fisher / grotto |
| `minecraft:snowflake_particle` | flake | night / moon ceremony |
| `minecraft:endrod` | white motes | shrine bless |
| `minecraft:evoker_spell` | fangs-ish spell | shaman (already used in rites) |
| `minecraft:evocation_fang_particle` | fang burst | whip crack |
| `minecraft:obsidian_glow_dust_particle` | purple dust | idol hum |
| `minecraft:redstone_ore_dust_particle` | red dust | ore find |
| `minecraft:knockback_roar_particle` | shock ring | defense call / boss |
| `minecraft:huge_explosion_emitter` | boom | **rare** only (tier-up, not job pulse) |
| `minecraft:ice_evaporation_emitter` | mist poof | rain festival |

### 2.2 Do not spawn (long-run / log / broken)

| Class | IDs | Why |
|-------|-----|-----|
| **Permanent until world exit** | `mobflame_emitter`, `nectar_drip_particle`, `phantom_trail_particle`, `stunned_emitter` | leak for the session |
| **Broken / need host context** | `colored_flame_particle`, `block_destruct`, `breaking_item_icon`, `ink_emitter`, `vibration_signal`, `cauldron_spell_emitter` | d.ts sample lies; wiki Broken |
| **Content-log spam** | `note_particle`, `soul_particle`, `mobspell_emitter`, `enchanting_table_particle`, `explosion_particle`, `water_splash_particle` | “Particles with issues” |
| **Underwater only** | `basic_bubble_particle`, `glow_particle`, `fish_hook_particle`, … | invisible on land jobs |

### 2.3 Tiki `playFx` today (over-whitelist)

`jobs.js` ~2934–2943:

```
villager_happy, basic_flame_particle, heart_particle  → pass through
critical_hit_emitter, crop_growth_emitter, totem_particle → remapped to villager_happy
anything else → villager_happy
```

Wiki lists those three remapped IDs as **Working**. `grove_rites.js` `playFx` does **not** remap — rites already spawn `totem_particle` successfully. Jobs visually collapse to happy/flame/heart.

Call-sites that currently look the same:

| Site | Requested | What player sees |
|------|-----------|------------------|
| `interactWork` farm/tree | `crop_growth_emitter` | happy |
| `interactWork` mine / `toolVanity` | `critical_hit_emitter` | happy |
| town tier / miner levelup | `totem_particle` | happy |
| defense call | `villager_happy` + `mob.villager.no` | happy (wrong) |

`toolVanity` already `Math.random() > 0.1` return — keep that cap.

`mining.js` smelt: `basic_flame_particle` + `fire.ignite` — already correct, bypasses `playFx` map.

---

## 3. Sounds — Bedrock event IDs

Source of names: vanilla `sound_definitions.json` / wiki.bedrock.dev/documentation/sound-definitions / playsound. **Not** Java namespaced.

`jobs.js` `BEDROCK_SOUNDS` only maps five: `dig.stone`, `dig.wood`, `fire.ignite`, `mob.villager.yes`, `random.levelup`. Unmapped IDs still play (`|| sound`). Safe to pass more IDs without a map entry.

### 3.1 Job palette (all vanilla, positional, quiet)

| Event ID | Use |
|----------|-----|
| `dig.wood` / `dig.grass` / `dig.stone` / `dig.gravel` / `dig.vines` / `dig.azalea_leaves` | fell / farm / mine / whip |
| `dig.deepslate` | deep mine |
| `step.wood` / `step.grass` | walk vanity (rare) |
| `fire.ignite` | torch / smelt |
| `block.blastfurnace.fire_crackle` | furnace crew |
| `block.campfire.crackle` | kitchen / dusk |
| `block.composter.fill_success` | farm harvest |
| `block.beehive.work` | gatherer busy (quiet loop-like; one-shot) |
| `block.barrel.open` / `block.barrel.close` | store / board |
| `random.chestopen` / `random.chestclosed` | chest deposit |
| `random.pop` / `random.pop2` / `random.orb` | pickup, fruit |
| `random.levelup` | age-up, tier, idol |
| `random.eat` / `random.burp` / `random.drink` | fruit / idol drink anim |
| `random.bow` / `random.bowhit` | spear throw-feel / hit |
| `random.anvil_use` | mason / smith |
| `note.bell` | plaza bell (already) |
| `note.chime` / `note.harp` / `note.pling` / `note.hat` / `note.didgeridoo` | festival / scout / work-song **one-shot** |
| `mob.villager.yes` / `.no` / `.haggle` | social |
| `mob.irongolem.hit` / `.throw` | warrior |
| `mob.evocation_illager.prepare_attack` | shaman (rites already) |
| `item.trident.riptide_1` / `item.trident.hit` | spear flourish (short) |
| `armor.equip_leather` / `armor.equip_generic` | satchel / greaves / sandals / mask equip |
| `land.grass` | sandals step (if DESIGNER wants; rate-limit) |
| `cauldron.fillwater` | grotto / well |
| `bucket.fill_water` | fisher |
| `beacon.power` | **rare** shrine complete, not pulse |
| `raid.horn` | **do not** on job pulse (vanilla volume ~10) |

### 3.2 Custom sounds (RP)

Legal: `resource_packs/tikimod_rp/sounds/sound_definitions.json` + `.ogg`. Trigger with same `dim.playSound("tikimod.drum", pos)`. **Client restart** to load new files (wiki). V29: skip unless a grove drum is required; vanilla `note.didgeridoo` / `note.bd` covers festival.

No `sounds.json` entity events on Tiki RP today. Optional later: `entity_sounds` for `tikimod:tiki_gatherer` `attack` / `death` — **not** dweller.

---

## 4. Item JSON × events (9 items)

All `format_version` 1.21.0. None have `minecraft:custom_components`.

| Item | Components that fire Script | Legal V29 deepen |
|------|-----------------------------|------------------|
| `tikimod:grove_idol` | `use_modifiers` 1.2 + `use_animation` drink + `food` (0 nutr, `using_converts_to` self) + `cooldown` 25s | **Already** `itemCompleteUse` → regen + `villager_happy`. Upgrade particle to **`totem_particle`**, sound `random.totem` or `mob.evocation_illager.prepare_attack`. JSON cooldown + `main.js` `IDOL_USE_COOLDOWN_MS` are two clocks — keep both or drop script clock. |
| `tikimod:canopy_fruit` | eat 1.6 + food nutr 4 | `itemCompleteUse` **not wired**. Add beside idol: `crop_growth_emitter` + `random.eat` / `random.burp`. Optional extra saturation via `addEffect("saturation")` or regen 1s. |
| `tikimod:grove_blueprint` | `use_modifiers` 0.1, **no food** | `itemUseOn` **dead** (API gone). Live path = `playerInteractWithBlock` + `itemUse` air. Place FX: `villager_happy` + `note.pling` at plant origin (today silent). |
| `tikimod:grove_spear` | `hand_equipped` + damage 6, **no use_modifiers** | Right-click does **not** complete-use. Hits: `entityHitEntity` if `damagingEntity` is player and mainhand spear → `critical_hit_emitter` + `random.bowhit` / `item.trident.hit`. Do not add food to the spear. |
| `tikimod:vine_whip` | damage 4, no use | Same hit event; particle `evocation_fang_particle` or `crop_growth_emitter`; sound `dig.vines` / `random.bow`. Optional `itemUse` (no duration) = crack FX in front of player (vector from view). |
| `tikimod:canopy_satchel` | wearable chest | No use event. `playerInventoryItemChange` or equippable pulse: `armor.equip_leather` + `spore_blossom_ambient_particle` once. |
| `tikimod:tiki_mask` | wearable head | Rites already night-vision near plaza. Equip sting: `armor.equip_generic` + `blue_flame_particle`. |
| `tikimod:bark_greaves` / `root_sandals` | wearable | Equip sound only. Sandals: **do not** `step.grass` every move (tick tax). |
| — | — | **No 10th item required.** PLAN: prefer deepen existing if JSON+script budget tight. |

`content.js` marks idol `scripted: false` — **wrong** (main.js wires it). Blueprint is the only `scripted: true`. Cosmetic for the catalog; ENGINEER may flip idol to true when touching that file.

Idol `minecraft:food` + `using_converts_to: tikimod:grove_idol` is the Bedrock trick so complete-use fires without consuming. Keep it.

---

## 5. RP animation particles (zero Script, long-run-safe)

RP client entities have **no** `particle_effects` / `sound_effects` maps. Work/mine/wave anims are bones only (`tiki_body.animation.json`).

Legal (wiki.bedrock.dev/visuals/animation-effects):

1. On `tikimod:tiki_gatherer.entity.json` (etc.): `"particle_effects": { "chip": "minecraft:falling_dust_sand_particle" }`
2. On `animation.tiki_body.work` / `.mine` timeline: `"particle_effects": { "0.1": { "effect": "chip", "locator": "rightArm" } }`

Runs only while the work pose is active (`tikimod:act` already set by jobs). **No JS, no DP, no marker entities, no permanent emitter.** Best long-run job dust.

Need a locator bone or use entity origin. Do not attach `mobflame_emitter`.

---

## 6. Custom RP particle JSON (optional, not a JS module)

Folder: `resource_packs/tikimod_rp/particles/<name>.json`.  
`format_version` **1.10.0**. Identifier `tikimod:grove_spark`. Texture can reuse `textures/particle/particles` (vanilla atlas) or a new png.

`spawnParticle("tikimod:grove_spark", pos)` — same API. Missing ID = throw or silent; keep try/catch.

V29: only if DESIGNER wants gold/leaf motes vanilla cannot do. Otherwise **Working** list is enough to make jobs read as a full pack.

---

## 7. Rate / watchdog (long-run)

R2 already: hang 3000 ms, spike 100 ms, slow 2 ms.

| Rule | Number |
|------|--------|
| Particles per job **success** | **1** emitter (not the 100-iteration Learn sample) |
| `toolVanity` | keep **≤10%** of tool pulses |
| `interactWork` | 1 sound + 1 particle per arrival, not per tick |
| Shaman / scout ambient | ≤1 / **8–10 s** pulse already used by jobs |
| Defense / tier / idol | unconstrained (rare) |
| Torch `onTick` particles | **forbidden** |
| `huge_explosion_emitter` | town-tier / boss only |
| Volume | 0.5–0.85 jobs; bell 1.3 already; never raid-horn |
| Pitch | 0.9–1.1 jitter; **never < 0.01** |

Unloaded chunk: `spawnParticle` throws — existing try/catch is the long-run guard. Do not drop it.

48 villages × ~16 roster × 1 particle / 10 s ≈ 80 emitters/s worst case in one sim volume — fine. ×100/tick is not.

---

## 8. Job → FX table (DESIGNER pick; ENGINEER copy)

All IDs below are §2 Working + §3 vanilla sounds. No new module.

| Role / beat | Particle | Sound |
|-------------|----------|-------|
| Gatherer fell / tree interact | `falling_dust_sand_particle` | `dig.wood` |
| Farmer crop | `crop_growth_emitter` | `dig.grass` or `block.composter.fill_success` |
| Miner strike | `critical_hit_emitter` | `dig.stone` |
| Miner ore find | `redstone_ore_dust_particle` | `random.orb` |
| Smelt (already) | `basic_flame_particle` | `fire.ignite` / `block.blastfurnace.fire_crackle` |
| Chest / store | `villager_happy` | `random.chestopen` then `random.chestclosed` |
| Pickup | `heart_particle` | `random.pop` |
| Shaman bless | `totem_particle` or `endrod` | `mob.evocation_illager.prepare_attack` |
| Scout trail | `spore_blossom_shower_particle` | `note.hat` |
| Builder place | `basic_smoke_particle` | `dig.wood` |
| Defense | **`villager_angry`** | `mob.villager.no` or `mob.irongolem.hit` |
| Plaza bell | `villager_happy` | `note.bell` (already) |
| Age-up | `heart_particle` | `random.levelup` |
| Town tier | `totem_particle` | `random.levelup` |
| Dusk / bed | `campfire_smoke_particle` | `random.pop` (quiet) |
| Festival | `totem_particle` + `snowflake_particle` | `note.chime` / `note.didgeridoo` |

Work-song: **one** `note.harp` at MEET/WORK start per village per 28 s (same gate as `ringPlazaBell`), not per NPC.

---

## 9. Illegal / out of pin

- `minecraft:dweller`, `minecraft:behavior.work`, `minecraft:scheduler` for restock or “work particles”.
- `@minecraft/server` `-beta` / GameTest / `stopSound` on Dimension.
- Custom Components **V2** flattened params (experiment).
- Java particle names (`minecraft:happy_villager`, `Particle.NOTE`).
- 17th `scripts/**/*.js`.
- Permanent wiki emitters.
- Per-tick particle storms; 100× `spawnParticle` sample.
- Relying on `world.afterEvents.itemUseOn` (not in 2.9.0). Use `itemStartUseOn` or existing `playerInteractWithBlock`.

---

## 10. ENGINEER one-liners (after DESIGNER V29)

1. `jobs.js` `BEDROCK_PARTICLES`: identity-map `critical_hit_emitter`, `crop_growth_emitter`, `totem_particle`; add `villager_angry`, `falling_dust_sand_particle`, `basic_smoke_particle`, `spore_blossom_shower_particle`, `endrod`, `evocation_fang_particle`, `campfire_smoke_particle`, `redstone_ore_dust_particle`. Fallback stays `villager_happy`.
2. Defense `playFx`: particle `minecraft:villager_angry`.
3. `main.js` `itemCompleteUse`: also handle `CANOPY_FRUIT_ID` (growth particle + eat sound). Idol particle → `totem_particle`.
4. `main.js` `entityHitEntity`: if player mainhand spear/whip → one crit/fang + hit sound. Cap 1/200 ms per player.
5. Blueprint success in `tryPlaceVillageFromBlueprint`: `totem_particle` + `note.pling`.
6. Optional RP: `particle_effects` on work/mine anims — **no JS**.
7. Do **not** register custom components unless a consume/hit path cannot use (3)–(4).
8. Do **not** add `particles/` JSON unless DESIGNER names a `tikimod:*` identifier.
9. Keep try/catch; keep `toolVanity` 10%; never spawn `mobflame_emitter`.
10. Lang bump (`en_US.lang` still says v1.4.19 / freeze v2.7) is V1 feel, not an API issue.

---

## 11. Binding

- R2 pickup / DP 32767 / no trade mutation — unchanged.
- Module cap 16 — FX is `jobs.js` + `main.js` + optional RP.
- No dweller.
- DESIGNER V29: pick 2–3 NPC systems + which rows of §8 / §4 land. This file does not invent systems beyond FX legality.
