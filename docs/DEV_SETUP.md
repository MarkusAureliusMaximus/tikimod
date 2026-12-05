# TikiMod — Development Setup

**Status:** Updated R5 — A1+B on disk · **A2-script PASS (S1)** on BDS 1.26.34.3 · A2-visual **HUMAN-DEFERRED**  
**Owner:** CURATOR  
**Readiness bars:** **A1 = authoring** · **A2-script = BDS (S1 proven)** · **A2-visual = HUMAN client**  
**Tone:** Original fantasy-village Tiki kit — not a real-world cultural replica.

## Purpose

Get this machine ready to **author** a Minecraft Bedrock **Add-On** (Behavior Pack + Resource Pack + Script API) for TikiMod. This is **not** a Java Forge/Fabric setup. For loading packs into a game/server, see [LOAD_IN_MINECRAFT.md](./LOAD_IN_MINECRAFT.md).

## Table of contents

1. [What you will install](#1-what-you-will-install)
2. [Machine baseline (probed)](#2-machine-baseline-probed)
3. [Gate A probe script](#3-gate-a-probe-script)
4. [Node / npm project toolchain](#4-node--npm-project-toolchain)
5. [VS Code extensions (optional)](#5-vs-code-extensions-optional)
6. [Optional creator tools](#6-optional-creator-tools)
7. [Load matrix (this Linux host)](#7-load-matrix-this-linux-host)
8. [Minecraft client / BDS (HUMAN vs free)](#8-minecraft-client--bds-human-vs-free)
9. [Project layout on disk](#9-project-layout-on-disk)
10. [Verify environment (A1 vs A2)](#10-verify-environment-a1-vs-a2)
11. [Next steps](#11-next-steps)
12. [Troubleshooting](#12-troubleshooting)

---

## 1. What you will install

| Layer | Items | Who |
|-------|--------|-----|
| **Required for A1 (authoring)** | Node ≥ 18, npm, npx, git, curl, unzip, uuidgen | Usually already present |
| **Project npm (A1)** | `@minecraft/server@2.9.0`, `@minecraft/server-ui@2.1.0` | **Installed** in project `node_modules` |
| **Pack scaffold (Gate B)** | BP + RP + Host/Torch/Mask + `scripts/main.js` | **On disk** (ENGINEER R2); freeze-align R3 may rename AI markers |
| **Optional UX** | Blockbench, VS Code Bedrock extension, BDS | Free downloads; not Gate A hard fails |
| **HUMAN (A2 visuals)** | Minecraft Bedrock client (Windows Store / Android / console) | Paid store · **not agent-installable** |

**Not used:** Java Forge, Fabric, or `/usr/sbin/bridge` (that binary is the Linux **iproute2 network** tool, **not** Minecraft Bridge.).

---

## 2. Machine baseline (probed)

Evidence from ENGINEER + VERIFIER (2026-07-25), host Linux x86_64:

| Tool | Version / path | Gate A1 |
|------|----------------|---------|
| node | v22.22.3 `/usr/bin/node` | required |
| npm / npx | 10.9.8 | required |
| git | 2.53.0 | required |
| curl, unzip, uuidgen | present | required |
| VS Code | 1.127.0 `~/.local/bin/code` | recommended |
| python3 | 3.14.4 | recommended |
| Java OpenJDK 25 | present | **not needed** for Bedrock packs |
| Minecraft Bedrock client | **not installed** | A2 / HUMAN — WARN only for A1 |
| RAM / disk | ~30 Gi / ~1.6 T free | OK |

npm registry (dev types only — **not** proof the game API runs):

| Package | Version |
|---------|---------|
| `@minecraft/server` | **2.9.0** |
| `@minecraft/server-ui` | **2.1.0** |
| `@minecraft/vanilla-data` | **1.26.33** |
| `@minecraft/bedrock-schemas` | **1.26.20-beta.21** (optional) |

Bridge. packages on npm (`bridge-core`, etc.): **404** — do not depend on them. Manual pack scaffold is the locked path.

---

## 3. Gate A probe script

Independent baseline check (session vault):

```bash
bash "(internal session notes)"
echo $?   # 0 = baseline tools PASS
```

**PASS criteria (tools):** exit 0 — node≥18, npm, npx, git, curl, unzip, uuidgen.  
**WARN (not fail):** no Minecraft client, no Bedrock VS Code extension, no Blockbench. (BDS **is** installed under `tools/bds/` — A2-script S1 proven; re-smoke `./tools/bds-smoke.sh`.)

R1 recorded result: `RESULT: PASS`, `EXIT=0`, client WARN only.

---

## 4. Node / npm project toolchain

### Commands already run (ENGINEER R2 — evidence)

```bash
cd "."
npm init -y
npm install --save-dev @minecraft/server@2.9.0 @minecraft/server-ui@2.1.0 --no-fund --no-audit
npm run validate   # → python3 tools/validate-packs.py → VALIDATE PASS (local)
```

| Package | Version in project |
|---------|-------------------|
| `@minecraft/server` | **2.9.0** |
| `@minecraft/server-ui` | **2.1.0** |

Daily authoring checks:

```bash
cd "."
npm run validate
npm run probe      # session vault env-probe.sh
```

**Important:** `npm i @minecraft/server` is for **IntelliSense / types during development**. At runtime the **game** resolves modules from the Behavior Pack `manifest.json` `dependencies` (`"module_name": "@minecraft/server", "version": "2.9.0"`). `node_modules` is **not** shipped into the pack.

Optional community CLIs (`spawnpack`, `@bedrock-core/cli`) exist on the registry but are **not required** — LEAD locked **manual** BP/RP scaffold.

---

## 5. VS Code extensions (optional)

```bash
code --install-extension BlockceptionLtd.blockceptionvscodeminecraftbedrockdevelopmentextension || true
```

If Marketplace install fails on Linux OSS builds, install via the VS Code UI later — **not** a hard A1 fail. Built-in JSON language support is enough to edit packs.

---

## 6. Optional creator tools

| Tool | Cost | Role | Notes |
|------|------|------|--------|
| **Blockbench** | Free | Models / UV / Bedrock export | https://www.blockbench.net/ · AppImage/deb on Linux |
| **BDS** (Bedrock Dedicated Server) | Free download | Headless load of BP scripts/entities | https://www.minecraft.net/en-us/download/server/bedrock · **do not commit binaries** to git |
| **Bridge. desktop** | Free-ish | Pack editor UX | Optional; fragile on Linux; **not blocking** |
| **spawnpack** (npm) | Free | Fast scaffold | Optional only if LEAD reopens generators |

---

## 7. Load matrix (this Linux host)

Full procedure: **[LOAD_IN_MINECRAFT.md](./LOAD_IN_MINECRAFT.md)**. Summary from RESEARCHER:

| Rank | Path | $ | Agent? | Proves |
|------|------|---|--------|--------|
| **1** | Official **Linux BDS** zip | Free | Yes | **A2-script** (scripts + content log) |
| **2** | BDS + remote Bedrock client | Client often paid | Server yes / client HUMAN | Full A2 |
| **3** | Copy packs to other machine `development_*` | Client HUMAN | Partial | Classic loop |
| **4** | Native Linux Bedrock client | Unofficial | **No** | Do not depend on |
| **5** | Marketplace / Realms | Account | No | Out of scope |

**BDS can smoke-test Script add-ons? YES** — Microsoft Learn *Scripting Bedrock Dedicated Server*  
https://learn.microsoft.com/en-us/minecraft/creator/documents/bedrockserver/scripting  

On **this host today:** BDS **1.26.34.3 present** · **A2-script PASS (S1)** · client **absent** → A2-visual still HUMAN. Re-smoke: `./tools/bds-smoke.sh`. Residual = S2 summon fail (non-blocking) / upgrade skew.

**Not a load path:** npm types only.

---

## 8. Minecraft client / BDS (HUMAN vs free)

Details and steps live in [LOAD_IN_MINECRAFT.md](./LOAD_IN_MINECRAFT.md). Short form:

| Action | Who |
|--------|-----|
| Download free Linux BDS, place packs, enable content log | Agent-capable when greenlit ($0) |
| Install Bedrock client (Store/Android/console), login, visual QA | **HUMAN** |
| Match `@minecraft/server@2.8.0` + `min_engine_version` ≥ 1.21 | ENGINEER pin (already in manifests) |

BDS download: https://www.minecraft.net/en-us/download/server/bedrock  
**Do not commit** server binaries (`tools/bds/` should be gitignored when added).

---

## 9. Project layout on disk (actual scaffold)

```
Minecraft Tiki Mod/
  package.json                 # npm run validate | probe
  jsconfig.json
  .gitignore
  tools/validate-packs.py
  node_modules/@minecraft/server@2.8.0 ...
  behavior_packs/tikimod_bp/
    manifest.json              # data + script modules; 2.8.0 dep
    entities/tiki_host.json    # tikimod:tiki_host
    items/tiki_mask.json       # tikimod:tiki_mask
    blocks/tiki_torch.json     # tikimod:tiki_torch (block, light ~13)
    scripts/main.js            # AI stub (freeze-align: grove_awaken / ceremonial_greeting / curious_gaze)
  resource_packs/tikimod_rp/
    manifest.json
    texts/en_US.lang
    entity/ + models/ + textures/ + render_controllers/
  docs/                        # CURATOR
```

**Thin-slice IDs only (frozen):**

| Kind | Identifier |
|------|------------|
| NPC | `tikimod:tiki_host` |
| Block | `tikimod:tiki_torch` |
| Item | `tikimod:tiki_mask` |

**UUIDs (5 unique — research + ENGINEER):**

| Slot | UUID |
|------|------|
| BP header | `60644886-93b6-4ef7-ab69-50b011670270` |
| BP data | `a10e8777-91d7-4a48-8c86-ba6b7be81334` |
| BP script | `23dc10b2-6d6d-4211-ab16-add8ea38c6ee` |
| RP header | `cc5a9017-1dc6-4ef2-9d9c-d77d07a6b9e7` |
| RP resources | `c4ddad71-acb9-4d64-bcbc-c4a00df7e6ac` |

Display strings (RP `texts/en_US.lang`):

```
entity.tikimod:tiki_host.name=Tiki Host
item.tikimod:tiki_mask=Tiki Mask
tile.tikimod:tiki_torch.name=Tiki Torch
```

**AI freeze (v0.1):** exactly 3 reactions — `grove_awaken` (spawn), `ceremonial_greeting` (interact), `curious_gaze` (BP look-at). See vault `notes/tiki-ai-freeze-v01.md`. ENGINEER R3 aligns `main.js` names if still temporary.

---

## 10. Verify environment (A1 vs A2)

### A1 — authoring workspace (strict LEAD/CRITIC)

- [x] `env-probe.sh` / `npm run probe` exits 0 (tools)  
- [x] Scaffold path = **manual** BP/RP + Script  
- [x] BP + RP on disk; `npm run validate` local PASS (re-run by VERIFIER for Gate B)  
- [x] Only `tikimod:` thin-slice IDs  
- [x] Script entry `scripts/main.js` present  
- [x] This file documents **real** npm commands used  
- [x] Load matrix documented + [LOAD_IN_MINECRAFT.md](./LOAD_IN_MINECRAFT.md)  
- [x] AI freeze name-align complete (R1–R3 on disk; `npm run validate` PASS)

### A2 — load (never fake)

- [x] **A2-script:** BDS **1.26.34.3** loads packs; S1 log `main.js loaded — freeze v0.1…` (`tools/bds/smoke-with-packs.log`)  
- [ ] **A2-visual:** Bedrock client sees RP + interact (**HUMAN-DEFERRED**)  
- [x] Script module **2.8.0** loads without fatal error on proven BDS pin  

**Claim rule:** “Requirements for **development authoring**” ≈ A1 (VERIFIER confirms).  
“Scripts run on this computer” ≈ A2-script **S1** (proven).  
“Play as a player with visuals” = A2-visual (still HUMAN).  

VERIFIER owns PASS/FAIL. Local `VALIDATE PASS` ≠ full goal PASS. Harness `verifier: PASS` without evidence is ignored.

---

## 11. Next steps

1. Read [HOW_BEDROCK_ADDONS_WORK.md](./HOW_BEDROCK_ADDONS_WORK.md).  
2. Read [LOAD_IN_MINECRAFT.md](./LOAD_IN_MINECRAFT.md) for BDS pin, `./tools/bds-smoke.sh`, allow-list gotcha.  
3. Re-smoke scripts: `./tools/bds-smoke.sh` (expect S1). Optional S2 entity polish later.  
4. VERIFIER: close Gate **A2-script** + Gate **C** against [ACCEPTANCE.md](../ACCEPTANCE.md).

---

## 12. Troubleshooting

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| Docs or agents say “Bridge works” via `/usr/sbin/bridge` | Linux **network** bridge utility | Ignore for Minecraft; packs are manual |
| `npm i @minecraft/server` but script fails in-game | Manifest missing script module / dep version | Match **2.8.0** in BP manifest |
| “Ready to play” but no client | A2-script ≠ A2-visual | S1 proven; visuals need HUMAN client (LOAD) |
| UUID / pack won’t load | Duplicate UUIDs or invalid JSON | `npm run validate`; unique UUIDs above |
| “Special AI” but no bindings | Vapor | Require freeze R1–R3 in code + entity JSON |

---

## Sources (session vault)

| Topic | Path |
|-------|------|
| Scaffold report | `.../working/R2-scaffold.md` |
| Env inventory | `.../working/env-inventory.md` |
| Probe script | `.../working/env-probe.sh` |
| Toolchain (canonical) | `.../research/bedrock-toolchain.md` |
| Load matrix | `.../research/load-matrix-linux.md` |
| AI freeze | `.../notes/tiki-ai-freeze-v01.md` |
| A1/A2 must-fix | `.../notes/r1-path-risks.md` |

**Last updated:** 2026-07-25 · CURATOR R5  
**Honest status:** A1+B on disk · **A2-script PASS (S1)** BDS 1.26.34.3 · A2-visual **HUMAN-DEFERRED**
