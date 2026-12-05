# V1.8.1 / pack 1.3.3 — Rites + boss walk fix

## Boss walk / skin fix

**Problem:** Boss reused small-NPC walk anims (no leg swing) and side-sleep tipped the giant over. Home roam was too wide.

**Fix:**
- Dedicated `animation.tiki_boss.*` + `controller.animation.tiki_boss.move` (idle / walk with legs / attack / rest)
- New 64×64 wood-idol skin + slightly tighter geometry pivots
- Slower movement, tighter home (18), less random stroll
- Night uses **rest** pose (act 4), not flop-sleep
- Town tiers trigger `tikimod:boss_tier_0..3` (scale + HP + damage)

## Features shipped

| # | Feature | How to see it |
|---|---------|----------------|
| 1 | **Moon ceremony** | Deep night (time ~16000–20000), stand near plaza — drums, regen, host/shaman wave |
| 2 | **Fruit festival** | Day host when store food+wood high — festival chat, fruit at stalls, torch ring |
| 3 | **Spirit path markers** | Scout trails: moss post + fence + torch every few steps |
| 4 | **Mine shrine** | At mine mouth: idol + barrel — offer logs/fruit/idol (right-click) |
| 5 | **Boss tiers** | As town upgrades (mine depth + stock), boss grows |
| 7 | **Mask rite** | Wear `tiki_mask` near plaza or grotto — night vision + absorption + “spirit sight” particles on monsters |
| 8 | **Vine bridges** | Builders place elevated plank + fence + vine segments outside walls |
| 9 | **Relic digs** | Rare mine loot: grove idol, tiki wood, emerald, gold nuggets |
| 11 | **Guest board** | Request board barrel — gift wood/ore/food, favor message + chance of fruit return |
| 14 | **Grotto shrine** | Capital NW water spirit spring with idol + sea pickles |
| 15 | **Profession attachables** | Item bindings on spear / satchel / mask / whip for held/worn render |

## Player tips

- Plant a **new** capital for grotto + mine shrine layout.
- Offer at **mine barrel** (near blast furnace) or **store request board barrel**.
- Wear mask at night near plaza for the rite.
- Existing bosses need a re-summon or new town for fresh tier/skin assets in some clients (resource pack reload).
