/**
 * L0 — pure freeze data (IDs, timings, greetings, role AI). No world events.
 * Content IDs: v1.0 — giant tiki boss village defender + village blueprint.
 */

export const FREEZE_VERSION = "v2.7";

export const TIKI_HOST_ID = "tikimod:tiki_host";
export const TIKI_CHIEF_ID = "tikimod:tiki_chief";
export const TIKI_WARRIOR_ID = "tikimod:tiki_warrior";
export const TIKI_GUARD_ID = "tikimod:tiki_guard";
export const TIKI_VILLAGER_ID = "tikimod:tiki_villager";
export const TIKI_GATHERER_ID = "tikimod:tiki_gatherer";
export const TIKI_SHAMAN_ID = "tikimod:tiki_shaman";
export const TIKI_SCOUT_ID = "tikimod:tiki_scout";
export const TIKI_MINER_ID = "tikimod:tiki_miner";
/** Iron-golem-style giant defender for grove villages */
export const TIKI_BOSS_ID = "tikimod:tiki_boss";

export const TIKI_TORCH_ID = "tikimod:tiki_torch";
export const TIKI_WOOD_ID = "tikimod:tiki_wood";
export const TIKI_MASK_ID = "tikimod:tiki_mask";
export const GROVE_IDOL_ID = "tikimod:grove_idol";
export const CANOPY_FRUIT_ID = "tikimod:canopy_fruit";
export const GROVE_SPEAR_ID = "tikimod:grove_spear";
export const CANOPY_SATCHEL_ID = "tikimod:canopy_satchel";
export const VINE_WHIP_ID = "tikimod:vine_whip";
export const GROVE_BLUEPRINT_ID = "tikimod:grove_blueprint";
export const BARK_GREAVES_ID = "tikimod:bark_greaves";
export const ROOT_SANDALS_ID = "tikimod:root_sandals";
export const GROVE_DRUM_ID = "tikimod:grove_drum";
export const INCENSE_CONE_ID = "tikimod:incense_cone";
export const REED_BLOWGUN_ID = "tikimod:reed_blowgun";
export const GROVE_DART_ID = "tikimod:grove_dart";
export const INCENSE_USE_COOLDOWN_MS = 20000;
/** Grove drum script cooldown (ms) — BP item cooldown is 20s */
export const DRUM_USE_COOLDOWN_MS = 20000;
/** Canopy fruit extra regen cooldown (ms) */
export const FRUIT_USE_COOLDOWN_MS = 8000;

/** All 8 trader NPC entity typeIds (G2 roster). */
export const TIKI_NPC_IDS = Object.freeze([
  TIKI_HOST_ID,
  TIKI_CHIEF_ID,
  TIKI_WARRIOR_ID,
  TIKI_GUARD_ID,
  TIKI_VILLAGER_ID,
  TIKI_GATHERER_ID,
  TIKI_SHAMAN_ID,
  TIKI_SCOUT_ID,
  TIKI_MINER_ID,
]);

/** Traders + giant boss (home / dusk / family filters). */
export const TIKI_ENTITY_IDS = Object.freeze([...TIKI_NPC_IDS, TIKI_BOSS_ID]);

const TIKI_NPC_SET = new Set(TIKI_NPC_IDS);
const TIKI_ENTITY_SET = new Set(TIKI_ENTITY_IDS);

/**
 * Trader NPCs only (greet + trade scripts).
 * @param {string|undefined|null} typeId
 * @returns {boolean}
 */
export function isTikiNpc(typeId) {
  return typeof typeId === "string" && TIKI_NPC_SET.has(typeId);
}

/**
 * Any tiki creature including the giant boss.
 * @param {string|undefined|null} typeId
 * @returns {boolean}
 */
export function isTikiEntity(typeId) {
  return typeof typeId === "string" && TIKI_ENTITY_SET.has(typeId);
}

/** R2 ceremonial_greeting — 2 second spam gate per player */
export const GREET_COOLDOWN_MS = 2000;
/** favor_notice gift-ack cooldown per player */
export const FAVOR_NOTICE_COOLDOWN_MS = 8000;
/** Soft R1 notify range (blocks); log-only still counts if empty */
export const SPAWN_NOTIFY_RANGE = 16;
/** dusk_return_lite — tug home if farther than this from home at night */
export const DUSK_HOME_DIST = 48;
/** favor_notice proximity radius (blocks) */
export const FAVOR_NOTICE_RANGE = 4;
/** Poll period for dusk_return_lite / role AI pulse (ticks; ~10s at 20 TPS) */
export const DUSK_POLL_TICKS = 200;
/** Guard alert range for nearby monsters (blocks) */
export const GUARD_ALERT_RANGE = 14;
/** Scout / gatherer ambient line cooldown (ms) */
export const ROLE_AMBIENT_COOLDOWN_MS = 45000;
/** Grove idol use cooldown tracked in script (ms) — BP also has item cooldown */
export const IDOL_USE_COOLDOWN_MS = 25000;

/**
 * Shared greeting pool (fallback + host). Fantasy original; no real-language ceremonial.
 */
