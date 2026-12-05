# V2.1 — Expanded capital + worldgen capitals / biome outposts

## Capital size

| | Old | New |
|--|-----|-----|
| Footprint | 41×41 | **55×55** |
| Wall height | 6 | 7 |
| Layout | Cramped civic ring | Spread housing + annexes |

**Dock pond** still always on the **west** with a script-made small pond (capital feature).

## NPC size migration

`listVillages()` upgrades stored records:

- `kind: capital` → `size = 55` if smaller  
- `kind: outpost` → `size = 33` if smaller  

Persists back to `tikimod:village_list`.

Jobs use `v.size` for:

- attach range to town  
- defense wall midpoints  
- expand ring outside walls  
- gatherer “outside forest” min radius  

So existing worlds pick up larger radii without re-placing the town shell (walls stay as built; **new** blueprint/worldgen capitals get the full 55 shell).

## How groves appear

### 1. Blueprint (player)
Grove Blueprint → full capital anytime (any biome).

### 2. Worldgen discovery (script, not vanilla chunk structures)

| Type | Biome | Spacing | Chance | Notes |
|------|-------|---------|--------|--------|
| **Capital** | Jungle / bamboo / mangrove | ≥ **520** from other groves | ~9% per check | Full capital + roster |
| **Outpost** | **Any** | ≥ **240** | ~20% | Biome material/spec table |

Checks ~every 30s while exploring (overworld). Toggle with host + stick (realm `worldgenOutposts`).

**Not** the same as vanilla villages (no jigsaw `.mcstructure` chunk gen). Same *feel* as discovering a village while traveling, implemented in Script API so it stays Bedrock/Xbox-safe.

### Outpost biome tables

| Biome tags | Flavor | Prefer spec |
|------------|--------|-------------|
| jungle, bamboo, mangrove | canopy | lumber |
| desert, badlands | dune | mine |
| taiga, snow, ice | frostwood | farm |
| savanna | acacia | farm |
| forest, dark forest | woodland | lumber |
| swamp | mire | farm |
| default / plains | meadow | farm |

Floor/path/wall accents follow the table where applied.

## Morning test tips

1. New blueprint capital → notice roomier 55 layout + west dock pond  
2. Explore **jungle** far from home → chance of capital discovery  
3. Explore plains/desert → outpost with biome label in chat  
4. Old capital NPCs should use larger attach/defense rings after load  
