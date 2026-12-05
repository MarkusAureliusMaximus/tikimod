# Load TikiMod in Minecraft (A2)

**Status:** Updated session-20260730 — **A2-script PASS (S1)** on BDS **1.26.34.3** · freeze **v0.3** · S2 residual · **A2-visual HUMAN-DEFERRED**  
**Owner:** CURATOR  
**Tone:** TikiMod is an **original fantasy-village** aesthetic (masks, torches, grove Host) — **not** a replica of any real-world culture or ceremony.  
**Honesty:** ON-AGENT play = BDS S1 + rebuild/import `tikimod.mcaddon`. Client models/trade UI = **HUMAN-DEFERRED** (no Bedrock client on this Linux host). S1 ≠ trade completion.

## Purpose

How to **load** the thin-slice packs already in this repo so scripts and content run. Authoring without load is **A1** (see [DEV_SETUP.md](./DEV_SETUP.md)). This page is **A2**.

## Readiness labels (do not conflate)

| Label | Meaning | This host (2026-07-25 R5) |
|-------|---------|----------------------------|
| **A1 authoring** | Edit packs, npm types, `npm run validate` | **PASS** |
| **A2-script** | BDS loads BP scripts; **S1** and/or **S2** | **PASS (S1)** — proven on BDS 1.26.34.3 |
| **A2-visual** | See models/textures + full interact as a player | Needs a **Bedrock client** (**HUMAN** store) |
| **A2 full** | A2-script ∧ A2-visual | Script proven; visuals still deferred |

**One-liners:**

- **A1:** You can author packs on this Linux PC without Minecraft installed.  
- **A2-script:** Free **Bedrock Dedicated Server** on Linux loads and runs Script API behavior packs — **proven here** via S1.  
- **A2-visual:** A store client is still needed to **see** models and play as a player (**HUMAN**).

---

## Packs to load (repo paths)

| Pack | Path | Role |
|------|------|------|
| Behavior | `behavior_packs/tikimod_bp/` | Entity Host, Mask item, Torch **block**, `scripts/main.js` |
| Resource | `resource_packs/tikimod_rp/` | Textures, client entity, `texts/en_US.lang` |

**IDs only (thin slice):**

- Entity: `tikimod:tiki_host`  
- Block: `tikimod:tiki_torch`  
- Item: `tikimod:tiki_mask`  

**Test commands (after load, cheats on):**

```
/summon tikimod:tiki_host ~ ~ ~
/give @s tikimod:tiki_mask
/setblock ~ ~ ~ tikimod:tiki_torch
```

Validate authoring tree anytime:

```bash
cd "."
npm run validate
```

---

## Ranked load paths (this Linux host)

Source: session vault `research/load-matrix-linux.md`.

| Rank | Path | Cost | Agent? | Proves |
|------|------|------|--------|--------|
| **1** | Official **Linux BDS** zip under `tools/bds/` (gitignored) | **$0** download | Yes | **A2-script**: **S1 proven**; S2 residual |
| **2** | BDS here + remote Bedrock client (Android/Windows/console) | Client often paid | Server yes / client **HUMAN** | Full playtest (scripts + RP visuals + interact) |
| **3** | Author here → copy packs to another machine `development_*` folders | Client **HUMAN** | Partial | Classic creator loop |
| **4** | Native Linux Bedrock desktop client | Unofficial / none | **No** | Do **not** depend on |
| **5** | Marketplace / Realms publish | Account | **No** | Out of scope |

**Not a load path:** `npm i @minecraft/server` alone (types only = A1).

### BDS Script smoke — this host

| Question | Answer |
|----------|--------|
| Can BDS on Linux smoke-test Script add-ons? | **YES** |
| Cite | Microsoft Learn: *Scripting Bedrock Dedicated Server* — https://learn.microsoft.com/en-us/minecraft/creator/documents/bedrockserver/scripting |
| **This host now** | BDS **1.26.34.3 installed** under `tools/bds/` · **S1 PASS** · client **ABSENT** |
| Residual | **S2** summon fails (non-blocking for A2-script); version skew risk on BDS upgrades |

What BDS alone proves vs needs a client:

| Proves on BDS alone | Needs a client too |
|---------------------|--------------------|
| Script module load, `main.js` run, content log, console attempts | Models/textures, full interact feel, UI polish |

---

