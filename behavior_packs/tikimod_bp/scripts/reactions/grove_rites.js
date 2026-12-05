/**
 * Grove rites v1.8+ — moon ceremony, market festival, spirit paths,
 * mine shrine offerings, mask rites, player favor board, grotto shrine.
 * Bedrock-safe: runTimeout chains only; soft movement only.
 */
import { world, system, ItemStack, EquipmentSlot } from "@minecraft/server";
import {
  TIKI_HOST_ID,
  TIKI_SHAMAN_ID,
  TIKI_BOSS_ID,
  TIKI_VILLAGER_ID,
  TIKI_MASK_ID,
  CANOPY_FRUIT_ID,
  GROVE_IDOL_ID,
  TIKI_WOOD_ID,
  TIKI_WARRIOR_ID,
  TIKI_GUARD_ID,
  CANOPY_SATCHEL_ID,
  BARK_GREAVES_ID,
  ROOT_SANDALS_ID,
  GROVE_SPEAR_ID,
} from "../constants.js";
import {
  listVillages,
  getTownUpgrade,
  nextTownUpgradeNeed,
  isJungleBiomeId,
  readBiomeId,
} from "./grove_village.js";

/** Wave nearest host/villager/shaman after a player gift (no import from jobs). */
function waveNearestHelper(dim, loc) {
  try {
    const ents = dim.getEntities({
      location: loc,
      maxDistance: 14,
      families: ["tiki"],
    });
    for (const e of ents || []) {
      try {
        if (
          e.typeId === TIKI_HOST_ID ||
          e.typeId === TIKI_VILLAGER_ID ||
          e.typeId === TIKI_SHAMAN_ID
        ) {
          e.setProperty("tikimod:act", 3); // WAVE
          playFx(dim, e.location, "mob.villager.yes", "minecraft:heart_particle");
          return;
        }
      } catch (_) {
        /* ignore */
      }
    }
  } catch (_) {
    /* ignore */
  }
}

/** @type {Map<string, number>} */
const lastCeremonyAt = new Map();
/** @type {Map<string, number>} */
const lastFestivalAt = new Map();
/** @type {Map<string, number>} */
const lastMaskRiteAt = new Map();
/** @type {Map<string, number>} */
const lastOfferAt = new Map();
/** @type {Map<string, number>} */
const lastBoardGiftAt = new Map();
/** @type {Map<string, number>} village key → last barrel scan */
const lastOfferScanAt = new Map();
/** @type {Map<string, number>} boss id → last applied tier */
const bossTierApplied = new Map();

const CEREMONY_COOLDOWN_MS = 240000;
const FESTIVAL_COOLDOWN_MS = 300000;
const MASK_RITE_COOLDOWN_MS = 90000;
const OFFER_COOLDOWN_MS = 12000;
const BOARD_COOLDOWN_MS = 8000;

function vkey(v) {
  return `${Math.floor(v.x)},${Math.floor(v.z)}`;
}

function isNight() {
  try {
    const t = world.getTimeOfDay();
    return t >= 12500 && t < 23000;
  } catch (_) {
    return false;
  }
}

/** Deep night — moon high (ceremony window). */
function isMoonHour() {
  try {
    const t = world.getTimeOfDay();
    return t >= 16000 && t < 20000;
  } catch (_) {
    return false;
  }
}

function writeTrimmedJson(prop, obj) {
  try {
    let encoded = JSON.stringify(obj);
    if (encoded.length > 30000) {
      if (obj && typeof obj === "object" && !Array.isArray(obj)) {
        const keys = Object.keys(obj);
        const trimmed = {};
        for (const k of keys.slice(-24)) trimmed[k] = obj[k];
        obj = trimmed;
        encoded = JSON.stringify(obj);
      }
      if (encoded.length > 30000) encoded = "{}";
    }
    world.setDynamicProperty(prop, encoded);
  } catch (_) {
    /* ignore */
  }
}

function msgNear(dim, loc, text, r = 28) {
  try {
    for (const p of world.getAllPlayers()) {
      if (p.dimension.id !== dim.id) continue;
      const dx = p.location.x - loc.x;
      const dz = p.location.z - loc.z;
      if (dx * dx + dz * dz < r * r) p.sendMessage(text);
    }
  } catch (_) {
    /* ignore */
  }
}

function playFx(dim, loc, sound, particle) {
  if (!dim || !loc) return;
  const pos = {
    x: loc.x,
    y: (loc.y != null ? loc.y : 64) + 0.5,
    z: loc.z,
  };
  if (sound) {
    try {
      dim.playSound(sound, pos, { volume: 0.85, pitch: 0.9 + Math.random() * 0.15 });
    } catch (_) {
      try {
        dim.runCommand(
          `playsound ${sound} @a ${Math.floor(pos.x)} ${Math.floor(pos.y)} ${Math.floor(pos.z)} 0.85 1`
        );
      } catch (_2) {
        /* ignore */
      }
    }
  }
  if (particle) {
    try {
      dim.spawnParticle(particle, pos);
    } catch (_) {
      /* optional */
    }
  }
}

function nearestVillage(loc) {
  const list = listVillages();
  let best = null;
  let bestD = 1e12;
  for (const v of list) {
    const dx = v.x - loc.x;
    const dz = v.z - loc.z;
    const d = dx * dx + dz * dz;
    if (d < bestD) {
      bestD = d;
      best = v;
    }
  }
  return bestD < 180 * 180 ? best : null;
}

function setAct(e, act) {
  try {
    e.setProperty("tikimod:act", act);
  } catch (_) {
    /* ignore */
  }
}

/**
 * Moon drum circle — deep night at plaza when players are near.
 */
export function tryMoonCeremony(dim, v, entities) {
  if (!isNight() || !isMoonHour()) return;
  const vk = vkey(v);
  const now = Date.now();
  if ((lastCeremonyAt.get(vk) || 0) + CEREMONY_COOLDOWN_MS > now) return;

  let playersNear = false;
  for (const p of world.getAllPlayers()) {
    try {
      if (p.dimension.id !== dim.id) continue;
      const dx = p.location.x - v.x;
      const dz = p.location.z - v.z;
      if (dx * dx + dz * dz < 22 * 22) {
        playersNear = true;
        break;
      }
    } catch (_) {
      /* ignore */
    }
  }
  if (!playersNear) return;

  lastCeremonyAt.set(vk, now);
  msgNear(
    dim,
    { x: v.x, y: v.y + 1, z: v.z },
    "§6§lMoon ceremony!§r §eDrums under the canopy — the grove shares its breath.§r",
    36
  );
  playFx(
    dim,
    { x: v.x, y: v.y + 2, z: v.z },
    "mob.villager.yes",
    "minecraft:totem_particle"
  );
  // Ring of particles
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    playFx(
      dim,
      {
        x: v.x + Math.cos(ang) * 3,
        y: v.y + 1.2,
        z: v.z + Math.sin(ang) * 3,
      },
      null,
      "minecraft:basic_flame_particle"
    );
  }
  // Host + shaman wave; players get regen
  for (const e of entities || []) {
    try {
      if (!e || !e.isValid) continue;
      if (e.typeId === TIKI_HOST_ID || e.typeId === TIKI_SHAMAN_ID) {
        setAct(e, 3); // WAVE
      }
    } catch (_) {
      /* ignore */
    }
  }
  for (const p of world.getAllPlayers()) {
    try {
      if (p.dimension.id !== dim.id) continue;
      const dx = p.location.x - v.x;
      const dz = p.location.z - v.z;
      if (dx * dx + dz * dz > 22 * 22) continue;
      p.addEffect("regeneration", 120, { amplifier: 0, showParticles: true });
      p.sendMessage("§dThe drum circle steadies your spirit.§r");
    } catch (_) {
      /* ignore */
    }
  }
}

