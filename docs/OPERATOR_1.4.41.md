# Operator home-test card — TikiMod 1.4.41

> **SUPERSEDED for import.** Home pack is **1.4.42** (incense + dawn kitchen + baby play + courier): **[OPERATOR_1.4.42.md](./OPERATOR_1.4.42.md)**. Do not import `tikimod-1.4.41.mcaddon` for the V30 rows — that zip lacks incense. S1–S3 / D1 / V1 prompts below still apply on 1.4.42.

**Pack:** Behaviors **1.4.41** + Resources **1.4.41** · Script API **2.9.0** · min engine **1.26.0**  
**Client:** Bedrock **1.26.x** (Windows). Cheats ON.  
**What this is:** playtest sheet for the long-run / supper / lantern / mason / drum slice.  
**What this is not:** a pass. Agents cannot run Bedrock. You fill the marks.

> **Honesty:** Offline job harness green ≠ these rows. Live G1 / M1 / B1 / L1 from 1.4.40 are still unpaid. Import **1.4.41** only. Do not import `tikimod-1.4.40.mcaddon`.

**G1 / M1 / B1 / L1 prompts (still empty):** [OPERATOR_NPC_DEPTH.md](./OPERATOR_NPC_DEPTH.md) — same 81 capital, still mark them if you have time.

---

## ★ Recommended load (one path)

Double-click **one** of these (same zip · **299235** bytes · SHA256 `7AA4A0B91BEFE9384151EC104D35F1A6F3E91A81D46FC1EA0FA92C9E34123741`):

| # | File |
|---|------|
| **★** | `Minecraft_Tiki_Mod_dev\tikimod-1.4.41.mcaddon` |
| same | `artifacts\tikimod-1.4.41.mcaddon` |

Then:

1. Close any open world → import the `.mcaddon` → fully quit Minecraft → reopen.  
2. Create a **new** world (old 55-wide towns stay 55). Jungle / bamboo / mangrove ground.  
3. Enable **both** “Tiki Mod Behaviors” and “Tiki Mod Resources”. Turn **off** any older Tiki packs.  
4. Cheats ON. Confirm pack list shows **1.4.41** on both.  
5. Plant:

```
/give @s tikimod:grove_blueprint
```

Right-click **a block** (grass/dirt) while holding it. Wait for capital chat **`CAPITAL 81×81`**. Outposts have **no** mess hall — supper rows are capital-only.

**Avoid:** `tikimod-1.4.40*.mcaddon`, `tikimod-1.4.8-path-integrity.mcaddon`, any `.mcadd`, and the root `grove_village.js` / `jobs.js` files (those are not the pack).

### Alternate: unpacked DEV packs (same source)

| Role | Copy from (this PC) | Copy to |
|------|---------------------|---------|
| Behavior | `Minecraft_Tiki_Mod_dev\behavior_packs\tikimod_bp` | `%localappdata%\Packages\Microsoft.MinecraftUWP_8wekyb3d8bbwe\LocalState\games\com.mojang\development_behavior_packs\tikimod_bp` |
| Resource | `Minecraft_Tiki_Mod_dev\resource_packs\tikimod_rp` | `…\com.mojang\development_resource_packs\tikimod_rp` |

```powershell
$root = "<project>\Minecraft_Tiki_Mod_dev"
$com  = "$env:LOCALAPPDATA\Packages\Microsoft.MinecraftUWP_8wekyb3d8bbwe\LocalState\games\com.mojang"
Copy-Item "$root\behavior_packs\tikimod_bp" "$com\development_behavior_packs\tikimod_bp" -Recurse -Force
Copy-Item "$root\resource_packs\tikimod_rp" "$com\development_resource_packs\tikimod_rp" -Recurse -Force
```

---

## Cheats you’ll use

```
/time set 8500
/time set 14000
/give @s tikimod:grove_drum
/give @s tikimod:canopy_fruit
/give @s tikimod:grove_idol
/give @s tikimod:grove_spear
/give @s tikimod:vine_whip
```

| Time | What it is |
|------|------------|
| `8500` | Afternoon **meet** (8000–10000) — mess supper window |
| `14000` | Night — shaman lantern walk |
| sunset ~`12000` | Dusk rescue — miners in the shaft should **stay down** |

---

## Live marks (leave empty until you see it)

Reply with the IDs. ☐ = not run. Agents must not tick these.

### V29 — this pack

