# V33 SPEC — Four walls + item icons / dart RP

**Seat:** DESIGNER · docs only · no product JS this file  
**SoT:** `Minecraft_Tiki_Mod_dev/` · live JS lane `behavior_packs/tikimod_bp/scripts/reactions/`  
**Inputs:** `PLAN.md` (session-20260901-051439) · `docs/R1_RESEARCH_WALLS_AND_ICONS.md` **PRESENT** (root **12092 B** + DEV copy) · `verification/R1_V33_CRITIC.md` **PASS-WITH-FENCES** (supersedes R1 spec L7) · disk `grove_village.js` / items / attachables · Microsoft Learn `minecraft:icon` + `query.owner_identifier` deprecated  
**Research file:** **on disk** both trees — `docs/R1_RESEARCH_WALLS_AND_ICONS.md` and `Minecraft_Tiki_Mod_dev/docs/R1_RESEARCH_WALLS_AND_ICONS.md`  
**Pack target:** **1.4.45** after land · disk today **1.4.44** · frozen zip **tikimod-1.4.42.mcaddon** do not yank · **1.4.44** zip stays  
**Oracle:** §6 shapes `test_v33_walls` + `test_v33_icons` · ENGINEER wires later · do not invent PASS  
**Does not supersede:** V28 `CAPITAL_SIZE=81` / `OUTPOST_SIZE=45` / min AABB gap **4** / keep `(67,6)` / orchard `ox-25` · V32 stalls/lookout/shrine/offering / reed_blowgun / grove_dart snowball RID · V29–V31 must-nots  
**Does supersede:** single 81×9×81 air `/fill` · string `"minecraft:icon"` · `query.owner_identifier` on item-map attachables · attachable bind without `!query.is_in_ui` · missing dart client entity · pulse `carveWallClearance` (extras overlap)

Customer: new-place grove missing **1 of 4 walls**. Center trees uncleared is **ACCEPTABLE**. New gear missing **smallitem hotbar icons** and **in-game textures**.

---

## 0. Slice lock (one screen)

| # | Lock | Number / ID |
|---|------|-------------|
| L0 | Capital / outpost | `CAPITAL_SIZE=81` · `mid=40` · `OUTPOST_SIZE=45` · **STYLE_COUNT=29** · **never** 55→81 |
| L1 | Fill helper | `fillSegmented` in `grove_village.js` · long-axis tile **16** · volume cap **32768** · does **not** wrap `fill()` globally |
| L2 | Wall ring | `placeWallRing` all **4** sides × height via `fillSegmented` · capital h=**7** · outpost h=**5** · gates **3×3** + 3-wide dirt_path **KEEP** |
| L3 | Pad air | Capital `ox..ox+size-1, oy+1..oy+9, oz..oz+size-1` **must** call `fillSegmented` · **forbid** one `fill` of volume **59049** |
| L4 | Repair | `export function ensureWallRing` · once/session per `(version, tier, x, z)` · pulse next to `ensureTownCirculation` · **`placeWallRing` only** after `getBlock` probe · **no** pulse `carveWallClearance` · **no** interior recarve |
| L5 | Center trees | **NOT REQUIRED** · not a fail · gatherers already skip inside walls |
| L6 | Icons | All **13** BP items: `"minecraft:icon": { "textures": { "default": "<stem>" } }` · atlas key · `textures/items/<stem>.png` **16×16** color-type **6** |
| L7 | Attachables | **7** with `item` map: bind **exactly** `"!query.is_in_ui"` · **forbid** `query.owner_identifier` · optional extra AND `query.is_owner_identifier_any(...)` · **2** armor-layer files keep no `item` map |
| L8 | Dart RP | `resource_packs/tikimod_rp/entity/grove_dart.entity.json` · **keep** BP `runtime_identifier: "minecraft:snowball"` |
| L9 | JS / events | **≤16** JS · **no** 17th file · **no** new `itemUseOn` subscribe · Script **2.9.0** · no `minecraft:dweller` |
| L10 | Pack | Land header **1.4.45**. Frozen **1.4.42** stays. Root JS mirrors **DO_NOT_EDIT** |

