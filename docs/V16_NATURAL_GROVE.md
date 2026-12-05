# V1.6 / Pack 1.3.0 — Natural grove (all 12 features)

Bedrock Script API only. No breedable component (crashes 1.26).

## Sleep fix

- Side-lying sleep pose (not face-down belly).
- Night: NPCs seek **beds** via BP stroll + micro-nudge; sleep anim when near bed.
- Boss: sleep pose on pad only.

## The 12

| # | Feature | Implementation |
|---|---------|----------------|
| 1 | Mine mouth camp | `ensureMineCamp` — platform, chest, furnace, ladder top, headframe, path |
| 2 | Job claims | Max 2 miners + 2 gatherers per village (`claimJob`) |
| 3 | Food babies | Spawn baby via `entity_born` when gather chest food ≥ 8 (no breedable) |
| 4 | Night lights | Shaman places torches **only at night**, only on air |
| 5 | SFX / particles | dig.stone, dig.wood, fire.ignite, heart/flame particles |
| 6 | Market day | Host announces when food/ore stock high; wave anim |
| 7 | Scout trails | dirt path + torches on outer orbit |
| 8 | Path builder | Villagers extend dirt_path plaza→mine and plaza→forest |
| 9 | Wood quota | Chat + oak sign post when mine waits on timber |
| 10 | Ladder climb | Micro-nudge down ladder column when at shaft (no full TP) |
| 11 | Multi-crew | Roster spawns **2 miners + 2 gatherers** (+ extra villager) |
| 12 | Outpost upgrade | ~29² capital-lite: walls, camps, paths, beds, mine camp |

## Still true

- **Teleport**: only gatherer tree spirit-climb.
- **No wall cannibalism**: protected block list.
- **Slow 2×2 mains / 1×2 sides / 15-shaft**.
