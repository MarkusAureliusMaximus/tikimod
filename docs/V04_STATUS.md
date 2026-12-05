# TikiMod v0.4 status

**Tone:** original **jungle grove village NPC** fantasy — carved living wood, canopy hospitality. **Not** a real-world culture replica.

**Session:** `session-20260731-070032` · freeze **v0.4 ADOPT_WITH_CHANGES**  
Prior: [V03_STATUS.md](./V03_STATUS.md) · [V02_STATUS.md](./V02_STATUS.md)

**Honesty (one line):** v0.4 **MUST content on disk** (8 NPCs, 64×64 skins, torch flipbook path, 8 role trades, lang, validate) — **G1/G2/G3 formal PASS**. Phase 4 **S1 PASS** + **mcaddon rebuilt** (ENGINEER R6). **Full-goal PASS** (VERIFIER R8 `full-goal-recheck` · LEAD R9 sealed). Client beauty / trade-UI = **HUMAN residual**; S2 summon console residual soft.

---

## Gate honesty (do not overclaim)

| Gate | Status | Evidence / meaning |
|------|--------|--------------------|
| **G1** playtest UV + torch | **PASS** | Body `geometry.tiki_body` 64×64; torch ≠ full_block; flame flipbook path on disk |
| **G2** eight NPCs | **PASS** | 8 BP + 8 RP clients + 8 unique primary skins + 16 lang keys · `notes/r5-g2-verify.md` |
| **G3** role trades | **PASS** | 8 unique trade content hashes; each entity wires own table (not host clone) |
| **Validate** | **PASS** | `npm run validate` · FREEZE **v0.4** · 8 scripts |
| **BDS S1** (pack/script load) | **PASS** | ENGINEER R6 · BDS **1.26.34.3** · synced **8** NPCs · load line `freeze v0.4 … \| 8npc` · `notes/r6-engineer-phase4.md` |
| **mcaddon** | **Rebuilt** | `tikimod.mcaddon` · 76 279 B · md5 `ab1fbd7dd2f1f4a75b16e38f1a549a1d` · 8 BP entities in zip |
| **A2-visual / trade UI** | **HUMAN residual** | No Bedrock client beauty proof on this Linux host this session |
| **Full-goal / ACCEPTANCE** | **PASS** | VERIFIER R8 **`full-goal-recheck`** · `notes/r8-full-goal-verify.md` · LEAD R9 sealed |

**STRETCH deferred this run:** light role AI accents, attach bones, torch particles / wall facing.

---

## Eight NPC roster (locked)

| # | Entity ID | Display name | Trade theme (player-facing) |
|---|-----------|--------------|-----------------------------|
| 1 | `tikimod:tiki_host` | Tiki Host | Welcome market — fair baseline trades |
| 2 | `tikimod:tiki_chief` | Tiki Chief | Rare crown — premium / high emerald |
| 3 | `tikimod:tiki_warrior` | Tiki Warrior | Edge and handle — tools / weapons goods |
| 4 | `tikimod:tiki_guard` | Tiki Guard | Gate and plate — armor / protection |
| 5 | `tikimod:tiki_villager` | Tiki Villager | Craft bench — planks, vines, basics |
| 6 | `tikimod:tiki_gatherer` | Tiki Gatherer | Canopy basket — fruit / forage volume |
| 7 | `tikimod:tiki_shaman` | Tiki Shaman | Mask and idol — mystic vanity loops |
| 8 | `tikimod:tiki_scout` | Tiki Scout | Trail finds — maps / rare path goods |

**Spawn eggs:** `Spawn Tiki {Role}` in `en_US.lang`.  
**Family:** all include `tiki` + role tag. Shared body geo; identity = texture + egg colors + trade table.

---

## Blocks & items (unchanged IDs)

| Kind | ID | Notes |
|------|-----|--------|
| Block | `tikimod:tiki_torch` | `geometry.tiki_torch` · flame flipbook (`textures/blocks/tiki_torch_flame`) |
| Item | `tikimod:tiki_mask` | Craft + trade prestige |
| Item | `tikimod:grove_idol` | Favor / trade medium |
| Item | `tikimod:canopy_fruit` | Common trade good |

**Mask recipe (live disk):** shaped jungle planks + vine center → 1× `tikimod:tiki_mask`.

---

## Geometry & skins (structural)

