/**
 * L1 — content registry (metadata only; does not load JSON).
 * v1.0: 8 NPCs + giant boss + tools + grove_blueprint.
 */
import {
  TIKI_HOST_ID,
  TIKI_CHIEF_ID,
  TIKI_WARRIOR_ID,
  TIKI_GUARD_ID,
  TIKI_VILLAGER_ID,
  TIKI_GATHERER_ID,
  TIKI_SHAMAN_ID,
  TIKI_SCOUT_ID,
  TIKI_MINER_ID,
  TIKI_BOSS_ID,
  TIKI_TORCH_ID,
  TIKI_WOOD_ID,
  TIKI_MASK_ID,
  GROVE_IDOL_ID,
  CANOPY_FRUIT_ID,
  GROVE_SPEAR_ID,
  CANOPY_SATCHEL_ID,
  VINE_WHIP_ID,
  GROVE_BLUEPRINT_ID,
  BARK_GREAVES_ID,
  ROOT_SANDALS_ID,
  GROVE_DRUM_ID,
  INCENSE_CONE_ID,
  REED_BLOWGUN_ID,
  GROVE_DART_ID,
} from "./constants.js";

/**
 * @type {Readonly<Record<string, {
 *   kind: "entity"|"block"|"item",
 *   bpPath: string,
 *   scripted: boolean,
 * }>>}
 */
export const CONTENT = Object.freeze({
  [TIKI_HOST_ID]: {
    kind: "entity",
    bpPath: "entities/tiki_host.json",
    scripted: true,
  },
  [TIKI_CHIEF_ID]: {
    kind: "entity",
    bpPath: "entities/tiki_chief.json",
    scripted: true,
  },
  [TIKI_WARRIOR_ID]: {
    kind: "entity",
    bpPath: "entities/tiki_warrior.json",
    scripted: true,
  },
  [TIKI_GUARD_ID]: {
    kind: "entity",
    bpPath: "entities/tiki_guard.json",
    scripted: true,
  },
  [TIKI_VILLAGER_ID]: {
    kind: "entity",
    bpPath: "entities/tiki_villager.json",
    scripted: true,
  },
  [TIKI_GATHERER_ID]: {
    kind: "entity",
    bpPath: "entities/tiki_gatherer.json",
    scripted: true,
  },
  [TIKI_SHAMAN_ID]: {
    kind: "entity",
    bpPath: "entities/tiki_shaman.json",
    scripted: true,
  },
  [TIKI_SCOUT_ID]: {
    kind: "entity",
    bpPath: "entities/tiki_scout.json",
    scripted: true,
  },
  [TIKI_MINER_ID]: {
    kind: "entity",
    bpPath: "entities/tiki_miner.json",
    scripted: true,
  },
  [TIKI_BOSS_ID]: {
    kind: "entity",
    bpPath: "entities/tiki_boss.json",
    scripted: true,
  },
  [TIKI_TORCH_ID]: {
    kind: "block",
    bpPath: "blocks/tiki_torch.json",
    scripted: false,
  },
  [TIKI_WOOD_ID]: {
    kind: "block",
    bpPath: "blocks/tiki_wood.json",
    scripted: false,
  },
  [TIKI_MASK_ID]: {
    kind: "item",
    bpPath: "items/tiki_mask.json",
    scripted: false,
  },
  [GROVE_IDOL_ID]: {
    kind: "item",
    bpPath: "items/grove_idol.json",
    scripted: true,
  },
  [CANOPY_FRUIT_ID]: {
    kind: "item",
    bpPath: "items/canopy_fruit.json",
    scripted: true,
  },
  [GROVE_DRUM_ID]: {
    kind: "item",
    bpPath: "items/grove_drum.json",
    scripted: true,
  },
  [INCENSE_CONE_ID]: {
    kind: "item",
    bpPath: "items/incense_cone.json",
    scripted: true,
  },
  [GROVE_SPEAR_ID]: {
    kind: "item",
    bpPath: "items/grove_spear.json",
    scripted: false,
  },
  [CANOPY_SATCHEL_ID]: {
    kind: "item",
    bpPath: "items/canopy_satchel.json",
    scripted: false,
  },
  [VINE_WHIP_ID]: {
    kind: "item",
    bpPath: "items/vine_whip.json",
    scripted: false,
  },
  [GROVE_BLUEPRINT_ID]: {
    kind: "item",
    bpPath: "items/grove_blueprint.json",
    scripted: true,
  },
  [BARK_GREAVES_ID]: {
    kind: "item",
    bpPath: "items/bark_greaves.json",
    scripted: false,
  },
  [ROOT_SANDALS_ID]: {
    kind: "item",
    bpPath: "items/root_sandals.json",
    scripted: false,
  },
  [REED_BLOWGUN_ID]: {
    kind: "item",
    bpPath: "items/reed_blowgun.json",
    scripted: true,
  },
  [GROVE_DART_ID]: {
    kind: "item",
    bpPath: "items/grove_dart.json",
    scripted: false,
  },
});

export function getContent(id) {
  return CONTENT[id];
}

export function listContentIds() {
  return Object.keys(CONTENT);
}
