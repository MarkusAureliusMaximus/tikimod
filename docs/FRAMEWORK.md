# TikiMod Framework (Bedrock)

**Status:** Framework **start** (modular scripts + content tools + this doc).  
**Not:** finished village content, Marketplace product, LLM AI, or Java Forge/Fabric.

**Pins:** `@minecraft/server@2.9.0` · MC **1.26.40+** · pack **1.4.4**

---

## 1. Purpose & non-goals

| Is | Is not |
|----|--------|
| Reusable layout for TikiMod BP/RP + Script | A complete game content pack |
| Conventions + templates + scaffold under `tools/` | Auto-promote of new IDs into live packs |
| Thin-slice proof (Host / Torch / Mask + 3 reactions) | 4th reaction / new live content this freeze |

DoD for this start: **F1** modular scripts · **F2** templates · **F3** scaffold · **F4** this doc · **F5** validate + BDS S1 + VERIFIER formal PASS.

---

## 2. Pins & frozen thin slice

| Pin | Value |
|-----|--------|
| Script API | `@minecraft/server@2.9.0` (manifest dep + npm **types only**) |
| Content IDs | `tikimod:tiki_host` · `tikimod:tiki_torch` · `tikimod:tiki_mask` |
| Reactions | `grove_awaken` · `ceremonial_greeting` · `curious_gaze` (BP look-at) |
| BDS smoke | **1.26.34.3** · S1 = script load line |
| Dynamic prop misc | `tikimod:greeted` (allowed by validate) |

---

## 3. Script runtime rules

1. **Entry-only** — manifest lists one entry: `scripts/main.js`. Other modules load via the import graph and must ship in the BP.
2. **Relative ESM + `.js`** — e.g. `import { X } from "./constants.js"`.
3. **No npm at runtime** — `node_modules` is IntelliSense only; game resolves `@minecraft/server` from the manifest.
4. **No Node** — no `fs`, `require`, CommonJS, or bare extensionless imports.
5. **Case-sensitive paths** — match Linux BDS.
6. **No bundler required** for v0.1.
7. **≤6 script files** under `scripts/` (validate enforces).

---

## 4. Architecture (shipped)

```
L0  constants.js              pure data (IDs, timings, greetings, REACTION_IDS)
L1  content.js                content registry (3 IDs)
L1  reactions/index.js        reaction registry; R3 binding: "bp"
L2  reactions/grove_awaken.js
L2  reactions/ceremonial_greeting.js
L3  main.js                   thin bootstrap: import + 2 afterEvents + load log
```

**Wire-up policy:** explicit `world.afterEvents` only in `main.js` (no event bus / plugin discovery).  
**R3 `curious_gaze`:** BP `minecraft:behavior.look_at_player` only — **no** `curious_gaze.js`.

**Exact load log (do not rewrite — S1 gate):**
```text
[tikimod] main.js loaded — freeze v0.1: grove_awaken | ceremonial_greeting | curious_gaze(BP)
```

---

## 5. Naming

| Kind | Rule | Example |
|------|------|---------|
| Content IDs | `tikimod:<snake_case>` | `tikimod:tiki_host` |
| Reaction ids / files | stem = reaction id | `grove_awaken.js` |
| Dynamic properties | `tikimod:<name>` | `tikimod:greeted` |
| Logs | `[tikimod]` prefix | console / BDS Scripting |

---

## 6. Extension points (future — not this freeze)

Documented recipes only; **do not** ship a 4th live ID or reaction without LEAD replan + validate allow-list update.

- **E1 — 4th reaction:** `reactions/<id>.js` → registry row → one subscribe in `main.js` → replan freeze markers.
- **E2 — new content ID:** scaffold under `tools/out/` → manual promote into packs → expand `ALLOWED_IDS` intentionally → optional script wire-up.

---

## 7. Templates (F2) & scaffold (F3)

| Path | Role |
|------|------|
| `tools/templates/*.stub` | Tokenized stubs (see file list below) |
| `tools/templates/README.md` | Token table + usage |
| `tools/scaffold-content.py` | CLI; **dry-run default**; `--apply` → `tools/out/` only |
| `tools/out/` | Demo materialization — **not** live packs |

**Stub files (on disk):** `entity.bp.json.stub` · `item.bp.json.stub` · `block.bp.json.stub` · `entity.rp.json.stub` · `content-row.js.stub` · `lang.line.stub`

**Tokens (shipped):** `{{NAMESPACE}}` `{{NAME}}` `{{ID}}` `{{KIND}}` `{{FORMAT_VERSION}}` `{{DISPLAY_NAME}}` `{{STACK_SIZE}}` `{{SCRIPTED}}` `{{BP_FOLDER}}` — details in [templates/README.md](../tools/templates/README.md).

```bash
python3 tools/scaffold-content.py --type item --name example_relic          # plan only
python3 tools/scaffold-content.py --type item --name example_relic --apply  # tools/out/
npm run validate   # live packs must stay thin-slice IDs only
```

Validate greps `tikimod:[a-z0-9_]+` under **BP only** (`behavior_packs/tikimod_bp/**/*.{json,js}`). Templates under `tools/` are outside that scan; **never** default-write into `behavior_packs/` / `resource_packs/`. Do **not** expand `ALLOWED_IDS` just to green a demo.

---

## 8. Gates

| Gate | Proves |
|------|--------|
| `npm run validate` | JSON/UUIDs, freeze markers over `scripts/**/*.js`, ≤6 modules, thin-slice IDs, no ban residue |
| `./tools/bds-smoke.sh` | **S1 multi-file load** + exact freeze boot line on BDS 1.26.34.3 |
| A2-visual | HUMAN client playtest (deferred on this Linux host) |

**S1 honesty:** boot-line PASS proves the script **module graph loads**. It does **not** by itself prove spawn/interact reaction playfeel (that is playtest residual, not a framework-start block).  
S2 `Unable to summon` may appear in smoke logs — residual, not a framework-start block.

---

## 9. Dev loop

```
edit scripts/*.js or pack JSON
  → npm run validate
  → ./tools/bds-smoke.sh    # expect S1 PASS + freeze load line
  → optional: tools/pack-mcaddon.sh / client for visuals
```

New content drafts: scaffold → review under `tools/out/` → promote only after replan.

---

## 10. Related docs

| Doc | Owns |
|-----|------|
| [README.md](../README.md) | Hub + status honesty |
| [DEV_SETUP.md](./DEV_SETUP.md) | Toolchain |
| [HOW_BEDROCK_ADDONS_WORK.md](./HOW_BEDROCK_ADDONS_WORK.md) | BP/RP/Script pedagogy |
| [LOAD_IN_MINECRAFT.md](./LOAD_IN_MINECRAFT.md) | BDS / client load |
| [PLAN.md](../PLAN.md) | Team DoD / phases |

---

## 11. Honesty fences

- Framework **start** ≠ finished Tiki village content.
- “Special AI” = freeze v0.1 three reactions only (not an LLM).
- Multi-file ESM **loads** on pinned BDS (S1 boot line proven).
- Do not claim formal complete without VERIFIER PASS on F1–F5.