/**
 * Market festival — richer host market with fruit gifts and stall flair.
 */
export function tryMarketFestival(dim, v, host, sup) {
  const vk = vkey(v);
  const now = Date.now();
  if ((lastFestivalAt.get(vk) || 0) + FESTIVAL_COOLDOWN_MS > now) return false;
  const food = (sup.storeFood || 0) + (sup.food || 0);
  const wood = (sup.storeWood || 0) + (sup.wood || 0);
  if (food < 10 || wood < 8) return false;
  lastFestivalAt.set(vk, now);
  setAct(host, 3);
  msgNear(
    dim,
    { x: v.x, y: v.y + 1, z: v.z },
    "§6§lCanopy Fruit Festival!§r §eStalls open — trade while the drums are light.§r",
    34
  );
  playFx(
    dim,
    { x: v.x, y: v.y + 2, z: v.z },
    "random.levelup",
    "minecraft:villager_happy"
  );
  // Scatter festival fruits near plaza market stalls
  const drops = [
    [5, 5],
    [5, 9],
    [10, 5],
    [-3, 4],
  ];
  for (const [dx, dz] of drops) {
    try {
      const x = Math.floor(v.x + dx);
      const y = Math.floor(v.y + 1);
      const z = Math.floor(v.z + dz);
      // Put fruit in nearby barrel/chest if present
      const block = dim.getBlock({ x, y, z });
      const tid = (block && block.typeId) || "";
      if (tid.includes("chest") || tid.includes("barrel")) {
        const inv =
          block.getComponent("inventory") ||
          block.getComponent("minecraft:inventory");
        if (inv && inv.container) {
          inv.container.addItem(new ItemStack(CANOPY_FRUIT_ID, 2));
        }
      } else {
        dim.spawnItem(new ItemStack(CANOPY_FRUIT_ID, 1), {
          x: x + 0.5,
          y: y + 0.2,
          z: z + 0.5,
        });
      }
    } catch (_) {
      /* ignore */
    }
  }
  // Temporary torch ring — plaza only, never on a walk path
  const half = Math.max(8, (v.size || 40) / 2 - 4);
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const tx = Math.floor(v.x + Math.cos(ang) * 4);
    const tz = Math.floor(v.z + Math.sin(ang) * 4);
    const dx = tx - v.x;
    const dz = tz - v.z;
    if (dx * dx + dz * dz > half * half) continue;
    try {
      const floor = dim.getBlock({ x: tx, y: Math.floor(v.y), z: tz });
      const fid = (floor && floor.typeId) || "";
      if (fid.includes("path") || fid.includes("rail") || fid.includes("chest")) {
        continue;
      }
      const above = dim.getBlock({ x: tx, y: Math.floor(v.y + 1), z: tz });
      if (above && (above.typeId || "").includes("air")) {
        dim.runCommand(
          `setblock ${tx} ${Math.floor(v.y + 1)} ${tz} tikimod:tiki_torch`
        );
      }
    } catch (_) {
      /* ignore */
    }
  }
  return true;
}

/**
 * Spirit path marker (scout whisper post).
 */
export function placeSpiritMarker(dim, x, y, z) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  try {
    dim.runCommand(`setblock ${xi} ${yi} ${zi} dirt_path`);
    dim.runCommand(`setblock ${xi} ${yi + 1} ${zi} mossy_cobblestone`);
    dim.runCommand(`setblock ${xi} ${yi + 2} ${zi} oak_fence`);
    dim.runCommand(`setblock ${xi} ${yi + 3} ${zi} tikimod:tiki_torch`);
  } catch (_) {
    /* ignore */
  }
}

/**
 * Apply boss awakening tier from town upgrade.
 */
export function applyBossTier(dim, v, bosses) {
  if (!bosses || bosses.length === 0) return;
  let tier = 0;
  try {
    const st = getTownUpgrade(v);
    tier = Math.min(3, Math.max(0, st.tier || 0));
  } catch (_) {
    tier = 0;
  }
  for (const b of bosses) {
    try {
      if (!b || !b.isValid) continue;
      const id = String(b.id);
      if (bossTierApplied.get(id) === tier) continue;
      b.triggerEvent(`tikimod:boss_tier_${tier}`);
      bossTierApplied.set(id, tier);
      if (tier >= 1) {
        msgNear(
          dim,
          b.location,
          `§6The iron heart of the grove swells — boss awakens to tier ${tier}.§r`,
          28
        );
        playFx(dim, b.location, "random.levelup", "minecraft:totem_particle");
      }
    } catch (_) {
      /* ignore */
    }
  }
}

/**
 * Mask rite: wear tiki_mask near plaza / grotto / spirit shrine.
 */
export function tryMaskRites(dim) {
  if (!isNight() && Math.random() > 0.4) return;
  for (const p of world.getAllPlayers()) {
    try {
      if (p.dimension.id !== dim.id) continue;
      const now = Date.now();
      if ((lastMaskRiteAt.get(p.name) || 0) + MASK_RITE_COOLDOWN_MS > now) {
        continue;
      }
      const eq =
        p.getComponent("equippable") || p.getComponent("minecraft:equippable");
      if (!eq || !eq.getEquipment) continue;
      const head = eq.getEquipment(EquipmentSlot.Head);
      const hand = eq.getEquipment(EquipmentSlot.Mainhand);
      const wears =
        (head && head.typeId === TIKI_MASK_ID) ||
        (hand && hand.typeId === TIKI_MASK_ID);
      if (!wears) continue;
      const v = nearestVillage(p.location);
      if (!v) continue;
      const dx = p.location.x - v.x;
      const dz = p.location.z - v.z;
      // Near plaza or registered grotto
      const nearPlaza = dx * dx + dz * dz < 14 * 14;
      const gx = v.grottoX != null ? v.grottoX : v.x - 16;
      const gz = v.grottoZ != null ? v.grottoZ : v.z - 14;
      const dgx = p.location.x - gx;
      const dgz = p.location.z - gz;
      const nearGrotto = dgx * dgx + dgz * dgz < 10 * 10;
      if (!nearPlaza && !nearGrotto) continue;
      lastMaskRiteAt.set(p.name, now);
      p.addEffect("night_vision", 200, { amplifier: 0, showParticles: false });
      p.addEffect("absorption", 100, { amplifier: 0, showParticles: true });
      playFx(p.dimension, p.location, "mob.evocation_illager.prepare_attack", "minecraft:totem_particle");
      p.sendMessage(
        "§5§lMask rite:§r §dThe carved face opens spirit sight — monsters glow in the mind's eye.§r"
      );
      // Soft "sight" — particles on nearby monsters
      try {
        const threats = dim.getEntities({
          location: p.location,
          maxDistance: 24,
          families: ["monster"],
        });
        for (const m of threats || []) {
          playFx(dim, m.location, null, "minecraft:villager_happy");
        }
      } catch (_) {
        /* ignore */
      }
    } catch (_) {
      /* ignore */
    }
  }
}

function classifyGiftId(id) {
  if (!id) return null;
  if (
    id.includes("log") ||
    id.includes("plank") ||
    id.includes("bamboo") ||
    id === TIKI_WOOD_ID ||
    id.includes("sapling")
  ) {
    return "wood";
  }
  if (
    id.includes("cobble") ||
    id.includes("stone") ||
    id.includes("iron") ||
    id.includes("coal") ||
    id.includes("raw_") ||
    id.includes("ore") ||
    id.includes("ingot")
  ) {
    return "ore";
  }
  if (
    id === CANOPY_FRUIT_ID ||
    id.includes("wheat") ||
    id.includes("bread") ||
    id.includes("apple") ||
    id.includes("carrot") ||
    id.includes("berry") ||
    id.includes("potato")
  ) {
    return "food";
  }
  if (id === GROVE_IDOL_ID || id === TIKI_MASK_ID) return "idol";
  return null;
}

