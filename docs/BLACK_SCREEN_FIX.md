# Black screen on Minecraft 1.26 + mcpelauncher

## What we fixed in the pack (v0.8.1)

1. **Safer animations** — removed body “lift” and broken Molang that can crash the renderer  
2. **Short grounded NPC models** — feet at y=0, ~1 block tall  
3. **Boss still tall** — separate mesh, feet on ground  
4. **Simpler attachable materials** — less chance of load-time GPU errors  
5. **Pack version bump** — forces Minecraft to reload the packs  

## Graphics settings we changed for you

On Linux mcpelauncher, **upscaling / heavy graphics modes** often cause a permanent black screen.

In `options.txt` we set:

- `gfx_upscaling:0`  
- `upscaling_mode:0`  
- `graphics_mode:1` (Fancy, not RT-heavy)  
- `gfx_multithreaded_renderer:0`  

Backup saved as: `options.txt.bak.tikifix`

## How to test cleanly

1. **Fully quit** Minecraft / mcpelauncher (not just leave world)  
2. Start again  
3. Create a **new flat world** (cheats ON)  
4. Enable **both** Tiki packs  
5. `/summon tikimod:tiki_host` — should be short and on the ground  
6. `/summon tikimod:tiki_boss` — taller defender  

If still black:

1. Start **without** any world packs enabled — if that works, packs were the cause  
2. In launcher settings, try **OpenGL** instead of Vulkan (or the reverse)  
3. Restore graphics and change only one setting at a time  

## Open models in Blockbench

```
resource_packs/tikimod_rp/models/entity/tiki_body.geo.json   # short NPCs
resource_packs/tikimod_rp/models/entity/tiki_boss.geo.json   # giant boss
```
