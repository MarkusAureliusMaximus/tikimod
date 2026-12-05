# V32 SPEC — Grove layout + organic NPC + reed blowgun + tier depth

**Seat:** DESIGNER · docs only · no product JS this file  
**SoT:** `Minecraft_Tiki_Mod_dev/` · live JS lane `behavior_packs/tikimod_bp/scripts/reactions/`  
**Inputs:** `docs/R1_SCOUT_GROVE_NPC.md` · `docs/R1_RESEARCH_BLOWDART_AND_MODS.md` · `PLAN.md` locks  
**Pack target:** **1.4.44** after land · disk today **1.4.43** · frozen zip **tikimod-1.4.42.mcaddon** do not yank  
**Oracle:** §7 shapes · ENGINEER wires later · do not invent PASS

Axis-gap (`tools/verify_npc_jobs.py` `_axis_gap`): cells between AABBs on the **non-overlapping** axis. Both axes overlap = **−1**. Neither axis overlaps = **None** (diagonal, legal). One axis overlaps → gap on the other, min **4**. Formula: `other.origin − (self.origin + self.size)` on that axis.

Plaza **36–44²** may occupy arterial **x/z 39–41**. Boss pad **38,34,5,3** (plaza-north, disk `mid-2..mid+2, mid-6..mid-4`) may occupy plaza + artNS. **No other pad** may occupy arterial. P3 disk **(58,32,8,6)** vs artEW z-gap **1** — **do not plant**.

---

## 0. Slice lock (one screen)

| # | Lock | Number / ID |
|---|------|-------------|
| L0 | Capital / mid / styles | `CAPITAL_SIZE=81` · `mid=40` · `OUTPOST_SIZE=45` · **STYLE_COUNT=29** · never 55→81 |
| L1 | Farm / mine | West farm / east mine **KEEP** (V16, outside walls) |
| L2 | Stalls | **stall_a (47,32)** AABB 47–51,32–34 · **stall_b (30,46)** AABB 30–34,46–48 · **stall_c (46,16)** AABB 46–50,16–18 |
| L3 | Offering | Center **(32,31)** fill ±2 → AABB **30,29,5,5** occupy **30–34,29–33** |
| L4 | Lookout / shrine | Lookout **(57,62)** AABB 57–62,62–67 · shrine **(46,62)** AABB 46–52,62–68 |
| L5 | Prestige | **P1 (16,26,10,8)** occupy 16–25,26–33 · t3 **only** · style **26** guest lodge · **FORBID** `findClearBuildSite` on prestige · **DO NOT PLANT P3 (58,32)** |
| L6 | Items (2) | `tikimod:reed_blowgun` + `tikimod:grove_dart` (+ entity `tikimod:grove_dart`). **No** venom item |
| L7 | Dart combat | JSON damage **3** · warrior xz **8–18** shoot / **<8** melee · throttle **1500 ms** · speed **1.8** · `owner=warrior` · cap **2** shooters / call |
| L8 | Builder beds | `(getVillagePOI(v).beds \|\| []).length < rosterAlive + 2`. **FORBID** `n_beds < 10` (field never written) |
| L9 | JS / events | **≤16** JS · **no** `itemUseOn` subscribe · **no** `isolated_physics` · Script **2.9.0** · no `minecraft:dweller` |
| L10 | Pack | Land header **1.4.44**. Frozen **1.4.42** stays. Root `jobs.js` / `grove_village.js` / `advanced_workers.js` = process mirrors **DO_NOT_EDIT** |

Rejected PLAN draft IDs `tikimod:blow_dart_gun` / `tikimod:blow_dart` — this spec uses **reed_blowgun** / **grove_dart**.

Rejected first-pass coords **stall_a (46,32)** / offering center **(32,32)** / lookout **(56,62)** / shrine stay **(45,62)** — §1.1.

---

## 1. Layout — capital 81

Do **not** move: twin (50,50), plaza 36–44², boss (38,34,5,3), chief (18,62), keep (67,6), store (16,49), kitchen (4,49), mason (70,50), farmhouse (4,27), watch (52,4), market (52,13), pavilion (52,21), well (28,16), mess (4,59), porch (4,72), P1 origin.

### 1.1 Why earlier calls fail (harness `_axis_gap`)