function kinGiftBonus(player) {
  const n = armorCount(player);
  if (n >= 4) return 3;
  if (n >= 2) return 1;
  return 0;
}

function creditPlayerGift(player, v, kind, n, source) {
  const qty = Math.max(1, n | 0);
  const storeKind = kind === "idol" ? "wood" : kind;
  bumpVillageOffer(v, storeKind, kind === "idol" ? qty * 4 : qty);
  const bonus = kinGiftBonus(player);
  const pts = Math.max(1, Math.ceil(qty / 2) + (kind === "idol" ? 6 : 0) + bonus);
  const favor = addPlayerFavor(player.name, pts);
  const kin =
    bonus > 0 ? " §2Kin of the Canopy bonus.§r" : "";
  player.sendMessage(
    `§6§l${source}:§r §7${kind} tribute accepted. Guest favor ${favor}/100.${kin}§r`
  );
  player.sendMessage(`§d${formatFavorLine(player.name)}§r`);
  return favor;
}

function isJobStockContainer(v, bl) {
  const near = (x, z) =>
    x != null &&
    z != null &&
    Math.abs(bl.x - x) < 0.6 &&
    Math.abs(bl.z - z) < 0.6;
  return (
    near(v.mx, v.mz) ||
    near(v.gx, v.gz) ||
    near(v.sx, v.sz) ||
    near(v.woodX, v.storeZ != null ? v.storeZ : v.sz) ||
    near(v.oreX, v.storeZ != null ? v.storeZ : v.sz) ||
    near(v.foodX, v.storeZ != null ? v.storeZ : v.sz)
  );
}

function tallyGiftsFromContainer(block, consume) {
  const tallied = { wood: 0, ore: 0, food: 0, idol: 0 };
  try {
    const inv =
      block.getComponent("inventory") ||
      block.getComponent("minecraft:inventory");
    const c = inv && inv.container;
    if (!c) return tallied;
    for (let i = 0; i < c.size; i++) {
      const it = c.getItem(i);
      if (!it) continue;
      const kind = classifyGiftId(it.typeId || "");
      if (!kind) continue;
      tallied[kind] += it.amount || 1;
      if (!consume) continue;
      try {
        c.setItem(i, undefined);
      } catch (_) {
        try {
          c.setItem(i, null);
        } catch (_2) {
          /* leave item if we cannot clear */
        }
      }
    }
  } catch (_) {
    /* ignore */
  }
  return tallied;
}

function offeringSpots(v) {
  const ox = Math.floor(v.offerX != null ? v.offerX : v.x);
  const oy = Math.floor(v.offerY != null ? v.offerY : v.y + 1);
  const oz = Math.floor(v.offerZ != null ? v.offerZ : v.z + 6);
  const bx = Math.floor(
    v.boardX != null ? v.boardX : v.sx != null ? v.sx - 2 : v.x - 8
  );
  const by = Math.floor(v.boardY != null ? v.boardY : v.y + 1);
  const bz = Math.floor(
    v.boardZ != null ? v.boardZ : v.sz != null ? v.sz : v.z + 6
  );
  const mx = Math.floor(v.mx != null ? v.mx : v.x + 20);
  const my = Math.floor(v.my != null ? v.my : v.y + 1);
  const mz = Math.floor(v.mz != null ? v.mz : v.z);
  return [
    { x: ox - 1, y: oy, z: oz, source: "Offering court" },
    { x: ox + 1, y: oy, z: oz, source: "Offering court" },
    { x: bx + 1, y: by, z: bz, source: "Request board" },
    { x: mx - 1, y: my, z: mz + 2, source: "Mine shrine" },
  ];
}

