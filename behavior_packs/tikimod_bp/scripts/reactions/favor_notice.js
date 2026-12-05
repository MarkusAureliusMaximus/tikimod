/**
 * M1 — favor_notice (v0.5 multi-tier + mask prestige)
 * Gift-ack when player holds canopy_fruit, grove_idol, or tiki_mask.
 * Tiers favor 0–3 on the NPC. Does not open script trade UI.
 */
import { EquipmentSlot } from "@minecraft/server";
import {
  CANOPY_FRUIT_ID,
  GROVE_IDOL_ID,
  TIKI_MASK_ID,
  FAVOR_NOTICE_COOLDOWN_MS,
  FAVOR_NOTICE_RANGE,
  roleLabel,
} from "../constants.js";
import { addPlayerFavor, getPlayerFavor } from "./grove_rites.js";

/** @type {Map<string, number>} player name → last favor notice ms */
const lastFavorAt = new Map();

/** Gift typeId → favor delta */
const GIFT_FAVOR = Object.freeze({
  [CANOPY_FRUIT_ID]: 1,
  [GROVE_IDOL_ID]: 2,
  [TIKI_MASK_ID]: 2,
});

const GIFT_LINES = Object.freeze({
  [CANOPY_FRUIT_ID]: "§aThe grove smiles at your fruit. Fair hands, fair trade.§r",
  [GROVE_IDOL_ID]: "§6An idol for favor — the canopy remembers.§r",
  [TIKI_MASK_ID]: "§dThe carved face is recognized. Prestige warms the wood.§r",
});

const TIER_LINES = Object.freeze([
  "§7Favor: stranger under the leaves.§r",
  "§aFavor: welcome guest.§r",
  "§6Favor: trusted friend of the grove.§r",
  "§dFavor: canopy confidant.§r",
]);

/**
 * @param {import("@minecraft/server").Player} player
 * @returns {string|null} gift typeId or null
 */
function heldGiftType(player) {
  try {
    const eq = player.getComponent("minecraft:equippable");
    if (!eq) return null;
    const item = eq.getEquipment(EquipmentSlot.Mainhand);
    if (!item) return null;
    if (
      item.typeId === CANOPY_FRUIT_ID ||
      item.typeId === GROVE_IDOL_ID ||
      item.typeId === TIKI_MASK_ID
    ) {
      return item.typeId;
    }
    return null;
  } catch (_) {
    return null;
  }
}

/**
 * @param {import("@minecraft/server").Entity} entity
 * @returns {number}
 */
function readFavor(entity) {
  try {
    const v = entity.getDynamicProperty("tikimod:favor");
    if (typeof v === "number" && v >= 0) return Math.min(3, Math.floor(v));
  } catch (_) {
    /* optional */
  }
  return 0;
}

/**
 * favor_notice — interact path (gift in hand).
 * @param {import("@minecraft/server").Player} player
 * @param {import("@minecraft/server").Entity} entity
 * @returns {boolean} true if notice sent
 */
export function onFavorNoticeInteract(player, entity) {
  try {
    const gift = heldGiftType(player);
    if (!gift) return false;

    const now = Date.now();
    const key = player.name;
    const prev = lastFavorAt.get(key) ?? 0;
    if (now - prev < FAVOR_NOTICE_COOLDOWN_MS) return false;
    lastFavorAt.set(key, now);

    const delta = GIFT_FAVOR[gift] ?? 1;
    let favor = readFavor(entity);
    favor = Math.min(3, favor + delta);

    try {
      entity.setDynamicProperty("tikimod:favor", favor);
      entity.setDynamicProperty("tikimod:last_gift", gift);
    } catch (_) {
      /* optional dynamic props */
    }

    const line = GIFT_LINES[gift] ?? "§aThe grove accepts your gift.§r";
    const tier = TIER_LINES[favor] ?? TIER_LINES[0];
    // Per-player favor ledger (0–100) for guest-of-the-grove tracking
    let ledger = 0;
    try {
      ledger = addPlayerFavor(player.name, delta * 3);
    } catch (_) {
      ledger = getPlayerFavor(player.name);
    }
    player.sendMessage(`${line}`);
    player.sendMessage(`§7${roleLabel(entity.typeId)} — ${tier}§r`);
    player.sendMessage(`§dGuest favor ledger: ${ledger}/100§r`);
    console.warn(
      `[tikimod] favor_notice: ${player.name} gift=${gift} favor=${favor} ledger=${ledger} npc=${entity.typeId}`
    );
    return true;
  } catch (e) {
    console.warn("[tikimod] favor_notice error:", e);
    return false;
  }
}

/**
 * favor_notice — optional proximity helper (distance ≤ FAVOR_NOTICE_RANGE).
 * @param {import("@minecraft/server").Player} player
 * @param {import("@minecraft/server").Entity} entity
 */
export function onFavorNoticeProximity(player, entity) {
  try {
    const pl = player.location;
    const el = entity.location;
    const dx = pl.x - el.x;
    const dy = pl.y - el.y;
    const dz = pl.z - el.z;
    if (dx * dx + dy * dy + dz * dz > FAVOR_NOTICE_RANGE * FAVOR_NOTICE_RANGE) {
      return false;
    }
    return onFavorNoticeInteract(player, entity);
  } catch (_) {
    return false;
  }
}
