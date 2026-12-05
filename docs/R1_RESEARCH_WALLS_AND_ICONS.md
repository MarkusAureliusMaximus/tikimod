# R1 RESEARCH — V33 walls (`/fill` 32768 + unloaded) + 1.26 icons / attachables

**Seat:** RESEARCHER · Round 1 · `session-20260901-051439`  
**Pin:** `@minecraft/server` **2.9.0** · `min_engine_version` **[1,26,0]** · pack **1.4.44** inherited · V33 target **1.4.45** · **no 17th JS** · **no product JS this round**  
**Product SoT:** `Minecraft_Tiki_Mod_dev/`  
**next=** `Minecraft_Tiki_Mod_dev/docs/V33_WALLS_AND_ICONS.md` (DESIGNER, docs only)

Opened: `grove_village.js` `fill`/`placeWallRing`/`placeCapitalTown`/`placeOutpostTown`/`thickenTownPad`/`ensureTownCirculation`/`tryPlaceVillageFromBlueprint`; `worldgen_villages.js`; 13 BP items; `item_texture.json`; 13 `textures/items/*.png`; 9 attachables; `entities/grove_dart.json`; RP `entity/` (no dart); 2.9.0 `index.d.ts` `fillBlocks`/`BlockVolume`/`UnloadedChunksError`; Microsoft icon + Molang pages; Minecraft Wiki `/fill`; wiki.bedrock.dev items 1.26.40.

---

## Locks for DESIGNER (copy these)

| ID | Lock |
|----|------|
| **L-FILL-CAP** | Bedrock `/fill` volume hard cap **32768** (inclusive count `(dx+1)*(dy+1)*(dz+1)`). Over-cap → **entire command Failed**. Not a gamerule on Bedrock. |
| **L-FILL-UNLOAD** | `/fill` **Failed** if **either corner** is unloaded or out of world. Failure is **all-or-nothing** (no partial side). `cmd()` swallows (`catch` + warn). |
| **L-SEG** | Helper **must** slice on the long **horizontal** axis in steps **≤16** (one chunk) **and** keep each call volume **≤32768**. Put helper in `grove_village.js` (JS already **16** files). |
| **L-AIR** | Capital air `81×9×81 = 59049 > 32768` is a **confirmed over-cap** at `placeCapitalTown` L2415. Must not remain one `/fill`. Center tree clear is **not required**. |
| **L-WALL** | `placeWallRing` already issues **four** side fills (N/S/W/E) per height; volume per fill is **81**. Missing wall is **not** “code skipped a side”. Segment those four + add **`ensureWallRing`** (once/session, same idea as `ensureTownCirculation`). |
| **L-ICON** | Locked 1.26 object: `"minecraft:icon": { "textures": { "default": "<stem>" } }`. Stem = `item_texture.json` `texture_data` key. **Do not** use `"texture"` (Microsoft: **deprecated, no longer in use**). |
| **L-ICON-STR** | String `"minecraft:icon": "<stem>"` is still an official **Alternate Simple Representation** (Microsoft 2026-06-22; wiki.bedrock.dev 1.26.40). **Do not claim string is illegal.** Migrate to object anyway (explicit; matches LEAD). |
| **L-UI** | Held attachable `item` bind **must** include `!query.is_in_ui`. Replace deprecated `query.owner_identifier` with `query.is_owner_identifier_any(...)`. |
| **L-DART** | Keep BP `runtime_identifier: minecraft:snowball`. In-flight **snowball look is legal/visible**. Custom RP entity is **optional** (not required for D1 visible). Item 2D icon **is** required. **Do not drop RID.** |
| **L-ORACLE** | `test_v33_walls` + `test_v33_icons`. Do not treat `test_v32_i1_blowgun` as icon/atlas proof. |

---

## 1. `/fill` 32768 + unloaded (engine)

**Volume (inclusive):** wiki: volume = `(xgreater-xlesser+1)×(ygreater-ylesser+1)×(zgreater-zlesser+1)`.

**Bedrock cap 32768:** hardcoded since BE 1.2 (`MCPE-27802`; 中文 wiki: 填充区域方块数大于 **32768** [仅基岩版]). Java moved this to a gamerule; **Bedrock did not**. Microsoft Learn `/fill` page does **not** restate the number — use wiki + MCPE, not Learn, for the cap.

**Unloaded:** wiki Result table — “One or both specified positions are unloaded or out of the world” → **Failed** on Bedrock. Community: error **Cannot place blocks outside of the world**. One unloaded chunk on an 81-long line fails the **whole** side, not the unloaded 16.

**Script API 2.9.0 alternative (optional, not required if `/fill` helper exists):**