function nearestPlayerTo(dim, x, y, z, maxD) {
  let best = null;
  let bestD = maxD * maxD;
  try {
    const players = dim.getPlayers({
      location: { x: x + 0.5, y, z: z + 0.5 },
      maxDistance: maxD,
    });
    for (const p of players || []) {
      const dx = p.location.x - x;
      const dy = (p.location.y || 0) - y;
      const dz = p.location.z - z;
      const d = dx * dx + dy * dy * 0.25 + dz * dz;
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
  } catch (_) {
    try {
      for (const p of world.getAllPlayers()) {
        if (!p || !p.location) continue;
        const dx = p.location.x - x;
        const dz = p.location.z - z;
        const d = dx * dx + dz * dz;
        if (d < bestD) {
          bestD = d;
          best = p;
        }
      }
    } catch (_2) {
      /* ignore */
    }
  }
  return best;
}

/**
 * Drain offering / board / shrine barrels and credit the nearest player.
 * Job chests (mine deposit, shelves) are skipped.
 */
export function scanVillageGifts(dim, v) {
  if (!dim || !v) return;
  const now = Date.now();
  const vk = vkey(v);
  if ((lastOfferScanAt.get(vk) || 0) + 4000 > now) return;
  lastOfferScanAt.set(vk, now);
  for (const spot of offeringSpots(v)) {
    try {
      const block = dim.getBlock({
        x: Math.floor(spot.x),
        y: Math.floor(spot.y),
        z: Math.floor(spot.z),
      });
      if (!block) continue;
      const tid = block.typeId || "";
      if (!tid.includes("barrel") && !tid.includes("chest")) continue;
      if (isJobStockContainer(v, { x: spot.x, y: spot.y, z: spot.z })) continue;
      const peek = tallyGiftsFromContainer(block, false);
      if (peek.wood + peek.ore + peek.food + peek.idol <= 0) continue;
      const player = nearestPlayerTo(dim, spot.x, spot.y, spot.z, 32);
      if (!player) continue;
      const pulled = tallyGiftsFromContainer(block, true);
      for (const kind of ["wood", "ore", "food", "idol"]) {
        if (pulled[kind] > 0) {
          creditPlayerGift(player, v, kind, pulled[kind], spot.source);
        }
      }
    } catch (_) {
      /* ignore */
    }
  }
}

/**
 * Player deposits at request board / mine shrine / plaza offering court.
 * Accepts items already in the barrel (vanilla put-in) OR a gift in hand.
 * @returns {boolean} handled
 */
export function tryPlayerVillageOffer(player, block) {
  if (!player || !block) return false;
  const dim = player.dimension;
  const bl = block.location;
  const tid = block.typeId || "";
  const v = nearestVillage(bl);
  if (!v) return false;

  const eq =
    player.getComponent("equippable") ||
    player.getComponent("minecraft:equippable");
  const item = eq && eq.getEquipment ? eq.getEquipment(EquipmentSlot.Mainhand) : null;
  const id = item && item.typeId ? item.typeId : "";

  // Mine shrine barrel sits north of the deposit chest, not the job chest itself
  const mx = v.mx != null ? v.mx : v.x + 20;
  const mz = v.mz != null ? v.mz : v.z;
  const shrineX = mx - 1;
  const shrineZ = mz + 2;
  const nearMineShrine =
    (bl.x - shrineX) * (bl.x - shrineX) + (bl.z - shrineZ) * (bl.z - shrineZ) <
    3.2 * 3.2;
  const bx = v.boardX != null ? v.boardX : (v.sx != null ? v.sx - 2 : v.x - 8);
  const bz = v.boardZ != null ? v.boardZ : (v.sz != null ? v.sz : v.z + 6);
  const nearBoard =
    (bl.x - bx) * (bl.x - bx) + (bl.z - bz) * (bl.z - bz) < 5 * 5;
  const ox = v.offerX != null ? v.offerX : v.x;
  const oz = v.offerZ != null ? v.offerZ : v.z + 6;
  const nearOffer =
    (bl.x - ox) * (bl.x - ox) + (bl.z - oz) * (bl.z - oz) < 6 * 6;

  const isContainer =
    tid.includes("barrel") || tid.includes("chest") || tid.includes("composter");
  if (!isContainer && !tid.includes("sign") && !tid.includes("fence") && !tid.includes("gold") && !tid.includes("tiki_wood") && !tid.includes("pumpkin")) {
    return false;
  }
  if (!nearMineShrine && !nearBoard && !nearOffer) return false;
  if (isContainer && isJobStockContainer(v, bl)) return false;

  const now = Date.now();
  const key = `${player.name}:${Math.floor(bl.x)},${Math.floor(bl.z)}`;
  if ((lastOfferAt.get(key) || 0) + OFFER_COOLDOWN_MS > now) return false;

  const source = nearOffer
    ? "Offering court"
    : nearMineShrine
      ? "Mine shrine"
      : "Request board";

  let credited = false;
  if (isContainer) {
    try {
      system.runTimeout(() => {
        try {
          lastOfferScanAt.delete(vkey(v));
          scanVillageGifts(dim, v);
        } catch (_) {
          /* ignore */
        }
      }, 40);
    } catch (_) {
      /* ignore */
    }
    const peek = tallyGiftsFromContainer(block, false);
    if (peek.wood + peek.ore + peek.food + peek.idol > 0) {
      player.sendMessage(
        `§e§l${source}:§r §7Tribute in the barrel — the grove takes it in a moment. Guest favor: ${formatFavorLine(player.name)}§r`
      );
      return true;
    }
  }

  const handKind = classifyGiftId(id);
  if (handKind && item) {
    try {
      if (item.amount > 1) {
        item.amount -= 1;
        eq.setEquipment(EquipmentSlot.Mainhand, item);
      } else {
        eq.setEquipment(EquipmentSlot.Mainhand, undefined);
      }
      creditPlayerGift(player, v, handKind, 1, source);
      credited = true;
    } catch (_) {
      /* ignore consume fail */
    }
  }

  if (!credited) {
    if (nearOffer || nearMineShrine || nearBoard) {
      player.sendMessage(
        `§e§l${source}:§r §7Put wood, stone, fruit, or a grove idol in these barrels. Guest favor: ${formatFavorLine(player.name)}§r`
      );
      return true;
    }
    return false;
  }

  lastOfferAt.set(key, now);
  lastBoardGiftAt.set(key, now);
  playFx(
    dim,
    bl,
    nearOffer ? "random.levelup" : "random.orb",
    "minecraft:villager_happy"
  );
  if (nearMineShrine && handKind === "idol") {
    try {
      player.addEffect("haste", 200, { amplifier: 0, showParticles: true });
    } catch (_) {
      /* ignore */
    }
  }
  if (nearOffer) {
    const st = getTownUpgrade(v);
    const cur = st.tier || 0;
    if (cur >= 3) {
      player.sendMessage("§aThis grove already stands at tier 3.§r");
    } else {
      const next = cur + 1;
      const costW = 8 + next * 6;
      const costO = 6 + next * 8;
      player.sendMessage(
        `§eNext walls (tier ${next}):§r §7need ${costW} store wood and ${costO} store ore, plus a deeper mine.§r`
      );
    }
  }
  waveNearestHelper(dim, { x: bl.x, y: bl.y, z: bl.z });
  return true;
}

const OFFER_PROP = "tikimod:village_offers";

function bumpVillageOffer(v, kind, n) {
  try {
    let all = {};
    const raw = world.getDynamicProperty(OFFER_PROP);
    if (typeof raw === "string" && raw.length > 2) {
      try {
        all = JSON.parse(raw);
      } catch (_) {
        all = {};
      }
    }
    const k = vkey(v);
    if (!all[k]) all[k] = { wood: 0, ore: 0, food: 0 };
    all[k][kind] = (all[k][kind] || 0) + n;
    writeTrimmedJson(OFFER_PROP, all);
  } catch (_) {
    /* ignore */
  }
}

/**
 * Pull pending player offerings into village supplies (called from jobs).
 */
export function drainVillageOffers(v, sup) {
  try {
    const raw = world.getDynamicProperty(OFFER_PROP);
    if (typeof raw !== "string") return;
    const all = JSON.parse(raw);
    const k = vkey(v);
    const o = all[k];
    if (!o) return;
    if (o.wood) {
      sup.wood = (sup.wood || 0) + o.wood;
      sup.storeWood = (sup.storeWood || 0) + Math.floor(o.wood / 2);
    }
    if (o.ore) {
      sup.ore = (sup.ore || 0) + o.ore;
      sup.storeOre = (sup.storeOre || 0) + Math.floor(o.ore / 2);
    }
    if (o.food) {
      sup.food = (sup.food || 0) + o.food;
      sup.storeFood = (sup.storeFood || 0) + o.food;
    }
    all[k] = { wood: 0, ore: 0, food: 0 };
    writeTrimmedJson(OFFER_PROP, all);
  } catch (_) {
    /* ignore */
  }
}

/**
 * Elevated vine/stilt bridge segment (builder expansion).
 */
export function placeVineBridgeSegment(dim, x, y, z, alongX) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  try {
    // Stilts
    dim.runCommand(`setblock ${xi} ${yi + 1} ${zi} jungle_log`);
    dim.runCommand(`setblock ${xi} ${yi + 2} ${zi} jungle_log`);
    dim.runCommand(`setblock ${xi} ${yi + 3} ${zi} jungle_planks`);
    if (alongX) {
      dim.runCommand(`setblock ${xi + 1} ${yi + 3} ${zi} jungle_planks`);
      dim.runCommand(`setblock ${xi + 1} ${yi + 4} ${zi} jungle_fence`);
      dim.runCommand(`setblock ${xi} ${yi + 4} ${zi} jungle_fence`);
    } else {
      dim.runCommand(`setblock ${xi} ${yi + 3} ${zi + 1} jungle_planks`);
      dim.runCommand(`setblock ${xi} ${yi + 4} ${zi + 1} jungle_fence`);
      dim.runCommand(`setblock ${xi} ${yi + 4} ${zi} jungle_fence`);
    }
    // Vine accent
    dim.runCommand(`setblock ${xi} ${yi + 2} ${zi + 1} vine`);
  } catch (_) {
    /* ignore */
  }
}

// =====================================================================
// Colony expansion v2.0 — status board, decrees, totems, festivals,
// spirit animals, grotto quest, favor ledger, realm settings
// =====================================================================

const STATUS_COOLDOWN_MS = 90000;
const DECREE_COOLDOWN_MS = 120000;
const FESTIVAL_SEASON_MS = 600000;
const SPIRIT_ANIMAL_COOLDOWN_MS = 180000;
const TOTEM_PROP = "tikimod:totem_tier";
const FAVOR_LEDGER_PROP = "tikimod:player_favor";
const SETTINGS_PROP = "tikimod:realm_settings";
const DECREE_PROP = "tikimod:active_decree";

/** @type {Map<string, number>} */
const lastStatusAt = new Map();
/** @type {Map<string, number>} */
const lastDecreeAt = new Map();
/** @type {Map<string, number>} */
const lastSpiritAt = new Map();
/** @type {Map<string, number>} */
const lastSeasonFestAt = new Map();
/** @type {Map<string, number>} */
const lastGrottoQuestAt = new Map();