| Call | Occupy | Fail |
|------|--------|------|
| disk stall_a **(46,46)** | 46–50,46–48 | vs twin z-gap **1** (x-over at 50) |
| disk stall_b **(46,51)** | 46–50,51–53 | **OVERLAP** twin 50–60,50–54 |
| disk stall_c **(52,46)** | 52–56,46–48 | vs twin z-gap **1** |
| disk offering **(40,46)** ±2 | 38–42,44–48 | **OVERLAP** plaza + **occupies** artNS 39–41 |
| disk lookout **(33,62)** | 33–38,62–67 | vs artNS x-gap **0** |
| disk shrine **(45,62)** | 45–51,62–68 | vs artNS x-gap **3** |
| brief stall_b **(52,32)** | 52–56,32–34 | vs stall_a(46,32) x-gap **1**; vs P3 x-gap **1** |
| brief stall_c **(46,28)** | 46–50,28–30 | vs stall_a(46,32) z-gap **1** |
| brief lookout **(29,62)** | 29–34,62–67 | vs chief x-gap **0** |
| first-spec stall_a **(46,32)** | 46–50,32–34 | vs **boss 38,34,5,3** z-over x-gap **3** |
| first-spec offering **(32,32)** AABB 30,30,5,5 | 30–34,30–34 | vs **boss** z-over x-gap **3** |
| first-spec lookout **(56,62)** + shrine stay 45 | — | shrine×artNS still gap **3**; oracle that includes shrine **fails** |

West-of-arterial lookout cannot satisfy both artNS ≥4 (`ox ≤ 29`) and chief ≥4 (`ox ≥ 33`) on chief’s z-row.

SE plaza flank cannot hold a 5×3 at gap 4 vs twin **and** artNS. SW unique corner that stays **diagonal** vs store (16,49,11,9) is **(30,46)** — any `oz≥47` causes z-over with store and x-gap **3**.

Offering 5×5 cannot z-over **both** P1 and boss at gap 4 (P1 needs origin-x ≥30; boss z-over needs origin-x ≤29). Lock: z-over P1 (x-gap 4), **diagonal** vs boss.

### 1.2 Locked new calls (verified)

Stall footprint style 4: **5×3**, occupy `ox..ox+4`, `oz..oz+2`. Roof fill `oz−1..oz+2` is **not** in harness w×d; roofs of these three calls **do not enter** another planted AABB.

Arterial AABBs: artNS **39,0,3,81** · artEW **0,39,81,3**.

#### stall_a — (47, 32)

`placeMarketStall` **(47, 32)** · AABB **47,32,5,3** occupy **47–51,32–34**

| vs | Other | Axes | Gap |
|----|-------|------|----:|
| boss 38–42,34–36 | z-over | x | **4** |
| plaza 36–44,36–44 | none | diag x=2 z=1 | None |
| artNS 39–41,0–80 | z-over | x | **5** |
| artEW 0–80,39–41 | x-over | z | **4** |
| twin 50–60,50–54 | x-over {50,51} | z | **15** |
| offering 30–34,29–33 | z-over | x | **12** |
| pavilion 52–58,21–27 | none | diag x=0 z=4 | None |
| P3 58–65,32–37 (unplanted) | z-over | x | **6** |
| stall_c 46–50,16–18 | x-over | z | **13** |

#### stall_b — (30, 46)

`placeMarketStall` **(30, 46)** · AABB **30,46,5,3** occupy **30–34,46–48**  
SW plaza flank. Unique oz=46 corner: oz≥47 → store z-over + x-gap 3 **FAIL**.

| vs | Other | Axes | Gap |
|----|-------|------|----:|
| plaza | none | diag x=1 z=1 | None |
| artNS | z-over | x | **4** |
| artEW | x-over | z | **4** |
| store 16–26,49–57 | none | diag x=3 z=0 | None |
| kitchen 4–10,49–54 | none | diag x=19 z=0 | None |
| twin | none | diag x=15 z=1 | None |
| offering | x-over | z | **12** |
| stall_a | none | diag | None |
| boss | none | diag x=3 z=9 | None |

Roof `oz−1=45` sits south of plaza exclusive-end 45 — does not enter plaza.

#### stall_c — (46, 16)

`placeMarketStall` **(46, 16)** · AABB **46,16,5,3** occupy **46–50,16–18**  
Market-row next to existing market (52,13). Not a plaza-hugger (Chebyshev to 40,40 is 24).

| vs | Other | Axes | Gap |
|----|-------|------|----:|
| artNS | z-over | x | **4** |
| artEW | x-over | z | **20** |
| stall_a | x-over | z | **13** |
| market 52–56,13–15 | none | diag x=1 z=0 | None |
| pavilion | none | diag x=1 z=2 | None |
| watch 52–55,4–7 | none | diag x=1 z=8 | None |
| well 28–31,16–19 | z-over | x | **14** |
| keep 67–77,6–16 | z-over {16} | x | **16** |