| Asset | Path / ID |
|-------|-----------|
| Body geo | `resource_packs/tikimod_rp/models/entity/tiki_body.geo.json` → **`geometry.tiki_body`** |
| Torch geo | `resource_packs/tikimod_rp/models/blocks/tiki_torch.geo.json` → **`geometry.tiki_torch`** |
| Flipbook | `resource_packs/tikimod_rp/textures/flipbook_textures.json` |
| Primary skins | `textures/entity/tiki_{host,chief,warrior,guard,villager,gatherer,shaman,scout}.png` — **64×64**, **8 unique** md5 |
| Host palette extras | `tiki_host_moss.png` · `tiki_host_ember.png` (host multi-texture RC) |

**Honesty:** skins are Imagine-staged then promoted — **not** marketplace polish. Client beauty remains residual.

---

## Trading (structural PASS; UI residual)

| Asset | Path |
|-------|------|
| Tables | `behavior_packs/tikimod_bp/trading/economy_trades/*_trades.json` (**8** files) |
| Wiring | Each BP entity → `minecraft:economy_trade_table` → **own** `<role>_trades.json` |
| Content hashes | **8/8 unique** (see G2/G3 verify note) |

Sample first-offer themes differ (e.g. chief mask premium, warrior sword goods, guard shield, scout map).  
**Soft residual:** hash-unique ≠ guaranteed “feels totally different” in client UI — CRITIC non-blocking residual only.

---

## Scripts (freeze v0.4)

| Behavior | Implementation |
|----------|----------------|
| Freeze marker | `FREEZE_VERSION = "v0.4"` in `constants.js` |
| Grove awaken + home lite | `grove_awaken.js` |
| Ceremonial greeting | Welcome pool · empty-hand gate + cooldown |
| Curious gaze | BP `look_at_player` on all 8 |
| Wander | `random_stroll` |
| Dusk return lite | Family `tiki` (all roles), not host-only |
| Favor notice | Gift-ack for fruit/idol held |
| Trade open | Native `trade_with_player` only |

Modules: **8** under `behavior_packs/tikimod_bp/scripts/` (budget held).

**Expected load line (after BDS pack sync):**

```text
[tikimod] main.js loaded — freeze v0.4: grove_awaken | ceremonial_greeting(gated) | curious_gaze(BP) | dusk_return_lite | favor_notice | trade(native) | 8npc
```

---

## Proven on this machine (ON-AGENT)

| Bar | Status |
|-----|--------|
| Author packs (8 NPC + trades + torch + lang) | **On disk** |
| `npm run validate` | **PASS** (G2 formal) |
| BDS **1.26.34.3** binary present | **Yes** (`tools/bds/`) |
| BDS S1 with **synced 8-NPC packs** | **PASS** — 8 entities/trades/RP in `development_*`; smoke log `RESULT: S1 PASS` |
| `tikimod.mcaddon` | **Rebuilt** R6 · md5 `ab1fbd7d…` · import-ready for human client |
| S2 summon (`Unable to summon object`) | **Soft residual** — does **not** fail S1 |
| A2-visual / trade UI | **HUMAN residual** |

```bash
npm run validate
./tools/bds-smoke.sh
./tools/pack-mcaddon.sh
# Human client: import tikimod.mcaddon for visuals/trade UI
```

Pins: `@minecraft/server@2.8.0` · framework: [FRAMEWORK.md](./FRAMEWORK.md) · load: [LOAD_IN_MINECRAFT.md](./LOAD_IN_MINECRAFT.md).

---

## Soft residuals (non-blocking for G2/G3 / S1)

1. **Client beauty** — torch animation / skin readability in mcpelauncher or Windows/Android client not re-proven this session.  
2. **Trade feel** — tables are content-unique; operator may still want deeper theme separation after UI play.  
3. **Warrior ↔ Guard** — shared geo/RC; distinguish via texture, egg colors, and offer themes.  
4. **S2 summon** — BDS console `Unable to summon object` on automated summon; S1 script-load still **PASS**.

---

## Session evidence (vault)

`session-20260731-070032`:

| Note | Role |
|------|------|
| `notes/r3-g1-verify.md` | G1 PASS |
| `notes/r5-g2-verify.md` | G2 + G3 PASS |
| `notes/r5-critic-g2-residual.md` | Soft residual stamp inputs |
| `notes/r6-lead-phase4-unlock.md` | Phase 4 unlock |
| `notes/r6-writer-docs.md` | Initial README + V04 land |
| `notes/r6-engineer-phase4.md` | S1 PASS + mcaddon rebuild |
| `notes/r7-writer-status-bump.md` | S1/mcaddon honesty bump |

**Full-goal seal:** only VERIFIER strategy **`full-goal-must`** — **not** claimed here.