## Path 1 — BDS on Linux (preferred free A2-script) — **PROVEN S1**

**Full criteria (vault):** `research/bds-smoke-criteria.md`  
**Evidence (vault):** `working/R4-bds-smoke.md`  
**On-disk log:** `tools/bds/smoke-with-packs.log`

### One-command re-smoke (preferred)

```bash
cd "."
./tools/bds-smoke.sh
# expect: RESULT: S1 PASS (script loaded)
# expect log line: main.js loaded — freeze v0.3: … dusk_return_lite | favor_notice | trade(native)
npm run validate
./tools/pack-mcaddon.sh   # → ./tikimod.mcaddon for human Bedrock import (visual/trade UI HUMAN-DEFERRED)
```

Script re-copies project packs into BDS, ensures `@minecraft/server` permissions, sets server props, boots, attempts summon, stops.

### Download pin (if reinstalling)

| Item | Value |
|------|--------|
| Landing | https://www.minecraft.net/en-us/download/server/bedrock |
| Linux zip pattern | `https://www.minecraft.net/bedrockdedicatedserver/bin-linux/bedrock-server-<VERSION>.zip` |
| Links API | `https://net-secondary.web.minecraft-services.net/api/v1.0/download/links` → `serverBedrockLinux` |
| **Pinned Release (proven 2026-07-25)** | **`bedrock-server-1.26.34.3.zip`** under `bin-linux/` |
| Avoid for v0.1 | Preview Linux zip (e.g. 1.26.50.x) |

```bash
# Prefer ./tools/bds-smoke.sh (handles download if missing).
# Manual pin if needed:
mkdir -p tools/bds && cd tools/bds
# curl --http1.1 -fL -o bedrock-server-1.26.34.3.zip \
#   'https://www.minecraft.net/bedrockdedicatedserver/bin-linux/bedrock-server-1.26.34.3.zip'
# unzip bedrock-server-1.26.34.3.zip && chmod +x bedrock_server
# Do NOT commit binaries (gitignored under tools/bds/)
```

**Note:** If HTTP/2 curl fails, retry with **`--http1.1`** (observed once on this host).

### Version pin (pack ↔ BDS)

| Pack field | Value on disk |
|------------|----------------|
| `min_engine_version` | **`[1, 26, 0]`** (targets MC **1.26.40.5**+) |
| Script dep | `@minecraft/server` **2.9.0** |
| Entity/item/block `format_version` | **`"1.21.0"`** |
| **BDS proven** | **1.26.34.3** |

**Rule:** Game / BDS **1.26.x** (target **1.26.40.5**). Stay on **stable** `@minecraft/server` **2.9.0** (no beta modules).

### Enable scripts + wire packs (what smoke script does)

1. Extract → first run `LD_LIBRARY_PATH=. ./bedrock_server` once so `config/` appears; stop.  
2. Confirm `config/default/permissions.json` includes **`@minecraft/server`**.  
3. Copy project packs into BDS `behavior_packs/tikimod_bp` and `resource_packs/tikimod_rp` (smoke script also uses `development_*`).  
4. Activate via world `world_behavior_packs.json` / `world_resource_packs.json` (header UUIDs from manifests).  
5. `server.properties` essentials:  
   - `content-log-file-enabled=true`  
   - `content-log-console-output-enabled=true`  
   - `allow-cheats=true`  
   - `online-mode=false`  
   - **`allow-list=false`** ← **gotcha** (see below)  
6. Start server; watch content log / console.

### Gotcha: `allow-list` + `online-mode`

| Bad combo | Result |
|-----------|--------|
| `online-mode=false` **and** `allow-list=true` | BDS **hard quit**: *Using an allowlist without online authentication can be dangerous and is not allowed.* |

**Fix used on this host:** `allow-list=false` (with `online-mode=false` for local smoke). Documented in vault `working/R4-bds-smoke.md`.

### A2-script success signals (exactly one of S1/S2 is enough)

| Signal | Status on this host | PASS if |
|--------|---------------------|---------|
| **S1** | **PASS** | Content log / console shows freeze/script line (e.g. **`main.js loaded`** / **`grove_awaken`**) **and** no fatal script module load error |
| **S2** | **FAIL (residual)** | Console accepts `summon tikimod:tiki_host` — currently `ERROR Unable to summon object` |