#### offering — center (32, 31)

`placeOfferingAltar` **(32, 31)** · AABB **30,29,5,5** occupy **30–34,29–33**

| vs | Other | Axes | Gap |
|----|-------|------|----:|
| artNS | z-over | x | **4** |
| artEW | x-over | z | **5** |
| plaza | none | diag x=1 z=2 | None |
| P1 16–25,26–33 | z-over | x | **4** |
| boss | none | diag x=3 z=0 | None |
| farmhouse 4–9,25–31 | z-over | x | **20** |
| well | x-over | z | **9** |
| stall_a | z-over | x | **12** |
| stall_b | x-over | z | **12** |

Does **not** occupy x 39–41. Does **not** overlap plaza.

#### shrine — (46, 62)

`buildings[]` **`[46, 62, 13]`** (was `[45, 62, 13]`). AABB **46,62,7,7** occupy **46–52,62–68**

| vs | Other | Axes | Gap |
|----|-------|------|----:|
| artNS | z-over | x | **4** |
| chief 18–28,62–70 | z-over | x | **17** |
| lookout | z-over | x | **4** |
| twin | x-over | z | **7** |

#### lookout — (57, 62)

`placeLookout` / `buildings[]` **`[57, 62, 12]`**. AABB **57,62,6,6** occupy **57–62,62–67**

| vs | Other | Axes | Gap |
|----|-------|------|----:|
| artNS | z-over | x | **15** |
| shrine | z-over | x | **4** |
| twin | x-over | z | **7** |
| mason 70–75,50–54 | none | diag x=7 z=7 | None |
| chief | z-over | x | **28** |
| wall 0–80 | 62≤80, 67≤80 | — | fits |

South civic row: mess (4,59) · chief (18,62) · arterial hole · **shrine (46,62)** · **lookout (57,62)**.

### 1.3 Prestige pads

| Pad | Origin w×d | Occupy | This slice |
|-----|------------|--------|------------|
| **P1** | **(16, 26, 10, 8)** | 16–25, 26–33 | **t3 only** — style **26** guest lodge |
| P3 disk | (58, 32, 8, 6) | 58–65, 32–37 | **DO NOT PLANT** — vs artEW z-gap **1** |

P1 vs artNS x-gap **13** · vs artEW z-gap **5** · vs farmhouse x-gap **6** · vs granary z-gap **5** · vs offering x-gap **4**. **PASS**.

t3 `tryTownUpgrade`: **only** `want === 3` and `v.size >= 81`:

```
const mid = Math.floor(v.size / 2); // 40 on capital
placeGroundedBuilding(dim, v.x - mid + 16, v.z - mid + 26, 26, v.y, 10, 8)
```

**FORBID** `findClearBuildSite` on this path. **FORBID** prestige at want 1 and want 2 (disk today plants 10×8 outside walls on every upgrade).

Later-slice east reserve (not this land): **P3′ (66, 59, 8, 6)** occupy 66–73,59–64. Do not use disk P3.

Random extras (`nextNeededStyle` fallthrough): only if `extras < 4`. Site = empty P1 **or** gate-radial 8×8 with gap ≥4 vs planted + artNS/EW + keep-west 61–66,z 6–16. **Skip P3 (58,32).** Prefer Chebyshev to plaza (40,40) ≤ `scanBeds` r=46 (south extra far z=87–89 miss the scan — do not add new extras that miss).

### 1.4 Keep / farm / mine / extras / outpost

- Keep **(67,6)** · keep-west corridor x **61–66**, z **6–16**: still empty of planted AABB.
- Farm west / mine east **outside walls** — no move.
- Existing market **(52,13)** stays (not one of the three plaza stalls).
- Watch **(52,4)** stays — t1 dart crate + no-threat warrior post.
- Outpost 45: **no** stall/offering/lookout/shrine rewrite this slice.
- Boss pad **(38,34,5,3)** stays (plaza family).

### 1.5 `placeCapitalTown` call list (delta)

Replace these disk calls (`grove_village.js` ~2415–2457):

| Old | New |
|-----|-----|
| lookout `[33, 62, 12]` | **`[57, 62, 12]`** |
| shrine `[45, 62, 13]` | **`[46, 62, 13]`** |
| stall_a `(mid+6, mid+6)` = (46,46) | **`(47, 32)`** |
| stall_b `(mid+6, mid+11)` = (46,51) | **`(30, 46)`** |
| stall_c `(mid+12, mid+6)` = (52,46) | **`(46, 16)`** |
| offering `(mid, mid+6)` = (40,46) | **`(32, 31)`** |

