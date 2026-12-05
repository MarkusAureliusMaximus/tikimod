/**
 * M1 — dusk_return_lite + v0.5 role_ai_pulse
 * Night: only RESCUE teleport if extremely far from home (lost).
 *   Normal night return = jobs sleep + BP home stroll (no TP spam).
 * Day: rare ambient role lines (guard/scout/gatherer/shaman) near players.
 * Guard: soft chat alert if a monster family is nearby.
 * Uses system.runTimeout chain only (no continuous interval polling).
 */
import { system, world } from "@minecraft/server";
import {
  TIKI_HOST_ID,
  TIKI_GUARD_ID,
  TIKI_MINER_ID,
  DUSK_HOME_DIST,
  DUSK_POLL_TICKS,
  GUARD_ALERT_RANGE,
  ROLE_AMBIENT,
  ROLE_AMBIENT_COOLDOWN_MS,
  roleLabel,
} from "../constants.js";
// TIKI_HOST_ID kept imported so validate freeze markers / greps stay green if scanned.

/** @type {Map<string, number>} entity id → last dusk day handled */
const duskHandledDay = new Map();
/** @type {Map<string, number>} entity id → last ambient ms */
const lastAmbientAt = new Map();
/** @type {Map<string, number>} guard id → last alert ms */
const lastGuardAlertAt = new Map();
let started = false;

/**
 * Bedrock timeOfDay: 0 = day start, ~12000 = sunset, ~13000–23000 night-ish.
 * @returns {boolean}
 */
function isNight() {
  try {
    const t = world.getTimeOfDay();
    return t >= 12500 && t < 23000;
  } catch (_) {
    return false;
  }
}

/**
 * @returns {number} approximate day index
 */
function dayIndex() {
  try {
    return Math.floor(world.getAbsoluteTime() / 24000);
  } catch (_) {
    return 0;
  }
}

/**
 * @param {import("@minecraft/server").Entity} entity
 * @returns {{x:number,y:number,z:number}|null}
 */
function readHome(entity) {
  try {
    const raw = entity.getDynamicProperty("tikimod:home_pos");
    if (typeof raw !== "string" || !raw.includes(",")) return null;
    const parts = raw.split(",");
    if (parts.length < 3) return null;
    const x = Number(parts[0]);
    const y = Number(parts[1]);
    const z = Number(parts[2]);
    if ([x, y, z].some((n) => Number.isNaN(n))) return null;
    return { x, y, z };
  } catch (_) {
    return null;
  }
}

/**
 * @param {import("@minecraft/server").Dimension} dim
 * @returns {import("@minecraft/server").Entity[]}
 */
function listTiki(dim) {
  try {
    return dim.getEntities({ families: ["tiki"] });
  } catch (_) {
    try {
      return dim.getEntities({ type: TIKI_HOST_ID });
    } catch (_) {
      return [];
    }
  }
}

/**
 * Night home tug for one entity.
 * @param {import("@minecraft/server").Entity} entity
 * @param {number} day
 */
function tryDuskReturn(entity, day) {
  try {
    const id = String(entity.id);
    if (duskHandledDay.get(id) === day) return;
    // Hired grove blades stay with the player overnight
    try {
      const hired = entity.getDynamicProperty("tikimod:companion_of");
      if (typeof hired === "string" && hired.length > 0) return;
    } catch (_) {
      /* ignore */
    }
    const home = readHome(entity);
    if (!home) return;
    const loc = entity.location;
    const dyAbs = Math.abs(loc.y - home.y);
    if (entity.typeId === TIKI_MINER_ID || entity.typeId === "tikimod:tiki_miner") {
      if (loc.y <= home.y - 6) {
        duskHandledDay.set(id, day);
        return;
      }
      if (dyAbs > 8) {
        duskHandledDay.set(id, day);
        return;
      }
    }
    const dx = loc.x - home.x;
    const dz = loc.z - home.z;
    // XZ only — a miner deep in the shaft is not "lost"
    const distSq = dx * dx + dz * dz;
    // Within normal roam: do nothing (jobs + BP home handle night)
    const soft = DUSK_HOME_DIST * DUSK_HOME_DIST;
    if (distSq <= soft) return;
    // Lost / stuck far away: one rescue teleport per night only
    const rescue = DUSK_HOME_DIST * 2.5;
    if (distSq <= rescue * rescue) {
      duskHandledDay.set(id, day); // mark handled; let them walk
      return;
    }
    if (dyAbs > 8) {
      duskHandledDay.set(id, day);
      return;
    }
    entity.teleport(home, { dimension: entity.dimension });
    duskHandledDay.set(id, day);
    console.warn(
      `[tikimod] dusk_return_lite: rescue ${entity.typeId} ${id} day=${day}`
    );
  } catch (e) {
    console.warn("[tikimod] dusk_return_lite entity error:", e);
  }
}

