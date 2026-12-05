# Operator home-test card — TikiMod 1.4.45 (V33)

**Pack:** Behaviors **1.4.45** + Resources **1.4.45** · Script API **2.9.0** · min engine **1.26.0**  
**Client:** Bedrock **1.26.x** (Windows). Cheats ON.  
**What this is:** playtest sheet for **four capital walls** on a new plant, **hotbar/inventory smallitem icons**, **in-hand / in-world textures**, and **grove dart** flight. Center trees may stay.  
**What this is not:** a pass. Agents cannot run Bedrock. You fill the marks.

> **Honesty:** Offline **47/47** is **not** these rows. Live **G1–L1** still unpaid. **★ Import `tikimod-1.4.45.mcaddon`.** Frozen **`tikimod-1.4.42.mcaddon` stays on disk** — do not yank, do not import it for this card. Prior **1.4.44** zip stays. Do **not** invent PASS.

**Earlier rows (still empty):** [OPERATOR_1.4.44.md](./OPERATOR_1.4.44.md) V32 L1/I1/W1/N1/T1 · [OPERATOR_1.4.42.md](./OPERATOR_1.4.42.md) T1–T3 / I2 · [OPERATOR_1.4.41.md](./OPERATOR_1.4.41.md) S1–S3 / D1 / V1 · [OPERATOR_NPC_DEPTH.md](./OPERATOR_NPC_DEPTH.md) G1 / M1 / B1 / farm-west L1.

---

## ★ Recommended load (one path)

Double-click **one** of these (same zip · **313238** bytes · SHA256 `F05891C84DEF9E9BB527815AFA2D4EB848F81F8FF236FB6F9A2723523410F6A8`):

| # | File |
|---|------|
| **★** | `Minecraft_Tiki_Mod_dev\tikimod-1.4.45.mcaddon` |
| same | `artifacts\tikimod-1.4.45.mcaddon` |
| same | `tikimod-1.4.45.mcaddon` (repo root) |

Then:

1. Close any open world → import the `.mcaddon` → fully quit Minecraft → reopen.  
2. Create a **new** world (old towns keep old walls). Jungle / bamboo / mangrove ground.  
3. Enable **both** “Tiki Mod Behaviors” and “Tiki Mod Resources”. Turn **off** any older Tiki packs.  
4. Cheats ON. Confirm pack list shows **1.4.45** on both.  
5. Plant:

```
/give @s tikimod:grove_blueprint
```

Right-click **a block** (grass/dirt) while holding it. Wait for capital chat **`CAPITAL 81×81`**. Wall row needs this **new** capital.

**Avoid:** frozen **1.4.42** (keep on disk, skip for this card), **1.4.43**, **1.4.44** (V32 walls/icons), any `.mcadd`, and root `grove_village.js` / `jobs.js` (mirrors — not the pack).

### Frozen zip (do not yank · not this card)

| File | Bytes | SHA256 |
|------|------:|--------|
| `Minecraft_Tiki_Mod_dev\tikimod-1.4.42.mcaddon` | **301998** | `199BFEE760177D154B6D91954C590C0343D516E50847D9726DE33322FD377AFB` |
| `artifacts\tikimod-1.4.42.mcaddon` | **301998** | same |

### Alternate: unpacked DEV packs (same 1.4.45 source)

Use only if the `.mcaddon` import fails. Pack list must still read **1.4.45**.

| Role | Copy from | Copy to |
|------|-----------|---------|
| Behavior | `Minecraft_Tiki_Mod_dev\behavior_packs\tikimod_bp` | `%localappdata%\Packages\Microsoft.MinecraftUWP_8wekyb3d8bbwe\LocalState\games\com.mojang\development_behavior_packs\tikimod_bp` |
| Resource | `Minecraft_Tiki_Mod_dev\resource_packs\tikimod_rp` | `…\com.mojang\development_resource_packs\tikimod_rp` |

---

## Cheats you’ll use

```
/give @s tikimod:grove_blueprint
/give @s tikimod:reed_blowgun
/give @s tikimod:grove_dart 16
/give @s tikimod:grove_drum
/give @s tikimod:incense_cone
/give @s tikimod:grove_spear
/give @s tikimod:vine_whip
/give @s tikimod:tiki_mask
```

