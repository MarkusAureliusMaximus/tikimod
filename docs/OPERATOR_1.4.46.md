# Operator home-test card — TikiMod 1.4.46 (V34)

**Pack:** Behaviors **1.4.46** + Resources **1.4.46** · Script API **2.9.0** · min engine **1.26.0**  
**Client:** Bedrock **1.26.x** (Windows). Cheats ON.  
**What this is:** playtest sheet for **incense rain** (A-WEATHER), **Grove stores sidebar** (B-BOARD), and **tiki torch craft**. Center trees may stay.  
**What this is not:** a pass. Agents cannot run Bedrock. You fill the marks.

> **Honesty:** Offline **50/50** is **not** these rows. Live **G1–L1** still unpaid. **★ Import `tikimod-1.4.46.mcaddon`.** Frozen **`tikimod-1.4.42.mcaddon` stays on disk** — do not yank, do not import it for this card. Prior **1.4.45** zip stays. Do **not** invent PASS.

**Earlier rows (still empty):** [OPERATOR_1.4.45.md](./OPERATOR_1.4.45.md) V33 W1/I1/D1/C1 · [OPERATOR_1.4.44.md](./OPERATOR_1.4.44.md) V32 L1/I1/W1/N1/T1 · [OPERATOR_1.4.42.md](./OPERATOR_1.4.42.md) T1–T3 / I2 · [OPERATOR_1.4.41.md](./OPERATOR_1.4.41.md) S1–S3 / D1 / V1 · [OPERATOR_NPC_DEPTH.md](./OPERATOR_NPC_DEPTH.md) G1 / M1 / B1 / farm-west L1.

---

## ★ Recommended load (one path)

Double-click **one** of these (same zip · **314488** bytes · SHA256 `CC884489E52012454E81CE6C13EC965BB6F6495E9177083A90D5756A35B26359`):

| # | File |
|---|------|
| **★** | `Minecraft_Tiki_Mod_dev\tikimod-1.4.46.mcaddon` |
| same | `artifacts\tikimod-1.4.46.mcaddon` |
| same | `tikimod-1.4.46.mcaddon` (repo root) |

Then:

1. Close any open world → import the `.mcaddon` → fully quit Minecraft → reopen.  
2. Create a **new** world (old towns keep old scripts). Jungle / bamboo / mangrove ground.  
3. Enable **both** “Tiki Mod Behaviors” and “Tiki Mod Resources”. Turn **off** any older Tiki packs.  
4. Cheats ON. Confirm pack list shows **1.4.46** on both.  
5. Plant:

```
/give @s tikimod:grove_blueprint
```

Right-click **a block** (grass/dirt) while holding it. Wait for capital chat **`CAPITAL 81×81`**. Rain / sidebar / shelter rows need this **new** capital.

**Avoid:** frozen **1.4.42** (keep on disk, skip for this card), **1.4.43**, **1.4.44**, **1.4.45** (no incense rain / no grove board), any `.mcadd`, and root `grove_village.js` / `jobs.js` (mirrors — not the pack).

### Frozen + prior zips (do not yank · not this card)

| File | Bytes | SHA256 |
|------|------:|--------|
| `Minecraft_Tiki_Mod_dev\tikimod-1.4.42.mcaddon` | **301998** | `199BFEE760177D154B6D91954C590C0343D516E50847D9726DE33322FD377AFB` |
| `Minecraft_Tiki_Mod_dev\tikimod-1.4.45.mcaddon` | **313238** | `F05891C84DEF9E9BB527815AFA2D4EB848F81F8FF236FB6F9A2723523410F6A8` |

### Alternate: unpacked DEV packs (same 1.4.46 source)

Use only if the `.mcaddon` import fails. Pack list must still read **1.4.46**.

| Role | Copy from | Copy to |
|------|-----------|---------|
| Behavior | `Minecraft_Tiki_Mod_dev\behavior_packs\tikimod_bp` | `%localappdata%\Packages\Microsoft.MinecraftUWP_8wekyb3d8bbwe\LocalState\games\com.mojang\development_behavior_packs\tikimod_bp` |
| Resource | `Minecraft_Tiki_Mod_dev\resource_packs\tikimod_rp` | `…\com.mojang\development_resource_packs\tikimod_rp` |

---

## Cheats you’ll use

```
/give @s tikimod:grove_blueprint
/give @s tikimod:incense_cone
/give @s tikimod:grove_drum
/give @s minecraft:stick
/give @s minecraft:coal
/give @s minecraft:charcoal
```

