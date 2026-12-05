# Operator home-test card — TikiMod 1.4.44 (V32)

**Pack:** Behaviors **1.4.44** + Resources **1.4.44** · Script API **2.9.0** · min engine **1.26.0**  
**Client:** Bedrock **1.26.x** (Windows). Cheats ON.  
**What this is:** playtest sheet for the **81** capital layout (stalls vs twin), **Reed Blowgun** craft, warrior **grove darts** after grove **tier 1**, and storekeeper food haul.  
**What this is not:** a pass. Agents cannot run Bedrock. You fill the marks.

> **Honesty:** Offline **45/45** is **not** these rows. Live **G1–L1** still unpaid. **★ Import `tikimod-1.4.44.mcaddon`.** Frozen **`tikimod-1.4.42.mcaddon` stays on disk** — do not yank, do not import it for this card. Do **not** invent PASS.

**Earlier rows (still empty):** [OPERATOR_1.4.42.md](./OPERATOR_1.4.42.md) T1–T3 / I2 · [OPERATOR_1.4.41.md](./OPERATOR_1.4.41.md) S1–S3 / D1 / V1 · [OPERATOR_NPC_DEPTH.md](./OPERATOR_NPC_DEPTH.md) G1 / M1 / B1 / farm-west L1 (that L1 is **not** this stalls row).

---

## ★ Recommended load (one path)

Double-click **one** of these (same zip · **311831** bytes · SHA256 `A45C87C4908E4B3D26598988CAA581F694A4634C1D5A93B9AA78A7A76B27D4CC`):

| # | File |
|---|------|
| **★** | `Minecraft_Tiki_Mod_dev\tikimod-1.4.44.mcaddon` |
| same | `artifacts\tikimod-1.4.44.mcaddon` |

Then:

1. Close any open world → import the `.mcaddon` → fully quit Minecraft → reopen.  
2. Create a **new** world (old 55-wide towns stay 55; old 81 towns keep old stall/offering spots). Jungle / bamboo / mangrove ground.  
3. Enable **both** “Tiki Mod Behaviors” and “Tiki Mod Resources”. Turn **off** any older Tiki packs.  
4. Cheats ON. Confirm pack list shows **1.4.44** on both.  
5. Plant:

```
/give @s tikimod:grove_blueprint
```

Right-click **a block** (grass/dirt) while holding it. Wait for capital chat **`CAPITAL 81×81`**. Layout rows need this **new** capital.

**Avoid:** `tikimod-1.4.43.mcaddon` (no V32 gun/layout), frozen **1.4.42** (keep on disk, skip for this card), older zips, any `.mcadd`, and root `grove_village.js` / `jobs.js` (mirrors — not the pack).

### Frozen zip (do not yank · not this card)

| File | Bytes | SHA256 |
|------|------:|--------|
| `Minecraft_Tiki_Mod_dev\tikimod-1.4.42.mcaddon` | **301998** | `199BFEE760177D154B6D91954C590C0343D516E50847D9726DE33322FD377AFB` |
| `artifacts\tikimod-1.4.42.mcaddon` | **301998** | same |

### Alternate: unpacked DEV packs (same 1.4.44 source)

Use only if the `.mcaddon` import fails. Pack list must still read **1.4.44**.

| Role | Copy from | Copy to |
|------|-----------|---------|
| Behavior | `Minecraft_Tiki_Mod_dev\behavior_packs\tikimod_bp` | `%localappdata%\Packages\Microsoft.MinecraftUWP_8wekyb3d8bbwe\LocalState\games\com.mojang\development_behavior_packs\tikimod_bp` |
| Resource | `Minecraft_Tiki_Mod_dev\resource_packs\tikimod_rp` | `…\com.mojang\development_resource_packs\tikimod_rp` |

---

## Cheats you’ll use

```
/give @s tikimod:grove_blueprint
/give @s bamboo 16
/give @s stick
/give @s string
/give @s feather
/give @s flint
```

**I1 is craft**, not `/give` of the gun or darts. W1 needs **tier 1** (cobble walls + gates), then a mob **outside** the wall at mid range.

Tier 1 arrives on its own once the mine/store is stocked. Chat: **`Grove advances to tier 1!`** Palisade (log walls) is still tier 0.

---

## Live marks (leave empty until you see it)

Reply with the IDs. ☐ = not run. Agents must not tick these. **Do not invent PASS.**

### V32 — this pack