### 1.6 District (north = −Z, local)

```
z=0 wall
  cabin  longhouse          | x=40 | watch (52,4)  [crate t1]  keep-west  KEEP (67,6)
  stilt  granary  well      |      | market (52,13)  stall_c (46,16)
  farmhouse     P1 (16,26)  |      | pavilion  smith
  offering (32,31)          |      | stall_a (47,32)
  ======= E-W arterial z=40 · plaza 36-44 · boss 38,34 =======
  kitchen store  stall_b (30,46)   |      | twin (50,50)  mason
  mess    chief (18,62)            |      | shrine (46,62)  lookout (57,62)
  porch (4,72)
z=80 wall
WEST annex: orchard | farm | lumber | wall | … | wall | mine
```

---

## 2. Blow dart (2 items)

### 2.1 IDs

| Kind | ID | Role |
|------|----|------|
| Item (gun) | **`tikimod:reed_blowgun`** | `minecraft:shooter` + `minecraft:use_modifiers` |
| Item (ammo) | **`tikimod:grove_dart`** | item `minecraft:projectile` → entity below |
| Entity | **`tikimod:grove_dart`** | entity `minecraft:projectile` + **`runtime_identifier: "minecraft:snowball"`** |

**No** `tikimod:venom_dart`. **No** throwable-as-primary. **No** `isolated_physics`. **No** Custom Projectiles experiment. **No** `behavior.ranged_attack` on warrior this slice. **Do not** add dart to `TIKI_ENTITY_IDS`. Entity `is_spawnable: false`, `is_summonable: true`.

### 2.2 Gun JSON (`behavior_packs/tikimod_bp/items/reed_blowgun.json`)

Copy spear envelope (`format_version: "1.21.0"`, `menu_category.category: "equipment"`, `hand_equipped: true`, `max_stack_size: 1`). Knobs:

```
minecraft:use_modifiers: { use_duration: 72000, movement_modifier: 0.35 }
minecraft:shooter:
  ammunition: [{ item: "tikimod:grove_dart", search_inventory: true, use_offhand: true, use_in_creative: true }]
  max_draw_duration: 0.45
  scale_power_by_draw_duration: false
  charge_on_draw: false
minecraft:durability.max_durability: 160
minecraft:repairable: items ["minecraft:bamboo"], repair_amount "40"
minecraft:damage: OMIT (not a melee stick)
minecraft:enchantable: OMIT entirely (no bow / crossbow — Infinity / Multishot)
use_animation: "spear"     // NOT "bow" (wiki 3p arms break)
```

Do **not** copy idol/drum `use_duration: 1.2`. Player fire = engine shooter (consumes ammo). Dry-fire without ammo may play use (MCPE-228331) — leave engine; **do not** subscribe `itemUseOn`. **Do not** `beforeEvents.itemUse.cancel`.

### 2.3 Dart item + entity

**Item** `items/grove_dart.json`: `format_version: "1.21.0"`, `max_stack_size: 16`, no durability, no enchant.

```
minecraft:projectile: { projectile_entity: "tikimod:grove_dart" }
```

**Entity** `entities/grove_dart.json`:

```
runtime_identifier: "minecraft:snowball"
minecraft:collision_box: { width: 0.25, height: 0.25 }
minecraft:projectile.on_hit:
  impact_damage: { damage: 3, knockback: true }
  remove_on_hit: {}
```

**No** `on_hit.mob_effect` this slice. **No** `isolated_physics`.  
If JSON `filter` can exclude `family: tiki`, use it; else Script skip `isTikiEntity` on hit.

Snowball RID may render as a snowball in flight — accept for V32. Item icon is custom. Do not drop RID (projectile goes limp).

### 2.4 Recipes

Existing spear = flint + 2 sticks shaped. Whip = vine + stick. Do not collide.

| Output | Kind | Ingredients |
|--------|------|-------------|
| 1× `tikimod:reed_blowgun` | shapeless (`minecraft:recipe_shapeless`, format **1.12** like `canopy_fruit.json`) | **2× minecraft:bamboo + 1× minecraft:stick + 1× minecraft:string** |
| 4× `tikimod:grove_dart` | shapeless | **1× minecraft:bamboo + 1× minecraft:feather + 1× minecraft:flint** |

Warrior trade JSON **add** (do not delete arrows): `canopy_fruit ×4 → grove_dart ×8` (`max_uses: 6`). Optional emerald×10 → reed_blowgun. Not required for I1 if recipes + items + warrior shoot exist.