Walk around the **outside** of the new capital for W1. Hotbar the `/give` items for I1. Fire the blowgun (darts in inventory) for D1.

---

## Live marks (leave empty until you see it)

Reply with the IDs. ☐ = not run. Agents must not tick these. **Do not invent PASS.**

### V33 — this pack

| ID | Watch | PASS if | FAIL if | ☐ |
|----|--------|---------|---------|---|
| **W1** | New **81** capital after `CAPITAL 81×81`. Walk all four outer faces (N/S/E/W). Gates 3-wide on each side. | All **four** wall sides visible (log palisade at plant). No whole face missing / buried. | One cardinal face gone or only dirt/hill where the wall should be | ☐ |
| **I1** | Hotbar + inventory for **new gear** and the rest of the 13 items. | Each item shows a **16×16 smallitem** in hotbar and inventory (not a blank/black square, not a 3D model filling the slot). In-hand 3D for spear/whip/blowgun/drum/mask/satchel/incense still OK. | Blank hotbar icon; purple-black missing texture; 3D geo instead of the atlas icon in the slot | ☐ |
| **D1** | Hold **Reed Blowgun**, darts in inventory, use (spear pose). Watch the projectile. | A **grove dart** sprite is visible in flight (or a snowball-shaped RID stand-in that is still a dart item in the hotbar). | Invisible projectile; missing item icon on the dart itself | ☐ |
| **C1** | Look at the **plaza / keep yard** after plant. | Trees left in the center are **OK** (not a fail). Gatherers are not required to clear inside walls. | (Do not fail this row for leftover center trees) | ☐ |

### Still unpaid (optional same session)

| ID | One-line watch | ☐ |
|----|----------------|---|
| **L1** *(V32 stalls)* | Stalls not glued into the twin — [OPERATOR_1.4.44.md](./OPERATOR_1.4.44.md) | ☐ |
| **I1** *(V32 craft)* | Reed Blowgun / Grove Dart recipes — [OPERATOR_1.4.44.md](./OPERATOR_1.4.44.md) | ☐ |
| **W1** *(V32 ranged)* | Warrior darts after tier 1 — [OPERATOR_1.4.44.md](./OPERATOR_1.4.44.md) | ☐ |
| **G1 M1 B1 L1** *(NPC depth)* | [OPERATOR_NPC_DEPTH.md](./OPERATOR_NPC_DEPTH.md) | ☐ |
| **T1 T2 T3 I2** | Dawn kitchen / baby / courier / incense — [OPERATOR_1.4.42.md](./OPERATOR_1.4.42.md) | ☐ |
| **S1–S3 / D1 / V1** | Supper / lantern / mason / dusk shaft / drum — [OPERATOR_1.4.41.md](./OPERATOR_1.4.41.md) | ☐ |

---

## Known skips (not fails)

- **Outpost 45:** wall height 5, not the 81 capital walk — plant a **capital** for W1.  
- **C1:** leftover center trees are **allowed**.  
- **D1:** in-flight dart may look like a **snowball** (runtime id). Fail only if you cannot see a projectile **or** the dart item icon is missing.  
- Old **55** towns stay 55. Old 81 towns keep old wall/icon packs. Always a **new** capital for W1.  
- Offline **47/47** ≠ these rows. Critic land-spot is **HOLD**, not live PASS.

---

## ★ Recommended operator line

**TikiMod: import `tikimod-1.4.45.mcaddon` (313238 bytes). Frozen `tikimod-1.4.42.mcaddon` stays on disk. Skip 1.4.44 for this card and root `grove_village.js`. New world; plant; wait `CAPITAL 81×81`; walk all four walls; check hotbar icons; mark W1 / I1 / D1 / C1 yourself. Offline 47/47 is not a live pass.**

**Avoid saying:** “walls fully work,” “icons complete,” “V33 complete,” “G1–L1 pass,” “SYSTEM PASS.”

---

**Last updated:** 2026-09-01 · CURATOR R7 · session-20260901-051439  
**Home pin:** V33 playtest `tikimod-1.4.45.mcaddon` **313238** B · SHA256 `F05891C8…3410F6A8` · frozen `tikimod-1.4.42.mcaddon` **301998** B **stays**