Rejected: wrap every `fill()` (hut walls stay 1:1). Rejected: `isTownFabricColumn` as wall-should-be. Rejected: drop snowball RID. Rejected: deprecated `"minecraft:icon": { "texture": "stem" }`. Rejected: string icon shorthand this slice. Rejected: `query.owner_identifier` (Microsoft: deprecated, no longer in use). Rejected: pulse recarve of the 2-block outside strip (extras at `size+1`).

---

## 1. Why one wall vanishes (named, file:line)

Disk today (`reactions/grove_village.js`):

| Site | Call | Volume / length | Cap? |
|------|------|----------------:|------|
| `fill()` helper :66–74 | one `dim.runCommand("fill …")` | whatever AABB | **32768** hard fail |
| `cmd()` :40–48 | try/catch + `console.warn` | — | **swallows** fail |
| `placeCapitalTown` :2415 | `fill(ox, oy+1, oz, ox+size-1, oy+9, oz+size-1, "air")` | **81×9×81 = 59049** | **OVER** — whole carve no-ops |
| dirt pancake :2413 | `ox-2..ox+size+1, oy-1, oz-2..oz+size+1` | **85×1×85 = 7225** | under volume, axis **85 > 16** |
| grass pancake :2414 | `ox-1..ox+size, oy, oz-1..oz+size` | **83×1×83 = 6889** | under volume, axis **83 > 16** |
| `thickenTownPad` :678–684 | two dirt slabs depth **8**, split at `midZ` | **85×8×43 = 29240** each | under volume, axis **85 > 16** |
| `placeOutpostTown` :3047 | air `45×6×45 = 12150` | 12150 | under volume, axis **45 > 16** |
| `placeWallRing` :2052–2057 | four fills per height: N `z=oz`, S `z=oz+e`, W `x=ox`, E `x=ox+e` | **81×1×1 = 81** each | under volume, length **81 > 16** |

Wiki (Bedrock `/fill`): volume **> 32768** → fail. **Any** corner unloaded / out of world → **entire** command fails (not a partial write).

Worldgen (`worldgen_villages.js:35–37, 126`): capital samples **520–640** ahead of the player. One cardinal face (or the whole pad) sits in unloaded chunks. `cmd()` swallows. Village record still saves. No repair path exists for walls (`ensureTownCirculation` only re-lays paths + gate air).

**H-WALL-FILLCAP (lock as the capital-air bug):** 59049 > 32768 → pad air never runs → hillside / trees remain on the terrace → one buried face looks like a missing wall. Center trees remaining is the same fail, and is **not** a customer fail.

**H-WALL-UNLOADED / H-WALL-SEGMENT (lock as the 81-long side bug):** one 81-block side `/fill` that crosses an unloaded chunk drops **that whole side**. Segment to **16** (chunk edge) so a miss is one tile; `ensureWallRing` retries when the player is in range.

Outpost air 12150 is under the volume cap; still segment because 45 > 16.

---

## 2. Walls

### 2.1 `fillSegmented` (new helper, same file, not a 17th module)

Place next to `fill()` (`grove_village.js` ~L66). **Do not** change `fill()` itself. Hut/keep/tower boxes keep calling `fill()`.

```
const FILL_MAX_VOLUME = 32768; // Bedrock /fill hard cap
const FILL_SEG = 16;           // chunk size on X/Z

function fillSegmented(dim, x1, y1, z1, x2, y2, z2, block) {
  // inclusive AABB, floored
  // tile X in steps of FILL_SEG, then Z in steps of FILL_SEG
  // each tile: if dx*dy*dz <= FILL_MAX_VOLUME → fill()
  // else split Y so each piece volume <= FILL_MAX_VOLUME
}
```

Rules:

1. Inclusive endpoints (same as `fill()`). Floor all six coords. `min`/`max` so order does not matter.
2. Horizontal tiles **always** (even when one axis is 1). A capital north wall `dx=81, dy=1, dz=1` becomes **6** fills of 16 + **1** fill of 1.
3. Volume guard is mandatory even though 16×16×9 = 2304. `thickenTownPad` Y=8 is still under; keep the guard so a later caller cannot ship another 59049.
4. Delegate the actual command to existing `fill()` (keep `bedrockBlockId` + `cmd()` warn).
5. Return void. Do not throw. Do not retry inside the helper (repair is `ensureWallRing`).