- `Dimension.fillBlocks(volume, block, options?)` → throws **`UnloadedChunksError`**.
- `BlockFillOptions.ignoreChunkBoundErrors: true` fills **loaded subset only**, skips the rest (partial success).
- `BlockVolume(from, to)` exists. **No 32768 number in d.ts** — do not assume Script fill bypasses the command cap unless ENGINEER measures; V33 helper can stay on existing `fill()` → `/fill` if segmented.

**Cheats:** Learn `/fill` “Requires Cheats? Yes” for the **command**. Script `dim.runCommand` is how this pack already plants; do not add a new cheat gate. Keep swallowing per-call fail; **repair** via `ensureWallRing` when chunks are loaded.

---

## 2. Disk volumes (capital / outpost)

`fill()` = `grove_village.js:66-73` → one `/fill` via `cmd()` (`:40-47` catch+warn).

| Call | Span | Volume | vs 32768 | src |
|------|------|--------|----------|-----|
| Capital **air** `oy+1..oy+9` | 81 × 9 × 81 | **59049** | **OVER** | `placeCapitalTown:2415` |
| Capital dirt terrace `oy-1` | 85 × 1 × 85 | 7225 | OK | `:2413` |
| Capital grass `oy` | 83 × 1 × 83 | 6889 | OK | `:2414` |
| `thickenTownPad` each half | 85 × 8 × 43 | **29240** | OK vol; **85-wide** | `:678-683` |
| Outpost air `oy+1..oy+6` | 45 × 6 × 45 | 12150 | OK | `placeOutpostTown:3047` |
| Wall one side one height | 81 × 1 × 1 | 81 | OK | `placeWallRing:2054-2057` |
| Wall 81-long | spans **6 chunks** (16) | — | unload = **whole side gone** | same |

`placeWallRing` **does** run four fills every height (N `z=oz`, S `z=oz+e`, W `x=ox`, E `x=ox+e`). Gates 3×3 all four sides `:2061-2073`. Capital wall height **7**, outpost **5**.

**Blueprint plant** (`tryPlaceVillageFromBlueprint:3213` → `placeCapitalTown` at player +1 Y) is in loaded chunks (~40-block wall radius). **Primary missing-wall model:** air 59049 fails → hillside not carved → **one uphill face buries the wall**; other three faces visible. Center trees remain (customer **OK**).

**Worldgen** capital samples **520–640** ahead (`worldgen_villages.js:35-37,126`). Sim distance 4–12 chunks = 64–192 blocks ≪ 520. Unload can fail **all** fills, not just one wall — weaker match to “1 of 4 missing”. Still segment + `ensureWallRing` so a later pulse repairs when the player arrives.

**`ensureWallRing` pattern:** copy `ensureTownCirculation` (`:267-283`) — `CIRCULATION_VERSION` + `circulationReady` once/session; cheap re-lay while loaded. No 17th file.

**Segment recipe (numbers):**

- Long-axis step **16**.
- Capital air tile example: **16×9×16 = 2304** (or 16×9×81 = 11664 if only one axis — still under cap but **not** chunk-safe; **slice both X and Z**).
- Wall segment: **16×1×1**.
- Also run terrace/thicken/grass through the helper (85-wide unload risk even under 32768).

Do **not** 55→81. Do **not** clear center trees as a fail.

---

## 3. `minecraft:icon` 1.26 schema

Microsoft Learn `minecraft:icon` (updated **2026-06-22**), requires format **≥ 1.20.0**:

| Form | Status | Example |
|------|--------|---------|
| **String** | Official alternate | `"minecraft:icon": "oak_slab"` |
| **Object `textures.default`** | Current object | `{ "textures": { "default": "bundle_black" } }` |
| **Object `texture`** | **Deprecated — no longer in use** | `{ "texture": "apple" }` (vanilla samples still show this; **do not land it**) |

wiki.bedrock.dev Intro to Items (**format_version 1.26.40**) still uses the **string** form. Stem = `RP/textures/item_texture.json` → `texture_data` key.

**Tiki today:** all **13** BP items `format_version 1.21.0` + **string** icon; **13** atlas keys; **13** pngs **16×16 RGBA**. Dual-tree `packs/tikimod_rp/textures/item_texture.json` matches DEV.

**H-ICON-STRING is unproven as a parse fail.** Lock object form anyway so V33 is explicit and avoids the deprecated `texture` key.

**Locked JSON:**

```json
"minecraft:icon": {
  "textures": {
    "default": "reed_blowgun"
  }
}
```

Item `format_version` may stay **1.21.0** (icon ≥1.20.0) or bump **1.26.0**; neither is required for the string form to be legal.

---

## 4. Attachables / hotbar 2D

Microsoft `query.is_in_ui`: **1.0 if rendered as part of the UI, else 0.0**.

