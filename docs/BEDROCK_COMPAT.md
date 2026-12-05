# Bedrock compatibility (TikiMod)

This project is a **Minecraft Bedrock Edition add-on** (not Java Forge/Fabric).

## Target client (current)

| Field | Value |
|-------|--------|
| **Recommended game** | **1.26.40.5** (and other 1.26.x) |
| **min_engine_version** | **`[1, 26, 0]`** |
| **@minecraft/server** | **`2.9.0`** (stable Script API 2.x) |
| Pack version | **1.4.4** |

`min_engine_version` is a *minimum*: 1.26.40.5 satisfies `[1, 26, 0]`. Older 1.21 clients will **not** load this pack revision (by design for the 1.26.40 test target).

## Target platforms

| Platform | Status |
|----------|--------|
| Windows Bedrock | Primary target for family share |
| Xbox (join host/Realm) | Play by **joining** a Windows/Realm world |
| Android / iOS | `.mcaddon` import usually works |
| Realms | Host from Windows with packs in world |
| Java Edition | **Not supported** |

## Technical stack (Bedrock-only)

| Piece | Value |
|-------|--------|
| Pack format | `format_version` 2 manifests |
| Script | `@minecraft/server` **2.9.0** (ES modules) |
| Entry | `scripts/main.js` |
| Min engine | **1.26.0** (manifest) |
| Commands | Bedrock `setblock` / `fill` / `replaceitem` / `playsound` / `summon` |
| Blocks | Bedrock ids (`dirt_path`, `grass_block`, `standing_sign`, …) |
| No | Java mods, datapacks-as-Java, Spigot, `runInterval`, Node APIs |

## Script API notes (1.26.x)

- Prefer **stable** module versions in the BP manifest (`2.9.0`), not `-beta` / `-preview` pins.
- `system.runTimeout` only — **no** `runInterval`.
- Keep using try/catch around optional APIs (`getBiome`, `getWeather`, particles, equippable).
- `minecraft:breedable` remains avoided (crash history on some 1.26 builds).

## What we intentionally avoid

- Java block/item ids (`grass_path`, Java-only NBT in setblock)
- Java command syntax (`/item replace`, block states as `[foo=bar]` except documented Bedrock ladder states)
- `runInterval`
- Node/browser APIs (`fs`, `fetch`, etc.)

## Packaging for share

```bash
./tools/pack-mcaddon.sh   # → tikimod.mcaddon
# or
npm run pack
```

Import on **Windows Bedrock 1.26.40+** → enable both packs → host / Realm → Xbox joins.

## Validation

```bash
npm run validate
```

## Xbox note

Xbox cannot freely sideload arbitrary `.mcaddon` files. Compatible play path:

1. Install packs on **Windows** (1.26.40.5)  
2. Host world / Realm  
3. Xbox joins that world  

Marketplace distribution is a separate Microsoft Creator program process.
