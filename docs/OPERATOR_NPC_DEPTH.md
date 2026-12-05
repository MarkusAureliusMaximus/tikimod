# Operator live card — NPC depth (G1 / M1 / B1 / L1)

> **Pack is now 1.4.42.** Home-test (dawn kitchen / baby play / courier / incense): **[OPERATOR_1.4.42.md](./OPERATOR_1.4.42.md)**. Rows below still apply and stay unpaid until you mark them.

**Pack on disk:** BP 1.4.41 (this card written for 1.4.40 rows) · Script API 2.9.0 · **new plants** `CAPITAL_SIZE=81` / `OUTPOST_SIZE=45`  
**Offline:** DEV `python tools/verify_npc_jobs.py` is **not** live. Do not mark PASS from paper.

**Import:** use a **new world** (or new blueprint capital). Old 55-towns keep 55 walls (`stampVillageSize` never 55→81).

```
/give @s tikimod:grove_blueprint
```

Plant on jungle ground. Wait for capital chat `CAPITAL 81×81`.

## Marks (operator fills)

| ID | Watch | PASS if | FAIL if |
|----|--------|---------|---------|
| **L1** | Plaza, keep NE, farm **west** of west wall, mine **east** of east gate, orchard closer than wild forest | Buildings not glued; 2-wide paths; keep-west corridor empty | Packed 55-feel; farm/mine inside walls |
| **G1** | Gatherer leaves through a **gate**, walks past orchard into **wild** trees | Fells oak/birch/other logs, not only jungle/orchard; sapling at stump | Only chops orchard/jungle; cuts wall logs |
| **M1** | Mine mouth ladders; shaft; y=0 hall; 3×3 gallery | Surface mine **chest** gains ore/ingots; hole is real air | Chat only; chest empty; trail-cut to mine |
| **B1** | Builder with store wood | Next house is a **need** (beds/store/kitchen/smith), cabin has bed, smith furnace on **back** wall | Random decorative spam; furnace in door aisle |

**Climb / no trail-cut / chest KEEP** (old A1–A4) still apply.

Reply with the four IDs marked pass/fail. Agents cannot run Bedrock.

Live G1–L1 stay **DEFER** until this card is marked.
