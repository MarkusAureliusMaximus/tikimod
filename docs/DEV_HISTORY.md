# TikiMod — Minecraft Bedrock Add-On

Friendly **Bedrock Add-On** (not a Java Forge/Fabric mod) for a fantasy **jungle grove village**: eight carved-wood NPCs greet travelers, share a small wander range, and trade via **role-specific** economy tables. Original carved-wood art direction — **not** a replica of any real-world culture.

**v0.8 (Giant Tiki Boss · village · AI):** → **[docs/V08_STATUS.md](./docs/V08_STATUS.md)** · **[docs/SON_QUEST.md](./docs/SON_QUEST.md)** · **[docs/LEARN_MODDING.md](./docs/LEARN_MODDING.md)**  
Prior: [V07](./docs/V07_STATUS.md) · [V06](./docs/V06_STATUS.md)

## What is an Add-On?

| Piece | Job |
|-------|-----|
| **Behavior Pack (BP)** | Game logic: entities, items, blocks, recipes, trade tables, **scripts** |
| **Resource Pack (RP)** | Looks: textures, models, language strings |
| **Script API** | JavaScript in the BP (`@minecraft/server`) for spawn/interact |

Details: [docs/HOW_BEDROCK_ADDONS_WORK.md](./docs/HOW_BEDROCK_ADDONS_WORK.md)

## Quick start (authoring on this machine)

```bash
cd "."
npm install          # if node_modules missing
npm run validate     # pack JSON, UUIDs, freeze markers, allow-listed IDs
```

More setup: [docs/DEV_SETUP.md](./docs/DEV_SETUP.md)

## Content (v0.6 — animations · attachables · epic tools)

| Kind | ID | Notes |
|------|-----|--------|
| NPC | `tikimod:tiki_host` | Greeter / baseline trader |
| NPC | `tikimod:tiki_chief` | Premium / rare exchanges · stays near home |
| NPC | `tikimod:tiki_warrior` | Tools goods · wider patrol |
| NPC | `tikimod:tiki_guard` | Armor goods · tight leash + monster alert |
| NPC | `tikimod:tiki_villager` | Everyday craft basics |
| NPC | `tikimod:tiki_gatherer` | Canopy fruit / forage · wide stroll |
| NPC | `tikimod:tiki_shaman` | Mask & idol loops · mystic ambient |
| NPC | `tikimod:tiki_scout` | Pathfinder · farthest trail range |
| Boss | `tikimod:tiki_boss` | **Giant Tiki Boss** — iron-golem-style village defender (huge) |
| Block | `tikimod:tiki_torch` | Grove light — custom geo + flame flipbook (not full-block) |
| Item | `tikimod:tiki_mask` | **Wearable helmet** + **3D attachable** |
| Item | `tikimod:grove_idol` | **Usable blessing** (regen) · trade medium |
| Item | `tikimod:canopy_fruit` | **Edible food** · common trade good |
| Item | `tikimod:grove_spear` | **Weapon** (6 dmg) + 3D attachable · warrior trade |
| Item | `tikimod:canopy_satchel` | **Chest armor** + 3D attachable · gatherer trade |
| Item | `tikimod:vine_whip` | **Weapon** (4 dmg) + 3D attachable · scout trade |

**Geometry:** body `geometry.tiki_body` (arms) · attachable meshes for mask/spear/satchel/whip · torch.  
**Animations:** idle + walk controller on all 8 NPCs.  
**Skins / icons / meshes:** regenerate with `tools/generate_*.py`.  
**AI:** role BP + script greetings/favor/dusk/ambient (freeze **v0.6**).  
**Learn:** step-by-step for kids/parents → **[docs/LEARN_MODDING.md](./docs/LEARN_MODDING.md)**.

**Crafts:** mask · idol · fruit · spear (flint+sticks) · satchel (leather+fruit) · whip (vines+sticks).

## Playtest triad (why v0.4 exists)

| Operator report | Disk fix (structural) |
|-----------------|------------------------|
| Torch was a solid block / no flame | Custom torch geo + `flipbook_textures` flame path |
| Host skin looked broken | 64×64 UV body geo + unique role skins |
| Trades felt the same | 8 role tables, each wired on its entity (not host-clone) |

**Soft residual (honest):** client visual beauty and “trade feel in UI” are still **HUMAN / in-client** residual unless re-tested this session. Warrior vs Guard share body geo — identity is texture, egg color, and trade theme.

