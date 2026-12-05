# TikiMod v0.2 expansion status

> **Superseded for current gates:** live expansion honesty is **[V03_STATUS.md](./V03_STATUS.md)** (session `session-20260730-214849`). This file remains as the v0.2 snapshot.

**Tone:** original **jungle forest village NPC** fantasy — carved living wood, canopy hospitality. **Not** a real-world culture replica.

**Session:** `session-20260725-181755` · freeze SSOT in vault  
`planning/FREEZE_LOCKED.md` · project pointer: [`../FREEZE_LOCKED.md`](../FREEZE_LOCKED.md)

**Honesty (one line):** v0.2 files present on disk; client trade UI is **HUMAN-DEFERRED**; BDS S1 = pack/script load only, **not** trade completion.

---

## Gate honesty (do not overclaim)

| Gate | Status | Meaning |
|------|--------|---------|
| **G0** software + baseline validate | **PASS** | Node, BDS 1.26.34.3, thin-slice tools |
| **G1** skins + items + wire + validate | **PASS** | Independent VERIFIER cold check |
| **G2** AI v0.2 lite structural | **PASS** | Welcome greet, look 10, stroll 8, home_set lite, empty-hand interact gate (VERIFIER R4) |
| **G3** trade structural | **PASS** | Native economy table + 5 offers + mask craft on disk (VERIFIER R4) |
| **G3 client trade UI** | **HUMAN-DEFERRED** | No Bedrock client on this Linux host |
| **G4** BDS S1 load | **PASS** | VERIFIER independent S1; load line only — **not** trade completion |
| **G5** / ACCEPTANCE final | **Open** | Docs stamp (this) → CRITIC residual → VERIFIER formal G5 |

**Skins:** wire-complete **16×16 distinct-palette placeholders** (moss / ember) — not final marketplace art.  
**AI:** village-host **behaviors**, not an LLM. No POI / beds / job sites / full dusk pathfind (v0.3 aspirational).  
**Trade:** components + JSON on disk modeled on wandering trader; UI interact **not** smoke-proven here (S1 ≠ trade completion).

---

## Content IDs (locked five)

| Kind | ID | Role |
|------|-----|------|
| NPC | `tikimod:tiki_host` | Jungle-village host (greeter / trader / wanderer) |
| Block | `tikimod:tiki_torch` | Village light |
| Item | `tikimod:tiki_mask` | Ritual face-wood; craft + trade |
| Item | `tikimod:grove_idol` | Favor token / trade medium |
| Item | `tikimod:canopy_fruit` | Common trade good / snack |

**Misc (script only — not content roster):** `tikimod:greeted` · `tikimod:traded` · `tikimod:home_set`

---

## Skins (same entity — not new NPC IDs)

| variant | Texture |
|---------|---------|
| 0 base | `textures/entity/tiki_host` |
| 1 moss | `textures/entity/tiki_host_moss` |
| 2 ember | `textures/entity/tiki_host_ember` |

RP render: `Array.skins[query.variant]`. BP groups: `skin_base` / `skin_moss` / `skin_ember`.  
**Honesty:** moss/ember are **placeholder palettes** (wire-complete); not final client art.

---

## AI v0.2 (lite — structural PASS)

| Behavior | Implementation |
|----------|----------------|
| Grove awaken + home lite | `grove_awaken.js` sets `home_set` on spawn |
| Ceremonial greeting | Welcome pool (no “Aloha”); **empty-hand only** + cooldown |
| Curious gaze | BP `look_at_player` · look_distance **10** |
| Wander | `random_stroll` · xz **8** |
| Trade invite | **Native** open only — no script form on trade path |

Scripts remain **≤6** modules under `behavior_packs/tikimod_bp/scripts/`.

---

## Trading + mask discovery (structural PASS; UI deferred)

| Asset | Path |
|-------|------|
| Economy table (5 offers) | `behavior_packs/tikimod_bp/trading/economy_trades/tiki_host_trades.json` |
| Components | host `economy_trade_table` + `trade_with_player` + `look_at_trading_player` |
| Mask craft (live disk) | `behavior_packs/tikimod_bp/recipes/tiki_mask.json` |

**Offers (summary):** emerald/jungle_log → fruit · mask ↔ idol prestige · idol → fruit (offer5 fallback; no custom-block sell first).

**Mask recipe (live disk SSOT):** shaped  
`LLL` / `LVL` / `LLL` with **L** = `minecraft:jungle_planks`, **V** = `minecraft:vine` → 1× `tikimod:tiki_mask`.  
(Not the historical DESIGNER 5-plank sketch — disk wins.)

---

## Proven on this machine

| Bar | Status |
|-----|--------|
| `npm run validate` | **PASS** (5 content IDs + misc) |
| BDS **1.26.34.3** S1 | **PASS** — pack/script load line in `tools/bds/smoke-with-packs.log` (**not** trade completion) |
| A2-visual (client models/UI) | **HUMAN-DEFERRED** |
| Summon in automated smoke | residual `Unable to summon object` (non-blocking for S1 load; harness/headless) |

```bash
npm run validate
./tools/bds-smoke.sh
```

Pins: `@minecraft/server@2.8.0` · framework conventions in [FRAMEWORK.md](./FRAMEWORK.md).

**Evidence:** VERIFIER `notes/r4-g2g3g4-verify.md` (session vault) sealed G2 structural · G3 structural · G4 S1.