export function getRealmSettings() {
  try {
    const raw = world.getDynamicProperty(SETTINGS_PROP);
    if (typeof raw === "string" && raw.length > 2) {
      const o = JSON.parse(raw);
      return {
        worldgenOutposts: o.worldgenOutposts !== false,
        chatQuiet: !!o.chatQuiet,
        spiritAnimals: o.spiritAnimals !== false,
      };
    }
  } catch (_) {
    /* ignore */
  }
  return { worldgenOutposts: true, chatQuiet: false, spiritAnimals: true };
}

export function setRealmSettings(partial) {
  const cur = getRealmSettings();
  const next = { ...cur, ...partial };
  try {
    writeTrimmedJson(SETTINGS_PROP, next);
  } catch (_) {
    /* ignore */
  }
  return next;
}

/** Cycle realm settings (host + stick). */
export function cycleRealmSetting(player) {
  const s = getRealmSettings();
  // cycle: worldgen → chatQuiet → spiritAnimals → worldgen
  if (s.worldgenOutposts && !s.chatQuiet) {
    setRealmSettings({ chatQuiet: true });
    player.sendMessage("§e§lRealm setting:§r §7Quiet chat mode ON (less industry spam).§r");
  } else if (s.chatQuiet && s.spiritAnimals) {
    setRealmSettings({ spiritAnimals: false, chatQuiet: false });
    player.sendMessage("§e§lRealm setting:§r §7Spirit animals OFF.§r");
  } else if (!s.spiritAnimals) {
    setRealmSettings({ spiritAnimals: true, worldgenOutposts: false });
    player.sendMessage("§e§lRealm setting:§r §7Exploration outposts OFF.§r");
  } else {
    setRealmSettings({
      worldgenOutposts: true,
      chatQuiet: false,
      spiritAnimals: true,
    });
    player.sendMessage(
      "§e§lRealm setting:§r §aAll features ON (outposts, chat, spirit animals).§r"
    );
  }
  return true;
}

/** Per-player favor ledger 0–100. */
export function getPlayerFavor(name) {
  try {
    const raw = world.getDynamicProperty(FAVOR_LEDGER_PROP);
    if (typeof raw !== "string") return 0;
    const all = JSON.parse(raw);
    return Math.min(100, Math.max(0, all[name] || 0));
  } catch (_) {
    return 0;
  }
}

export function addPlayerFavor(name, delta) {
  try {
    let all = {};
    const raw = world.getDynamicProperty(FAVOR_LEDGER_PROP);
    if (typeof raw === "string" && raw.length > 2) {
      try {
        all = JSON.parse(raw);
      } catch (_) {
        all = {};
      }
    }
    all[name] = Math.min(100, Math.max(0, (all[name] || 0) + delta));
    writeTrimmedJson(FAVOR_LEDGER_PROP, all);
    return all[name];
  } catch (_) {
    return 0;
  }
}

export function getTotemTier(v) {
  try {
    const raw = world.getDynamicProperty(TOTEM_PROP);
    if (typeof raw !== "string") return 0;
    const all = JSON.parse(raw);
    return all[vkey(v)] || 0;
  } catch (_) {
    return 0;
  }
}

export function setTotemTier(v, tier) {
  try {
    let all = {};
    const raw = world.getDynamicProperty(TOTEM_PROP);
    if (typeof raw === "string" && raw.length > 2) {
      try {
        all = JSON.parse(raw);
      } catch (_) {
        all = {};
      }
    }
    all[vkey(v)] = Math.min(3, Math.max(0, tier));
    writeTrimmedJson(TOTEM_PROP, all);
  } catch (_) {
    /* ignore */
  }
}

/** Active chief decree: dig|food|peace|null + until ms */
export function getActiveDecree(v) {
  try {
    const raw = world.getDynamicProperty(DECREE_PROP);
    if (typeof raw !== "string") return null;
    const all = JSON.parse(raw);
    const d = all[vkey(v)];
    if (!d || !d.until || d.until < Date.now()) return null;
    return d;
  } catch (_) {
    return null;
  }
}

export function setActiveDecree(v, kind, durationMs) {
  try {
    let all = {};
    const raw = world.getDynamicProperty(DECREE_PROP);
    if (typeof raw === "string" && raw.length > 2) {
      try {
        all = JSON.parse(raw);
      } catch (_) {
        all = {};
      }
    }
    all[vkey(v)] = { kind, until: Date.now() + durationMs };
    writeTrimmedJson(DECREE_PROP, all);
  } catch (_) {
    /* ignore */
  }
}

/**
 * Colony status board — stock, mine depth, tier, population, favor.
 */
export function announceColonyStatus(dim, v, sup, pop, mineDepth) {
  const settings = getRealmSettings();
  if (settings.chatQuiet) return;
  const vk = vkey(v);
  const now = Date.now();
  if ((lastStatusAt.get(vk) || 0) + STATUS_COOLDOWN_MS > now) return;
  lastStatusAt.set(vk, now);
  const st = (() => {
    try {
      return getTownUpgrade(v);
    } catch (_) {
      return { tier: 0 };
    }
  })();
  const totem = getTotemTier(v);
  const decree = getActiveDecree(v);
  const spec = v.spec || v.kind || "grove";
  const need = nextTownUpgradeNeed(v, sup, mineDepth);
  const lines = [
    `§6§lGrove status§r §7(${spec})§r`,
    `§7Tier ${st.tier || 0} · Totem ${totem} · Pop ${pop || "?"} · Mine depth ~${mineDepth || 0}§r`,
    `§eWood§r ${sup.storeWood || 0}/${sup.wood || 0} · §7Ore§r ${sup.storeOre || 0}/${sup.ore || 0} · §aFood§r ${sup.storeFood || 0}`,
  ];
  if (!need.done) {
    lines.push(
      need.ready
        ? `§aUpgrade ready§r §7→ tier ${need.want} (walls will rise)§r`
        : `§eNext upgrade§r §7tier ${need.want}: ${need.costW} wood / ${need.costO} ore (have ${need.wood}/${need.ore})§r`
    );
  }
  if (decree) {
    lines.push(`§dDecree:§r ${decree.kind} §7(active)§r`);
  }
  const board =
    v.boardX != null
      ? { x: v.boardX, y: v.y + 1, z: v.boardZ }
      : { x: v.x, y: v.y + 1, z: v.z };
  for (const line of lines) {
    msgNear(dim, board, line, 32);
  }
}

/**
 * Chief decree — empty-hand interact with chief.
 * Cycles dig speed fantasy / food / peace regen.
 */