### 2.5 Warrior script shots — `jobs.js` `tryDefenseCall`

Disk today (`jobs.js:2505-2586`): cooldown **20 s**, monsters r=28, inside-breach = BP melee, outside = wall midpoints. **No projectile.**

Add in the **same function** (no new module), after monsters are collected, for **outside** targets (and inside-breach only when xz ≥ 8):

1. Per warrior, nearest monster from the existing `getEntities` set (do not re-query).
2. Dist xz **< 8** → melee (current BP `melee_attack`). Inside-breach still “let BP melee fight — do NOT pull warriors to walls.”
3. Dist xz **8–18** → ranged:
   - head = `warrior.getHeadLocation()` (Entity, 2.9.0)
   - `const dart = dim.spawnEntity("tikimod:grove_dart", head)`
   - `comp = dart.getComponent("minecraft:projectile")`
   - `comp.owner = warrior`
   - dir = unit vector **head → target head** (include Y, not flattened)
   - `comp.shoot({ x: dir.x * 1.8, y: dir.y * 1.8, z: dir.z * 1.8 }, { uncertainty: 2 })`
   - try/catch `LocationInUnloadedChunkError` / `LocationOutOfWorldBoundariesError` (same as `playFx`)
4. Per-warrior throttle **1500 ms** (`WeakMap` in `jobs.js`). Village defense **call** gate stays `DEFENSE_COOLDOWN_MS = 20000`; dart throttle is separate.
5. Cap **1 dart / warrior / pulse**, max **2 warriors shoot per call**.
6. Unlock: `getTownUpgrade(v).tier ≥ 1`. Tier 0 = melee only.
7. `setAct(WORK)`. Sound `random.bow` vol **0.4**. **No** `raid.horn`.

Do **not** consume player inventory (warriors have none). Flavor ammo = t1 watch crate; no ammo ledger file.

### 2.6 `main.js` FX only

| Event | Do |
|-------|----|
| `itemReleaseUse` if item is reed_blowgun | puff: `random.bow` + `minecraft:critical_hit_emitter` |
| `projectileHitEntity` if projectile typeId is grove_dart | skip `isTikiEntity(hit)`; hit particle. **No** poison/slowness (damage is JSON 3) |
| `itemUseOn` | **KEEP DEAD BRANCH** (`main.js:441`). Do not subscribe |
| `itemCompleteUse` | do not treat shooter as food |

`constants.js`: export `REED_BLOWGUN_ID = "tikimod:reed_blowgun"`, `GROVE_DART_ID = "tikimod:grove_dart"`.  
`content.js`: import those IDs; two item rows `scripted: true` (gun, for release FX) and `scripted: false` (dart item). Still **≤16** JS files.

### 2.7 Art (after CRITIC PASS · Imagine)

Match existing RP item icons: **16×16** pixel art, jungle palette (bark brown, leaf green, bone/cream, dark outline), **transparent** background, no text.

**Prompt A — `textures/items/reed_blowgun.png` (16×16):**  
Top-down inventory icon of a short jungle blowgun: hollow bamboo tube, two internodes, cream mouthpiece, dark vine lashing, no bow limbs, no string arc, no metal. Same outline weight as `grove_spear.png`. Pixel art, 16×16, transparent background.

**Prompt B — `textures/items/grove_dart.png` (16×16):**  
Single dart: needle-thin shaft, flint shard tip, two cream feathers, jungle-brown body. Not an arrow (no nock, shorter). Pixel art, 16×16, transparent background.

**Prompt C — `textures/attachables/reed_blowgun.png` (32×32):**  
Same tube as A, unwrapped for spear-like attachable UVs. Copy `grove_spear.geo.json` → `reed_blowgun.geo.json`: delete spear blade cubes; keep a long thin cylinder along the spear axis (tube). Attachable JSON copy `attachables/grove_spear.json` with identifier `tikimod:reed_blowgun`.

**Prompt D — dart flight sprite (optional):** `textures/items/grove_dart.png` reused as billboard if a client entity is added. Snowball RID may ignore it — do not block I1.

RP `textures/item_texture.json` keys: `reed_blowgun`, `grove_dart`.  
Lang (`en_US.lang`):

```
item.tikimod:reed_blowgun=Reed Blowgun
item.tikimod:reed_blowgun.name=Reed Blowgun
item.tikimod:grove_dart=Grove Dart
item.tikimod:grove_dart.name=Grove Dart
```

No new `particles/` folder.

---

## 3. Organic NPC

Live files: `reactions/jobs.js`, `reactions/grove_village.js`, `reactions/poi_life.js`. Root mirrors **DO_NOT_EDIT**.

