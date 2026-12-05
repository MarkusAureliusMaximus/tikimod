# Learn Bedrock Modding with TikiMod (for you & your son)

This pack is a **real Minecraft Bedrock Add-On** — not a Java Forge mod.  
You and your son can open every file, change it, re-validate, and see it in game.

---

## The big picture (2 packs = 1 mod)

```
Minecraft Tiki Mod/
├── behavior_packs/tikimod_bp/   ← RULES (what things DO)
│   ├── entities/                ← NPC brains & health
│   ├── items/                   ← spear, mask, fruit…
│   ├── recipes/                 ← crafting shapes
│   ├── trading/                 ← villager-style trades
│   └── scripts/                 ← JavaScript AI (greetings, dusk, favor)
│
└── resource_packs/tikimod_rp/   ← LOOKS (what things LOOK like)
    ├── entity/                  ← client entity (links skins + animations)
    ├── models/entity/           ← 3D shapes (geometry)
    ├── textures/                ← PNG skins & icons
    ├── animations/              ← walk / idle keyframes
    ├── animation_controllers/   ← when to play walk vs idle
    ├── attachables/             ← 3D model when YOU equip an item
    └── texts/en_US.lang         ← names in the inventory
```

**Memory trick:**  
- **BP** = Behavior = brain  
- **RP** = Resource = paint & clay  

If something works but is invisible → RP problem.  
If something looks fine but does nothing → BP problem.

---

## Lesson 1 — Skins (UV maps)

Minecraft does **not** paint a pretty front view of a character.  
It wraps a **flat PNG** around cubes (head, body, arms, legs). That flat map is a **UV layout**.

Our body lives in:

`resource_packs/tikimod_rp/models/entity/tiki_body.geo.json`  
identifier: **`geometry.tiki_body`**

Skins live in:

`resource_packs/tikimod_rp/textures/entity/tiki_*.png` (64×64)

### Tool you can re-run

```bash
python3 tools/generate_skins.py
```

That script paints wood grain + carved faces into the **correct UV boxes** so the face lands on the front of the head cube.

**Try this:** change the chief’s gold color in `tools/generate_skins.py` (search `tiki_chief`), re-run, restart Minecraft, spawn a chief.

---

## Lesson 2 — Geometry (meshes)

A **geometry** file is a list of **bones** (joints) and **cubes** (boxes).

Example bones on our NPCs: `root`, `body`, `head`, `arm0`, `arm1`, `leg0`, `leg1`.

Animations rotate those bone names — so bone names must match between geo + animation files.

---

## Lesson 3 — Animations (make them move)

| File | Job |
|------|-----|
| `animations/tiki_body.animation.json` | Idle bob + walk leg/arm swing |
| `animation_controllers/tiki_body.animation_controllers.json` | If moving → walk, else idle |
| `entity/tiki_*.entity.json` | Maps short names → full animation IDs and runs the controller |

**Molang** is the mini math language Minecraft uses, e.g.:

- `query.modified_move_speed > 0.08` → “are we walking?”
- `math.sin(query.anim_time * 180)` → smooth wave for bobbing

---

## Lesson 4 — Attachables (items look 3D when equipped)

When you equip a helmet, Minecraft can draw a **custom mesh** on your head — that’s an **attachable**.

| Piece | Example |
|-------|---------|
| Item BP | `items/tiki_mask.json` (`minecraft:wearable` head) |
| Geometry | `models/entity/tiki_mask.geo.json` (`geometry.tiki_mask`) |
| Texture | `textures/attachables/tiki_mask.png` |
| Attachable | `attachables/tiki_mask.json` (same identifier as the item!) |

**Critical rule:** attachable `identifier` must equal the item id  
(`tikimod:tiki_mask` on both).

### Tool for meshes

```bash
python3 tools/generate_attachable_geo.py
```

Helmet meshes should include a bone named **`head`** so they follow the player’s look direction.

---

## Lesson 5 — Items that “work”