Stand **inside** the new capital (about 32 blocks of the grove) for R1. Look at the right-hand scoreboard for B1. Crafting table for T1.

---

## Live marks (leave empty until you see it)

Reply with the IDs. ☐ = not run. Agents must not tick these. **Do not invent PASS.**

### V34 — this pack

| ID | Watch | PASS if | FAIL if | ☐ |
|----|--------|---------|---------|---|
| **R1** | Hold **Incense Cone** inside the new capital (~32 of grove). Use it. Watch sky + particles. | Rain starts (not thunder). Lasts about **5 minutes** (6000 ticks). Campfire smoke / endrod still OK. | No rain after a successful incense use inside the grove; thunder from incense; crash | ☐ |
| **B1** | After plant, with you near the capital (within ~96). Look at the **sidebar**. | Sidebar titled **Grove stores** with four rows **Wood / Ore / Food / People** (numbers may be 0). | No sidebar; rows named something else; nameplate/BelowName spam on NPCs | ☐ |
| **T1** | Crafting table: **stick + coal**. Repeat with **stick + charcoal**. | Each shapeless craft yields **4 Tiki Torch**. | Recipe missing; vanilla torch only; crash | ☐ |
| **S1** | While **R1 rain** is up, daytime, watch villagers (not warrior/guard/boss/miner/gatherer). | Some folk take shelter; chat may say `Canopy storm — the people take shelter`. | Required villagers never shelter **and** rain is clearly up (skip this row if R1 failed) | ☐ |

### Still unpaid (optional same session)

| ID | One-line watch | ☐ |
|----|----------------|---|
| **W1 I1 D1 C1** *(V33 walls/icons/dart)* | [OPERATOR_1.4.45.md](./OPERATOR_1.4.45.md) | ☐ |
| **L1** *(V32 stalls)* | Stalls not glued into the twin — [OPERATOR_1.4.44.md](./OPERATOR_1.4.44.md) | ☐ |
| **I1** *(V32 craft)* | Reed Blowgun / Grove Dart recipes — [OPERATOR_1.4.44.md](./OPERATOR_1.4.44.md) | ☐ |
| **W1** *(V32 ranged)* | Warrior darts after tier 1 — [OPERATOR_1.4.44.md](./OPERATOR_1.4.44.md) | ☐ |
| **G1 M1 B1 L1** *(NPC depth)* | [OPERATOR_NPC_DEPTH.md](./OPERATOR_NPC_DEPTH.md) | ☐ |
| **T1 T2 T3 I2** | Dawn kitchen / baby / courier / incense — [OPERATOR_1.4.42.md](./OPERATOR_1.4.42.md) | ☐ |
| **S1–S3 / D1 / V1** | Supper / lantern / mason / dusk shaft / drum — [OPERATOR_1.4.41.md](./OPERATOR_1.4.41.md) | ☐ |

---

## Known skips (not fails)

- **Incense outside grove r=32:** no rain — that is the gate, not a fail.  
- **Raining-at-join before any incense:** shelter may stay off until the first weather change (cache is event-only; no `getWeather` poll).  
- **S1 skips** warrior / guard / boss / miner / gatherer by design.  
- **Incense does not set thunder.** Thunder in the cache is only for natural storms.  
- **C1 / center trees:** leftover trees are **OK**.  
- **Outpost 45:** plant a **capital** for these rows.  
- Old worlds keep old packs. Always a **new** world + **new** capital.  
- Offline **50/50** ≠ these rows. Critic land-spot is **PASS-WITH-FENCES**, not live PASS.

---

## ★ Recommended operator line

**TikiMod: import `tikimod-1.4.46.mcaddon` (314488 bytes). Frozen `tikimod-1.4.42.mcaddon` stays on disk. Prior `tikimod-1.4.45.mcaddon` stays. Skip root `grove_village.js`. New world; plant; wait `CAPITAL 81×81`; use incense inside the grove; check sidebar Grove stores; craft stick+coal → 4 tiki torches; mark R1 / B1 / T1 / S1 yourself. Offline 50/50 is not a live pass.**

**Avoid saying:** “rain fully works,” “sidebar complete,” “V34 complete,” “G1–L1 pass,” “SYSTEM PASS.”

---

**Last updated:** 2026-09-01 · CURATOR R8 · session-20260901-212350  
**Home pin:** V34 playtest `tikimod-1.4.46.mcaddon` **314488** B · SHA256 `CC884489…35B26359` · frozen `tikimod-1.4.42.mcaddon` **301998** B **stays** · prior `tikimod-1.4.45.mcaddon` **313238** B **stays**