Worked capital air: AABB 81×9×81. Tiles on X: `0–15, 16–31, 32–47, 48–63, 64–79, 80`. Same on Z. **36** commands × 2304 (full tiles) + remainder strips. Max tile volume **16×9×16 = 2304 < 32768**. Each tile spans at most one chunk on X and one on Z.

Worked capital north wall at one height: **7** commands, max length 16.

### 2.2 Named call sites (must switch)

| Caller | Today | V33 |
|--------|-------|-----|
| `placeWallRing` four ring fills :2054–2057 | `fill` | **`fillSegmented`** — all 4 sides × every `h` |
| `placeCapitalTown` air :2415 | one `fill` 59049 | **`fillSegmented`** same AABB, block `"air"` |
| `placeCapitalTown` dirt :2413 + grass :2414 | `fill` | **`fillSegmented`** |
| `thickenTownPad` both dirt slabs | `fill` | **`fillSegmented`** |
| `placeOutpostTown` dirt + floor + air :3045–3047 | `fill` | **`fillSegmented`** |
| `carveWallClearance` (new) | — | **`fillSegmented`** air |
| corner towers inside `placeWallRing` :2105–2115 | `fill` 3×3 | **KEEP `fill`** (axis 3 < 16, volume ≪ cap) |
| gate punch + threshold | `set` | **KEEP `set`** |

Do **not** migrate cabin/keep/path `fill`s this slice.

### 2.3 `placeWallRing` — still four sides

Signature **unchanged:** `placeWallRing(dim, ox, oy, oz, size, height = 5, tier = 0)`.

Per height `h = 1..height`, material rule **KEEP** (tier 0 log, 1 cobble, 2 stone_bricks, 3 tiki battlements / mossy top). Replace only the four ring writes:

```
fillSegmented(dim, ox,     oy+h, oz,     ox+e, oy+h, oz,     mat); // N
fillSegmented(dim, ox,     oy+h, oz+e,   ox+e, oy+h, oz+e,   mat); // S
fillSegmented(dim, ox,     oy+h, oz,     ox,   oy+h, oz+e,   mat); // W
fillSegmented(dim, ox+e,   oy+h, oz,     ox+e, oy+h, oz+e,   mat); // E
```

`e = size - 1`. **Must** issue all four every height. **Forbid** dropping a side, commenting one out, or folding N+S into one 2-thick fill.

Keep after the loop: 3-wide × 3-high gate air on **all four** faces at `mid`; 3-wide dirt_path threshold; tier≥1 gate frames; 3×3 corner towers. `upgradeWalls` still calls `placeWallRing` with capital h=7 / outpost h=5.

### 2.4 Perimeter clearance (walls visible if interior air failed)

New unexported `carveWallClearance(dim, ox, oy, oz, size, height)` in `grove_village.js`.

Air-carve a **2-block outside + wall-line** strip on each face, Y = `oy+1 .. oy+height` (not `oy+9`). Segmented.

Capital `size=81`, `e=80`, `height=7`:

| Face | X | Z | Y |
|------|---|---|---|
| N | `ox-2 .. ox+e+2` | `oz-2 .. oz` | `oy+1 .. oy+height` |
| S | `ox-2 .. ox+e+2` | `oz+e .. oz+e+2` | same |
| W | `ox-2 .. ox` | `oz-2 .. oz+e+2` | same |
| E | `ox+e .. ox+e+2` | `oz-2 .. oz+e+2` | same |

This is the PLAN “perimeter trench”. It does **not** clear plaza trees. Corners overlap; that is fine (air twice). Call **before** `placeWallRing` so logs/bricks land in cleared cells.

**Extras overlap (disk `:2600-2604`):** capital extras origin `ox+size+1` / `oz+size+1` = **`ox+82` / `oz+82`**. E-face X `ox+e+2` = `ox+82`. S-face Z `oz+e+2` = `oz+82`. One-cell overlap `{82}`. Farm `ox-16` and mine `ox+size+14` do **not** overlap. Plant-time order (clearance **then** extras) is OK. **Pulse must not recarve this strip** (critic prefer **A** — §2.5).

Plant order (`placeCapitalTown` try-body, after stilts, before cross paths is OK; **must** be before `placeWallRing`):

1. dirt + grass pancakes via `fillSegmented`
2. `thickenTownPad` + stilts (unchanged order vs stilts)
3. pad air via `fillSegmented` (same 81×9×81 AABB — trees in that volume **may** vanish; **not required**, not a fail if a tile no-ops)
4. `carveWallClearance(..., 7)`
5. `placeWallRing(..., 7)`
6. existing plaza / buildings / V32 stalls — **do not move**