### 3.1 Storekeeper food = wood walk

Disk food (`jobs.js:5698-5703`): `sup.food -= n; sup.storeFood += n; putOnShelf(...)` with **no** `atOrSteer`.

**Lock:** same `carryPending.kind === "store_in"` path as wood (`:5662-5677`).

```
// after ore fetch, instead of instant food:
if ((sup.food || 0) > 2 && v.kx != null) {
  setAct(e, ACT.CARRY);
  showHaul(e, "food");
  const ky = v.ky != null ? v.ky : v.y + 1;
  if (!atOrSteer(e, dim, v.kx, ky, v.kz, "kitchen", 5)) return;
  const n = Math.min(4, sup.food - 1);
  sup.food -= n;
  carryPending.set(eid, {
    kind: "store_in",
    shelf: "food",
    item: "tikimod:canopy_fruit",
    n,
    until: now + 60000,
  });
  atOrSteer(e, dim, chests.sx, chests.sy, chests.sz, "store", 6);
  return;
}
```

Kitchen POI is already `{ kx: ox+3, ky: oy+1, kz: oz+2 }` from `placeKitchen`. If `v.kx == null`, **skip** food this pulse (do **not** instant). Baker/fisher instant-shelf stays **out of slice**.

Pending food already handled at `:5641-5657` (`shelf === "food"`).

### 3.2 Builder `nextNeededStyle`

**FORBID** `(village.n_beds || 0) < 10`. Do **not** start writing `n_beds`.

`rosterAlive` = length of this grove’s pulse NPC list (the `alive` / per-vkey array already built around `jobs.js:6388-6416`). Minimum **4** if the list is empty (do not treat 0 as “no beds needed”).

Beds count = `(getVillagePOI(v).beds || []).length`. Call existing `scanBeds(dim, v)` first when length < 24. Early-out ≥24 and cap 56 **stay**.

Need-queue order (first match wins):

```
beds     if beds.length < rosterAlive + 2     → style 0
store    if v.sx == null                      → placeStorehouse (not style 0)
kitchen  if v.kx == null                      → placeKitchen
farm     if v.fx == null                      → placeFarmPlot (west, outside)
mine     if v.mx == null                      → ensureMineCamp (east, outside)
mason    if v.msx == null                     → placeMasonYard
smith    if storeOre≥10 && v.hasSmith!==true  → style 8; WRITE v.hasSmith=true on place
granary  if storeFood≥16 && v.hasGranary!==true → style 7; WRITE v.hasGranary=true on place
watch    if v.watchX == null && lastDefenseAt has this vkey → style 5
else     if extras<4 → random STYLE in 0..STYLE_COUNT-1
         site = P1 if empty (capital only) else radial 8×8 gap≥4 (§1.3)
         extras++
else     IDLE / wander plaza r=8 (no cabin spam, no placeGroundedBuilding)
```

House cost unchanged: idle if `storeWood < 2`; place if `≥ 6`. `writeVillageBoard` still stamps `{ task: need0.id }`.

`findClearBuildSite`: **not** used for prestige. Radial extras **must** check AABB gap ≥4 vs planted table + artNS/EW + keep-west; skip `isInsideTownWalls` refuse only when the site is reserved interior pad **P1**. Do not plant extras on arterial.

When queue is null **and** extras≥4: `setAct(IDLE)`; `atOrSteer` plaza (v.x, v.y+1, v.z, "wander", 8). **Do not** roll `Math.random() * STYLE_COUNT` into a place.

### 3.3 Warriors no-threat

Disk: `runWarrior` → `runWallPatrol` four wall midpoints always.

**Lock:**

- `tryDefenseCall` when `monsters.length === 0`: set `lastAllClear.set(vkey, true)` and **return** (no wall yank).
- When monsters found: `lastAllClear.set(vkey, false)` then existing inside/outside logic + §2.5 shots.
- `runWarrior`: if `lastAllClear.get(vkey)` is true (or never defended): the warrior in this pulse list with **lexicographically smallest** `String(e.id)` `atOrSteer`s watch **(52,4)** local = world `(v.x + 12, v.y+1, v.z - 36)` on size-81 (`mid=40`). Other warriors: `runWallPatrol` (current).
- On threat: §2.5. Inside-breach still “do NOT pull warriors to walls.”

Do **not** add an 11th NPC. Do **not** add `behavior.ranged_attack`.

### 3.4 Out of slice (do not land)

Gossip face-haggle, civilian panic-to-bed, baker/fisher walk, shaman shrine vs grotto, 30th style, `behavior.ranged_attack`, dweller, rest-at-station module, venom dart, outpost arterial rewrite, lantern cap change.

