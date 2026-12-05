# V31 — Lang + item FX polish (after 1.4.42 ship)

**Seat:** DESIGNER R16 · product SoT `Minecraft_Tiki_Mod_dev/`  
**Land:** this file only (no JS this round). ENGINEER after CRITIC.  
**Frozen home zip:** `tikimod-1.4.42.mcaddon` **301998** B — do **not** yank. Next land (if any) is **1.4.43**.  
**Does not supersede:** V28 81/45 · V29 must-nots · V30 T1–T3 · C1 refuse-write · `DIG_MS=3000` · ≤16 JS · Script **2.9.0** · no `minecraft:dweller`.  
**Does supersede:** `en_US.lang` `pack.description` still **v1.4.19** · fruit `heart_particle` vs V30 `crop_growth_emitter` · defense FX `villager_happy` on `mob.villager.no`.

**Pins:** 2.9.0 · no 17th module · no new NPC system · no `saveClaims` edit · no `dusk_return_lite.js` · **keep** dead `itemUseOn` branch (`main.js:429`).

---

## 0. Disk leftovers (1.4.42)

| Gap | Disk | V31 |
|-----|------|-----|
| Lang header | `texts/en_US.lang` line 1 still “v1.4.5 / freeze v2.7” | bump comment + `pack.description` to **1.4.42** (match RP header) |
| `pack.description` | `Visuals for TikiMod v1.4.19 (grove blades…)` | `Visuals for TikiMod 1.4.42 (dawn kitchen, incense, courier)` |
| Fruit eat | `main.js:236` `heart_particle` | `crop_growth_emitter` |
| Idol head | `main.js:208` `villager_happy` + 4 flame | head **`totem_particle`**; keep 4 flame |
| Defense | `jobs.js:2568` sound `mob.villager.no` + `villager_happy` | particle **`villager_angry`** (already in `BEDROCK_PARTICLES`) |
| Mason wall repair | `jobs.js:5906` `villager_happy` | `critical_hit_emitter` (stitch already is) |
| Drum / incense held | RP attachables: spear/whip/satchel/mask/greaves/sandals only | **drum + incense** attachables (copy spear pattern) |
| `itemUseOn` | `main.js:429` dead on 2.9.0 | **keep** (PLAN). Do not add a new subscribe |
| `path_marker` name | no lang row | `entity.tikimod:path_marker.name=` (empty) |
| RP `particles/` | none | **none this slice** (Script Working IDs only) |

Must-nots: no `itemUseOn` **add** · claims ≠ pulse `alive` · S3 never `isTownFabricColumn` as wall.

---

## 1. Locked numbers

| Knob | 1.4.42 | **V31** |
|------|-------:|--------:|
| Home-test zip | 1.4.42 / 301998 B | **frozen** |
| Next pack if landed | — | **1.4.43** after CRITIC + oracles |
| JS modules | 16 | **≤16** |
| New items | 11 (incense landed) | **0** new IDs |
| New attachables | 6 | **8** (add drum, incense) |
| Lang `pack.description` | v1.4.19 | **1.4.42** string |
| Fruit particle | heart | `crop_growth_emitter` |
| Idol head particle | happy | `totem_particle` |
| Defense particle | happy | `villager_angry` |
| Mason wall particle | happy | `critical_hit_emitter` |
| Hit FX throttle | 400 ms | **400** |
| `playSound` pitch | ≥0.01 | **≥0.01** |
| Extra `getBlock` | — | **0** (FX-only) |

---

## 2. Lang (RP `texts/en_US.lang`)

Replace only these rows (do not rewrite entity names):

```
## TikiMod resource pack strings (1.4.42 — dawn kitchen, incense, courier)
pack.description=Visuals for TikiMod 1.4.42 (dawn kitchen, incense, courier)
entity.tikimod:path_marker.name=
```

Keep existing `item.tikimod:grove_drum.name` / `incense_cone.name`. Optional hover (same file):

```
item.tikimod:grove_drum=Grove Drum
item.tikimod:incense_cone=Incense Cone
```

already present. No how-to essays in lang (WRITER owns operator card).

BP/RP **manifest `header.description`** already say 1.4.42 — leave them unless a later 1.4.43 ship.

---

## 3. FX ID swaps (existing handlers only)

