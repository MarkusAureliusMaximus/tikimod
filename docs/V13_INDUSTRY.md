# V1.3 — Mine industry + forest stewardship

## Research answers

### Will mines only grow west?

**No longer.** Earlier v1.2 dig was a single west tunnel (`tx = mx - len`).  
**v1.3** digs a **vertical main shaft**, then **N / E / S / W galleries** at each level.

### Will miners mine all directions?

**Yes.** Branch phase cycles `DIRS = [W, E, N, S]` up to `BRANCH_MAX` (14) blocks each, with timber supports every 3 blocks (consumes gatherer wood).

### 15-level intervals + minecart systems?

**Yes.**

| Constant | Value | Meaning |
|----------|-------|---------|
| `LEVEL_SPACING` | **15** | Vertical gap between gallery floors |
| `MAX_LEVELS` | **4** | Surface + 3 deeper landings (~45 below entrance) |
| Phases | `shaft → branch → rail → haul` | Real-mine progression |

**Rails:** After max depth, miners lay rails along completed galleries (rotating directions). Powered rail + redstone block every 4th segment.  
**Carts:** When a rail line finishes, summons `chest_minecart` (up to ~3 + level). Needs stockpiled ore + wood (co-op).

### Gatherers cutting whole trees — how do they reach the top?

**Spirit-climb (teleport), not ladders.**

Bedrock Script API cannot give NPCs a real axe swing. TreeCapitator-style addons use block clear. We make it theatrical:

1. Teleport gatherer to **canopy top** (no scaffold/ladder placed).
2. Clear trunk **top → bottom** (+ 2×2 thick-tree neighbors).
3. Clear canopy leaves.
4. Teleport back to stump.
5. **Replant** matching sapling; sometimes an extra neighbor sapling (reforest).

Nothing artificial is left to clean — Tikis never place climb aids.

### Why replant?

Tikis are forest people. Forestry always plants the matching sapling (oak/jungle/spruce/…) on dirt/grass/podzol at the stump.

---

## Co-op loop

```
Gatherer fells tree → wood stock + chest logs
       ↓
Miner needs timber for supports every 3 gallery blocks
       ↓
When wood empty → miner waits at mine chest (chat)
       ↓
Gatherer prioritizes felling + delivers logs to mine chest
       ↓
Mine deepens → more ore → rails + minecarts
```

## Files

| Module | Role |
|--------|------|
| `reactions/mining.js` | Multi-dir levels, rails, carts, `tikimod:mine_state` |
| `reactions/forestry.js` | Find tree, fell, replant |
| `reactions/jobs.js` | Wires both into job pulse |
| `constants.js` | `FREEZE_VERSION = v1.3` |

## Playtest tips

1. Full quit + reload packs (or re-import `tikimod.mcaddon`).
2. Plant a **Grove Blueprint** or visit a worldgen village with miner + gatherer.
3. Watch the **mine building** (east/south of plaza depending on layout): shaft digs down, then NESW tunnels.
4. Watch gatherers at the **tree line** — full trunks vanish, saplings appear.
5. After several minutes of play, deeper levels and rails appear if wood/ore stock keeps flowing.