| ID | Watch | PASS if | FAIL if | ☐ |
|----|--------|---------|---------|---|
| **S1** | `/time set 8500` at the **mess** (south of plaza, kitchen/hall pad). Civic tikis: host, chief, shaman, villagers. Store needs food (baker working helps). | They walk to the mess. When a baker **or** storekeeper is in the hall **and** ≥3 tikis are nearby: hearts, villager “yes”, chat **`The mess hall fills — fruit and bread under the beams.`** Once per day. Miners and gatherers **keep working** (not a fail). | Nobody ever walks to the hall after the baker has stocked food; **or** miners get yanked out of the shaft to eat; **or** civic villagers **swap jobs** at supper | ☐ |
| **S2** | `/time set 14000`. Follow the **shaman**. Inner ring = 8 posts just inside the wall (N/NE/E/SE/S/SW/W/NW). | Shaman walks post-to-post. Places **`tikimod:tiki_torch`** on empty posts (ignite + flame). After 8 posts are lit, more walking + flame, **no 9th inner-ring torch**. Daytime shaman stays at the shrine and does **not** plant extra shrine torches. Guard may light one dark post if the shaman is busy. | Plaza carpet of new torches every night; shaman plants a 9th inner-ring torch; daytime shrine torch spam | ☐ |
| **S3** | Daytime **mason** (stone yard, then the same 8-post ring). | First at the mason yard (cobble/bricks in that chest, slow). Then walks the ring. At most **one** missing **wall** cell per beat becomes `jungle_log` (stone dig sound). May patch a **center-line** dirt path. Does **not** fill keep interiors, door aisles, gates, or the mine mouth. | Logs appear inside houses / keep-west corridor / gate holes; ore chest explodes with cobble every few seconds | ☐ |
| **D1** | Wait until a miner is **down the east mine** (ladders, shaft, below surface). `/time set 12000` (or natural dusk). Stay watching the miner, not the plaza. | Miner **stays at shaft Y**. Other lost surface tikis far from home may still pop home. Night skip should not pretend underground miners are in bed. | Miner teleports onto the plaza / bed Y while still mining | ☐ |
| **V1** | Items below, **inside ~32–48 blocks of the capital**. Drum: **hold use** (~1s, drink pose) — tap does nothing. | See the item table. Drum cooldown ~20s (`The drum is still ringing.`). | No complete-use FX; drum consumed; spear/whip need a “use” animation to work | ☐ |

### Still unpaid from 1.4.40 (optional same session)

| ID | One-line watch | ☐ |
|----|----------------|---|
| **L1** | 81 capital: farm **west** of west wall, mine **east** of east gate, orchard closer than wild wood, keep-west corridor empty | ☐ |
| **G1** | Gatherer **gate** → past orchard → **wild** oak/birch; sapling at stump; no wall-log chop | ☐ |
| **M1** | Real air shaft + y=0 hall + 3×3 gallery; **mine chest** gains ore/ingots | ☐ |
| **B1** | Builder next house is a **need**; cabin bed; smith furnace on **back** wall, not the door aisle | ☐ |

Climb / no trail-cut / chests stay intact still apply.

---

## Item table (V1)

Hold-use = eat/drink until the use finishes. Hit FX = actually hit a mob.

| Item | How | You should see |
|------|-----|----------------|
| **Grove Drum** `tikimod:grove_drum` | Hold-use. Craft: 3 jungle planks + leather + canopy fruit. Gatherer trade: 8 emeralds, 4 uses. | Bell + happy sparkles. If the store has food (≥4) and supper has not fired today, civic tikis may start S1. |
| **Canopy Fruit** | Eat. 8s script cooldown. | Eat sound + heart. Within **48** of a village: short regeneration (~2s). |
| **Grove Idol** | Hold-use. 25s cooldown (`The idol is still warm…`). | Regeneration (~5s), four flames around you, happy sparkle, chat **`The grove idol hums — strength returns under the leaves.`** |
| **Grove Spear** / **Vine Whip** | Hit a mob (no “use” charge). | Flame at the hit. Spear: bow-hit. Whip: vine. |

---

## Known skips (not fails)

- **Outpost** (45): no mess building → skip **S1**.  
- Supper **once per day** per capital. Drum will not force a second feast.  
- Supper needs **food in the village store** (watch the baker; wait a few pulses).  
- Scout may plant trail torches **outside** the wall — that is not inner-ring carpet.  
- Old worlds planted at 55 stay 55. Always a **new** capital for this card.

---

## ★ Recommended operator line

**TikiMod 1.4.41: import `tikimod-1.4.41.mcaddon` (299235 bytes), plant a new 81 capital, mark S1 supper / S2 lantern / S3 mason / D1 dusk-shaft / V1 drum yourself. Offline green is not a live pass.**

**Avoid saying:** “NPCs fully work,” “long-run fixed,” “G1–L1 pass,” “SYSTEM PASS.”

---

**Last updated:** 2026-08-31 · WRITER R7 · session-20260831-055834  
**Pack pin on disk:** BP+RP header **1.4.41** · `tikimod-1.4.41.mcaddon` **299235** B
