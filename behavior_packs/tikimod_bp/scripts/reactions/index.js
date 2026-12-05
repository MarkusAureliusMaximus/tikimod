/**
 * L1 — reaction registry (freeze v0.5; AI markers from v0.3/v0.4 kept).
 * R3 curious_gaze is BP-only (binding: "bp"); no curious_gaze.js module.
 * M1: dusk_return_lite (+ role_ai_pulse) + favor_notice (script modules).
 */
import { onTikiHostSpawn } from "./grove_awaken.js";
import {
  onTikiHostInteract,
  noteShrineOffering,
  noteShrineTorchPlaced,
  noteNightWatch,
} from "./ceremonial_greeting.js";
import { startDuskReturnLite } from "./dusk_return_lite.js";
import { onFavorNoticeInteract } from "./favor_notice.js";
import { REACTION_IDS } from "../constants.js";

/**
 * Reaction registry — describe freeze set; handlers for scripted reactions.
 */
export const REACTIONS = Object.freeze({
  grove_awaken: {
    id: "grove_awaken",
    binding: "script",
    event: "entitySpawn",
    handler: onTikiHostSpawn,
  },
  ceremonial_greeting: {
    id: "ceremonial_greeting",
    binding: "script",
    event: "playerInteractWithEntity",
    handler: onTikiHostInteract,
  },
  curious_gaze: {
    id: "curious_gaze",
    binding: "bp",
    event: null,
    handler: null,
    note: "entities/tiki_*.json → minecraft:behavior.look_at_player (role look_distance)",
  },
  dusk_return_lite: {
    id: "dusk_return_lite",
    binding: "script",
    event: "system.runTimeout",
    handler: startDuskReturnLite,
    note: "also hosts role_ai_pulse (day ambient + guard alert)",
  },
  favor_notice: {
    id: "favor_notice",
    binding: "script",
    event: "playerInteractWithEntity",
    handler: onFavorNoticeInteract,
  },
});

export function getReaction(id) {
  return REACTIONS[id];
}

/** Sanity: freeze length includes M1 markers */
export function assertFreezeShape() {
  if (REACTION_IDS.length !== 5) {
    console.warn("[tikimod] FREEZE DRIFT: REACTION_IDS length !== 5");
  }
  if (Object.keys(REACTIONS).length !== 5) {
    console.warn("[tikimod] FREEZE DRIFT: REACTIONS key count !== 5");
  }
}

export {
  onTikiHostSpawn,
  onTikiHostInteract,
  noteShrineOffering,
  noteShrineTorchPlaced,
  noteNightWatch,
  startDuskReturnLite,
  onFavorNoticeInteract,
};
