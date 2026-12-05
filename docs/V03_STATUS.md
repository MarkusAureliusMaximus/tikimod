# TikiMod v0.3 expansion status

**Tone:** original **jungle forest village NPC** fantasy — carved living wood, canopy hospitality. **Not** a real-world culture replica.

**Session:** `session-20260730-214849` · freeze ADOPT in vault  
`planning/V03_FREEZE.md` · `planning/V03_ADOPT.md` · prior v0.2: [V02_STATUS.md](./V02_STATUS.md)

**Honesty (one line):** v0.3 product deltas on disk (Imagine textures, executable AI M1, 10-offer full-pool trade); **ON-AGENT** play = BDS S1 + `tikimod.mcaddon`; client visual/trade UI = **HUMAN-DEFERRED**; S1 ≠ trade completion.

---

## Gate honesty (do not overclaim)

| Gate | Status | Evidence / meaning |
|------|--------|--------------------|
| **G0** toolchain + baseline validate | **PASS** | Node, BDS 1.26.34.3, `npm run validate` |
| **G1** assets structural | **PASS** | VERIFIER R3 · 7×16×16 RP textures ≠ v0.2 placeholders · = art-v03 stage |
| **G2** AI structural (executable) | **PASS** | VERIFIER R3 · `dusk_return_lite` + `favor_notice` real branches · 8 modules · FREEZE v0.3 |
| **G3** trade structural | **PASS** | VERIFIER R3 · **10** rows · `num_to_select: -1` · mask recipe · client UI **HUMAN-DEFERRED** |
| **G3 client trade UI** | **HUMAN-DEFERRED** | No Bedrock client on this Linux host |
| **G4** BDS S1 load | **PASS** (ENGINEER R3 evidence) | Load line v0.3 + M1 in `tools/bds/smoke-with-packs.log` · independent G4 re-check = VERIFIER R4 |
| **G5** / ACCEPTANCE formal | **Open** | Docs stamp (this) → CRITIC post-stamp residual → VERIFIER full-goal |

**Skins:** Imagine-upgraded **16×16** entity/item/block textures (base / moss / ember) — not marketplace polish; client beauty **HUMAN-DEFERRED**.  
**AI:** Grove Host **behaviors** (not an LLM): greet pool + empty-hand gate · look 12 · stroll xz 10 · `dusk_return_lite` · `favor_notice`.  
**Trade:** native economy table only; full offer pool on disk; UI interact **not** client-proven here.

---

## Content IDs (locked five — same as v0.2)

| Kind | ID | Role |
|------|-----|------|
| NPC | `tikimod:tiki_host` | Jungle-village host (greeter / trader / wanderer) |
| Block | `tikimod:tiki_torch` | Village light |
| Item | `tikimod:tiki_mask` | Ritual face-wood; craft + trade |
| Item | `tikimod:grove_idol` | Favor token / trade medium |
| Item | `tikimod:canopy_fruit` | Common trade good / snack |

**Misc (script only):** `tikimod:greeted` · `tikimod:traded` · `tikimod:home_set` · favor/home_pos dynamic props as landed

---

## Skins (same entity — not new NPC IDs)

| variant | Texture (RP) |
|---------|----------------|
| 0 base | `textures/entity/tiki_host` |
| 1 moss | `textures/entity/tiki_host_moss` |
| 2 ember | `textures/entity/tiki_host_ember` |

**Honesty:** v0.3 textures are **Imagine-landed** 16×16 RGBA (bytes larger than v0.2 placeholders); residual backup under session `working/v02-texture-backup/`. Not client-beauty verified.

---

## AI v0.3 (structural PASS — not LLM)

| Behavior | Implementation |
|----------|----------------|
| Grove awaken + home lite | `grove_awaken.js` |
| Ceremonial greeting | Welcome pool (6–7 lines) · **empty-hand only** + cooldown |
| Curious gaze | BP `look_at_player` · look_distance **12** |
| Wander | `random_stroll` · xz **10** |
| Dusk return lite | `dusk_return_lite.js` — night home tug (`runTimeout` poll) |
| Favor notice | `favor_notice.js` — gift-ack for fruit/idol held |
| Trade invite | **Native** `trade_with_player` only — no script form on trade path |

Scripts: **8** modules under `behavior_packs/tikimod_bp/scripts/` (`FREEZE_VERSION = "v0.3"`).

---

## Trading + mask discovery (structural PASS; UI deferred)

| Asset | Path |
|-------|------|
| Economy table (**10** offers · full pool) | `behavior_packs/tikimod_bp/trading/economy_trades/tiki_host_trades.json` |
| `num_to_select` | **-1** (show full pool; not random 5 of 10) |
| Components | host `economy_trade_table` + `trade_with_player` + `look_at_trading_player` |
| Mask craft | `behavior_packs/tikimod_bp/recipes/tiki_mask.json` |

**Mask recipe (live disk):** shaped `LLL`/`LVL`/`LLL` · **L** = `minecraft:jungle_planks` · **V** = `minecraft:vine` → 1× `tikimod:tiki_mask`.

---

## Proven on this machine (ON-AGENT)

| Bar | Status |
|-----|--------|
| `npm run validate` | **PASS** (VERIFIER R3 · 8 modules · 5 content IDs) |
| BDS **1.26.34.3** S1 | **PASS** (ENGINEER R3) — load line in `tools/bds/smoke-with-packs.log` |
| Import package | `tikimod.mcaddon` at project root (~50 483 B · md5 `3312abd3…`) |
| A2-visual / trade UI | **HUMAN-DEFERRED** |
| Summon in automated smoke | residual `Unable to summon object` (non-blocking for S1) |

**Expected S1 load line:**

```text
[tikimod] main.js loaded — freeze v0.3: grove_awaken | ceremonial_greeting(gated) | curious_gaze(BP) | dusk_return_lite | favor_notice | trade(native)
```

```bash
npm run validate
./tools/bds-smoke.sh
./tools/pack-mcaddon.sh
# Human client: import tikimod.mcaddon for visuals/trade UI (not proven on this host)
```

Pins: `@minecraft/server@2.8.0` · framework: [FRAMEWORK.md](./FRAMEWORK.md) · load: [LOAD_IN_MINECRAFT.md](./LOAD_IN_MINECRAFT.md).

**Session evidence (vault):**  
`notes/r3-g1g2g3-verify.md` · `notes/r3-engineer-s1.md` · `notes/r3-critic-residual.md` · `notes/r4-curator-docs-stamp.md`