**S1 evidence line (ground truth):**

```
[Scripting] [tikimod] main.js loaded — freeze v0.1: grove_awaken | ceremonial_greeting | curious_gaze(BP)
```

Also seen: `Pack Stack - [00] Tiki Mod Behaviors (id: 60644886-…)` · `Version: 1.26.34.3`

**Not required for A2-script:** textures, interact greeting feel (those are **A2-visual** with a client).  
**S2 residual** is polish only — LEAD: non-blocking; do not re-open pack surgery for DoD.

### After smoke

Optional: `/give @s tikimod:tiki_mask`, `/setblock ~ ~ ~ tikimod:tiki_torch`.  
Optional LAN client join for **A2-visual**.

---

## Path 2 / 3 — HUMAN Bedrock client (A2-visual)

Agents **cannot** complete store purchase or Microsoft account login.

1. Install Minecraft Bedrock on Windows (Store/Xbox), Android, iOS, or console (**typically paid**).  
2. Either:  
   - **A)** Put packs in `development_behavior_packs` / `development_resource_packs` (platform paths vary; see Microsoft/Bedrock Wiki project setup), enable both in Create World, **or**  
   - **B)** Join this host’s BDS with packs already applied on the server.  
3. Cheats on → run summon/give/setblock commands above.  
4. Test AI freeze reactions (**aligned on disk** — R1/R2 script, R3 BP look-at):  
   - **R1 `grove_awaken`** — summon Host → log / soft grove message  
   - **R2 `ceremonial_greeting`** — interact → one of 5 lines + **2s** cooldown  
   - **R3 `curious_gaze`** — walk near Host → looks at player (`look_at_player` dist **8**; **not** script proximity chat)  
5. Content log: Settings → Creator (client) if packs fail to load.

Approximate Windows development folders (when client exists):

- `%APPDATA%\Minecraft Bedrock\Users\Shared\games\com.mojang\development_behavior_packs`  
- `...\development_resource_packs`  

(Legacy UWP paths also appear in older docs — re-check Bedrock Wiki if folders differ.)

---

## Export `.mcaddon` for client import

Helper already on disk: **`tools/pack-mcaddon.sh`** (zips `tikimod_bp` + `tikimod_rp`).

```bash
cd "."
./tools/pack-mcaddon.sh ./tikimod.mcaddon
# Then copy tikimod.mcaddon to a device with Bedrock and import (HUMAN client)
```

Useful for **Path 2/3** (HUMAN client) when you do not want to hand-copy pack folders.  
Not a substitute for BDS **S1** proof (already done on this host).  
Repo gitignores `*.mcaddon` and BDS binaries under `tools/bds/` / `/bds/`.

---

## What not to do

| Don’t | Why |
|-------|-----|
| Treat npm types as proof packs “run” | A1 only |
| Depend on native Linux Bedrock client | No first-class official path |
| Use `/usr/sbin/bridge` as Minecraft Bridge | That is **iproute2**, unrelated |
| Scaffold stretch NPCs / extra AI | Thin slice freeze only |
| Claim cultural authenticity | Original fantasy-tiki art direction only |
| Claim **A2-visual** or “ready to play” from S1 alone | S1 = script load only; client still HUMAN |
| Treat S2 summon fail as A2-script fail | Criteria = S1 **∨** S2; S1 preferred and met |

---

## Related docs

| Doc | Role |
|-----|------|
| [DEV_SETUP.md](./DEV_SETUP.md) | Tools, npm, A1 verify |
| [HOW_BEDROCK_ADDONS_WORK.md](./HOW_BEDROCK_ADDONS_WORK.md) | BP/RP/Script concepts + AI freeze one-liner |
| Project re-smoke | `./tools/bds-smoke.sh` |
| Vault load matrix | `.../research/load-matrix-linux.md` |
| Vault BDS criteria | `.../research/bds-smoke-criteria.md` |
| Vault BDS smoke report | `.../working/R4-bds-smoke.md` |
| Vault AI freeze | `.../notes/tiki-ai-freeze-v01.md` |
| Freeze-align report | `.../working/R3-freeze-align.md` |

**Last updated:** 2026-07-25 · CURATOR R5  
**Honest status:** A1+B ready · **A2-script PASS (S1)** on BDS 1.26.34.3 · S2 residual · A2-visual **HUMAN-DEFERRED**
