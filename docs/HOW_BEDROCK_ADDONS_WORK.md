# How Minecraft Bedrock Add-Ons Work

**Status:** Updated R3 — thin-slice packs on disk · AI freeze documented  
**Audience:** Learning TikiMod with the team  
**Owner:** CURATOR  
**Path lock:** Bedrock **Add-On** (BP + RP + optional Script API) — **not** Java Forge/Fabric  
**Tone:** **Original fantasy-village** Tiki art direction (masks, torches, grove Host) — **not** a replica of any real-world culture.

## Purpose

Explain Bedrock “mods” in plain language: what an Add-On is, how packs and scripts fit, and how the first Tiki NPC, torch, mask, and scripted Host reactions plug in — without overpromising.

## Table of contents

1. [Bedrock “mod” vs Java mod](#1-bedrock-mod-vs-java-mod)
2. [The three building blocks](#2-the-three-building-blocks)
3. [Manifests and UUIDs](#3-manifests-and-uuids)
4. [Entities (Tiki NPCs)](#4-entities-tiki-npcs)
5. [Items and blocks (tiki village kit)](#5-items-and-blocks-tiki-village-kit)
6. [Script API and “special AI”](#6-script-api-and-special-ai)
7. [Format versions (guidance)](#7-format-versions-guidance)
8. [Dev loop: edit → pack → load → test](#8-dev-loop-edit--pack--load--test)
9. [TikiMod thin slice (v0.1)](#9-tikimod-thin-slice-v01)
10. [Glossary](#10-glossary)
11. [Official links](#11-official-links)

---

## 1. Bedrock “mod” vs Java mod

| Ecosystem | What people call “mods” | What we use |
|-----------|-------------------------|-------------|
| **Java Edition** | Forge, Fabric, `.jar` mods | **Out of scope** |
| **Bedrock Edition** | **Add-Ons** | Behavior Pack + Resource Pack + optional **Script API** (JavaScript) |

If a tutorial mentions `build.gradle`, Forge, Fabric, or `.jar` mods, it is the **wrong edition** for this project.

An **Add-On** is usually BP + RP shipped together (often as `.mcaddon` = zip of both). The BP can **depend on** the RP’s header UUID so Minecraft enables them as a unit.

---

## 2. The three building blocks

### 2.1 Resource Pack (RP) — what you **see/hear**

- Textures, models/geometry, animations, particles, sounds, language strings  
- Does **not** define combat rules or loot by itself  
- Typical folders: `textures/`, `models/`, `entity/`, `animations/`, `texts/`, `sounds/`  
- Manifest module: `"type": "resources"`

### 2.2 Behavior Pack (BP) — what the game **simulates**

- Entity definitions, items, blocks, loot, recipes, spawn rules  
- **Scripts** live here (`scripts/…`) when using Script API  
- Manifest modules: `"type": "data"` and/or `"type": "script"`

### 2.3 Script API — programmable behavior

- **JavaScript** running in the game, declared by a `"type": "script"` module  
- Example entry: `"entry": "scripts/main.js"`, `"language": "javascript"`  
- Imports like `@minecraft/server` are resolved from the **manifest** `dependencies`, not from `node_modules` at runtime  
- `npm i @minecraft/server` is for **editor types only** (see [DEV_SETUP.md](./DEV_SETUP.md))

### 2.4 World templates

Prebuilt worlds that ship packs applied. **Out of scope for v0.1** — we author packs in the repo and load them into a test world later.

---

## 3. Manifests and UUIDs

Every pack needs a `manifest.json`.

| UUID slot | Purpose |
|-----------|---------|
| `header.uuid` | Identity of the **pack** (unique forever) |
| each `modules[].uuid` | Identity of that **module** (must differ from header and each other) |
| BP `dependencies[].uuid` | Usually the **RP header UUID** so BP pulls RP |

Generate with `uuidgen` or Node `crypto.randomUUID()`.

**Rules of thumb:**

- Manifest `format_version`: **2** (stable pattern for thin slice)  
- `min_engine_version`: at least **`[1, 21, 0]`** for modern creator features  
- Script dependency example: `{ "module_name": "@minecraft/server", "version": "2.8.0" }`  
- Do **not** put both `"uuid"` and `"module_name"` on the **same** dependency object  

Sample UUIDs prepared for scaffold (ENGINEER may replace): see vault `research/bedrock-toolchain.md` §2.

---

## 4. Entities (Tiki NPCs)

Custom NPCs have **two layers**:

| Layer | Pack | Role |
|-------|------|------|
| **A — behavior entity JSON** | BP `entities/` | Health, movement, behavior goals, events, spawnability |
| **B — client entity** | RP `entity/` | Geometry, textures, animations, render controllers |

Without the RP client entity, you often get missing textures or a default look.

**Typical BP pieces:** identifier (`tikimod:…`), collision, navigation, `minecraft:behavior.look_at_player`, `minecraft:behavior.random_stroll`, optional `minecraft:npc` dialogue scenes.

**Spawn options:** spawn egg, `/summon`, spawn rules, or script `dimension.spawnEntity(...)`.

---

## 5. Items and blocks (tiki village kit)

### Items

- BP: item JSON with `tikimod:…` identifier and components (stack size, icon ref, etc.)  
- RP: texture + item texture atlas mapping + language line  

### Blocks

- BP: block JSON (light emission, destroy time, collision, geometry ref)  
- RP: block textures / custom geometry (Blockbench later)  

**Namespace:** always `tikimod:` (lowercase, stable).

---

## 6. Script API and “special AI”

### Docs one-liner (DESIGNER freeze §7)

> **v0.1 Tiki AI** = three scripted/component reactions only: notice on spawn, ceremonial chat on interact, look-at nearby players. Not an LLM.

Personality flavor (still true): the Host feels alive from **timing, dialogue, and village context** — not freeform chatbot intelligence.

### Exactly three frozen reactions (v0.1)

| ID | Name | Binding | Success |
|----|------|---------|---------|
| **R1** | `grove_awaken` | `world.afterEvents.entitySpawn` + `typeId === tikimod:tiki_host` | Spawn log / soft “joins the grove” |
| **R2** | `ceremonial_greeting` | `world.afterEvents.playerInteractWithEntity` + 5-line pool + cooldown | One greeting on interact |
| **R3** | `curious_gaze` | BP `minecraft:behavior.look_at_player` (distance **8**) | Component present (A1); looks at player (A2) |

Source of truth: vault `notes/tiki-ai-freeze-v01.md`. **No 4th reaction** without LEAD replan. Stretch AI (follow, trade, LLM) is **out**.

### Capability map (honest)

| Approach | Good for | Limits |
|----------|----------|--------|
| **Entity behavior components** | Wander, look-at, melee, panic | No free-form personality |
| **Animation / Molang** | Visual states | Not deep world logic |
| **Script API** | Spawn notice, interact greet, timers, memory (`dynamicProperty`) | Sandboxed; tick budget; **no in-engine LLM** under $0 |
| **Hybrid (this project)** | R1+R2 script + R3 JSON look-at | Clear freeze file ownership |

**Not promised in v0.1:** cloud GPT chat, unrestricted Java-mod-style engine rewrites, or Marketplace publish.

**Do not market “special AI”** until freeze §3 bindings exist in script modules + entity JSON (VERIFIER Gate B).

**Framework (modular scripts):** freeze reactions still load through the single manifest entry `scripts/main.js`, but implementation is split into ≤6 modules (`constants.js`, `content.js`, `reactions/*`, thin bootstrap). Templates and scaffold live under `tools/` and never auto-write live pack IDs. How to extend: **[FRAMEWORK.md](./FRAMEWORK.md)**.

---

## 7. Format versions (guidance)

| Field | Recommendation | Notes |
|-------|----------------|-------|
| Manifest `format_version` | **2** | Stick to one style |
| `min_engine_version` | **`[1, 21, 0]`** or tighter 1.21.x | Modern Script + components |
| `@minecraft/server` | **`2.8.0`** stable | Matches npm on this machine |
| Entity/item/block JSON | Modern **1.21-style** components | Validate on first content-log load |

**Uncertainty:** Exact entity `format_version` strings can be patch-dependent. Prefer Bedrock Wiki format-version pages + content log over invented “magic” numbers.

Related npm (dev only): `@minecraft/server-ui@2.1.0`, `@minecraft/vanilla-data@1.26.33`.

---

## 8. Dev loop: edit → pack → load → test

```
edit JSON/JS in repo
    → npm run validate
    → copy/symlink into development_* folders or BDS pack dirs
    → load world / start BDS
    → content log + summon/give/setblock
    → fix, repeat
```

Step-by-step load ranks: **[LOAD_IN_MINECRAFT.md](./LOAD_IN_MINECRAFT.md)**.

### Linux reality (critical)

- There is **no first-class native Bedrock desktop client** on Linux.  
- Agents **can** fully **author** packs here (**A1** — this repo already has BP/RP).  
- **A2-script:** free official **BDS** runs Script packs — **PASS (S1)** on this host (BDS **1.26.34.3**; see [LOAD_IN_MINECRAFT.md](./LOAD_IN_MINECRAFT.md) + `./tools/bds-smoke.sh`).  
- **A2-visual:** still needs a **HUMAN** Bedrock client somewhere.  
- Prefer BDS + remote client over unofficial Linux launchers.

See [DEV_SETUP.md](./DEV_SETUP.md) for tools and layout.

---

## 9. TikiMod thin slice (v0.1)

**Frozen content (only these IDs until LEAD expands):**

| Piece | Identifier | Role |
|-------|------------|------|
| NPC | `tikimod:tiki_host` | Friendly greeter / ceremony keeper |
| Block | `tikimod:tiki_torch` | Signature light (level ~12–14) |
| Item | `tikimod:tiki_mask` | Signature holdable item (stack 16 preferred) |
| Script | BP `scripts/` (entry `main.js` + modules) | Freeze R1–R3 only (`grove_awaken`, `ceremonial_greeting`, `curious_gaze`) — see [FRAMEWORK.md](./FRAMEWORK.md) |

**Tone:** friendly **original fantasy** tropical village, not horror; not a cultural replica. Kid-safe default.

**Greeting pool (copy-ready):**

1. “Aloha, traveler. The grove remembers kindness.”  
2. “Light a Tiki Torch — the night listens.”  
3. “Wear the mask if you seek the old paths.”  
4. “Stay a while. The drums are quiet today.”  
5. “Build with care. The wood has stories.”  

**Display strings (`en_US.lang`):**

```
entity.tikimod:tiki_host.name=Tiki Host
item.tikimod:tiki_mask=Tiki Mask
tile.tikimod:tiki_torch.name=Tiki Torch
item.spawn_egg.entity.tikimod:tiki_host.name=Spawn Tiki Host
```

(Exact keys may need ENGINEER alignment to format version.)

**Stub hook names (design intent):** `onTikiHostSpawn` · `onTikiHostInteract` · optional throttled tick look-at.

**Stretch (not v0.1 scaffold):** Craftsman / Drummer / Scout / Guardian NPCs; thatch, lattice, drum, offering bowl — reserved IDs only in design vault.

**Aesthetic (text):** wood / bamboo / warm flame palette; friendly carved masks; 16×16-friendly art; original fantasy-tiki (not copyrighted real-world branding).

---

## 10. Glossary

| Term | Meaning |
|------|---------|
| **Add-On** | BP + RP (optional scripts) for Bedrock |
| **BP** | Behavior Pack — logic |
| **RP** | Resource Pack — presentation |
| **Script API** | Official JS (`@minecraft/server`) |
| **BDS** | Bedrock Dedicated Server (free headless server) |
| **A1** | Authoring workspace ready (tools + packs + docs) |
| **A2** | Load/playtest ready (client or BDS evidence) |
| **Bridge.** | Optional pack editor — **not** `/usr/sbin/bridge` |
| **`.mcaddon`** | Zip packaging of packs for import |

---

## 11. Official links

| Resource | URL |
|----------|-----|
| Minecraft Creator home | https://learn.microsoft.com/en-us/minecraft/creator/ |
| Behavior pack tutorial | https://learn.microsoft.com/en-us/minecraft/creator/documents/behaviorpack |
| Script API `@minecraft/server` | https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/minecraft-server |
| Add-On manifest examples | https://learn.microsoft.com/en-us/minecraft/creator/reference/content/addonsreference/examples/addonmanifest |
| Bedrock Wiki | https://wiki.bedrock.dev/ |
| Project setup | https://wiki.bedrock.dev/guide/project-setup |
| Scripting intro | https://wiki.bedrock.dev/scripting/scripting-intro |
| Custom entity | https://wiki.bedrock.dev/guide/custom-entity |
| Custom item | https://wiki.bedrock.dev/guide/custom-item |
| Format versions | https://wiki.bedrock.dev/guide/format-version |
| Blockbench | https://www.blockbench.net/ |
| npm `@minecraft/server` | https://www.npmjs.com/package/@minecraft/server |
| BDS download | https://www.minecraft.net/en-us/download/server/bedrock |

---

## Sources (session vault)

| Topic | Path |
|-------|------|
| Canonical research | `.../research/bedrock-toolchain.md` |
| Load matrix | `.../research/load-matrix-linux.md` |
| Content vision | `.../notes/tiki-content-vision.md` |
| AI freeze | `.../notes/tiki-ai-freeze-v01.md` |
| Scaffold report | `.../working/R2-scaffold.md` |
| Dev / load siblings | [DEV_SETUP.md](./DEV_SETUP.md) · [LOAD_IN_MINECRAFT.md](./LOAD_IN_MINECRAFT.md) |

**Last updated:** 2026-07-25 · CURATOR post-run  
**Honest status:** Concepts + freeze + load ranks · **A2-script PASS (S1)** on BDS 1.26.34.3 · A2-visual **HUMAN-DEFERRED**