Outpost: clearance height **5**, then `placeWallRing(..., 5)`. Pad air AABB stays `oy+1..oy+6`.

### 2.5 `ensureWallRing` (repair, once/session)

Mirror `ensureTownCirculation` (`CIRCULATION_VERSION` + `circulationReady` Map, :266–283) **except** do **not** copy its “mark ready even if fills no-op” bug. `cmd()` swallows (`:40-48`).

```
const WALL_RING_VERSION = 1;
const wallRingReady = new Map();

export function ensureWallRing(dim, v) {
  if (!v) return false;
  const size = v.size || (v.kind === "outpost" ? OUTPOST_SIZE : CAPITAL_SIZE);
  const ox = Math.floor(v.x) - Math.floor(size / 2);
  const oy = Math.floor(v.y);
  const oz = Math.floor(v.z) - Math.floor(size / 2);
  const e = size - 1;
  const mid = Math.floor(size / 2);
  const h = v.kind === "outpost" ? 5 : 7;
  const tier = Math.min(3, (getTownUpgrade(v).tier || 0));
  const key = `${WALL_RING_VERSION}:${tier}:${Math.floor(v.x)},${Math.floor(v.z)}`;
  if (wallRingReady.get(key)) return false;
  // Four mid-face probes. Any null / throw = unloaded — do not mark ready.
  const probes = [
    [ox + mid, oy + 1, oz],
    [ox + mid, oy + 1, oz + e],
    [ox, oy + 1, oz + mid],
    [ox + e, oy + 1, oz + mid],
  ];
  for (const [px, py, pz] of probes) {
    let b = null;
    try { b = dim.getBlock({ x: px, y: py, z: pz }); } catch (_) { b = null; }
    if (!b) return false;
  }
  placeWallRing(dim, ox, oy, oz, size, h, tier);
  // Prefer A: no carveWallClearance on pulse (extras at size+1 overlap E/S +2).
  wallRingReady.set(key, true);
  return true;
}
```

Probe **before** `placeWallRing`. Set ready **only after** all four probes succeed. Keep `cmd()` swallow. Do **not** call `carveWallClearance` here (plant-time §2.4 only).

Tier is in the key so a same-session `upgradeWalls` is followed by one more repair pulse if the upgrade fills missed unloaded tiles.

**Must not** re-run capital 81×9×81 interior air here (would flatten player builds; center trees are allowed). **Must not** air-carve extras.

`jobs.js` import `ensureWallRing` from `./grove_village.js` (list already imports `ensureTownCirculation` ~L59). Call in the same pulse try as circulation (~L6645):

```
ensureTownCirculation(dim, v);
ensureWallRing(dim, v);
```

Own try/catch is OK; do not let a wall repair throw out of the job pulse.

### 2.6 Layout must-nots (V28/V32 KEEP)

Do not move: twin (50,50), plaza 36–44², boss (38,34,5,3), chief (18,62), keep (67,6), store (16,49), kitchen (4,49), mason (70,50), farmhouse (4,27), watch (52,4), market (52,13), pavilion (52,21), well (28,16), mess (4,59), porch (4,72), P1 (16,26,10,8), stall_a (47,32), stall_b (30,46), stall_c (46,16), offering (32,31), lookout (57,62), shrine (46,62).

Farm west / mine east **outside** walls. Extras skip P1. **Never plant P3 (58,32)**. Min AABB gap **4**. `stampVillageSize` 55-clamp **KEEP** (no 55→81 migrate).

Worldgen `CAPITAL_AHEAD = [520, 640]` **KEEP** this slice — repair is `ensureWallRing`, not a closer spawn.

S3 mason: `== townHalf` wall walk **KEEP**. `isTownFabricColumn` as wall-should-be **REJECT**.

---

## 3. Icons + attachables + dart RP

### 3.1 1.26 `minecraft:icon` object (all 13 BP items)

Microsoft Learn item component `minecraft:icon` (requires format ≥ 1.20.0):

- **Lock (this slice):** object form with `textures.default` = atlas shortname.  
- String form is documented as an “alternate simple representation” — **forbid** on disk this slice (PLAN H-ICON-STRING; customer reports missing smallitem).  
- `"texture"` (singular) is **Deprecated - no longer in use** — **forbid**.