---

## 4. Grove tiers 1–3 (more than walls)

Disk `tikimod:town_upgrade` `{ tier, walls, store, plaza }` + `placeWallRing` 0 palisade → 1 cobble/gates → 2 stone_bricks → 3 tiki battlements. Keep. Cost disk: wood `8+want*6`, ore `6+want*8`.

| Tier | Extra mechanic (this slice) |
|-----:|-----------------------------|
| **0** | Palisade. Warriors **melee only**. No crate. No prestige. |
| **1** | Walls + **dart crate**. Barrel at watch interior **(54, 6)** local = watch origin (52,4) + **(2,2)**. **Not** door/ladder cell `(53, 5)` (`doorSouth` ox+1 / ladder ox+1,oz+1). Try `BlockInventory` add **8× grove_dart**; if inventory API fails, empty barrel still counts as planted. Sets unlock for §2.5. **No** prestige building. |
| **2** | Walls + plaza ring (`fillPlazaRing`). Lanterns: **cap 16 stays** (V29 S2). **No lantern land this slice.** **No** prestige. |
| **3** | Walls + prestige **style 26** on **P1 (16,26,10,8) only**. Capital `v.size >= 81`. Outpost t3: skip P1. |

`upgradeWalls` stays. Plaza ring at want≥2 stays.

---

## 5. ENGINEER land map (after CRITIC PASS on **disk** this spec)

Edit **DEV** `behavior_packs/tikimod_bp/` first; dual-tree `packs/` after DEV green; recopy harness → root `tools/verify_npc_jobs.py` (not a hand-edit of pin). **Never** edit root JS mirrors.

| File | Change |
|------|--------|
| `reactions/grove_village.js` | §1.5 calls; t1 barrel at watch (54,6) from `tryTownUpgrade` want≥1 **or** helper called there; t3 prestige at P1; no 55→81 |
| `reactions/jobs.js` | storekeeper food walk §3.1; `nextNeededStyle` §3.2; `tryDefenseCall` shots §2.5 + lastAllClear; `runWarrior` watch (52,4); prestige path skips `findClearBuildSite` and skips want 1/2 |
| `reactions/poi_life.js` | builder **reads** `getVillagePOI(v).beds.length` — do not invent `n_beds` |
| `scripts/constants.js` | `REED_BLOWGUN_ID`, `GROVE_DART_ID` |
| `scripts/content.js` | two registry rows |
| `scripts/main.js` | `itemReleaseUse` / `projectileHitEntity` FX. Dead `itemUseOn` stays |
| BP `items/reed_blowgun.json` | §2.2 |
| BP `items/grove_dart.json` | §2.3 item |
| BP `entities/grove_dart.json` | snowball RID, damage 3, no isolated_physics |
| BP `recipes/reed_blowgun.json` · `grove_dart.json` | §2.4 |
| BP `trading/.../tiki_warrior_trades.json` | add fruit→darts |
| RP textures + attachable + item_texture + lang | §2.7 after CRITIC |
| BP+RP manifest + verify pin | **1.4.44** |

`≤16` JS. JSON/png do not count as JS modules.

Door-aisle forbids stay (SCOUT §7). Stall oz+1 barrels remain (open stall, no `doorSouth`). Watch crate: **(54,6)** not ladder `(53,5)`.

---

## 6. Oracle shapes (ENGINEER wires later · not this round)

Add to DEV `tools/verify_npc_jobs.py` (then recopy root). Do not mark VERIFIER PASS until they run. Use existing `_rects_overlap` / `_axis_gap`. Allow-overlap set: plaza×artNS, plaza×artEW, artNS×artEW, plaza×boss, artNS×boss.

