# Grove Quest — play checklist for young explorers

Play in a world with **both** Tiki packs enabled and cheats on for testing.

## Quest 1 — Meet the grove
1. `/summon tikimod:tiki_host`
2. Empty hand → right-click → read his greeting  
3. Summon each friend: chief, warrior, guard, villager, gatherer, shaman, scout  
4. Watch them **walk** and **look** at you  

## Quest 2 — Taste of the canopy
1. `/give @s tikimod:canopy_fruit 8`  
2. Eat one (hold + use)  
3. Or craft: apple + glow berries + vine  

## Quest 3 — Wear the mask
1. Craft or `/give @s tikimod:tiki_mask`  
2. Put it in the **helmet** armor slot  
3. Look in third person — the **3D mask** should sit on your head  

## Quest 4 — Arm the trail
1. `/give @s tikimod:grove_spear` — fight like a warrior (6 damage)  
2. `/give @s tikimod:vine_whip` — scout’s vine weapon  
3. `/give @s tikimod:canopy_satchel` — equip on **chest**  

## Quest 5 — Fair trade
1. Hold emeralds, right-click a **Tiki Warrior** → buy a grove spear  
2. Trade with **Gatherer** for a satchel  
3. Trade with **Scout** for a vine whip  
4. Hold fruit or idol and talk to any NPC → **favor** message  

## Quest 6 — Night return
1. `/time set night`  
2. Lead an NPC far away, wait ~10 seconds  
3. They should **tug home** toward where they first spawned  

## Quest 7 — Plant a village! (v0.9)
1. Cheats ON  
2. `/give @s tikimod:grove_blueprint`  
   (or craft: paper + grove idol · or buy from **Tiki Chief**)  
3. Stand on **flat open grass**  
4. Hold blueprint → **right-click the ground** (or use item)  
5. Chat should say **Planting** then **Grove Village raised!**  
6. Four huts, paths, campfire, **carved wood**, torches  
7. Host / guard / villager / gatherer + **Giant Boss** arrive  
8. Place `/give @s tikimod:tiki_wood` yourself for extra walls  

## Quest 7b — Giant Tiki Boss
1. Plant a village with the blueprint **or** `/summon tikimod:tiki_boss`  
2. Stand next to him — he is **huge** (taller than two players)  
3. Empty-hand right-click for a boss line  
4. `/summon zombie` nearby — the boss should **smash monsters** like an iron golem  
5. Hurt him a little (careful!), then hold a **jungle log** and use on him to **repair**  

## Quest 8 — Defenders of the grove (neutral friends)
1. Walk up to any tiki — they are **friendly** (greet / trade; no punches)  
2. `/summon tikimod:tiki_warrior` and `/summon zombie` nearby  
3. Watch the **warrior fight the monster** (not you)  
4. **Don’t hit** the tiki unless you want a lesson — if you punch them, they **fight back** (neutral)  
5. Civilians mostly flee monsters, but will also defend themselves if you attack them  

## Quest 9 — Creator mode (with a parent)
1. Open `docs/LEARN_MODDING.md`  
2. Change one greeting in `constants.js`  
3. `npm run validate`  
4. Restart game and hear your new line  
5. Optional: **Edit Tiki Skins** on the Desktop (or Blockbench → open `tiki_body.geo.json`)  

---

**Parent tip:** full restart of Minecraft after every pack change.  
Import package: `tikimod.mcaddon` in the project folder.  
Tonight’s freeze: **v0.7** — village + advanced AI + Blockbench-style body.