Every file in `behavior_packs/tikimod_bp/items/*.json` (13, `format_version` **stay `"1.21.0"`**):

```
"minecraft:icon": {
  "textures": {
    "default": "<stem>"
  }
}
```

`<stem>` **is** the `item_texture.json` `texture_data` key **and** `textures/items/<stem>.png` basename:

| stem | attachable? |
|------|-------------|
| `bark_greaves` | armor-layer, no `item` map |
| `canopy_fruit` | none |
| `canopy_satchel` | item map |
| `grove_blueprint` | none |
| `grove_dart` | none (client entity instead) |
| `grove_drum` | item map |
| `grove_idol` | none |
| `grove_spear` | item map |
| `incense_cone` | item map |
| `reed_blowgun` | item map |
| `root_sandals` | armor-layer, no `item` map |
| `tiki_mask` | item map |
| `vine_whip` | item map |

Do not add items. Do not rename stems. Do not bump item `format_version` to 1.26.40 (other components stay 1.21.0). `min_engine_version` `[1, 26, 0]` already on the pack.

Disk today: all 13 icons are JSON **strings**. All 13 atlas keys exist. All 13 PNGs are **16×16, bit 8, color type 6 (RGBA)**. ENGINEER does **not** regenerate PNGs unless an oracle PNG check fails. Imagine **after CRITIC** only if a silhouette is unreadably thin — not this spec’s land.

### 3.2 Atlas

`resource_packs/tikimod_rp/textures/item_texture.json` already maps each stem → `textures/items/<stem>`. **Keep**. Dual-tree `packs/tikimod_rp/textures/item_texture.json` must match after DEV green.

### 3.3 Attachables — exclude UI (H-ICON-UI-ATTACH)

Disk: **9** files under `resource_packs/tikimod_rp/attachables/`.

**Item-map set (7)** — today `"tikimod:<id>": "query.owner_identifier != ''"` with **no** UI exclude. 3D geo in the hotbar/inventory slot reads as “no smallitem”. Microsoft: `query.owner_identifier` is **deprecated and no longer in use**.

Lock bind string **exactly** (critic wrap + research L-UI; NPC in-hand 3D stays):

```
"tikimod:<id>": "!query.is_in_ui"
```

Allowed extra AND (do **not** require): `query.is_owner_identifier_any('minecraft:player', 'tikimod:tiki_warrior', 'tikimod:tiki_villager', 'tikimod:tiki_guard', 'tikimod:tiki_chief', 'tikimod:tiki_gatherer', 'tikimod:tiki_miner', 'tikimod:tiki_shaman', 'tikimod:tiki_scout', 'tikimod:tiki_host', 'tikimod:tiki_boss')`. Player-only filter would hide warrior blowgun 3D.

**Forbid** `query.owner_identifier` as a query name on these 7 files (token `query.owner_identifier` — `query.is_owner_identifier_any` is **not** that token).

Files: `canopy_satchel.json`, `grove_drum.json`, `grove_spear.json`, `incense_cone.json`, `reed_blowgun.json`, `tiki_mask.json`, `vine_whip.json`.

In-hand / on-head 3D **keeps** attachable textures (`textures/attachables/*.png` + geos). Hotbar/inventory uses the atlas smallitem from §3.1.

**Armor-layer set (2)** — `bark_greaves.json`, `root_sandals.json`: vanilla armor pattern (`geometry.humanoid.armor.leggings` / `.boots`, `parent_setup` layer hide, **no** `item` map). **Do not add** an `item` map. Hotbar icon is §3.1 only. Oracle must **not** require `!query.is_in_ui` on files that have no `item` key.

Do not add a dart attachable.

### 3.4 Dart RP entity (H-DART-RP)

BP `entities/grove_dart.json` **KEEP**: `runtime_identifier: "minecraft:snowball"`, impact damage **3**, no `isolated_physics`, `is_spawnable: false`. Wiki non-mob RID table: snowball **does** use a client entity (custom RP is not ignored).

Add `resource_packs/tikimod_rp/entity/grove_dart.entity.json` (copy vanilla snowball client entity, swap identifier + texture):

