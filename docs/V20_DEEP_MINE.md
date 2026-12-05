# V1.9 deep mine / pack 1.3.5

## Answers

| Question | Answer |
|----------|--------|
| Below y=0? | **Yes** — shaft continues to **y≈-54** (above bedrock) |
| Deep -50 area? | **Yes** — deepslate loot + 3×3 galleries at negative Y |
| Too fast with 10 miners? | **No** — shared **DIG_MS=3000** so dig rate is per-village, not per-miner |

## Layout

1. **Shaft** from mine mouth with ladders (2×2 climb)  
2. At **y=0** → **5×5×30 smelting hall** (furnace / blast_furnace banks + chests)  
3. **3×3 main galleries** on industrial levels (y=0, -15, -30, …)  
4. Side spurs + supports (need timber)  
5. **Smelt crew** turns `sup.ore` → ingots  
6. **Haulers** put ingots in the **surface mine chest** (ladder lift fantasy)

## Multi-miner tasks (up to 10)

| Slot | Count | Job |
|------|------:|-----|
| Shaft / hall dig | 3 | Dig shaft + build hall |
| Tunnel | 5 | 3×3 / side galleries |
| Smelt | 2 | Furnace hall (needs hall + ore) |
| Haul | 2 | Ingots → surface chest |
| Assist | overflow | Same dig phase if specials full |

If only tunneling is available, everyone digs (assist).  
If smelt/haul slots free and hall exists, extras fill those.

## Pace / Bedrock safety

- `DIG_EVERY=4` + **`DIG_MS=3000`** shared cooldown  
- Never `setblock` at **y≤-60** (bedrock buffer)  
- Ladder use Bedrock `facing_direction` only  
- Miners stay near mouth (no shaft teleport) — world digs below  

## Test tips

- Spawn many `tikimod:tiki_miner` near a capital mine camp  
- Watch shaft depth messages include absolute **y=**  
- At y=0, hall progress `n/30`  
- After hall, ingot chat + surface chest fills with iron/copper/gold  
- Old mines migrate: may need time to reach y=0 if already mid-gallery; new capitals are cleanest