| Item | BP component magic |
|------|--------------------|
| Canopy Fruit | `minecraft:food` + eat animation |
| Tiki Mask | `minecraft:wearable` head + durability |
| Grove Idol | cooldown + script regen on finish use |
| Grove Spear | `minecraft:damage` + `hand_equipped` |
| Canopy Satchel | wearable **chest** armor |
| Vine Whip | lighter damage weapon |

Icons: 16×16 PNGs listed in `textures/item_texture.json`.

```bash
python3 tools/generate_item_icons.py
```

---

## Lesson 6 — Scripts (friendly AI)

Scripts are JavaScript using `@minecraft/server` (pinned **2.8.0**).

| Module | What it teaches |
|--------|------------------|
| `constants.js` | All IDs + greeting pools (data only) |
| `main.js` | Wire events once (spawn, interact, item use) |
| `reactions/*` | One behavior per file |

Rules we keep on purpose:

- **≤ 8 script files** (easy to reason about)
- No continuous `runInterval` (we use `runTimeout` chains)
- No combat AI that attacks players/mobs (friendly grove)

---

## Safe workflow (every change)

```bash
cd "."

# 1) edit files OR re-run a generator
python3 tools/generate_skins.py

# 2) validate (catches broken JSON / missing IDs)
npm run validate

# 3) rebuild import package
./tools/pack-mcaddon.sh

# 4) optional BDS script smoke
./tools/bds-smoke.sh

# 5) FULLY RESTART Minecraft / mcpelauncher, enable both packs
```

On this Linux machine, packs also copy to mcpelauncher **development_*** folders when we sync.

---

## Ideas for your son’s first edits

1. **Rename** an NPC in `en_US.lang` → “Captain Leaf”  
2. **New greeting** in `ROLE_GREETINGS` inside `constants.js`  
3. **Recolor** scout green in `generate_skins.py` → regenerate  
4. **Cheaper spear** trade in `tiki_warrior_trades.json`  
5. **Stronger fruit** — raise `nutrition` in `canopy_fruit.json`

Always `npm run validate` after edits.

---

## Vocabulary cheat sheet

| Word | Meaning |
|------|---------|
| Add-On | BP + RP package for Bedrock |
| Identifier | Unique name like `tikimod:grove_spear` |
| Geometry | 3D model (cubes + bones) |
| UV | Where each cube face reads texture pixels |
| Attachable | 3D look when an item is equipped |
| Client entity | RP side of a mob (skin, anim, egg color) |
| Behavior entity | BP side of a mob (health, AI, trades) |
| Molang | Expression language in animations |
| Freeze | Version label we pin for validate |

---

## Lesson 7 — What is Blockbench? (v0.7)

**Blockbench** is a free program (blockbench.net) for building Minecraft models with a mouse — like digital LEGO cubes glued to a skeleton.

Professionals and kids both use it. Our body file is written the **same way Blockbench exports**:

```
resource_packs/tikimod_rp/models/entity/tiki_body.geo.json
```

Bones: `root`, `waist`, `body`, `head`, `leftArm`, `rightArm`, `leftLeg`, `rightLeg`  
Pivots sit at shoulders and hips so walk animations bend correctly.

```bash
python3 tools/generate_blockbench_geo.py   # rewrite the body mesh
```

Kid-friendly skin editing: use **Desktop → Edit Tiki Skins** (picks Warrior/Guard/etc. and opens the right texture).  
Later with Blockbench: **File → Open Model → tiki_body.geo.json** → import a role PNG → paint → save the texture.

## Lesson 8 — Village structures

Two ways to make buildings:

| Way | Pros | We use |
|-----|------|--------|
| `.mcstructure` files | Natural worldgen | Later stretch |
| **Script places blocks** | Easy to read & teach | **v0.7 grove_blueprint** |

Open `scripts/reactions/grove_village.js` — every hut wall is a line of code. Great first “architecture” lesson.

Use the **Grove Blueprint** item on the ground to plant a plaza.

## What’s in v0.7

- Blockbench-style body + walk/idle  
- Grove village blueprint (4 huts + campfire court)  
- Advanced AI: defenders fight monsters; others flee, open doors, pick up items  
- All prior skins, attachables, tools, trades  

Next goals: true worldgen structures, custom sounds, Blockbench hand-polish, particles.
