# TikiMod v1.0 — Full town expansion

## What’s new (from your live test feedback)

| Request | Delivery |
|---------|----------|
| Boss in fire | Boss pad **north of plaza**; campfire **south** — never same cell |
| Bigger grove | **Capital ~41×41** with **log walls**, gates, corner towers |
| Castle area | **Keep/castle** with floors, door, throne dais, chests, beds |
| Random world villages | **Exploration outposts** (~25×25) while traveling (Overworld) |
| Bigger boss | Collision **3.5 × 7.2** (~**2.5× iron golem**) + giant mesh |
| Unique skins | Second pass: face **styles** (wide/narrow/mask/triple) + body marks (crown, slash, plate, leaf, rune, pick…) |
| Idle NPCs | Job pulse: **gatherer → gather chest**, **miner → mine chest**, night **sleep teleport** to beds, others stroll town |
| Miner role | New **`tikimod:tiki_miner`** + trades |

## How to use (while game is running)

**Full restart recommended** after pack sync so scripts/skins reload.

### Plant capital (blueprint)
```
/give @s tikimod:grove_blueprint
```
Right-click ground → **walled capital** + full roster (including miner + giant boss on pad).

### Watch jobs
- West of plaza: **gather chest** (gatherer deposits fruit/logs)  
- East of plaza: **mine chest** (miner deposits cobble/coal/ore)  
- Night: NPCs hop near beds  

### World exploration
Walk far from existing towns (~220+ blocks). Chance to discover an **Outpost** with chat message.

### Boss size check
```
/summon tikimod:tiki_boss
```
Should tower over players (~7 blocks tall).

## Files of interest
- `scripts/reactions/grove_village.js` — capital + outpost builders  
- `scripts/reactions/jobs.js` — gather / mine / sleep  
- `scripts/reactions/worldgen_villages.js` — exploration spawns  
- `entities/tiki_miner.json` · `entities/tiki_boss.json`  

## Honesty
- “Sleep” is **scripted rest at beds** (not full vanilla bed sleep animation for custom mobs).  
- Miner/gatherer use **teleport job cycles** + chest deposits (reliable on Bedrock script API).  
- True structure-file worldgen can come later; exploration script is what works in-addon.  
- Walmart-photo skin pass: drop references anytime for image-edit chain.
