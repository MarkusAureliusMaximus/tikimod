# Crash fix notes (Tiki pack enable / world join) — **v1.2.1**

## What the log showed

```text
Opening level ...
Pack Stack - [00] Tiki Mod Behaviors (version: 1.2.x)
Signal 11 / CrashReporter
```

Reproduced on **mcpelauncher client** and **BDS 1.26.34**. Vanilla worlds join fine.

## Root causes (proven by BDS binary search)

| Cause | Evidence | Fix |
|--------|----------|-----|
| **`minecraft:breedable` + `behavior.breed` on NPCs** | Pack OK without entities; **any** NPC with breedable → crash; boss (no breed) OK; strip breed → OK | **Removed breedable/breed from all trader NPCs** |
| **`minecraft:unit_cube` on `tiki_wood`** | Content log: *unit_cube component is not valid from 1.20.60 onward* then crash | Replaced with `minecraft:geometry.full_block` |

Scripts load fine (`main.js loaded`). The crash was **entity/block data**, not Script API version.

## Pack version

- **1.2.1** (bump so worlds re-pick the fixed pack)
- `@minecraft/server` stays **2.8.0**
- Script freeze marker still **v1.3** (feature set)

## How to test

1. Fully quit Minecraft.
2. Run `~/Desktop/Play-Minecraft-1.26.sh`.
3. Prefer a **new** world, or enable **Tiki 1.2.1** BP+RP on Safe World and re-enter.
4. Do **not** open half-created worlds (no `level.dat`) — delete them.
5. BDS smoke should show: Pack Stack → main.js loaded → Server started → **no Crash**.

## Note on babies / breeding

Breeding was removed because it **hard-crashes** 1.26 native load with this entity setup. Baby component groups/events can return later with a safer design.