```
{
  "format_version": "1.10.0",
  "minecraft:client_entity": {
    "description": {
      "identifier": "tikimod:grove_dart",
      "materials": { "default": "snowball" },
      "textures": { "default": "textures/items/grove_dart" },
      "geometry": { "default": "geometry.item_sprite" },
      "render_controllers": ["controller.render.item_sprite"],
      "animations": { "flying": "animation.actor.billboard" },
      "scripts": { "animate": ["flying"] }
    }
  }
}
```

No new geo file. No new render controller. No `particles/` folder. Do **not** put `grove_dart` in `TIKI_ENTITY_IDS`. Item icon is still §3.1 (flight sprite ≠ hotbar, but same PNG is legal).

If live still shows a snowball, that is a RID client quirk — **do not** drop the RID this slice (projectile goes limp). Offline D1 = file exists + identifier + grove_dart texture path.

---

## 4. ENGINEER land map (after CRITIC re-spot PASS on **this** patched spec)

Edit **DEV** first. Dual-tree `packs/` after DEV green. Recopy harness → root `tools/verify_npc_jobs.py` (not a hand-edit of the pin). **Never** edit root JS mirrors (`grove_village.js` / `jobs.js` / `advanced_workers.js` at repo root).

| File | Change |
|------|--------|
| `reactions/grove_village.js` | `FILL_MAX_VOLUME` / `FILL_SEG` / `fillSegmented` / plant-time `carveWallClearance` / `ensureWallRing` (probe + `placeWallRing` only); `placeWallRing` 4 sides via helper; capital+outpost pad air/dirt/grass + `thickenTownPad` via helper |
| `reactions/jobs.js` | import + pulse `ensureWallRing` next to `ensureTownCirculation` |
| BP `items/*.json` (13) | icon object §3.1 only |
| RP `attachables/` (7 item-map) | bind **replace** with `"!query.is_in_ui"` · **no** `query.owner_identifier` |
| RP `entity/grove_dart.entity.json` | **new** §3.4 |
| RP `textures/item_texture.json` + `textures/items/*.png` | **no change** unless oracle PNG fail |
| BP+RP `manifest.json` + DEV `package.json` | version **1.4.45** · description may mention walls+icons |
| DEV `tools/verify_npc_jobs.py` | `test_v33_walls` · `test_v33_icons` · `test_version_bump` want **1.4.45** · register both in `suites` |
| `packs/tikimod_bp` + `packs/tikimod_rp` | byte-match DEV after green |

`≤16` JS. JSON/png do not count. Current module count **16** — stays 16.

---

## 5. Key Decisions

| Decision | Rationale |
|----------|-----------|
| New `fillSegmented`; do not wrap `fill()` | Hut fills are already <16 and <cap. Global wrap multiplies plant-time commands for no wall gain. |
| Tile **both** X and Z at 16, not only the longest axis | A 16×9×81 strip still crosses ~6 chunks on Z and fails as a whole (wiki unloaded = entire command). |
| Keep plant-time 81×9×81 air AABB, but segmented | Flatten still happens when tiles load. Customer OK if center trees remain; not a requirement to keep them. |
| `ensureWallRing` = `placeWallRing` after 4-face `getBlock` probe; **no** pulse clearance | Worldgen 520–640 often plants unloaded; `cmd()` swallows. Marking ready on fail repeats the missing-wall bug. Pulse `carveWallClearance` air-eats extras at `size+1` (`ox+82`). |
| Session key includes **tier** | Same-session `upgradeWalls` can miss unloaded tiles; a tier-0 ready flag would skip repair. |
| Icon **object** `textures.default`, not string / not `texture` | Microsoft: `texture` deprecated; PLAN H-ICON-STRING; min_engine 1.26.0. |
| Bind `"!query.is_in_ui"`; drop `query.owner_identifier` | Microsoft: owner_identifier deprecated/no longer in use. Player-only `is_owner_identifier_any('minecraft:player')` would hide warrior in-hand 3D. Armor-layer greaves/sandals stay without `item` map. |
| Dart client entity + **keep** snowball RID | Wiki: snowball RID still uses client entity. Dropping RID limp-shots the warrior dart. |
| No PNG regen this land | All 13 are already 16×16 RGBA. Missing icons are schema + UI attachable, not missing files. |
| No 17th JS · no `itemUseOn` · no 55→81 | Inherited PLAN locks. |

---