| ID | Watch | PASS if | FAIL if | ☐ |
|----|--------|---------|---------|---|
| **L1** | New **81** capital after `CAPITAL 81×81`. Plaza center. **Twin** = the NE two-story longhouse. Three small market stalls: one just **east of plaza-north**, one **SW of plaza**, one on the **market row** (south of the watch). South civic row (same line as the chief): **shrine then lookout**, east of the N–S road. | Stalls **not glued into the twin**. Lookout / shrine **not sitting on** the mid N–S or E–W road. Air between buildings. Offering altar **west of plaza-north**, not in the plaza itself. | Stall overlapping / jammed into twin; lookout or shrine on the road; stalls missing on a new 81 plant | ☐ |
| **I1** | Crafting table. Survival or cheat-in the ingredients above. Names: **Reed Blowgun** / **Grove Dart**. | **Reed Blowgun** (`tikimod:reed_blowgun`) = **2 bamboo + stick + string** (shapeless). **Grove Dart** (`tikimod:grove_dart`) = **bamboo + feather + flint** → **4** darts. Hold-use the gun with darts in inventory (spear pose, not a bow). | Recipe missing; wrong IDs; 1.4.43 zip with no gun; only `/give` of the gun | ☐ |
| **W1** | Same capital **after** `Grove advances to tier 1!` (cobble walls + gates). Monster **outside** the wall, not hugging the warrior. | Warrior shoots **grove darts** at mid range. Close-in stays melee. Tier **0** palisade = melee only (**skip**, not fail). | Darts at tier 0; no darts after t1 when a mob sits mid-range outside | ☐ |
| **N1** | Follow the **storekeeper** (villager at the store) when the kitchen has extra food. | **Carries** food (walk + haul) kitchen → store. Not an instant shelf fill. | Food pops into the store with no walk | ☐ |
| **T1** *(crate)* | After **tier 1**: watch house (NE, near keep). After **tier 3**: west of plaza-north. | Watch **interior barrel** holds **8 grove darts** (not the ladder cell). Tier 3: **one** guest lodge west of plaza-north. **No** extra lodge sitting on the east–west road. | Crate on the ladder; prestige planted at t1/t2; building on the east arterial | ☐ |

### Still unpaid (optional same session)

| ID | One-line watch | ☐ |
|----|----------------|---|
| **G1** | Gatherer gate → wild oak/birch; sapling; no wall-log chop | ☐ |
| **M1** | Real air shaft + hall + gallery; mine chest gains ore | ☐ |
| **B1** | Builder next house is a need; smith furnace on **back** wall | ☐ |
| **L1** *(NPC depth)* | Farm **west**, mine **east**, keep-west corridor empty — not the V32 stalls row | ☐ |
| **T1** *(kitchen)* **T2 T3 I2** | Dawn kitchen / baby / courier / incense — [OPERATOR_1.4.42.md](./OPERATOR_1.4.42.md) (not the V32 crate row) | ☐ |
| **S1–S3 / D1 / V1** | Supper / lantern / mason / dusk shaft / drum — [OPERATOR_1.4.41.md](./OPERATOR_1.4.41.md) | ☐ |

---

## Known skips (not fails)

- **Outpost 45:** no stall / lookout / shrine rewrite this slice — plant a **capital**.  
- **W1** skip on **tier 0** (melee only). Needs **tier 1**.  
- **N1** skip if no kitchen pad — outposts often skip.  
- **I1** dry-fire with **no darts** may still play a use pose — not a fail. In-flight dart may look like a **snowball**; icon is the dart.  
- Warrior trade: **4 canopy fruit → 8 grove darts** (optional ammo; I1 is still **craft**).  
- Old **55** towns stay 55. Old 81 towns keep old stall spots. Always a **new** capital for L1.  
- Offline **45/45** ≠ these rows.

---

## ★ Recommended operator line

**TikiMod: import `tikimod-1.4.44.mcaddon` (311831 bytes). Frozen `tikimod-1.4.42.mcaddon` stays on disk. Skip 1.4.43 and root `grove_village.js`. New world; plant; wait `CAPITAL 81×81`; mark L1 / I1 / W1 / N1 / T1 yourself. Offline 45/45 is not a live pass.**

**Avoid saying:** “NPCs fully work,” “V32 complete,” “G1–L1 pass,” “SYSTEM PASS.”

---

**Last updated:** 2026-08-31 · WRITER R7 · session-20260831-172907  
**Home pin:** V32 playtest `tikimod-1.4.44.mcaddon` **311831** B · SHA256 `A45C87C4…6B27D4CC` · frozen `tikimod-1.4.42.mcaddon` **301998** B **stays**