## Load / playtest

This Linux host has **no** official Bedrock client for beauty click-through (**A2-visual = HUMAN residual**). Script load is **proven** on **BDS 1.26.34.3** with **synced 8-NPC** packs (ENGINEER R6 S1 **PASS**):

```text
[tikimod] main.js loaded — freeze v0.8: grove_awaken | ceremonial_greeting(role) | curious_gaze(BP) | dusk_return_lite+role_ai | favor_notice | idol_use | grove_village | tiki_boss | advanced_ai | 8npc+boss
```

```bash
npm run validate
./tools/bds-smoke.sh      # re-copy author packs → BDS development_* + smoke
./tools/pack-mcaddon.sh   # rebuild ./tikimod.mcaddon for human import
# Human: import tikimod.mcaddon in Bedrock (visuals + trade UI)
```

→ Full steps: **[docs/LOAD_IN_MINECRAFT.md](./docs/LOAD_IN_MINECRAFT.md)** · Phase 4 evidence: vault `notes/r6-engineer-phase4.md`

**Note:** Project root packs are source of truth. After R6 smoke, BDS `development_*` matches 8 NPCs. Automated S2 summon may still log `Unable to summon object` (soft residual).

## Project layout

```
behavior_packs/tikimod_bp/   # 8 entities, 8 trade tables, scripts (v0.5 role AI)
resource_packs/tikimod_rp/   # 8 client entities, full skins, torch, en_US.lang
tikimod.mcaddon              # import package (rebuild via pack-mcaddon.sh)
docs/                        # DEV_SETUP, HOW, LOAD, FRAMEWORK, V05_STATUS
PLAN.md · ACCEPTANCE.md
tools/validate-packs.py · tools/generate_skins.py
tools/pack-mcaddon.sh · tools/bds-smoke.sh
```

**Framework:** modular scripts + templates + scaffold — **[docs/FRAMEWORK.md](./docs/FRAMEWORK.md)**.

## Status honesty (do not overclaim)

| Bar | Meaning | Status |
|-----|---------|--------|
| **A1** | Author packs + `npm run validate` | **PASS** · freeze **v0.5** · `@minecraft/server@2.8.0` |
| **G1** | Torch/UV playtest fixes | **PASS** (formal · v0.4) |
| **G2** | 8 NPCs · unique skins · lang | **PASS** · skins upgraded full UV in v0.5 |
| **G3** | ≥4 distinct role trade tables | **PASS** (8/8 unique hashes on disk) |
| **v0.5 skins/AI/items** | Full skins · role AI · working items | **PASS** on disk · see [V05_STATUS](./docs/V05_STATUS.md) |
| **A2-script / S1** | BDS pack load after sync | Re-run `./tools/bds-smoke.sh` after v0.5 |
| **mcaddon rebuild** | Fresh import package | Rebuild via `./tools/pack-mcaddon.sh` |
| **A2-visual** | Client beauty / trade UI click-through | **HUMAN residual** |
| **S2 summon** | Automated BDS `summon` harness | **Soft residual** (may persist) |

Plan & acceptance: [PLAN.md](./PLAN.md) · [ACCEPTANCE.md](./ACCEPTANCE.md) · freeze pointer [FREEZE_LOCKED.md](./FREEZE_LOCKED.md)

## Docs map

| Doc | Read when |
|-----|-----------|
| [docs/V05_STATUS.md](./docs/V05_STATUS.md) | **v0.5 honesty** (full skins, role AI, working items) |
| [docs/V04_STATUS.md](./docs/V04_STATUS.md) | v0.4 snapshot (8 NPCs, gates) |
| [docs/V03_STATUS.md](./docs/V03_STATUS.md) | Prior v0.3 snapshot (single host) |
| [docs/V02_STATUS.md](./docs/V02_STATUS.md) | Prior v0.2 snapshot |
| [docs/FRAMEWORK.md](./docs/FRAMEWORK.md) | Extend modules, templates, scaffold |
| [docs/DEV_SETUP.md](./docs/DEV_SETUP.md) | Install tools, npm, authoring |
| [docs/HOW_BEDROCK_ADDONS_WORK.md](./docs/HOW_BEDROCK_ADDONS_WORK.md) | Learn BP/RP/Script |
| [docs/LOAD_IN_MINECRAFT.md](./docs/LOAD_IN_MINECRAFT.md) | BDS / client load paths |
