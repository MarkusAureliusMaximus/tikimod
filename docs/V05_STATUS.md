# TikiMod v0.5 status

**Tone:** original **jungle grove village NPC** fantasy — carved living wood, canopy hospitality. **Not** a real-world culture replica.

**Session:** continue-from-v0.4 · freeze **v0.5**  
Prior: [V04_STATUS.md](./V04_STATUS.md)

**Honesty (one line):** v0.5 lands **full UV skins** (head/body/arms/legs), **role-specific BP + script AI**, and **working items** (edible fruit, wearable mask, usable idol). `npm run validate` **PASS**. Client beauty still **HUMAN residual**.

---

## What v0.5 adds

| Area | v0.4 | v0.5 |
|------|------|------|
| Body geo | Head + torso + legs | **+ arms**, taller body, head overlay |
| Skins | Flat color UV stubs (~0.5–0.9 KB) | **Full wood-grain skins** with carved faces + role kit (~2.5 KB each) |
| BP AI | look + stroll + trade only | **panic, avoid monsters, home leash, look-at tiki, role stats** |
| Script AI | shared greet + dusk + favor | **role greetings, favor tiers 0–3, day ambient, guard alert, idol use** |
| Items | icons + trade only | **fruit food, mask helmet, idol regen blessing + recipes** |

---

## Eight NPC roster (unchanged IDs)

| Role | HP | Speed | Stroll | AI accent |
|------|-----|-------|--------|-----------|
| Host | 20 | 0.18 | 10 | Welcome beads skin; baseline market |
| Chief | 24 | 0.14 | 4 | Gold sash; stays near home |
| Warrior | 28 | 0.22 | 12 | Chest plate marks; wider patrol |
| Guard | 30 | 0.15 | 3 | Stone plate; tight leash + monster alert |
| Villager | 20 | 0.17 | 8 | Craft apron; craft goods |
| Gatherer | 20 | 0.19 | 14 | Leaf/basket; wide forage stroll |
| Shaman | 22 | 0.14 | 6 | Purple mystic; ambient incense lines |
| Scout | 20 | 0.26 | 18 | Bandolier; farthest trail range |

**Shared BP AI:** `panic` when hurt · `avoid_mob_type` (monster/zombie/illager) · `home` restriction · `move_towards_home_restriction` · `look_at_player` · `look_at_entity` (family `tiki`) · native trade.

**No combat attack** components (still banned by validate).

---

## Items (working)

| ID | Behavior |
|----|----------|
| `tikimod:canopy_fruit` | **Food** — nutrition 4, eat animation; craft: apple + glow berries + vine → 2 |
| `tikimod:tiki_mask` | **Wearable helmet** — protection 2, durability 165, enchantable head; craft: jungle planks + vine |
| `tikimod:grove_idol` | **Usable** — cooldown 25s, complete-use → regeneration 5s + particles; craft: gold nugget + jungle logs |

Icons regenerated as crisp 16×16 pixel art under `textures/items/`.

---

## Scripts (freeze v0.5)

Still **8 modules** (budget held).

```text
[tikimod] main.js loaded — freeze v0.5: grove_awaken | ceremonial_greeting(role) | curious_gaze(BP) | dusk_return_lite+role_ai | favor_notice(tiers) | idol_use | trade(native) | 8npc
```

| Behavior | Where |
|----------|--------|
| Role greetings | `ROLE_GREETINGS` in `constants.js` → `ceremonial_greeting.js` |
| Favor tiers 0–3 | `favor_notice.js` (fruit / idol / mask gifts) |
| Night home tug | `dusk_return_lite.js` |
| Day ambient + guard alert | same poll (`role_ai_pulse`) |
| Idol blessing | `main.js` `itemCompleteUse` / `itemUse` fallback |

---

## Geometry & skins

| Asset | Notes |
|-------|--------|
| `geometry.tiki_body` | 64×64 · head, overlay head, body 8×12×4, arms 3×12×3, legs 3×6×3 |
| Generator | `tools/generate_skins.py` (re-runnable) |
| Primary skins | 8 unique + host moss/ember |
| Preview | `working/previews/npc_skin_preview.png` |

---

## Proven on this machine

| Bar | Status |
|-----|--------|
| Author packs | **On disk** |
| `npm run validate` | **PASS** (v0.5 markers + role AI + working items) |
| BDS S1 / client beauty | Re-run smoke / human client after pack sync |

```bash
npm run validate
./tools/bds-smoke.sh
./tools/pack-mcaddon.sh
```

---

## Soft residuals

1. **Client beauty** — skins are UV-correct pixel art, not Marketplace photogrammetry.
2. **Mask on-head model** — wearable slot works; no custom attachable mesh yet (icon/protection still apply).
3. **Idol** — uses food-channel complete-use so the blessing can fire; converts back to idol (non-consumable blessing).
4. **S2 summon** — prior BDS soft residual may remain.
