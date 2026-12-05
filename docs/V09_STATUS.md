# TikiMod v0.9 — Morning test build

**For family playtest after successful 1.26 launch.**

## What you reported (working)
- Game launches (X11 path)
- NPCs appear (short stump tikis)
- Greetings / ambient lines / guard enemy alerts

## What you reported (broken) → fixed in v0.9

| Issue | Fix |
|-------|-----|
| Custom **blocks invisible** | Torch BP format + simpler geo; new solid **Carved Tiki Wood** full cube |
| **Village didn’t build** | Blueprint uses `fill`/`setblock` + **3 ways** to plant (use on block, interact, use item) |
| Skins too plain | **Detailed carved-wood** 64×64 faces per role + boss |

## How to plant a Grove Village
1. Cheats ON (needed for build commands)  
2. `/give @s tikimod:grove_blueprint`  
3. Stand on **flat ground**  
4. Hold blueprint → **use / right-click the ground** (or just use the item)  
5. Wait for chat: “Grove Village raised!”  
6. Host, guard, villager, gatherer + **Giant Boss** spawn  

Cooldown: 20s between plants.

## Visible blocks
| ID | Look |
|----|------|
| `tikimod:tiki_torch` | Wood post + glow top (light 14) |
| `tikimod:tiki_wood` | Full carved wood cube (face pattern) |

```
/give @s tikimod:tiki_torch 16
/give @s tikimod:tiki_wood 64
/setblock ~ ~ ~ tikimod:tiki_wood
```

## Skins
Regenerated with wood grain + stacked carved faces (totem style) for all 8 roles + host variants + boss.  
Preview: `working/previews/tiki_faces_preview.png`

## Fresh load checklist (morning)
1. Quit Minecraft fully  
2. Launch with **Play-Minecraft-1.26.sh** (X11)  
3. New flat world OR existing world — re-enable both packs  
4. Re-summon NPCs (old ones keep old meshes until gone):  
   `/summon tikimod:tiki_warrior`  
5. Place wood/torch blocks  
6. Plant village with blueprint  

Pack version **1.0.3** · freeze **v0.9**