export function tryChiefDecree(player, entity) {
  if (!player || !entity) return false;
  if (entity.typeId !== "tikimod:tiki_chief") return false;
  // Only empty hand
  try {
    const eq =
      player.getComponent("equippable") ||
      player.getComponent("minecraft:equippable");
    const item = eq && eq.getEquipment ? eq.getEquipment(EquipmentSlot.Mainhand) : null;
    if (item) return false;
  } catch (_) {
    return false;
  }
  const v = nearestVillage(player.location);
  if (!v) {
    player.sendMessage("§7No grove nearby to decree over.§r");
    return true;
  }
  const now = Date.now();
  if ((lastDecreeAt.get(player.name) || 0) + DECREE_COOLDOWN_MS > now) {
    player.sendMessage("§7The chief already spoke — wait for the drums to settle.§r");
    return true;
  }
  lastDecreeAt.set(player.name, now);
  const kinds = ["dig", "food", "peace"];
  const prev = getActiveDecree(v);
  let idx = 0;
  if (prev && prev.kind) {
    idx = (kinds.indexOf(prev.kind) + 1) % kinds.length;
  }
  const kind = kinds[idx];
  setActiveDecree(v, kind, 180000);
  addPlayerFavor(player.name, 2);
  const msgs = {
    dig: "§6§lChief decree: Deep Work!§r §7Miners dig with spirit fire (faster ore).§r",
    food: "§6§lChief decree: Full Bowls!§r §7Farms and kitchens fill faster.§r",
    peace: "§6§lChief decree: Quiet Canopy!§r §7Regen near the plaza for a time.§r",
  };
  player.sendMessage(msgs[kind] || "§6The chief raises a hand.§r");
  msgNear(
    player.dimension,
    entity.location,
    msgs[kind] || "§6A decree is spoken.§r",
    28
  );
  playFx(player.dimension, entity.location, "random.levelup", "minecraft:totem_particle");
  try {
    entity.setProperty("tikimod:act", 3);
  } catch (_) {
    /* ignore */
  }
  if (kind === "peace") {
    try {
      player.addEffect("regeneration", 200, { amplifier: 0, showParticles: true });
    } catch (_) {
      /* ignore */
    }
  }
  return true;
}

/**
 * Place / upgrade totem at plaza shrine — player holds grove_idol near plaza.
 */
export function tryTotemUpgrade(player, block) {
  if (!player || !block) return false;
  const eq =
    player.getComponent("equippable") ||
    player.getComponent("minecraft:equippable");
  const item = eq && eq.getEquipment ? eq.getEquipment(EquipmentSlot.Mainhand) : null;
  if (!item || item.typeId !== GROVE_IDOL_ID) return false;
  const v = nearestVillage(block.location);
  if (!v) return false;
  const dx = block.location.x - v.x;
  const dz = block.location.z - v.z;
  if (dx * dx + dz * dz > 18 * 18) return false;
  const tid = block.typeId || "";
  if (
    !tid.includes("pumpkin") &&
    !tid.includes("tiki_wood") &&
    !tid.includes("log") &&
    !tid.includes("fence")
  ) {
    return false;
  }
  let tier = getTotemTier(v);
  if (tier >= 3) {
    player.sendMessage("§7The great totem is already complete.§r");
    return true;
  }
  // consume idol
  try {
    if (item.amount > 1) {
      item.amount -= 1;
      eq.setEquipment(EquipmentSlot.Mainhand, item);
    } else {
      eq.setEquipment(EquipmentSlot.Mainhand, undefined);
    }
  } catch (_) {
    /* ignore */
  }
  tier += 1;
  setTotemTier(v, tier);
  addPlayerFavor(player.name, 5);
  // Visual grow
  const x = Math.floor(v.x);
  const y = Math.floor(v.y + 1);
  const z = Math.floor(v.z - 3);
  try {
    const dim = player.dimension;
    dim.runCommand(`setblock ${x} ${y} ${z} tikimod:tiki_wood`);
    dim.runCommand(`setblock ${x} ${y + 1} ${z} tikimod:tiki_wood`);
    if (tier >= 2) dim.runCommand(`setblock ${x} ${y + 2} ${z} carved_pumpkin`);
    if (tier >= 3) {
      dim.runCommand(`setblock ${x} ${y + 3} ${z} tikimod:tiki_torch`);
      dim.runCommand(`setblock ${x + 1} ${y + 1} ${z} tikimod:tiki_torch`);
      dim.runCommand(`setblock ${x - 1} ${y + 1} ${z} tikimod:tiki_torch`);
    }
  } catch (_) {
    /* ignore */
  }
  player.sendMessage(
    `§6§lTotem rises to tier ${tier}!§r §eThe grove grows stronger.§r`
  );
  playFx(
    player.dimension,
    { x: v.x, y: v.y + 2, z: v.z },
    "random.levelup",
    "minecraft:totem_particle"
  );
  return true;
}

/**
 * Seasonal festival calendar — day-index rotates moon/harvest/rain themes.
 */
export function trySeasonalFestival(dim, v, sup) {
  const settings = getRealmSettings();
  if (settings.chatQuiet) return;
  const vk = vkey(v);
  const now = Date.now();
  if ((lastSeasonFestAt.get(vk) || 0) + FESTIVAL_SEASON_MS > now) return;
  let day = 0;
  try {
    day = Math.floor(world.getAbsoluteTime() / 24000);
  } catch (_) {
    day = 0;
  }
  const season = day % 3; // 0 moon, 1 harvest, 2 rain
  // Only fire sometimes during day
  if (isNight()) return;
  if (Math.random() > 0.25) return;
  if (season === 1 && (sup.storeFood || 0) < 4) return;
  lastSeasonFestAt.set(vk, now);
  if (season === 0) {
    msgNear(
      dim,
      { x: v.x, y: v.y + 1, z: v.z },
      "§5§lMoon Festival:§r §dLanterns and quiet drums under the canopy.§r",
      32
    );
  } else if (season === 1) {
    msgNear(
      dim,
      { x: v.x, y: v.y + 1, z: v.z },
      "§6§lHarvest Festival:§r §eFruit and bread shared at the stalls.§r",
      32
    );
    sup.storeFood = (sup.storeFood || 0) + 3;
  } else {
    msgNear(
      dim,
      { x: v.x, y: v.y + 1, z: v.z },
      "§3§lRain Festival:§r §7The grove thanks the storm — farms flourish.§r",
      32
    );
    sup.storeFood = (sup.storeFood || 0) + 2;
    sup.storeWood = (sup.storeWood || 0) + 1;
  }
  playFx(
    dim,
    { x: v.x, y: v.y + 2, z: v.z },
    "mob.villager.yes",
    "minecraft:villager_happy"
  );
}

/**
 * Spirit animals — parrot / ocelot familiars near plaza (rare).
 */
export function trySpawnSpiritAnimals(dim, v) {
  const settings = getRealmSettings();
  if (!settings.spiritAnimals) return;
  const vk = vkey(v);
  const now = Date.now();
  if ((lastSpiritAt.get(vk) || 0) + SPIRIT_ANIMAL_COOLDOWN_MS > now) return;
  if (Math.random() > 0.2) return;
  lastSpiritAt.set(vk, now);
  const kinds = ["minecraft:parrot", "minecraft:ocelot"];
  const kind = kinds[Math.floor(Math.random() * kinds.length)];
  const x = v.x + (Math.random() * 6 - 3);
  const y = v.y + 1;
  const z = v.z + (Math.random() * 6 - 3);
  try {
    dim.spawnEntity(kind, { x, y, z });
    msgNear(
      dim,
      { x, y, z },
      kind.includes("parrot")
        ? "§aA spirit parrot settles in the canopy.§r"
        : "§aA spirit ocelot pads through the grove.§r",
      20
    );
  } catch (_) {
    try {
      dim.runCommand(
        `summon ${kind.replace("minecraft:", "")} ${Math.floor(x)} ${Math.floor(y)} ${Math.floor(z)}`
      );
    } catch (_2) {
      /* ignore */
    }
  }
}

/**
 * Grotto pearl quest — offer nautilus shell or heart of the sea or prismarine.
 */