Microsoft `query.owner_identifier`: **deprecated and no longer in use** in latest Minecraft; prefer `query.is_owner_identifier_any`.

Microsoft attachable sample (wrench): `"item": { "demo:wrench": "query.is_owner_identifier_any('minecraft:player')" }` — **no** UI exclude in the sample.

**Tiki today:**

| Attachable | `item` bind |
|------------|-------------|
| reed_blowgun, grove_drum, incense_cone, grove_spear, vine_whip, canopy_satchel, tiki_mask (**7**) | `query.owner_identifier != ''` — **no** `!query.is_in_ui` |
| bark_greaves, root_sandals (**2 armor**) | **no** `item` map (vanilla identifier + `parent_setup` hide layer) |

LEAD “9 attachables use owner_identifier” is **off by 2** — only the 7 held/wear-item maps do.

**Locked bind (held 7):**

```json
"tikimod:reed_blowgun": "query.is_owner_identifier_any('minecraft:player') && !query.is_in_ui"
```

If DESIGNER wants NPC in-hand 3D, drop the player filter and keep **`!query.is_in_ui`** (minimum). Do **not** keep `query.owner_identifier`.

Armor 2: leave identifier-only **or** add the same UI exclude; inventory 2D still comes from atlas.

---

## 5. Dart / “in-game textures”

| Piece | Disk |
|-------|------|
| Item icon string + atlas + png 16×16 | **present** (`grove_dart` 49 opaque px) |
| BP entity snowball RID, damage 3 | **present** (`entities/grove_dart.json`) |
| RP `entity/grove_dart.entity.json` | **absent** |
| V32 spec | snowball-in-flight **accepted**; do not drop RID (`docs/V32_GROVE_AND_RANGED.md:280`) |

**D1 lock:** snowball RID **is enough** for a visible projectile. Custom dart mesh = optional V33 art, not a fail if omitted. Item hotbar still needs L-ICON (+ L-UI on the **blowgun** attachable, not the dart — dart has **no** attachable).

`test_v32_i1_blowgun` (`tools/verify_npc_jobs.py:2241`) asserts JSON/recipes/shooter/RID **only** — **no** atlas/png/icon object/RP entity.

---

## 6. PNG / atlas facts (not a “pngs missing” bug)

All 13 `textures/items/*.png` are **16×16 RGBA**, non-empty. Opaque pixel counts: spear **32**, whip **37**, dart **49**, blowgun **63**, drum **72**, incense **75** — thin but present. `generate_item_icons.py` has **no** `reed_blowgun` / `grove_dart` generators (pngs exist anyway).

Lang keys `item.tikimod:<id>` and `.name` exist for all 13.

If silhouettes read as “no icon” in a 16px hotbar after schema/UI fix, Imagine **after CRITIC** — not this round.

---

## 7. Oracle names (for spec)

**`test_v33_walls`** (source scan of DEV `grove_village.js`):

1. Helper exists; long-axis step **≤16**; volume guard **32768**.
2. `placeWallRing` uses helper (or four segmented fills) for **N+S+W+E**.
3. **No** remaining `fill(..., oy+1, ..., oy+9, ..., "air")` with size **81** in one call (no 59049).
4. `ensureWallRing` exists (export or called from circulation/pulse path).

**`test_v33_icons`:**

1. Each of **13** `items/*.json`: `minecraft:icon` is **object** with `textures.default` matching filename stem.
2. `item_texture.json` has that key; `textures/items/<stem>.png` exists; PIL **16×16**.
3. Each of **7** held attachables: bind contains `is_in_ui` and does **not** contain `query.owner_identifier`.
4. Dual-tree RP atlas keys match DEV (after land). Version pin **1.4.45** is a **separate** existing pin test — bump on land.

---

## Hypothesis verdicts (for CRITIC)

| ID | Verdict | Why |
|----|---------|-----|
| H-WALL-FILLCAP | **CONFIRMED math** | 59049>32768; `cmd` swallows; trees + buried uphill wall |
| H-WALL-UNLOADED | **CONFIRMED engine** | wiki Failed if unloaded; stronger for worldgen 520 than at-feet blueprint |
| H-WALL-SEGMENT | **CONFIRMED need** | 81-long = 6 chunks; one miss → whole side |
| H-ICON-STRING | **UNPROVEN as break** | string still legal; still **migrate to object** |
| H-ICON-UI-ATTACH | **PLAUSIBLE** | 7 binds have no UI exclude; owner_identifier deprecated |
| H-DART-RP | **optional** | snowball RID visible; V32 accepted; item icon still required |
| H-ORACLE-GAP | **CONFIRMED** | I1 does not scan atlas/png/icon object |

**Customer non-goal:** grove center trees may remain.
