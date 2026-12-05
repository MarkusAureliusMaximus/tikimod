# R2 RESEARCH — Bedrock-limit remaining (PLAN Phase 1)

**Seat:** RESEARCHER · Round 2 · fills V28 “PENDING RESEARCHER”  
**next=** `Minecraft_Tiki_Mod_dev/docs/V28_NPC_DEPTH.md` (Designer may tick the pending line; no JS)  
**Pin:** `@minecraft/server` **2.9.0** · `min_engine_version` [1,26,0] · no Beta APIs

Four questions. Answers from opened `node_modules/@minecraft/server/index.d.ts` (2.9.0), wiki.bedrock.dev, Tiki BP/JS.

---

## 1. Item-entity pickup — **legal on 2.9.0**

| Path | In 2.9.0? | Tiki today |
|------|-----------|------------|
| `dim.getEntities({ type: "minecraft:item", location, maxDistance })` | yes | `jobs.js` `tryPickupNearby` |
| `entity.getComponent("item").itemStack` (`minecraft:item`) | yes | same |
| `e.getComponent("inventory").container.addItem(ItemStack)` | yes | `ensureJobSeeds` only |
| `world.afterEvents.entityItemPickup` / `beforeEvents.entityItemPickup` | **in 2.9.0 d.ts** (no `@minecraft/server-beta` import) | unused |
| BP `minecraft:behavior.pickup_items` | yes | gatherer/miner |
| BP `minecraft:inventory` size 8 `private: true` | yes | gatherer, miner, villager, scout **only** |

`tryPickupNearby` **despawns** matching item entities (`it.remove()`), does **not** `addItem` to the NPC. Count is FX-only. Fell/mine still `setblock air` — **no item entities spawn**, so pickup does not prove G1/M1.

**Legal awareness land (no new module):**

- After `fellTreeImmediate` / ore `getId`: `inv.container.addItem(new ItemStack(logId|oreId, n))` then existing `putInChest` / `depositWood`. Fallback `dim.spawnItem` if inventory missing (warrior/chief have **no** inventory).
- Optional subscribe `entityItemPickup` with `entityFilter` family tiki — **do not** require it for G1; `getEntities` path already proven in-pack.
- Cap: `tryPickupNearby` already `n >= 4` break. Keep. Do not scan items every pulse for all 16 roster.

**G1 oracle stays voxel** (air + sapling). Pickup is live-feel, not offline proof.

---

## 2. Merchant-offer mutation — **not in stable 2.9.0**

Opened 2.9.0 `index.d.ts`: **zero** `Merchant` / `NpcComponent` / trade-offer / restock APIs.

Restock in Bedrock is **BP-only**:

- `minecraft:trade_resupply: {}` (wiki.bedrock.dev/loot/trading-behavior)
- Vanilla fires it from `minecraft:behavior.work` `on_arrival` → event `minecraft:resupply_trades`
- `economy_trade_table.max_uses` per offer (default ~7–12)

Tiki:

- Entities use `minecraft:economy_trade_table` + `use_legacy_price_formula: true`
- **No** `minecraft:trade_resupply` in any entity JSON
- **No** `minecraft:behavior.work` / dweller (R1)
- `tiki_gatherer_trades.json` sets `max_uses` 3–16 (satchel 3, idol 4, fruit 16)
- `e.triggerEvent("minecraft:resupply_trades")` is a **vanilla villager_v2 event** — Tiki entities do not declare it; `jobs.js` only triggers `tikimod:*` events

**Verdict:** Script **cannot** mutate or restock offers on 2.9.0. V28 P4 “restock at WORK POI” is **wontfix** as a Script feature.

**Legal BP-only options (Designer pick, not this sprint unless CRITIC wants):**

1. Leave as-is: trades **lock after max_uses** with no resupply (current).
2. Raise `max_uses` / omit it in JSON (engine default still finite).
3. Add `minecraft:trade_resupply` **without** dweller — wiki does not document a fire condition except work-arrival. **Do not invent.**
4. Do **not** add dweller/work to restock (R1: `can_migrate` steals NPCs).

Awareness without trade mutation: request **sign** + store shelves + chest IO (already).

---

## 3. Dynamic-property byte cap — mind blobs