/**
 * Daytime ambient line for roles that have ROLE_AMBIENT pools.
 * @param {import("@minecraft/server").Entity} entity
 */
function tryRoleAmbient(entity) {
  const pool = ROLE_AMBIENT[entity.typeId];
  if (!pool || pool.length === 0) return;
  const id = String(entity.id);
  const now = Date.now();
  const prev = lastAmbientAt.get(id) ?? 0;
  if (now - prev < ROLE_AMBIENT_COOLDOWN_MS) return;
  // ~18% chance per pulse so it stays rare
  if (Math.random() > 0.18) return;

  const line = pool[Math.floor(Math.random() * pool.length)];
  const loc = entity.location;
  let sent = false;
  for (const player of world.getAllPlayers()) {
    try {
      if (player.dimension.id !== entity.dimension.id) continue;
      const dx = player.location.x - loc.x;
      const dy = player.location.y - loc.y;
      const dz = player.location.z - loc.z;
      if (dx * dx + dy * dy + dz * dz > 20 * 20) continue;
      player.sendMessage(line);
      sent = true;
    } catch (_) {
      /* ignore */
    }
  }
  if (sent) {
    lastAmbientAt.set(id, now);
    console.warn(`[tikimod] role_ai ambient: ${entity.typeId} ${id}`);
  }
}

/**
 * Guard soft alert when monsters are near (chat only — no combat).
 * @param {import("@minecraft/server").Entity} entity
 */
function tryGuardAlert(entity) {
  if (entity.typeId !== TIKI_GUARD_ID) return;
  const id = String(entity.id);
  const now = Date.now();
  const prev = lastGuardAlertAt.get(id) ?? 0;
  if (now - prev < ROLE_AMBIENT_COOLDOWN_MS) return;

  let threats = [];
  try {
    threats = entity.dimension.getEntities({
      location: entity.location,
      maxDistance: GUARD_ALERT_RANGE,
      families: ["monster"],
    });
  } catch (_) {
    threats = [];
  }
  if (!threats || threats.length === 0) return;

  lastGuardAlertAt.set(id, now);
  const loc = entity.location;
  const msg = `§c${roleLabel(entity.typeId)}: Trouble near the gate — stay close.§r`;
  for (const player of world.getAllPlayers()) {
    try {
      if (player.dimension.id !== entity.dimension.id) continue;
      const dx = player.location.x - loc.x;
      const dy = player.location.y - loc.y;
      const dz = player.location.z - loc.z;
      if (dx * dx + dy * dy + dz * dz > 24 * 24) continue;
      player.sendMessage(msg);
    } catch (_) {
      /* ignore */
    }
  }
  console.warn(
    `[tikimod] role_ai guard_alert: ${id} threats=${threats.length}`
  );
}

function pruneMapByAge(map, maxAgeMs) {
  const now = Date.now();
  for (const [id, t] of [...map.entries()]) {
    if (typeof t !== "number" || now - t > maxAgeMs) map.delete(id);
  }
}

function pollDuskReturn() {
  try {
    const night = isNight();
    const day = dayIndex();
    if (duskHandledDay.size > 200) {
      for (const [id, d] of [...duskHandledDay.entries()]) {
        if (d < day - 1) duskHandledDay.delete(id);
      }
    }
    if (lastAmbientAt.size > 200) pruneMapByAge(lastAmbientAt, ROLE_AMBIENT_COOLDOWN_MS);
    if (lastGuardAlertAt.size > 200) pruneMapByAge(lastGuardAlertAt, ROLE_AMBIENT_COOLDOWN_MS);
    const seenIds = new Set();
    for (const dimId of ["overworld", "nether", "the_end"]) {
      let dim;
      try {
        dim = world.getDimension(dimId);
      } catch (_) {
        continue;
      }
      const hosts = listTiki(dim);
      for (const entity of hosts) {
        try {
          seenIds.add(String(entity.id));
          if (night) {
            tryDuskReturn(entity, day);
          } else {
            tryRoleAmbient(entity);
            tryGuardAlert(entity);
          }
        } catch (e) {
          console.warn("[tikimod] role_ai entity tick error:", e);
        }
      }
    }
    if (duskHandledDay.size > 200) {
      for (const id of [...duskHandledDay.keys()]) {
        if (!seenIds.has(id)) duskHandledDay.delete(id);
      }
    }
  } catch (e) {
    console.warn("[tikimod] dusk_return_lite poll error:", e);
  }
  system.runTimeout(pollDuskReturn, DUSK_POLL_TICKS);
}

/** Start the dusk_return_lite / role AI poll once (called from main bootstrap). */
export function startDuskReturnLite() {
  if (started) return;
  started = true;
  console.warn("[tikimod] dusk_return_lite: poll armed (role_ai_pulse)");
  system.runTimeout(pollDuskReturn, DUSK_POLL_TICKS);
}