## 6. Oracle shapes (ENGINEER wires later · not this round)

Add to DEV `tools/verify_npc_jobs.py` (then recopy root). Stdlib only (json, re, struct, pathlib). No Pillow. Do not mark VERIFIER PASS until they run.

Scan SoT: `GROVE_JS` = `behavior_packs/tikimod_bp/scripts/reactions/grove_village.js`. Extract function bodies with the existing `_fn_src` helper when present; else slice from `function name` to the next `\nfunction ` / `\nexport function `.

### 6.1 `test_v33_walls` → List[str]

Fail if any:

1. `FILL_SEG` (or `FILL_SEG_LONG`) not assigned **16** in `grove_village.js`.
2. `FILL_MAX_VOLUME` not assigned **32768**.
3. `function fillSegmented` missing, or its body never calls `fill(` (must delegate).
4. `fillSegmented` body has no `16` step (X or Z loop / `+= FILL_SEG`).
5. `_fn_src(grove, "placeWallRing")` does not contain `fillSegmented`.
6. `placeWallRing` body missing any of: `oz + e` (south), `ox + e` (east), origin `oz` north fill, origin `ox` west fill. Four cardinal writes required.
7. `placeWallRing` four ring writes still use bare `fill(dim, ox, oy + h, oz, ox + e, oy + h, oz,` (the current N-side pattern) — must be `fillSegmented` for those four. Towers may still `fill(`.
8. `placeCapitalTown` still contains the single-fill air pattern  
   `fill(dim, ox, oy + 1, oz, ox + size - 1, oy + 9, oz + size - 1, "air")`  
   (whitespace-flexible regex). Air carve **must** go through `fillSegmented` with `oy + 1`, `oy + 9`, `"air"`.
9. `export function ensureWallRing` missing. Body must call `placeWallRing` and `getBlock`. Body must **not** call `carveWallClearance`. Body must **not** contain `oy + 9` interior recarve. `wallRingReady.set` must not appear before the probe loop.
10. `jobs.js` missing `ensureWallRing` in the import from `grove_village.js` **and** a call `ensureWallRing(dim, v)` near `ensureTownCirculation`.
11. `CAPITAL_SIZE` not `81`. Source contains `55→81` or assignment `CAPITAL_SIZE = 55` **FAIL**.
12. `scripts/**/*.js` count **> 16**.
13. `placeCapitalTown` dirt pancake and grass pancake go through `fillSegmented` (not bare `fill(` for those two AABBs). `thickenTownPad` body uses `fillSegmented`. `placeOutpostTown` air/dirt/floor use `fillSegmented`.
14. Do **not** require a center-tree clear (no assert that pad air must succeed; no assert that interior logs are removed).

### 6.2 `test_v33_icons` → List[str]

`ITEMS =` the 13 stems in §3.1.

Fail if any:

1. `behavior_packs/tikimod_bp/items/<stem>.json` missing.
2. Parsed `components["minecraft:icon"]` is a `str` **FAIL**.
3. Icon is not a dict with `textures.default == stem`. Presence of key `"texture"` (singular) **FAIL**.
4. `resource_packs/tikimod_rp/textures/item_texture.json` `texture_data[stem]` missing or `textures` path does not contain `textures/items/<stem>`.
5. `resource_packs/tikimod_rp/textures/items/<stem>.png` missing, or IHDR width≠16 or height≠16, or color type not **6**. PNG sig `\x89PNG\r\n\x1a\n`; IHDR at byte 16: `>IIBB` → w, h, bit, color.
6. Each of the 7 item-map attachables: file exists; raw text contains `!query.is_in_ui`. Regex `query\.owner_identifier(?!_any)` **FAIL** (deprecated query). `query.is_owner_identifier_any` is allowed extra AND, not required. Bind value may be exactly `"!query.is_in_ui"`.
7. `bark_greaves.json` / `root_sandals.json` attachables: still `geometry.humanoid.armor.leggings` / `.boots` (do not regress V31 I3). Do **not** require `item` / `is_in_ui` on these two.
8. `resource_packs/tikimod_rp/entity/grove_dart.entity.json` missing, or identifier `tikimod:grove_dart` missing, or texture path missing `grove_dart`, or `geometry.item_sprite` missing.
9. BP `entities/grove_dart.json` lost `minecraft:snowball` RID **FAIL** (keep V32 I1).
10. If `packs/tikimod_bp/items/` exists: same 13 icon objects. If `packs/tikimod_rp/` exists: same 13 atlas keys + dart entity file.

