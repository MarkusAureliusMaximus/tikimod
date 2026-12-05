# Operator home-test card — TikiMod 1.4.42

> **V32 playtest (layout + blowgun):** import **1.4.44** — [OPERATOR_1.4.44.md](./OPERATOR_1.4.44.md). Frozen **`tikimod-1.4.42.mcaddon` stays on disk.** Use this card for T1–T3 / I2 only. Do not yank 1.4.42.

**Pack:** Behaviors **1.4.42** + Resources **1.4.42** · Script API **2.9.0** · min engine **1.26.0**  
**Client:** Bedrock **1.26.x** (Windows). Cheats ON.  
**What this is:** playtest sheet for dawn kitchen, baby play, courier hops, and incense — plus the 1.4.41 supper/lantern/mason/drum rows.  
**What this is not:** a pass. Agents cannot run Bedrock. You fill the marks.

> **Honesty:** Offline 39/39 is **not** these rows. Live G1 / M1 / B1 / L1 still unpaid. **★ Import frozen `tikimod-1.4.42.mcaddon`.** The 1.4.41 zip **lacks incense**. Do not import `tikimod-1.4.41.mcaddon` or `tikimod-1.4.40.mcaddon`.

**Earlier rows (still empty):** [OPERATOR_1.4.41.md](./OPERATOR_1.4.41.md) S1–S3 / D1 / V1 · [OPERATOR_NPC_DEPTH.md](./OPERATOR_NPC_DEPTH.md) G1–L1.

---

## ★ Recommended load (one path)

Double-click **one** of these (same zip · **301998** bytes · SHA256 `199BFEE760177D154B6D91954C590C0343D516E50847D9726DE33322FD377AFB`):

| # | File |
|---|------|
| **★** | `Minecraft_Tiki_Mod_dev\tikimod-1.4.42.mcaddon` |
| same | `artifacts\tikimod-1.4.42.mcaddon` |

Then:

1. Close any open world → import the `.mcaddon` → fully quit Minecraft → reopen.  
2. Create a **new** world (old 55-wide towns stay 55). Jungle / bamboo / mangrove ground.  
3. Enable **both** “Tiki Mod Behaviors” and “Tiki Mod Resources”. Turn **off** any older Tiki packs.  
4. Cheats ON. Confirm pack list shows **1.4.42** on both.  
5. Plant:

```
/give @s tikimod:grove_blueprint
```

Right-click **a block** (grass/dirt) while holding it. Wait for capital chat **`CAPITAL 81×81`**. Kitchen breakfast needs a capital with a kitchen pad. Courier needs a **second grove** 60–400 blocks away (explore, or plant another town later).

**Avoid:** skip **1.4.41**, **1.4.40**, `tikimod-1.4.8-path-integrity.mcaddon`, any `.mcadd`, and root `grove_village.js` / `jobs.js`.

### Optional polish (not the home-test zip)

Held drum + incense models. **Same live rows. Not required.** Do not delete the frozen 1.4.42 zip.

| # | File | Bytes | SHA256 |
|---|------|------:|--------|
| optional | `Minecraft_Tiki_Mod_dev\tikimod-1.4.43.mcaddon` | **304415** | `AFDB5E6CDB15B2D6DF9992BCF780530B0B9F5C07E5BDDE16F36D5DC0A17B14B3` |
| same | `artifacts\tikimod-1.4.43.mcaddon` | **304415** | same |

If you import 1.4.43, pack list shows **1.4.43**. Marks stay empty until you see the rows. Offline 39/39 ≠ live pass.

### Alternate: unpacked DEV packs (1.4.43 tree — polish, not frozen)

| Role | Copy from | Copy to |
|------|-----------|---------|
| Behavior | `Minecraft_Tiki_Mod_dev\behavior_packs\tikimod_bp` | `%localappdata%\Packages\Microsoft.MinecraftUWP_8wekyb3d8bbwe\LocalState\games\com.mojang\development_behavior_packs\tikimod_bp` |
| Resource | `Minecraft_Tiki_Mod_dev\resource_packs\tikimod_rp` | `…\com.mojang\development_resource_packs\tikimod_rp` |

---

## Cheats you’ll use

```
/time set 0
/time set 8500
/time set 14000
/give @s tikimod:incense_cone
/give @s tikimod:grove_drum
/give @s tikimod:canopy_fruit
```