| Limit | Value | src |
|-------|-------|-----|
| One string value | **32767 bytes** | jaylydev dynamic-properties; wiki.bedrock.dev/scripting/script-server |
| Oversize | `ArgumentOutOfBoundsError` | World.setDynamicProperty remarks |
| World / entity **total** | no hard 10KB in 2.9.0 d.ts; `getDynamicPropertyTotalByteCount()` exists; entity remarks warn “many **megabytes**” slow to load | 2.9.0 Entity / World |
| Block-entity DP | 1 KB / pack | **beta** Upcoming Creator Features — Tiki unused |

Per-key 32767 is the hard wall. Tiki already JSON-blobs:

`tikimod:village_list`, `village_pois`, `npc_poi_claims`, `village_supplies`, `mine_state`, `board_asks`, `build_pads`, `forest_day`, favor ledger, offers, quests, town_upgrade.

V28 `tikimod:village_board` work-order JSON: **one world key, cap 32767**. 48 villages × fat orders will overflow.

**Rules for ENGINEER (no extra module):**

1. Shard like `mine_state`: `all[vkey] = { needs: [...], orders: [...] }` — if stringify > **30000**, drop oldest completed orders (`slice(-N)` already used on `BUILD_PAD_PROP` last 24).
2. Gossip / “mind”: **entity** DP (`tikimod:favor` already on entity), **not** a world map of every NPC. Entity string still 32767; keep `{pos:n,neg:n}` numbers.
3. Do not store voxel grids or building templates in DP.
4. Optional: `world.getDynamicPropertyTotalByteCount()` in a debug pulse only — not a job-tick tax.

`MAX_VILLAGES=48`. POI JSON (beds+works+waypoints) is the fattest blob today; 81-town waypoint cap 40 is still fine under 32767.

---

## 4. Script tick vs extra `getBlock`

Watchdog (wiki.bedrock.dev/scripting/script-watchdog, BDS defaults):

| Knob | Default |
|------|---------|
| hang (one tick freeze) | **3000 ms** |
| spike | 100 ms |
| slow (multi-tick) | 2 ms |
| memory | 250 MB (InternalError OOM) |

`getBlock` is native and cheaper than `runCommand("setblock …")` (wiki.bedrock.dev: commands are slow). Tiki writes still go through `runCommand`.

**Cost of existing scans (do not add a second copy):**

- `findNearbyTree`: up to ~24 × rings × 9 dy log probes **plus** column/neighbor/leaf — already the heaviest getBlock. One gatherer / pulse.
- `scanBeds` at size 81, r=46, dy 0..6, step=2: worst-case thousands of getBlock **until** early-out `>= 24`. Keep early-out; do not raise r without the early-out.
- Job pulse ~10s + `DIG_MS=3000` already gates world writes.

**M1b extra `getId` before air:** **1 getBlock per village per ≥3s**. Tick-legal.

**Vein BFS cap 16:** 16 getBlock / dig pulse. Tick-legal. Do not flood-fill a chunk.

**Illegal / will hang:** 81³ plant-time nested getBlock without `system.runJob` yield; a second full forest ring on the same gatherer pulse; scanning all loaded items every tick.

Plant-time `placeCapitalTown` 81 fill: already command-heavy. Prefer existing `fill` commands, not per-cell getBlock. `system.runJob` generators are legal on 2.9 (Microsoft system-run guide) if plant ever watchdog-spikes; not required for M1b.

`watchdogTerminate` cancel is possible but **do not** ship a cancel — hide hangs instead.

---

## 5. Binding to V28 (no number fight)

V28 orchard `ox-29` nearest r≈61 vs `forestGatherMinR` = `ceil(40*1.45)+8` = **66**. **61 < 66** so grown orchard is inside minR and `findNearbyTree` will not start there. Keep that inequality if size changes.

V28 board JSON must obey §3 shard/trim. V28 P4 restock = §2 wontfix.

---

## 6. ENGINEER one-liners

- Pickup: `addItem` on the 4 inventory types after fell/ore; keep `tryPickupNearby` cap 4.
- Trades: do not script-mutate; do not add dweller to restock.
- Board/mind: village-keyed JSON, trim to stay < 30000 chars; gossip on entity numbers.
- Ore sample: one `getBlock` per dig; vein ≤16.