Do **not** delete `test_v32_i1_blowgun`. Register:

```
("v33_walls", test_v33_walls),
("v33_icons", test_v33_icons),
```

`test_version_bump` want string **1.4.45** (today 1.4.44). Baseline this session is 45 tests; after land **47**.

I-test command unchanged (ROOT fallback allowed):

```
python <project>\tools\verify_npc_jobs.py
```

Offline only. Live wall/icon look = HUMAN. Do not bank 45/45 as V33 PASS.

---

## 7. Must-nots

- `CAPITAL_SIZE` 81 already landed — **never** 55→81 migrate
- `STYLE_COUNT` **29** — no 30th style
- Farm west / mine east outside walls — **KEEP**
- Min AABB gap **4**
- Root JS process mirrors **DO_NOT_EDIT**
- 17th JS file **REJECT** · modules **≤16**
- New `itemUseOn` subscribe **REJECT**
- `isolated_physics` / Custom Projectiles experiment **REJECT**
- Drop dart `runtime_identifier` snowball **REJECT**
- `minecraft:dweller` **REJECT**
- S3 `isTownFabricColumn` as wall-should-be **REJECT**
- POI claims drop on pulse `alive` **REJECT**
- Wrap global `fill()` **REJECT**
- `ensureWallRing` recarve of 81×9×81 interior **REJECT**
- `ensureWallRing` call `carveWallClearance` **REJECT** (plant-time only)
- `ensureWallRing` `wallRingReady.set` without successful `getBlock` probe **REJECT**
- `query.owner_identifier` on the 7 item-map attachables **REJECT** (token; `is_owner_identifier_any` allowed)
- String `"minecraft:icon": "<stem>"` after land **REJECT**
- Deprecated `"minecraft:icon": { "texture": "…" }` **REJECT**
- Add `item` map to bark_greaves / root_sandals **REJECT**
- Center-tree clear as a fail **REJECT**
- Invent PASS **banned** · live Bedrock **HUMAN**
- Frozen zip **1.4.42** do not yank · **1.4.44** zip stays until replaced by **1.4.45**
- Dual-tree before DEV green
- Imagine PNG dump **before** CRITIC **REJECT**

---

## 8. Acceptance map

| ID | Meaning | Offline | Live |
|----|---------|---------|------|
| W1 | All 4 wall sides placed via segmented fills; capital air not one >32768 fill; `ensureWallRing` on pulse | `test_v33_walls` | HUMAN new-place grove, walk all 4 faces |
| I1 | Every item atlas + 16×16 RGBA png + 1.26 icon object; 7 attachables `"!query.is_in_ui"` and no `query.owner_identifier` | `test_v33_icons` | HUMAN hotbar + hand |
| D1 | Dart RP client entity on disk; snowball RID kept | `test_v33_icons` + existing I1 | HUMAN flight sprite |
| C1 | Center trees may remain | not a fail | HUMAN OK |
| I-test | root harness exit 0 including `test_v33_*` | 47/47 after land | — |
| G1–L1 prior | NPC-depth live card | banked offline | still unpaid |

**next=** CRITIC re-spot L7 / ready-probe / extras-A on **this** file → `verification/R1_V33_CRITIC.md`. Product JS closed until that re-spot PASS or PASS-WITH-FENCES.

---

## PR Plan

Single land to **1.4.45** after CRITIC (not three ship zips). Internal order:

1. **Walls helper + ring + pad + repair** — `grove_village.js` + `jobs.js` pulse import. Independently reviewable: `test_v33_walls` green, V32 layout tests still green. Depends on nothing in this spec.
2. **Icons + attachable UI + dart RP** — 13 item JSON, 7 attachable binds, new `grove_dart.entity.json`. Independently reviewable: `test_v33_icons` green, `test_v32_i1_blowgun` still green. No JS module add.
3. **Pin + dual-tree + harness recopy** — manifests/package **1.4.45**, `test_version_bump`, copy DEV → `packs/`, recopy `tools/verify_npc_jobs.py` to repo root. Depends on 1–2 green on DEV.

Do not ship 1.4.45 until 1+2+3 are on DEV and root I-test exit 0.