| Time | What it is |
|------|------------|
| `0` or `23500` | **Wake** (23000–1000) — dawn kitchen |
| `8500` | Meet (8000–10000) — mess supper (1.4.41 row) |
| `14000` | Night — lantern walk (1.4.41 row) |

---

## Live marks (leave empty until you see it)

Reply with the IDs. ☐ = not run. Agents must not tick these.

### V30 — this pack

| ID | Watch | PASS if | FAIL if | ☐ |
|----|--------|---------|---------|---|
| **T1** | `/time set 0` at the **kitchen** (capital; baker works here). Store food ≥ 2 (let baker work first if empty). Civic tikis only: host, chief, shaman, villagers. | They walk to the kitchen. When the **baker** is in the kitchen **and** ≥2 civics nearby: campfire smoke, hearts, villager “yes”, chat **`The kitchen wakes — bread and fruit before the grove works.`** Once per day. Miners/gatherers stay at work. Not the same as supper. | Nobody walks to the kitchen after food is stocked; miners yanked to breakfast; supper chat at dawn | ☐ |
| **T2** | Find a **baby** tiki in the capital (or wait for one). Daytime. | Baby hops plaza → well (`+4,+4`) → porch (`-6,0`) on a slow cycle. Waves when close. Occasional heart. Stays **inside** the walls. No chopping, no mining, no wall repair. | Baby stands frozen forever; baby walks out past the wall and stays out; baby places blocks | ☐ |
| **T3** | Need **two** groves 60–400 apart and **wood ≥ 4** in the home store. Follow a **scout**. | Scout carries: home **east or west gate** (toward the other town) → midpoint on the road → other plaza. At drop: pop + spore shower, chat **`A courier carries timber between groves.`** Then ~90s before the next trip. | Scout lerp-wanders with no dest; wood never moves; courier every pulse with no cooldown | ☐ |
| **I2** | Hold-use **Incense Cone** (`tikimod:incense_cone`) **inside ~32** of a grove. Tap does nothing. Craft: canopy fruit + charcoal + jungle leaves. Shaman trade: 4 emeralds, 4 uses. | Smoke + end-rod sparkle. Nearby shaman **waves**. Stack stays (converts back to itself). ~20s cooldown. Far from town: **`The resin wants grove air.`** | Item eaten; no FX in town; works in the void with no grove | ☐ |

### Still unpaid (optional same session)

| ID | One-line watch | ☐ |
|----|----------------|---|
| **S1** | `/time set 8500` mess hall feast (civic; miners stay at work) | ☐ |
| **S2** | Night shaman 8 inner-ring torches, no 9th, no daytime shrine spam | ☐ |
| **S3** | Mason yard then wall ring; no logs in keep / gates / mine mouth | ☐ |
| **D1** | Miner down the east shaft at dusk **stays at shaft Y** | ☐ |
| **V1** | Drum hold-use bell; fruit/idol/spear FX | ☐ |
| **L1** | 81 capital: farm west, mine east, keep-west corridor empty | ☐ |
| **G1** | Gatherer gate → wild oak/birch; sapling; no wall-log chop | ☐ |
| **M1** | Real air shaft + hall + gallery; mine chest gains ore | ☐ |
| **B1** | Builder next house is a need; smith furnace on **back** wall | ☐ |

---

## Known skips (not fails)

- **T1** skip if no kitchen pad (`kx`) — outposts often skip.  
- Breakfast **once per day**; not a second supper. Needs store food ≥ 2.  
- **T3** skip with only one town, wood < 4, or dest closer than 60 / farther than 400.  
- **I2** hold-use ~1s (drink pose).  
- Old 55 towns stay 55. Always a **new** capital for layout rows.

---

## ★ Recommended operator line

**TikiMod: import frozen `tikimod-1.4.42.mcaddon` (301998 bytes). Optional polish zip `tikimod-1.4.43.mcaddon` (304415 bytes) is held drum/incense only. Plant a new 81 capital; mark T1 / T2 / T3 / I2 yourself. Offline green is not a live pass.**

**Avoid saying:** “NPCs fully work,” “V30 complete,” “G1–L1 pass,” “SYSTEM PASS.”

---

**Last updated:** 2026-08-31 · WRITER R21 · session-20260831-055834  
**Home pin:** frozen `tikimod-1.4.42.mcaddon` **301998** B · optional polish `tikimod-1.4.43.mcaddon` **304415** B