`main.js` `itemCompleteUse` / `entityHitEntity` and `jobs.js` `playFx`. Unloaded-chunk try/catch keep.

| Call site | Now | V31 |
|-----------|-----|-----|
| fruit completeUse | `heart_particle` | `minecraft:crop_growth_emitter` |
| idol head | `villager_happy` | `minecraft:totem_particle` |
| idol ring | 4× `basic_flame_particle` | **keep** |
| defense inside walls | `villager_happy` | `minecraft:villager_angry` |
| mason `jungle_log` repair | `villager_happy` | `minecraft:critical_hit_emitter` |
| spear / whip / incense / T1–T3 | V30 IDs | **keep** |

Fallback if spawn throws: `villager_happy`. **Forbidden:** `mobflame_emitter`, `colored_flame_particle`, `Dimension.stopSound`.

---

## 4. Drum + incense attachables (RP only)

Copy `attachables/grove_spear.json` pattern.

| ID | geo | texture | item bind |
|----|-----|---------|-----------|
| `tikimod:grove_drum` | `geometry.grove_drum` | `textures/attachables/grove_drum` | `query.owner_identifier != ''` |
| `tikimod:incense_cone` | `geometry.incense_cone` | `textures/attachables/incense_cone` | same |

Geo: drum = short cylinder **8×10×8** px held in right hand; incense = thin cone **4×12×4**. Reuse `controller.render.tiki_attachable`. Copy item png into `textures/attachables/` (same pixels OK). No new script module.

If geo tools are blocked, **skip attachables** and land lang+FX only — oracle I3 becomes skip.

---

## 5. Module map (≤16)

| File | V31 |
|------|-----|
| `scripts/main.js` | fruit + idol particle IDs; **keep** `itemUseOn` dead branch |
| `reactions/jobs.js` | defense + mason-repair particle IDs |
| RP `texts/en_US.lang` | §2 |
| RP attachables + models | §4 optional |
| all other JS | **idle** |

No `poi_life.js` / `dusk_return_lite.js` / `grove_village.js` this slice.

---

## 6. Coupled locks

| Old | V31 |
|-----|-----|
| lang v1.4.19 | 1.4.42 description |
| fruit heart | crop_growth |
| defense happy | angry |
| mason wall happy | critical_hit |
| `itemUseOn` delete | **REJECT this slice** — keep |
| live-FIFO claims | **still REJECT** |
| 17th JS | **REJECT** |
| new item ID | **REJECT** |

**Do not break:** T1 WAKE kitchen · T2 baby play · T3 hops 0..2 · incense `food`+`use_modifiers` · S2 cap 16 · S3 `== townHalf` · dusk miner Y-skip · cull 24 · C1 refuse-write · G1/M1/B1/L1 · S1 boot log · 81/45.

---

## 7. Offline oracles (`tools/verify_npc_jobs.py`)

Keep V29/V30 tests. Add:

### L1 — lang (static)

- `en_US.lang` `pack.description` contains `1.4.42` and does **not** contain `v1.4.19`.

### F1 — fruit (static)

- `main.js` fruit handler contains `crop_growth_emitter`. Fail if that function still has `heart_particle`.

### F2 — defense (static)

- `jobs.js` `mob.villager.no` call pairs with `villager_angry`. Fail if that `playFx` still passes `villager_happy`.

### I3 — attachable (static, skip if §4 skipped)

- `resource_packs/tikimod_rp/attachables/grove_drum.json` exists **or** documented skip.

---

## 8. ENGINEER order (after CRITIC)

1. Lang `pack.description` + path_marker empty name.  
2. Fruit / idol / defense / mason-repair ID swaps.  
3. Optional drum+incense attachables.  
4. DEV `python tools/verify_npc_jobs.py`. Dual-tree RP lang/attachables after green.  
5. Pack **1.4.43** only if this lands; **do not** replace the frozen 1.4.42 zip until a new ship is assigned.  
6. Keep `itemUseOn` branch. No root JS mirrors.

---

## 9. Operator

Home tester keeps **1.4.42**. V31 polish is not on that zip. Live G1–L1 still unpaid.

---

## 10. Non-goals

New NPC jobs · incense/drum JSON stats change · `saveClaims` · dusk JS · `itemUseOn` subscribe · RP custom `particles/` folder · `follow_slot_24` · dweller · Mode C blobs.