export const GREETINGS = [
  "Welcome, traveler. The grove remembers kindness.",
  "Light a Tiki Torch — the night listens.",
  "Wear the mask if you seek the old paths.",
  "Stay a while. The drums are quiet today.",
  "Build with care. The wood has stories.",
  "The canopy shares fruit with patient hands.",
  "Idols for favor, fruit for the road — fair trade under leaves.",
];

/**
 * Role-specific greeting pools (v0.5 AI). Empty-hand interact only.
 * @type {Readonly<Record<string, readonly string[]>>}
 */
export const ROLE_GREETINGS = Object.freeze({
  [TIKI_HOST_ID]: GREETINGS,
  [TIKI_CHIEF_ID]: Object.freeze([
    "Approach with respect. The crown of the canopy greets you.",
    "Rare goods for rare deeds. Speak plainly.",
    "The grove thrives when travelers keep faith.",
    "Emerald and idol — that is the language of the crown.",
  ]),
  [TIKI_WARRIOR_ID]: Object.freeze([
    "Edge and handle ready. Need a tool for the trail?",
    "Strong wood, stronger will. Trade if you fight fair.",
    "I watch the path. Steel and timber keep it clear.",
    "Blades dull. Bring emeralds — leave sharper.",
  ]),
  [TIKI_GUARD_ID]: Object.freeze([
    "Hold. Gate and plate protect this grove.",
    "Armor for the careful. Trouble stays outside.",
    "I stand watch. Trade, then move along.",
    "Night falls hard. Wear protection.",
  ]),
  [TIKI_VILLAGER_ID]: Object.freeze([
    "Planks, vines, honest craft — what do you need?",
    "The bench is free. Build something that lasts.",
    "Simple goods, fair prices under the leaves.",
    "Every home starts with one good board.",
  ]),
  [TIKI_GATHERER_ID]: Object.freeze([
    "Basket full of canopy fruit — trade or taste!",
    "The vines give freely to patient hands.",
    "Forage finds for the road. Hungry?",
    "Glow and gold of the canopy — try the fruit.",
  ]),
  [TIKI_SHAMAN_ID]: Object.freeze([
    "Mask and idol open quiet doors.",
    "Wear the carved face when the night grows long.",
    "Favor is earned in gifts, not boasts.",
    "The old paths hum. An idol listens with you.",
  ]),
  [TIKI_MINER_ID]: Object.freeze([
    "Stone remembers every strike. Need ore?",
    "I dig so the grove may build.",
    "Coal and iron for fair emeralds.",
    "The deep roots hide bright metal.",
  ]),
  [TIKI_SCOUT_ID]: Object.freeze([
    "Trail finds ahead — maps, rarities, shortcuts.",
    "I walk farther than most. Care to trade the path?",
    "Lost? The canopy keeps secrets for those who look.",
    "Bring curiosity. Leave with a better route.",
  ]),
  [TIKI_BOSS_ID]: Object.freeze([
    "The giant wood watches. Monsters will fall.",
    "I am the grove's iron heart — carved larger.",
    "Repair me with jungle logs if I crack.",
    "Stand behind me when night snarls.",
  ]),
});

/**
 * Ambient day lines (role AI pulse — rare, cooldown-gated).
 * @type {Readonly<Record<string, readonly string[]>>}
 */
export const ROLE_AMBIENT = Object.freeze({
  [TIKI_GUARD_ID]: Object.freeze([
    "§7The guard scans the tree line.§r",
    "§7Gate watch: all clear under the canopy.§r",
  ]),
  [TIKI_MINER_ID]: Object.freeze([
    "§7Pick strikes echo down the multi-level shaft.§r",
    "§7A miner shores a gallery and dumps ore in the chest.§r",
    "§7Rails clink as the haul line grows deeper.§r",
  ]),
  [TIKI_SCOUT_ID]: Object.freeze([
    "§7A scout marks a new trail bend.§r",
    "§7Soft footsteps circle the grove edge.§r",
  ]),
  [TIKI_GATHERER_ID]: Object.freeze([
    "§7Fruit rustles in a woven basket.§r",
    "§7The gatherer climbs the spirit of a tree — then plants a sapling.§r",
    "§7Timber for the mine, green for the grove.§r",
  ]),
  [TIKI_SHAMAN_ID]: Object.freeze([
    "§7Incense of moss and resin drifts by.§r",
    "§7The shaman traces a quiet sign in the air.§r",
  ]),
  [TIKI_WARRIOR_ID]: Object.freeze([
    "§7Wood creaks as the warrior checks a haft.§r",
  ]),
  [TIKI_CHIEF_ID]: Object.freeze([
    "§7The chief watches the market with a steady gaze.§r",
  ]),
});

/**
 * Script-facing reaction ids — core + M1 + role AI pulse (budget ≤8 modules).
 * trade_invite = native trade open (BP), not a script module.
 * curious_gaze = BP look_at_player.
 * role_ai_pulse lives inside dusk_return_lite poll (same module).
 */
export const REACTION_IDS = Object.freeze([
  "grove_awaken",
  "ceremonial_greeting",
  "curious_gaze",
  "dusk_return_lite",
  "favor_notice",
]);

/**
 * Short role label for chat.
 * @param {string} typeId
 * @returns {string}
 */
export function roleLabel(typeId) {
  if (!typeId || !typeId.includes(":")) return "tiki";
  return typeId.split(":")[1].replace(/_/g, " ");
}