export function tryGrottoPearlQuest(player, block) {
  if (!player || !block) return false;
  const v = nearestVillage(block.location);
  if (!v || v.grottoX == null) return false;
  const gx = v.grottoX;
  const gz = v.grottoZ;
  const dx = block.location.x - gx;
  const dz = block.location.z - gz;
  if (dx * dx + dz * dz > 8 * 8) return false;
  const eq =
    player.getComponent("equippable") ||
    player.getComponent("minecraft:equippable");
  const item = eq && eq.getEquipment ? eq.getEquipment(EquipmentSlot.Mainhand) : null;
  if (!item) return false;
  const id = item.typeId || "";
  const ok =
    id.includes("nautilus") ||
    id.includes("heart_of_the_sea") ||
    id.includes("prismarine") ||
    id.includes("pearl");
  if (!ok) return false;
  const now = Date.now();
  if ((lastGrottoQuestAt.get(player.name) || 0) + 60000 > now) {
    player.sendMessage("§7The spring still shimmers from your last offering.§r");
    return true;
  }
  lastGrottoQuestAt.set(player.name, now);
  try {
    if (item.amount > 1) {
      item.amount -= 1;
      eq.setEquipment(EquipmentSlot.Mainhand, item);
    } else {
      eq.setEquipment(EquipmentSlot.Mainhand, undefined);
    }
  } catch (_) {
    /* ignore */
  }
  const favor = addPlayerFavor(player.name, 8);
  try {
    player.addEffect("water_breathing", 400, {
      amplifier: 0,
      showParticles: true,
    });
    player.addEffect("regeneration", 100, { amplifier: 0, showParticles: true });
  } catch (_) {
    /* ignore */
  }
  try {
    player.dimension.spawnItem(new ItemStack(CANOPY_FRUIT_ID, 3), {
      x: player.location.x,
      y: player.location.y + 0.5,
      z: player.location.z,
    });
    player.dimension.spawnItem(new ItemStack(GROVE_IDOL_ID, 1), {
      x: player.location.x + 0.3,
      y: player.location.y + 0.5,
      z: player.location.z,
    });
  } catch (_) {
    /* ignore */
  }
  player.sendMessage(
    `§3§lGrotto blessing!§r §bThe spirit spring accepts your offering. Favor ${favor}.§r`
  );
  playFx(
    player.dimension,
    { x: gx, y: v.y + 1, z: gz },
    "random.orb",
    "minecraft:totem_particle"
  );
  return true;
}

/**
 * Village-level rites pulse (from jobs).
 * @param {number} [pop]
 * @param {number} [mineDepth]
 */
export function runVillageRites(dim, v, entities, sup, pop, mineDepth) {
  drainVillageOffers(v, sup);
  // Totem bonus: passive food/wood drip
  const totem = getTotemTier(v);
  if (totem >= 1 && Math.random() < 0.15) {
    sup.storeFood = (sup.storeFood || 0) + 1;
  }
  if (totem >= 2 && Math.random() < 0.12) {
    sup.storeWood = (sup.storeWood || 0) + 1;
  }
  if (totem >= 3 && Math.random() < 0.1) {
    sup.storeOre = (sup.storeOre || 0) + 1;
  }
  // Decree: food buff
  const decree = getActiveDecree(v);
  if (decree && decree.kind === "food" && Math.random() < 0.2) {
    sup.storeFood = (sup.storeFood || 0) + 2;
  }
  const bosses = [];
  for (const e of entities || []) {
    try {
      if (e && e.isValid && e.typeId === TIKI_BOSS_ID) bosses.push(e);
    } catch (_) {
      /* ignore */
    }
  }
  applyBossTier(dim, v, bosses);
  tryMoonCeremony(dim, v, entities);
  trySeasonalFestival(dim, v, sup);
  trySpawnSpiritAnimals(dim, v);
  if (Math.random() < 0.35) {
    announceColonyStatus(dim, v, sup, pop, mineDepth);
  }
}

// ---------- grove bond: ranks, hireable blade, Kin of the Canopy armor ----------
const HIRE_FAVOR = 25;
const HIRE_MS = 30 * 60 * 1000;
const ARMOR_TICK_MS = 4000;

const RANKS = Object.freeze([
  { min: 0, name: "Stranger", color: "§7" },
  { min: 10, name: "Guest", color: "§a" },
  { min: 25, name: "Kin", color: "§2" },
  { min: 50, name: "Protector", color: "§6" },
  { min: 75, name: "Canopy Champion", color: "§d" },
]);

const ARMOR_PIECES = Object.freeze([
  TIKI_MASK_ID,
  CANOPY_SATCHEL_ID,
  BARK_GREAVES_ID,
  ROOT_SANDALS_ID,
]);

/** @type {Map<string, number>} */
const lastArmorLine = new Map();
/** @type {Map<string, number>} */
const lastHireAt = new Map();

export function favorRank(score) {
  const n = Math.min(100, Math.max(0, score | 0));
  let rank = RANKS[0];
  for (const r of RANKS) {
    if (n >= r.min) rank = r;
  }
  return { score: n, ...rank };
}

export function formatFavorLine(name) {
  const r = favorRank(getPlayerFavor(name));
  return `${r.color}§l${r.name}§r §7· favor ${r.score}/100§r`;
}

function heldId(player) {
  try {
    const eq = player.getComponent("minecraft:equippable");
    const item = eq ? eq.getEquipment(EquipmentSlot.Mainhand) : null;
    return item && item.typeId ? item.typeId : "";
  } catch (_) {
    return "";
  }
}

function consumeOne(player) {
  try {
    const eq = player.getComponent("minecraft:equippable");
    if (!eq) return false;
    const item = eq.getEquipment(EquipmentSlot.Mainhand);
    if (!item) return false;
    if (item.amount > 1) {
      item.amount -= 1;
      eq.setEquipment(EquipmentSlot.Mainhand, item);
    } else {
      eq.setEquipment(EquipmentSlot.Mainhand, undefined);
    }
    return true;
  } catch (_) {
    return false;
  }
}

export function isCompanion(e) {
  try {
    const n = e.getDynamicProperty("tikimod:companion_of");
    return typeof n === "string" && n.length > 0;
  } catch (_) {
    return false;
  }
}

export function companionOwner(e) {
  try {
    const n = e.getDynamicProperty("tikimod:companion_of");
    return typeof n === "string" ? n : "";
  } catch (_) {
    return "";
  }
}

export function dismissCompanion(e, reason) {
  if (!e) return;
  const owner = companionOwner(e);
  try {
    e.setDynamicProperty("tikimod:companion_of", "");
    e.setDynamicProperty("tikimod:companion_until", 0);
  } catch (_) {
    /* ignore */
  }
  try {
    e.triggerEvent("tikimod:as_town");
  } catch (_) {
    /* ignore */
  }
  try {
    e.nameTag = "";
  } catch (_) {
    /* ignore */
  }
  if (owner) {
    try {
      for (const p of world.getAllPlayers()) {
        if (p.name === owner) {
          const why =
            reason === "time"
              ? "The grove blade's watch ends — they walk home."
              : "The grove blade returns to the wall.";
          p.sendMessage(`§7${why}§r`);
        }
      }
    } catch (_) {
      /* ignore */
    }
  }
}

function alreadyHiredBy(playerName, dim) {
  try {
    const ents = dim.getEntities({ families: ["tiki"] });
    for (const e of ents || []) {
      if (companionOwner(e) === playerName && e.isValid) return e;
    }
  } catch (_) {
    /* ignore */
  }
  return null;
}