| Test id | Assert |
|---------|--------|
| **`test_v32_l1_stalls`** | Pads: **stall_a (47,32,5,3)**, **stall_b (30,46,5,3)**, **stall_c (46,16,5,3)**, **offering (30,29,5,5)**, **lookout (57,62,6,6)**, **shrine (46,62,7,7)** vs each other **and** twin 50,50,11,5 **and** plaza 36,36,9,9 **and** artNS 39,0,3,81 **and** artEW 0,39,81,3 **and** P1 16,26,10,8 **and** P3 58,32,8,6 **and** chief 18,62,11,9 **and** **boss 38,34,5,3** **and** store 16,49,11,9 **and** watch 52,4,4,4 **and** market 52,13,5,3. No overlap (except allow-set). When one axis overlaps, gap ≥4. Offering does not occupy x 39–41. stall_c is **not** (58,32). shrine×artNS ≥4. stall_a×boss ≥4. |
| **`test_v32_i1_blowgun`** | BP items `tikimod:reed_blowgun` + `tikimod:grove_dart`; entity `tikimod:grove_dart` with `runtime_identifier` snowball; **no** `isolated_physics`; gun `minecraft:shooter` ammo grove_dart; recipes bamboo+stick+string → gun and bamboo+feather+flint → 4 darts; **no** `itemUseOn.subscribe`; IDs in constants/content; **no** 17th `scripts/**/*.js`; no venom item |
| **`test_v32_n1_store_food`** | `runStorekeeper` food path contains `carryPending` / `store_in` / `atOrSteer` to kitchen or store (same pattern as wood). **Forbid** the instant `storeFood +=` without steer |
| **`test_v32_n2_builder_roster`** | `nextNeededStyle` contains `rosterAlive` (or `roster_alive`) **or** `getVillagePOI` beds vs `+ 2`. **Forbid** string `n_beds < 10`. Queue includes mason `msx`, granary `hasGranary`, smith `hasSmith` |
| **`test_v32_w1_ranged`** | `tryDefenseCall` contains `spawnEntity` + `.shoot` + `owner`; range literals **8** and **18**; throttle **1500**; speed **1.8**. No `behavior.ranged_attack` required |
| **`test_v32_t1_prestige`** | t3 / prestige path places style **26** at P1 **16, 26**. **Forbid** `findClearBuildSite` on that prestige path. want===3 (not `want >= 1`). t1 watch crate `grove_dart` or barrel at 54/6. Lantern cap **16** still present |

Harness civic list today omits stalls/plaza/offering/arterial/boss — empty-err is **not** L1 PASS until `test_v32_l1_stalls` is wired and green.

I-test command unchanged (ROOT fallback allowed):

```
python <project>\tools\verify_npc_jobs.py
```

Offline only. Live G1–L1 = HUMAN. Do not bank last session 39/39 as this-round PASS.

---

## 7. Must-nots (PLAN + this spec)

- `CAPITAL_SIZE` 81 already landed — **never** 55→81 migrate
- `STYLE_COUNT` **29** — no 30th style
- Farm west / mine east outside walls — **KEEP**
- Min AABB gap **4** (stalls + extras + prestige + arterial + **boss pad** + shrine)
- Root JS process mirrors **DO_NOT_EDIT**
- 17th JS file **REJECT** · modules **≤16**
- New `itemUseOn` subscribe **REJECT**
- `isolated_physics` / Custom Projectiles experiment **REJECT**
- `minecraft:dweller` **REJECT**
- S3 `isTownFabricColumn` as wall-should-be **REJECT**
- POI claims drop on pulse `alive` **REJECT**
- Invent PASS **banned** · live Bedrock **HUMAN**
- Frozen zip **1.4.42** do not yank
- `n_beds < 10` **FORBID**
- `findClearBuildSite` for prestige **FORBID**
- prestige at want 1 or 2 **FORBID**
- stall_c at **(58,32)** **FORBID** (P3)
- P3 (58,32) plant **FORBID**
- Venom / 3rd combat item **FORBID** this slice
- `use_animation: bow` **FORBID** · enchant bow/crossbow **FORBID**
- `fatal_poison` · Education chemicals · `raid.horn` on pulse
- Dual-tree before DEV green
- `poi_path_sim.py` expand this sprint **LOCK**
- V30 C1 live-FIFO `saveClaims` **CLOSED**

---

## 8. Acceptance map

| ID | Meaning | Offline | Live |
|----|---------|---------|------|
| L1 | No AABB overlap; gap ≥4 including three stalls + offering + lookout + shrine vs arterial + boss | `test_v32_l1_stalls` | HUMAN |
| I1 | reed_blowgun + grove_dart JSON + recipes + player shooter + warrior 8–18 | `test_v32_i1_blowgun` + pack | HUMAN |
| N1 | Storekeeper food walk-carry | `test_v32_n1_store_food` | HUMAN |
| N2 | Builder roster beds + mason/granary/smith queue | `test_v32_n2_builder_roster` | HUMAN |
| W1 | Warrior ranged overlay | `test_v32_w1_ranged` | HUMAN |
| T1 | t1 dart crate · t2 lantern cap 16 · t3 style 26 on P1 only | `test_v32_t1_prestige` | HUMAN |

**next=** CRITIC re-spot this disk file → `verification/R1_V32_CRITIC.md`. Product JS closed until CRITIC PASS on **this** spec.
