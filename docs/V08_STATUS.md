# TikiMod v0.8 — Giant Tiki Boss

**For:** your son’s iron-golem-style village defender — **larger**.

| | |
|--|--|
| **ID** | `tikimod:tiki_boss` |
| **Name** | Giant Tiki Boss |
| **Size** | Collision ~1.7 × 3.6 (big) · custom `geometry.tiki_boss` |
| **HP** | 160 |
| **Damage** | 12 melee |
| **Role** | Patrols home · hunts monsters · **neutral to players** (fights back only if you attack first) · never trades · persistent |
| **Repair** | Jungle log (+30 HP) or jungle planks (+15 HP) |
| **Loot** | Idol, fruit, jungle logs, chance of mask |
| **Spawn** | Auto with **Grove Blueprint** villages · spawn egg · `/summon` |

## Iron golem parallels

| Iron golem | Giant Tiki Boss |
|------------|-----------------|
| Defends village | Defends grove plaza (home radius 32) |
| Hits monsters | Targets monster / zombie / illager / skeleton families |
| Friendly to players | Does not target players or `tiki` family |
| Iron repair | Jungle log / planks repair |
| Tall stone body | Tall carved wood boss mesh |

## Files

- `behavior_packs/tikimod_bp/entities/tiki_boss.json`
- `behavior_packs/tikimod_bp/loot_tables/entities/tiki_boss.json`
- `resource_packs/tikimod_rp/models/entity/tiki_boss.geo.json`
- `resource_packs/tikimod_rp/entity/tiki_boss.entity.json`
- `resource_packs/tikimod_rp/textures/entity/tiki_boss.png`

## Test

```
/summon tikimod:tiki_boss
/summon zombie ~ ~ ~5
/give @s jungle_log
# use log on damaged boss to repair
/give @s tikimod:grove_blueprint
# plant village → boss spawns at center
```

Freeze: **v0.8** · BDS S1 after pack sync.