export function tryHireOrDismiss(player, entity) {
  if (!player || !entity) return false;
  const tid = entity.typeId || "";
  if (tid !== TIKI_WARRIOR_ID) return false;
  let sneaking = false;
  try {
    sneaking = !!player.isSneaking;
  } catch (_) {
    sneaking = false;
  }
  if (!sneaking) return false;

  if (isCompanion(entity)) {
    if (companionOwner(entity) === player.name) {
      dismissCompanion(entity, "dismiss");
      addPlayerFavor(player.name, 1);
      player.sendMessage("§aYou release the grove blade with thanks.§r");
      return true;
    }
    player.sendMessage("§7This blade already walks with another traveler.§r");
    return true;
  }

  const rank = favorRank(getPlayerFavor(player.name));
  if (rank.score < HIRE_FAVOR) {
    player.sendMessage(
      `§7The grove does not yet trust you with a blade. Become §2Kin§r §7(favor ${HIRE_FAVOR}+). You are ${rank.name}.§r`
    );
    return true;
  }

  const now = Date.now();
  if ((lastHireAt.get(player.name) || 0) + 8000 > now) return true;

  const held = heldId(player);
  const payIdol = held === GROVE_IDOL_ID;
  const paySpear = held === GROVE_SPEAR_ID;
  const payEmerald = held === "minecraft:emerald";
  if (!payIdol && !paySpear && !payEmerald) {
    player.sendMessage(
      "§7Sneak + idol, spear, or emeralds to hire this grove blade.§r"
    );
    return true;
  }
  if (payEmerald) {
    try {
      const eq = player.getComponent("minecraft:equippable");
      const item = eq && eq.getEquipment(EquipmentSlot.Mainhand);
      if (!item || item.amount < 8) {
        player.sendMessage("§7Eight emeralds, or an idol, or a grove spear.§r");
        return true;
      }
      item.amount -= 8;
      if (item.amount <= 0) eq.setEquipment(EquipmentSlot.Mainhand, undefined);
      else eq.setEquipment(EquipmentSlot.Mainhand, item);
    } catch (_) {
      player.sendMessage("§7The payment slipped. Try again.§r");
      return true;
    }
  } else if (!consumeOne(player)) {
    player.sendMessage("§7The offering would not leave your hand.§r");
    return true;
  }

  const prev = alreadyHiredBy(player.name, player.dimension);
  if (prev && prev.id !== entity.id) {
    dismissCompanion(prev, "replace");
  }

  lastHireAt.set(player.name, now);
  try {
    entity.setDynamicProperty("tikimod:companion_of", player.name);
    entity.setDynamicProperty("tikimod:companion_until", now + HIRE_MS);
  } catch (_) {
    /* ignore */
  }
  try {
    entity.triggerEvent("tikimod:as_companion");
  } catch (_) {
    /* ignore */
  }
  try {
    entity.nameTag = "§aGrove Blade§r";
  } catch (_) {
    /* ignore */
  }
  addPlayerFavor(player.name, 2);
  player.sendMessage(
    "§a§lA grove blade walks with you.§r §7Sneak-interact to release. They fight for 30 minutes.§r"
  );
  try {
    player.dimension.spawnParticle("minecraft:totem_particle", {
      x: entity.location.x,
      y: entity.location.y + 1.4,
      z: entity.location.z,
    });
  } catch (_) {
    /* ignore */
  }
  return true;
}

export function steerCompanion(e, dim, atOrSteer, setAct, ACT) {
  if (!isCompanion(e)) return false;
  let until = 0;
  try {
    until = e.getDynamicProperty("tikimod:companion_until") || 0;
  } catch (_) {
    until = 0;
  }
  if (until && until < Date.now()) {
    dismissCompanion(e, "time");
    return false;
  }
  const owner = companionOwner(e);
  let player = null;
  try {
    for (const p of world.getAllPlayers()) {
      if (p.name === owner && p.dimension.id === dim.id) {
        player = p;
        break;
      }
    }
  } catch (_) {
    player = null;
  }
  if (!player) return true;
  const loc = player.location;
  atOrSteer(e, dim, loc.x - 1.4, loc.y, loc.z - 0.6, "companion", 3.2);
  setAct(e, ACT.WORK);
  return true;
}

function armorCount(player) {
  let n = 0;
  try {
    const eq = player.getComponent("minecraft:equippable");
    if (!eq) return 0;
    for (const slot of [
      EquipmentSlot.Head,
      EquipmentSlot.Chest,
      EquipmentSlot.Legs,
      EquipmentSlot.Feet,
    ]) {
      const it = eq.getEquipment(slot);
      if (it && ARMOR_PIECES.includes(it.typeId)) n += 1;
    }
  } catch (_) {
    return n;
  }
  return n;
}

function playerInJungle(player) {
  try {
    const dim = player.dimension;
    const loc = player.location;
    const biome = readBiomeId(dim, loc.x, loc.y, loc.z);
    if (isJungleBiomeId(biome)) return true;
    for (const [dx, dz] of [
      [8, 0],
      [-8, 0],
      [0, 8],
      [0, -8],
    ]) {
      if (isJungleBiomeId(readBiomeId(dim, loc.x + dx, loc.y, loc.z + dz))) {
        return true;
      }
    }
    // Vegetation fallback — real jungle plants only, not grove tiki_wood
    for (const [dx, dz] of [
      [0, 0],
      [2, 0],
      [-2, 0],
      [0, 2],
      [0, -2],
    ]) {
      for (let dy = -1; dy <= 4; dy++) {
        const block = dim.getBlock({
          x: Math.floor(loc.x + dx),
          y: Math.floor(loc.y) + dy,
          z: Math.floor(loc.z + dz),
        });
        const id = ((block && block.typeId) || "").toLowerCase();
        if (
          id.includes("jungle_log") ||
          id.includes("jungle_leaves") ||
          id.includes("jungle_sapling") ||
          id.includes("bamboo") ||
          id.includes("mangrove")
        ) {
          return true;
        }
      }
    }
  } catch (_) {
    /* ignore */
  }
  return false;
}

export function tickGroveArmor(player) {
  if (!player) return;
  const n = armorCount(player);
  if (n < 2) return;
  if (!playerInJungle(player)) return;
  try {
    player.addEffect("speed", 120, { amplifier: 0, showParticles: false });
  } catch (_) {
    /* ignore */
  }
  if (n >= 4) {
    try {
      player.addEffect("regeneration", 120, {
        amplifier: 0,
        showParticles: false,
      });
    } catch (_) {
      /* ignore */
    }
    const key = player.name;
    const now = Date.now();
    if ((lastArmorLine.get(key) || 0) + 90000 < now) {
      lastArmorLine.set(key, now);
      player.sendMessage(
        "§2§lKin of the Canopy.§r §7The jungle answers the living wood.§r"
      );
    }
  }
}

/** Warriors already in a world need tiki_trader added after the pack move. */
const traderRepaired = new Set();

export function startGroveBondPulse() {
  const loop = () => {
    try {
      for (const p of world.getAllPlayers()) {
        tickGroveArmor(p);
      }
    } catch (_) {
      /* ignore */
    }
    try {
      const dim = world.getDimension("overworld");
      const ents = dim.getEntities({ families: ["tiki"] });
      const now = Date.now();
      if (traderRepaired.size > 64) traderRepaired.clear();
      for (const e of ents || []) {
        if (e.typeId === TIKI_WARRIOR_ID && !isCompanion(e)) {
          const id = String(e.id);
          if (!traderRepaired.has(id)) {
            traderRepaired.add(id);
            try {
              e.triggerEvent("tikimod:as_town");
            } catch (_) {
              /* ignore */
            }
          }
        }
        if (!isCompanion(e)) continue;
        let until = 0;
        try {
          until = e.getDynamicProperty("tikimod:companion_until") || 0;
        } catch (_) {
          until = 0;
        }
        if (until && until < now) dismissCompanion(e, "time");
      }
    } catch (_) {
      /* ignore */
    }
    system.runTimeout(loop, Math.ceil((ARMOR_TICK_MS / 1000) * 20));
  };
  system.runTimeout(loop, 40);
}
