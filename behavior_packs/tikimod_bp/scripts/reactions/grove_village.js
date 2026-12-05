/**
 * Grove village builder v2.1 — expanded capital, biome-aware outposts,
 * 15 building styles, store shelves, farm, worksites, dock pond, grotto.
 * Boss pad stays away from campfire.
 */
import { system, world } from "@minecraft/server";
import { GROVE_BLUEPRINT_ID } from "../constants.js";

/** Capital outer wall footprint (expanded for kitchen/dock/mason/halls). */
export const CAPITAL_SIZE = 81;
/** Outpost outer wall footprint */
export const OUTPOST_SIZE = 45;
/** Min attach radius for jobs when size missing (blocks from center) */
export const DEFAULT_ATTACH = 180;
/** Hard cap — exploring must never evict the player's first capital. */
export const MAX_VILLAGES = 48;

/** In-session village list (avoid JSON.parse every job pulse). */
let villageListCache = null;
let villageListRaw = null;

const PLACE_COOLDOWN_MS = 15000;
/** @type {Map<string, number>} */
const lastPlace = new Map();

/** World property key: JSON array of village records */
export const VILLAGE_PROP = "tikimod:village_list";
/** Per-village upgrade tiers { "x,z": { tier, walls, store, plaza } } */
export const UPGRADE_PROP = "tikimod:town_upgrade";
export const BOARD_ASK_PROP = "tikimod:board_asks";
/** Work-order JSON (need-queue). Trim below 30000 — DP string cap is 32767. */
export const VILLAGE_BOARD_PROP = "tikimod:village_board";
export const BUILD_PAD_PROP = "tikimod:build_pads";
export const FOREST_DAY_PROP = "tikimod:forest_day";

/**
 * @param {import("@minecraft/server").Dimension} dim
 * @param {string} c
 */
function cmd(dim, c) {
  try {
    dim.runCommand(c);
    return true;
  } catch (e) {
    console.warn("[tikimod] cmd fail:", c, String(e).slice(0, 80));
    return false;
  }
}

function bedrockBlockId(block) {
  let id = block;
  if (id.startsWith("minecraft:")) id = id.slice("minecraft:".length);
  if (id === "oak_sign" || id === "oak_standing_sign") id = "standing_sign";
  if (id === "grass_path") id = "dirt_path";
  return id;
}

function set(dim, x, y, z, block) {
  const id = bedrockBlockId(block);
  return cmd(
    dim,
    `setblock ${Math.floor(x)} ${Math.floor(y)} ${Math.floor(z)} ${id}`
  );
}

function fill(dim, x1, y1, z1, x2, y2, z2, block) {
  const id = bedrockBlockId(block);
  const a = [x1, y1, z1].map(Math.floor);
  const b = [x2, y2, z2].map(Math.floor);
  return cmd(
    dim,
    `fill ${Math.min(a[0], b[0])} ${Math.min(a[1], b[1])} ${Math.min(a[2], b[2])} ${Math.max(a[0], b[0])} ${Math.max(a[1], b[1])} ${Math.max(a[2], b[2])} ${id}`
  );
}

const FILL_MAX_VOLUME = 32768; // Bedrock /fill hard cap
const FILL_SEG = 16; // chunk size on X/Z

/** Inclusive AABB fill tiled on X and Z (and Y if a tile exceeds the volume cap). */
function fillSegmented(dim, x1, y1, z1, x2, y2, z2, block) {
  const xa = Math.min(Math.floor(x1), Math.floor(x2));
  const xb = Math.max(Math.floor(x1), Math.floor(x2));
  const ya = Math.min(Math.floor(y1), Math.floor(y2));
  const yb = Math.max(Math.floor(y1), Math.floor(y2));
  const za = Math.min(Math.floor(z1), Math.floor(z2));
  const zb = Math.max(Math.floor(z1), Math.floor(z2));
  let ok = true;
  for (let x = xa; x <= xb; x += FILL_SEG) {
    const xEnd = Math.min(x + FILL_SEG - 1, xb);
    const dx = xEnd - x + 1;
    for (let z = za; z <= zb; z += FILL_SEG) {
      const zEnd = Math.min(z + FILL_SEG - 1, zb);
      const dz = zEnd - z + 1;
      const dyAll = yb - ya + 1;
      const volAll = dx * dyAll * dz;
      if (volAll <= FILL_MAX_VOLUME) {
        ok = fill(dim, x, ya, z, xEnd, yb, zEnd, block) && ok;
        continue;
      }
      const maxDy = Math.max(1, Math.floor(FILL_MAX_VOLUME / (dx * dz)));
      for (let y = ya; y <= yb; y += maxDy) {
        const yEnd = Math.min(y + maxDy - 1, yb);
        ok = fill(dim, x, y, z, xEnd, yEnd, zEnd, block) && ok;
      }
    }
  }
  return ok;
}

/**
 * Write text onto a standing/wall sign via BlockSignComponent.
 * Bedrock setblock leaves signs blank unless setText is called.
 */
export function writeSign(dim, x, y, z, text) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const msg = Array.isArray(text)
    ? text.filter(Boolean).join("\n")
    : String(text || "");
  const apply = () => {
    try {
      const block = dim.getBlock({ x: xi, y: yi, z: zi });
      if (!block) return false;
      const tid = block.typeId || "";
      if (!tid.includes("sign")) return false;
      const comp =
        block.getComponent("minecraft:sign") || block.getComponent("sign");
      if (!comp || typeof comp.setText !== "function") return false;
      comp.setText(msg.slice(0, 384));
      return true;
    } catch (_) {
      return false;
    }
  };
  if (apply()) return true;
  try {
    system.runTimeout(() => {
      apply();
    }, 2);
  } catch (_) {
    /* ignore */
  }
  return false;
}

function placeStandingSign(dim, x, y, z, text) {
  set(dim, x, y, z, "standing_sign");
  if (text) writeSign(dim, x, y, z, text);
}

function pathSoilOk(id) {
  if (!id) return false;
  return (
    id.includes("grass") ||
    id.includes("dirt") ||
    id.includes("podzol") ||
    id.includes("mud") ||
    id.includes("path") ||
    id.includes("sand") ||
    id.includes("moss")
  );
}

function layPathCell(dim, x, y, z) {
  try {
    const b = dim.getBlock({
      x: Math.floor(x),
      y: Math.floor(y),
      z: Math.floor(z),
    });
    const id = (b && b.typeId) || "";
    if (
      id.includes("log") ||
      id.includes("plank") ||
      id.includes("chest") ||
      id.includes("bed") ||
      id.includes("door") ||
      id.includes("ladder") ||
      id.includes("furnace") ||
      id.includes("tiki_wood") ||
      id.includes("water") ||
      id.includes("lava")
    ) {
      return false;
    }
    if (pathSoilOk(id) || id.includes("air") || id === "") {
      return set(dim, x, y, z, "dirt_path");
    }
  } catch (_) {
    /* ignore */
  }
  return false;
}

function layPathRect(dim, x1, y, z1, x2, z2) {
  const xa = Math.min(Math.floor(x1), Math.floor(x2));
  const xb = Math.max(Math.floor(x1), Math.floor(x2));
  const za = Math.min(Math.floor(z1), Math.floor(z2));
  const zb = Math.max(Math.floor(z1), Math.floor(z2));
  const yi = Math.floor(y);
  for (let x = xa; x <= xb; x++) {
    for (let z = za; z <= zb; z++) {
      layPathCell(dim, x, yi, z);
    }
  }
}

export function townHalf(v) {
  return Math.floor((v && v.size ? v.size : CAPITAL_SIZE) / 2);
}

/** Inside the wall square (not on the wall itself). */
export function isInsideTownWalls(v, x, z) {
  if (!v) return false;
  const h = townHalf(v);
  return Math.abs(x - v.x) < h - 0.6 && Math.abs(z - v.z) < h - 0.6;
}

/** Wall face, corner towers, and a 3-block envelope — gatherers must skip. */
export function isTownFabricColumn(v, x, z) {
  if (!v) return false;
  const h = townHalf(v);
  return Math.max(Math.abs(x - v.x), Math.abs(z - v.z)) <= h + 3;
}

/** Start radius so tree search clears wall corners (half√2) plus towers. */
export function forestGatherMinR(v) {
  const h = townHalf(v);
  return Math.ceil(h * 1.45) + 8;
}

export function villageGates(v) {
  const h = townHalf(v);
  const y = (v && v.y != null ? v.y : 64) + 1;
  return [
    { id: "e", x: v.x + h, y, z: v.z },
    { id: "w", x: v.x - h, y, z: v.z },
    { id: "n", x: v.x, y, z: v.z - h },
    { id: "s", x: v.x, y, z: v.z + h },
  ];
}

/**
 * If an NPC is crossing the wall ring, steer them to the nearest gate first.
 * Returns null when already outside/inside together, or already at a gate.
 */
export function routeViaNearestGate(v, fx, fz, tx, tz, fy) {
  if (!v) return null;
  const fromIn = isInsideTownWalls(v, fx, fz);
  const toIn = isInsideTownWalls(v, tx, tz);
  if (fromIn === toIn) return null;
  const gates = villageGates(v);
  for (const g of gates) {
    const dx = fx - g.x;
    const dz = fz - g.z;
    if (dx * dx + dz * dz < 16) return null;
  }
  let best = null;
  let bestScore = 1e12;
  for (const g of gates) {
    const d1 = Math.hypot(fx - g.x, fz - g.z);
    const d2 = Math.hypot(g.x - tx, g.z - tz);
    const score = d1 + d2 * 0.85;
    if (score < bestScore) {
      bestScore = score;
      best = g;
    }
  }
  if (!best) return null;
  return { x: best.x, y: fy != null ? fy : best.y, z: best.z };
}

/**
 * Inner ring + outer ring + 4 gate roads + forest radials.
 * Path cells never overwrite logs/chests/doors (town_fabric_protect).
 */
export function placeTownCirculation(dim, ox, oy, oz, size) {
  const e = size - 1;
  const mid = Math.floor(size / 2);
  // Inner ring just inside walls (2-wide)
  layPathRect(dim, ox + 2, oy, oz + 2, ox + e - 2, oz + 3);
  layPathRect(dim, ox + 2, oy, oz + e - 3, ox + e - 2, oz + e - 2);
  layPathRect(dim, ox + 2, oy, oz + 2, ox + 3, oz + e - 2);
  layPathRect(dim, ox + e - 3, oy, oz + 2, ox + e - 2, oz + e - 2);
  // Outer ring + gate aprons + forest radials follow real ground (no floating paths)
  layGroundPathRect(dim, ox - 3, oz - 3, ox + e + 3, oz - 2, oy);
  layGroundPathRect(dim, ox - 3, oz + e + 2, ox + e + 3, oz + e + 3, oy);
  layGroundPathRect(dim, ox - 3, oz - 3, ox - 2, oz + e + 3, oy);
  layGroundPathRect(dim, ox + e + 2, oz - 3, ox + e + 3, oz + e + 3, oy);
  layTourPath(dim, ox + mid - 1, oz - 3, ox + mid + 1, oz + 3, ox, oz, size, oy);
  layTourPath(dim, ox + mid - 1, oz + e - 3, ox + mid + 1, oz + e + 3, ox, oz, size, oy);
  layTourPath(dim, ox - 3, oz + mid - 1, ox + 3, oz + mid + 1, ox, oz, size, oy);
  layTourPath(dim, ox + e - 3, oz + mid - 1, ox + e + 3, oz + mid + 1, ox, oz, size, oy);
  layGroundPathRect(dim, ox + mid - 1, oz - 18, ox + mid + 1, oz - 3, oy);
  layGroundPathRect(dim, ox + mid - 1, oz + e + 3, ox + mid + 1, oz + e + 18, oy);
  layGroundPathRect(dim, ox - 18, oz + mid - 1, ox - 3, oz + mid + 1, oy);
}

/** Bump so old session keys re-run once and lay the keep L. */
const CIRCULATION_VERSION = 2;
const circulationReady = new Map();

/** Live repair: lay rings/gate roads on already-planted villages (once/session). */
export function ensureTownCirculation(dim, v) {
  if (!v) return false;
  const key = `${CIRCULATION_VERSION}:${Math.floor(v.x)},${Math.floor(v.z)}`;
  const size = v.size || (v.kind === "outpost" ? OUTPOST_SIZE : CAPITAL_SIZE);
  const ox = Math.floor(v.x) - Math.floor(size / 2);
  const oy = Math.floor(v.y);
  const oz = Math.floor(v.z) - Math.floor(size / 2);
  // Cheap keep L every pulse; rings/gate air stay once/session.
  if (circulationReady.get(key)) {
    layKeepAlleyPath(dim, ox, oy, oz, size);
    return false;
  }
  const e = size - 1;
  const midFace = Math.floor(size / 2);
  const probes = [
    [ox + midFace, oy + 1, oz],
    [ox + midFace, oy + 1, oz + e],
    [ox, oy + 1, oz + midFace],
    [ox + e, oy + 1, oz + midFace],
  ];
  for (const [px, py, pz] of probes) {
    let b = null;
    try {
      b = dim.getBlock({ x: px, y: py, z: pz });
    } catch (_) {
      b = null;
    }
    if (!b) return false;
  }
  placeTownCirculation(dim, ox, oy, oz, size);
  layKeepAlleyPath(dim, ox, oy, oz, size);
  // Keep 3-wide gate openings clear of logs
  const mid = midFace;
  for (let h = 1; h <= 3; h++) {
    for (const [gx, gz] of [
      [mid, 0],
      [mid, e],
      [0, mid],
      [e, mid],
    ]) {
      for (let d = -1; d <= 1; d++) {
        const wx = gz === 0 || gz === e ? ox + gx + d : ox + gx;
        const wz = gx === 0 || gx === e ? oz + gz + d : oz + gz;
        try {
          const b = dim.getBlock({ x: wx, y: oy + h, z: wz });
          const id = (b && b.typeId) || "";
          if (id.includes("log") || id.includes("plank") || id.includes("leaves")) {
            set(dim, wx, oy + h, wz, "air");
          }
        } catch (_) {
          /* ignore */
        }
      }
    }
  }
  // Relabel known posts on already-planted groves (blank signs)
  try {
    if (v.lumberX != null) {
      writeSign(
        dim,
        v.lumberX,
        Math.floor(v.y) + 2,
        v.lumberZ,
        "LUMBER YARD\nFell trees\noutside walls"
      );
    }
    if (v.minePostX != null) {
      writeSign(
        dim,
        v.minePostX,
        Math.floor(v.y) + 2,
        v.minePostZ,
        "MINE CAMP\nLadder down\nBring timber"
      );
    }
    if (v.statusX != null) {
      writeSign(
        dim,
        v.statusX,
        v.statusY != null ? v.statusY : Math.floor(v.y) + 2,
        v.statusZ,
        "GROVE BOARD\nOffer gifts\nat the altar"
      );
    }
    if (v.offerX != null) {
      writeSign(
        dim,
        v.offerX,
        (v.offerY != null ? v.offerY : Math.floor(v.y) + 1) + 1,
        v.offerZ + 2,
        "OFFERINGS\nWood · Ore\nFruit · Idol"
      );
    }
  } catch (_) {
    /* optional */
  }
  circulationReady.set(key, true);
  return true;
}

const WALL_RING_VERSION = 1;
const wallRingReady = new Map();

/** Live repair: re-place the four wall sides once/session when all faces are loaded. */
export function ensureWallRing(dim, v) {
  if (!v) return false;
  const size = v.size || (v.kind === "outpost" ? OUTPOST_SIZE : CAPITAL_SIZE);
  const ox = Math.floor(v.x) - Math.floor(size / 2);
  const oy = Math.floor(v.y);
  const oz = Math.floor(v.z) - Math.floor(size / 2);
  const e = size - 1;
  const mid = Math.floor(size / 2);
  const h = v.kind === "outpost" ? 5 : 7;
  const tier = Math.min(3, (getTownUpgrade(v).tier || 0));
  const key = `${WALL_RING_VERSION}:${tier}:${Math.floor(v.x)},${Math.floor(v.z)}`;
  if (wallRingReady.get(key)) return false;
  // Four mid-face probes. Any null / throw = unloaded — do not mark ready.
  const probes = [
    [ox + mid, oy + 1, oz],
    [ox + mid, oy + 1, oz + e],
    [ox, oy + 1, oz + mid],
    [ox + e, oy + 1, oz + mid],
  ];
  for (const [px, py, pz] of probes) {
    let b = null;
    try {
      b = dim.getBlock({ x: px, y: py, z: pz });
    } catch (_) {
      b = null;
    }
    if (!b) return false;
  }
  if (!placeWallRing(dim, ox, oy, oz, size, h, tier)) return false;
  wallRingReady.set(key, true);
  return true;
}

/** Blocks that are not solid footing for a town pad. */
function isNonSolidId(id) {
  if (!id || id === "minecraft:air") return true;
  return (
    id.endsWith(":air") ||
    id.includes("cave_air") ||
    id.includes("void_air") ||
    id.includes("water") ||
    id.includes("lava") ||
    id.includes("bubble") ||
    id.includes("leaf") ||
    id.includes("leaves") ||
    id.includes("vine") ||
    id.includes("powder_snow") ||
    id === "minecraft:snow" ||
    id.endsWith(":snow") ||
    id.includes("snow_layer") ||
    id.includes("flower") ||
    id.includes("tall_grass") ||
    id.includes("short_grass") ||
    id.includes("fern") ||
    id.includes("seagrass") ||
    id.includes("kelp") ||
    id.includes("bamboo") ||
    id.includes("sapling") ||
    id.includes("torch") ||
    id.includes("carpet") ||
    id.includes("button") ||
    id.includes("pressure_plate") ||
    id.includes("sign") ||
    id.includes("banner") ||
    id.includes("rail") ||
    id.includes("web") ||
    id.includes("fire") ||
    // Canopy / trees — keep scanning down for real dirt/stone ground
    id.includes("log") ||
    (id.includes("wood") && !id.includes("tiki_wood")) ||
    id.includes("mushroom_stem") ||
    id.includes("mushroom_block")
  );
}

function isLiquidId(id) {
  if (!id) return false;
  return id.includes("water") || id.includes("lava");
}

/**
 * Top-down surface Y for solid ground at (x,z). Never uses player eye height —
 * always scans from sky so flying/creative cannot float villages in the air.
 *
 * @param {import("@minecraft/server").Dimension} dim
 * @param {number} x
 * @param {number} z
 * @param {{maxY?:number,minY?:number}} [opts]
 * @returns {number|null} top solid block Y, or null if no ground / unloaded
 */
export function findSurfaceY(dim, x, z, opts = {}) {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const maxY = opts.maxY != null ? opts.maxY : 320;
  const minY = opts.minY != null ? opts.minY : -62;
  let sawAny = false;
  for (let y = maxY; y >= minY; y--) {
    try {
      const below = dim.getBlock({ x: xi, y, z: zi });
      if (!below) continue;
      sawAny = true;
      const bid = below.typeId || "minecraft:air";
      if (isNonSolidId(bid)) continue;
      // Need headroom: air / passable above (not solid, not deep liquid column)
      let aboveId = "minecraft:air";
      try {
        const above = dim.getBlock({ x: xi, y: y + 1, z: zi });
        aboveId = (above && above.typeId) || "minecraft:air";
      } catch (_) {
        aboveId = "minecraft:air";
      }
      if (isLiquidId(aboveId)) continue;
      // Reject ocean floor under deep water: check a few blocks up for water
      let waterAbove = false;
      for (let dy = 1; dy <= 4; dy++) {
        try {
          const w = dim.getBlock({ x: xi, y: y + dy, z: zi });
          const wid = (w && w.typeId) || "";
          if (isLiquidId(wid) && wid.includes("water")) {
            waterAbove = true;
            break;
          }
          if (!isNonSolidId(wid) && wid && wid !== "minecraft:air") break;
        } catch (_) {
          break;
        }
      }
      if (waterAbove) continue;
      return y;
    } catch (_) {
      /* chunk edge */
    }
  }
  if (!sawAny) return null; // likely unloaded
  return null;
}

/**
 * Sample several columns in a town footprint; return median ground Y so
 * villages sit on real terrain, not the flyer’s altitude or a single spike.
 *
 * @param {import("@minecraft/server").Dimension} dim
 * @param {number} cx center X
 * @param {number} cz center Z
 * @param {number} [footprint] town size (outpost/capital)
 * @returns {{y:number, samples:number, spread:number}|null}
 */
export function findBuildSurfaceY(dim, cx, cz, footprint = OUTPOST_SIZE) {
  const half = Math.max(6, Math.floor(footprint / 2) - 2);
  const offsets = [
    [0, 0],
    [half, 0],
    [-half, 0],
    [0, half],
    [0, -half],
    [Math.floor(half * 0.6), Math.floor(half * 0.6)],
    [-Math.floor(half * 0.6), Math.floor(half * 0.6)],
    [Math.floor(half * 0.6), -Math.floor(half * 0.6)],
    [-Math.floor(half * 0.6), -Math.floor(half * 0.6)],
  ];
  /** @type {number[]} */
  const ys = [];
  for (const [dx, dz] of offsets) {
    const y = findSurfaceY(dim, cx + dx, cz + dz);
    if (y != null) ys.push(y);
  }
  if (ys.length < 3) return null; // not enough solid samples (ocean / void / unload)
  ys.sort((a, b) => a - b);
  const spread = ys[ys.length - 1] - ys[0];
  // Too cliffy for a flat pad — still use median but flag spread for caller
  const median = ys[Math.floor(ys.length / 2)];
  return { y: median, samples: ys.length, spread };
}

/**
 * Resolve Y for town placement: always snap to ground surface.
 * Ignores input cy except as optional scan hint (never trust flyer height).
 *
 * @returns {number|null}
 */
export function resolveTownGroundY(dim, cx, cy, cz, footprint = OUTPOST_SIZE) {
  const found = findBuildSurfaceY(dim, cx, cz, footprint);
  if (found) {
    // Reject absurdly steep pads (would look broken)
    if (found.spread > 14) {
      console.warn(
        `[tikimod] ground y rejected steep spread=${found.spread} at ${Math.floor(cx)},${Math.floor(cz)}`
      );
      return null;
    }
    return found.y;
  }
  // Last resort: single-column scan (ignore cy height entirely)
  return findSurfaceY(dim, cx, cz);
}

/** Surface Y near a town terrace — scan a band around fallback, not the whole sky. */
export function snapColumnY(dim, x, z, fallbackY) {
  const fy = Math.floor(fallbackY);
  const y = findSurfaceY(dim, x, z, { maxY: fy + 18, minY: fy - 48 });
  return y != null ? y : fy;
}

/** Probe real ground BEFORE any pad fill — dirt we just placed would hide the hillside. */
function collectStiltSamples(dim, points, fallbackY) {
  const out = [];
  for (const [x, z] of points) {
    out.push({
      x: Math.floor(x),
      z: Math.floor(z),
      y: snapColumnY(dim, x, z, fallbackY),
    });
  }
  return out;
}

function applyLogStilts(dim, samples, topY) {
  const top = Math.floor(topY) - 1;
  for (const s of samples) {
    if (s.y != null && s.y < top) {
      fill(dim, s.x, s.y, s.z, s.x, top, s.z, "jungle_log");
    }
  }
}

function townStiltPoints(ox, oz, size) {
  const e = size - 1;
  const mid = Math.floor(size / 2);
  const pts = [];
  for (let dx = 0; dx <= e; dx += 8) {
    for (let dz = 0; dz <= e; dz += 8) {
      pts.push([ox + dx, oz + dz]);
    }
  }
  pts.push(
    [ox, oz],
    [ox + e, oz],
    [ox, oz + e],
    [ox + e, oz + e],
    [ox + mid, oz],
    [ox + mid, oz + e],
    [ox, oz + mid],
    [ox + e, oz + mid],
    [ox + 2, oz + 2],
    [ox + e - 2, oz + 2],
    [ox + 2, oz + e - 2],
    [ox + e - 2, oz + e - 2]
  );
  return pts;
}

/**
 * Median ground under a small footprint so extras follow the hillside
 * instead of hanging at the walled terrace Y.
 */
export function snapSiteY(dim, ox, oz, fallbackY, w = 8, d = 8) {
  const ys = [];
  const pts = [
    [ox + Math.floor(w / 2), oz + Math.floor(d / 2)],
    [ox + 1, oz + 1],
    [ox + w - 2, oz + 1],
    [ox + 1, oz + d - 2],
    [ox + w - 2, oz + d - 2],
  ];
  for (const [x, z] of pts) {
    ys.push(snapColumnY(dim, x, z, fallbackY));
  }
  ys.sort((a, b) => a - b);
  return ys[Math.floor(ys.length / 2)];
}

/** Dirt slab + jungle-log stilts so a pad never floats on a slope. */
export function settleFootprint(dim, ox, oy, oz, w, d, fallbackY) {
  const x2 = ox + w - 1;
  const z2 = oz + d - 1;
  const pts = [];
  const stepX = Math.max(2, Math.floor(w / 3));
  const stepZ = Math.max(2, Math.floor(d / 3));
  for (let x = ox; x <= x2; x += stepX) {
    for (let z = oz; z <= z2; z += stepZ) {
      pts.push([x, z]);
    }
  }
  pts.push([ox, oz], [x2, oz], [ox, z2], [x2, z2]);
  // Probe the hillside first — a dirt fill would hide true ground from snapColumnY.
  const samples = collectStiltSamples(dim, pts, fallbackY);
  fill(dim, ox, oy, oz, x2, oy, z2, "dirt");
  fill(dim, ox, oy + 1, oz, x2, oy + 3, z2, "air");
  applyLogStilts(dim, samples, oy);
}

/** Place a varied building on local terrain (used for everything outside the walls). */
export function placeGroundedBuilding(dim, ox, oz, style, fallbackY, w = 8, d = 8) {
  const gy = snapSiteY(dim, ox, oz, fallbackY, w, d);
  settleFootprint(dim, ox, gy, oz, w, d, fallbackY);
  placeVariedBuilding(dim, ox, gy, oz, style);
  return gy;
}

function layGroundPathCell(dim, x, z, fallbackY) {
  const yi = snapColumnY(dim, x, z, fallbackY);
  layPathCell(dim, x, yi, z);
}

function layGroundPathRect(dim, x1, z1, x2, z2, fallbackY) {
  const xa = Math.min(Math.floor(x1), Math.floor(x2));
  const xb = Math.max(Math.floor(x1), Math.floor(x2));
  const za = Math.min(Math.floor(z1), Math.floor(z2));
  const zb = Math.max(Math.floor(z1), Math.floor(z2));
  for (let x = xa; x <= xb; x++) {
    for (let z = za; z <= zb; z++) {
      layGroundPathCell(dim, x, z, fallbackY);
    }
  }
}

/** Terrace Y inside the wall square; real ground outside so roads don't float. */
function layTourPath(dim, x1, z1, x2, z2, ox, oz, size, terraceY) {
  const xa = Math.min(Math.floor(x1), Math.floor(x2));
  const xb = Math.max(Math.floor(x1), Math.floor(x2));
  const za = Math.min(Math.floor(z1), Math.floor(z2));
  const zb = Math.max(Math.floor(z1), Math.floor(z2));
  const xMax = ox + size - 1;
  const zMax = oz + size - 1;
  for (let x = xa; x <= xb; x++) {
    for (let z = za; z <= zb; z++) {
      if (x >= ox && x <= xMax && z >= oz && z <= zMax) {
        layPathCell(dim, x, terraceY, z);
      } else {
        layGroundPathCell(dim, x, z, terraceY);
      }
    }
  }
}

/**
 * Keep east-alley L: north apron → alley x=size-2 → E–W arterial, plus south wrap.
 * Do not rect-fill door X down to mid — that rectangle is the keep interior.
 * Capitals only (size must match CAPITAL_SIZE); outposts skip unless size matches.
 */
function layKeepAlleyPath(dim, ox, oy, oz, size) {
  if (size < CAPITAL_SIZE) return;
  const mid = Math.floor(size / 2);
  const keepOx = ox + size - 14;
  const keepOz = oz + 6;
  const doorW = keepOx + 4;
  const alleyX = ox + size - 2;
  layTourPath(dim, doorW, keepOz - 3, alleyX, keepOz - 1, ox, oz, size, oy);
  layTourPath(dim, alleyX, keepOz - 3, alleyX, oz + mid + 1, ox, oz, size, oy);
  layTourPath(dim, doorW, keepOz + 11, alleyX, keepOz + 12, ox, oz, size, oy);
}

/**
 * Thick dirt under the walled terrace + log stilts at corners/gates.
 * A 1-layer dirt pancake is what made whole groves hover on hills.
 */
function thickenTownPad(dim, ox, oy, oz, size, depth = 8) {
  const x2 = ox + size + 1;
  const z2 = oz + size + 1;
  const midZ = oz + Math.floor(size / 2);
  fillSegmented(dim, ox - 2, oy - depth, oz - 2, x2, oy - 1, midZ, "dirt");
  fillSegmented(dim, ox - 2, oy - depth, midZ, x2, oy - 1, z2, "dirt");
}

/**
 * V28 §1.1 — never silently bump size 55 to 81 / 33 to 45 (V22 wall-lie).
 * null size on a new plant uses current CAPITAL_SIZE / OUTPOST_SIZE.
 * 41-era capitals clamp to 55; planted 55 stays 55.
 */
export function stampVillageSize(rec) {
  if (!rec || typeof rec !== "object") return rec;
  if (rec.kind === "capital") {
    if (rec.size == null) rec.size = CAPITAL_SIZE;
    else if (rec.size < 55) rec.size = 55;
  } else if (rec.kind === "outpost") {
    if (rec.size == null) rec.size = OUTPOST_SIZE;
    else if (rec.size < 33) rec.size = 33;
  } else if (rec.size == null) {
    rec.size = 40;
  }
  return rec;
}

/** DP string cap is 32767; write trim 30000. */
const DP_WRITE_TRIM = 30000;

const VILLAGE_SLIM_KEYS = [
  "x",
  "y",
  "z",
  "kind",
  "size",
  "gx",
  "gy",
  "gz",
  "mx",
  "my",
  "mz",
  "fx",
  "fy",
  "fz",
  "sx",
  "sy",
  "sz",
  "kx",
  "ky",
  "kz",
  "msx",
  "msy",
  "msz",
  "dockX",
  "dockY",
  "dockZ",
  "lumberX",
  "lumberZ",
  "bellX",
  "bellY",
  "bellZ",
  "bossX",
  "bossY",
  "bossZ",
  "grottoX",
  "grottoY",
  "grottoZ",
  "offerX",
  "offerY",
  "offerZ",
  "statusX",
  "statusY",
  "statusZ",
  "boardX",
  "boardZ",
  "biome",
  "spec",
  "orchardX",
  "orchardZ",
  "extras",
  "messX",
  "messZ",
  "watchX",
  "watchY",
  "watchZ",
  "hasSmith",
  "hasGranary",
  "woodX",
  "oreX",
  "foodX",
  "storeZ",
  "orchardY",
  "orchardOx",
  "orchardOz",
  "minePostX",
  "minePostZ",
];

function writeTrimmedJson(prop, obj, lastResort) {
  let encoded = JSON.stringify(obj);
  if (encoded.length > DP_WRITE_TRIM) {
    if (obj && typeof obj === "object" && !Array.isArray(obj)) {
      const keys = Object.keys(obj);
      const trimmed = {};
      for (const k of keys.slice(-24)) trimmed[k] = obj[k];
      obj = trimmed;
      encoded = JSON.stringify(obj);
    }
    if (encoded.length > DP_WRITE_TRIM) {
      encoded = lastResort != null ? lastResort : "{}";
    }
  }
  world.setDynamicProperty(prop, encoded);
  return obj;
}

function persistVillageBoard(obj) {
  try {
    let orders = obj;
    if (!orders || typeof orders !== "object") orders = {};
    let encoded = JSON.stringify(orders);
    if (encoded.length > 30000) {
      const keys = Object.keys(orders);
      const trimmed = {};
      for (const k of keys.slice(-24)) trimmed[k] = orders[k];
      orders = trimmed;
      encoded = JSON.stringify(orders);
      if (encoded.length > 30000) {
        encoded = "{}";
        orders = {};
      }
    }
    world.setDynamicProperty(VILLAGE_BOARD_PROP, encoded);
    return orders;
  } catch (_) {
    return {};
  }
}

export function writeVillageBoard(obj) {
  return persistVillageBoard(obj);
}

export function persistVillageNow() {
  try {
    if (Array.isArray(villageListCache) && villageListCache.length) {
      persistVillageList(villageListCache);
    }
  } catch (_) {
    /* optional */
  }
}

/**
 * Register village for jobs / worldgen spacing.
 * @param {{x:number,y:number,z:number,kind:string,gx:number,gy:number,gz:number,mx:number,my:number,mz:number}} rec
 */
function slimVillageRec(rec) {
  if (!rec || typeof rec !== "object") return rec;
  const out = {};
  for (const k of VILLAGE_SLIM_KEYS) {
    if (rec[k] != null) out[k] = rec[k];
  }
  if (Array.isArray(out.extras) && out.extras.length > 8) {
    out.extras = out.extras.slice(-8);
  }
  return out;
}

function persistVillageList(list) {
  if (!Array.isArray(list)) list = [];
  for (const rec of list) {
    if (rec && Array.isArray(rec.extras) && rec.extras.length > 8) {
      rec.extras = rec.extras.slice(-8);
    }
  }
  let working = list.map(slimVillageRec);
  let encoded = JSON.stringify(working);
  const cap = list.find((v) => v && v.kind === "capital") || list[0];
  const cx = cap ? cap.x : 0;
  const cz = cap ? cap.z : 0;
  while (encoded.length > 30000 && working.length > 1) {
    const nOut = working.filter((v) => v && v.kind !== "capital").length;
    if (nOut === 0) break;
    if (!dropFarthestOutpost(working, cx, cz)) break;
    dropFarthestOutpost(list, cx, cz);
    encoded = JSON.stringify(working);
  }
  if (encoded.length > 30000) return false;
  try {
    world.setDynamicProperty(VILLAGE_PROP, encoded);
    villageListCache = list;
    villageListRaw = encoded;
    return true;
  } catch (_) {
    return false;
  }
}

/** Drop the outpost farthest from (x,z). Capitals are never removed. */
function dropFarthestOutpost(list, x, z) {
  let dropIdx = -1;
  let dropD = -1;
  for (let i = 0; i < list.length; i++) {
    const v = list[i];
    if (!v || v.kind === "capital") continue;
    const dx = (v.x || 0) - x;
    const dz = (v.z || 0) - z;
    const d = dx * dx + dz * dz;
    if (d > dropD) {
      dropD = d;
      dropIdx = i;
    }
  }
  if (dropIdx < 0) return false;
  list.splice(dropIdx, 1);
  return true;
}

/** Sized stand-in so a full capital record is counted before the blocks are placed. */
function pessimisticLedgerRec(kind, x, y, z, size) {
  const rec = { kind, x, y, z, size, extras: [1, 2, 3, 4, 5, 6, 7, 8] };
  for (const k of VILLAGE_SLIM_KEYS) {
    if (rec[k] == null) rec[k] = 1;
  }
  rec.kind = kind;
  rec.x = x;
  rec.y = y;
  rec.z = z;
  rec.size = size;
  return rec;
}

/**
 * True when this record can be stored: under the 48 cap (or an outpost can be
 * evicted) and the dynamic-property string stays within 30000 characters.
 * Does not write.
 */
export function villageLedgerAccepts(rec) {
  try {
    const src = listVillages();
    const next = src.filter((v) => {
      if (!v) return false;
      const dx = (v.x || 0) - (rec.x || 0);
      const dz = (v.z || 0) - (rec.z || 0);
      return dx * dx + dz * dz > 40 * 40;
    });
    if (next.length >= MAX_VILLAGES) {
      if (!dropFarthestOutpost(next, rec.x || 0, rec.z || 0)) return false;
    }
    next.push(rec);
    let working = next.map(slimVillageRec);
    let encoded = JSON.stringify(working);
    const cx = rec.x || 0;
    const cz = rec.z || 0;
    while (encoded.length > 30000 && working.length > 1) {
      if (!working.some((v) => v && v.kind !== "capital")) break;
      if (!dropFarthestOutpost(working, cx, cz)) break;
      encoded = JSON.stringify(working);
    }
    return encoded.length <= 30000;
  } catch (_) {
    return false;
  }
}

export function registerVillage(rec) {
  try {
    let list = [];
    const raw = world.getDynamicProperty(VILLAGE_PROP);
    if (villageListCache && raw === villageListRaw) {
      list = villageListCache.slice();
    } else if (typeof raw === "string" && raw.length > 2) {
      try {
        list = JSON.parse(raw);
      } catch (_) {
        list = [];
      }
    }
    if (!Array.isArray(list)) list = [];
    // dedupe nearby
    list = list.filter((v) => {
      const dx = v.x - rec.x;
      const dz = v.z - rec.z;
      return dx * dx + dz * dz > 40 * 40;
    });
    stampVillageSize(rec);
    if (list.length >= MAX_VILLAGES) {
      // Never slice(-N) — that dropped the oldest capital after hours of explore.
      if (!dropFarthestOutpost(list, rec.x, rec.z)) return false;
    }
    list.push(rec);
    if (!persistVillageList(list)) return false;
    return true;
  } catch (e) {
    console.warn("[tikimod] registerVillage:", e);
    return false;
  }
}

/**
 * Migrate stored village sizes so old saves pick up expanded capitals.
 * @returns {Array<object>}
 */
export function listVillages() {
  try {
    const raw = world.getDynamicProperty(VILLAGE_PROP);
    if (typeof raw !== "string") {
      villageListCache = [];
      villageListRaw = raw;
      return [];
    }
    if (villageListCache && raw === villageListRaw) {
      return villageListCache.slice();
    }
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    let dirty = false;
    for (const v of list) {
      if (!v || typeof v !== "object") continue;
      const before = v.size;
      stampVillageSize(v);
      if (v.size !== before) dirty = true;
    }
    if (dirty) {
      persistVillageList(list);
    } else {
      villageListCache = list;
      villageListRaw = raw;
    }
    return list.slice();
  } catch (_) {
    return villageListCache || [];
  }
}

/**
 * Biome flavor tables for outpost materials / preferred spec.
 * @param {string} biomeId e.g. minecraft:jungle
 */
export function biomeTableFor(biomeId) {
  const id = (biomeId || "").toLowerCase();
  if (id.includes("jungle") || id.includes("bamboo") || id.includes("mangrove")) {
    return {
      key: "jungle",
      wall: "jungle_log",
      path: "dirt_path",
      floor: "grass_block",
      roof: "jungle_planks",
      preferSpec: "lumber",
      label: "canopy",
    };
  }
  if (id.includes("desert") || id.includes("badland")) {
    return {
      key: "desert",
      wall: "sandstone",
      path: "sandstone",
      floor: "sand",
      roof: "smooth_sandstone",
      preferSpec: "mine",
      label: "dune",
    };
  }
  if (id.includes("taiga") || id.includes("snow") || id.includes("ice") || id.includes("frozen")) {
    return {
      key: "cold",
      wall: "spruce_log",
      path: "dirt_path",
      floor: "grass_block",
      roof: "spruce_planks",
      preferSpec: "farm",
      label: "frostwood",
    };
  }
  if (id.includes("savanna")) {
    return {
      key: "savanna",
      wall: "acacia_log",
      path: "dirt_path",
      floor: "grass_block",
      roof: "acacia_planks",
      preferSpec: "farm",
      label: "acacia",
    };
  }
  if (id.includes("dark_forest") || id.includes("forest") || id.includes("birch")) {
    return {
      key: "forest",
      wall: "oak_log",
      path: "dirt_path",
      floor: "grass_block",
      roof: "oak_planks",
      preferSpec: "lumber",
      label: "woodland",
    };
  }
  if (id.includes("swamp") || id.includes("mangrove")) {
    return {
      key: "swamp",
      wall: "mangrove_log",
      path: "dirt_path",
      floor: "mud",
      roof: "mangrove_planks",
      preferSpec: "farm",
      label: "mire",
    };
  }
  // plains / default
  return {
    key: "plains",
    wall: "oak_log",
    path: "dirt_path",
    floor: "grass_block",
    roof: "oak_planks",
    preferSpec: "farm",
    label: "meadow",
  };
}

export function isJungleBiomeId(biomeId) {
  const id = (biomeId || "").toLowerCase();
  return (
    id.includes("jungle") ||
    id.includes("bamboo") ||
    id.includes("mangrove")
  );
}

/** Safe biome id at location (Script API 2.x). */
export function readBiomeId(dim, x, y, z) {
  try {
    const b = dim.getBiome({ x: Math.floor(x), y: Math.floor(y), z: Math.floor(z) });
    if (b && b.id) return b.id;
  } catch (_) {
    /* older builds */
  }
  return "minecraft:plains";
}

/** Gabled roof ridge along X (north-south facing slopes). */
function roofGableNS(dim, x1, y, z1, x2, z2, mat = "jungle_planks") {
  const midZ = Math.floor((z1 + z2) / 2);
  for (let x = x1; x <= x2; x++) {
    for (let z = z1; z <= z2; z++) {
      const d = Math.abs(z - midZ);
      const h = y + Math.max(0, Math.floor((z2 - z1) / 2) - d);
      set(dim, x, h, z, mat);
    }
  }
  // ridge torch ends
  set(dim, x1, y + Math.floor((z2 - z1) / 2) + 1, midZ, "tikimod:tiki_torch");
  set(dim, x2, y + Math.floor((z2 - z1) / 2) + 1, midZ, "tikimod:tiki_torch");
}

/** Gabled roof ridge along Z (east-west slopes). */
function roofGableEW(dim, x1, y, z1, x2, z2, mat = "jungle_planks") {
  const midX = Math.floor((x1 + x2) / 2);
  for (let z = z1; z <= z2; z++) {
    for (let x = x1; x <= x2; x++) {
      const d = Math.abs(x - midX);
      const h = y + Math.max(0, Math.floor((x2 - x1) / 2) - d);
      set(dim, x, h, z, mat);
    }
  }
}

/** Simple hip/pyramid-ish roof. */
function roofHip(dim, x1, y, z1, x2, z2, mat = "jungle_planks") {
  const midX = Math.floor((x1 + x2) / 2);
  const midZ = Math.floor((z1 + z2) / 2);
  const maxD = Math.max(x2 - x1, z2 - z1) / 2;
  for (let x = x1; x <= x2; x++) {
    for (let z = z1; z <= z2; z++) {
      const d = Math.max(Math.abs(x - midX), Math.abs(z - midZ));
      const h = y + Math.max(0, Math.floor(maxD - d));
      set(dim, x, h, z, mat);
    }
  }
  set(dim, midX, y + Math.floor(maxD) + 1, midZ, "tikimod:tiki_torch");
}

function clearInterior(dim, x1, y1, z1, x2, y2, z2) {
  fill(dim, x1, y1, z1, x2, y2, z2, "air");
}

function doorSouth(dim, x, y, z) {
  set(dim, x, y, z, "air");
  set(dim, x, y + 1, z, "air");
  // Real Bedrock door so navigation.open_door works (was an air hole).
  const ok = cmd(
    dim,
    `setblock ${Math.floor(x)} ${Math.floor(y)} ${Math.floor(z)} jungle_door ["direction"=2,"door_hinge_bit"=false,"open_bit"=false,"upper_block_bit"=false]`
  );
  cmd(
    dim,
    `setblock ${Math.floor(x)} ${Math.floor(y) + 1} ${Math.floor(z)} jungle_door ["direction"=2,"door_hinge_bit"=false,"open_bit"=false,"upper_block_bit"=true]`
  );
  if (!ok) {
    set(dim, x, y, z, "jungle_door");
    set(dim, x, y + 1, z, "jungle_door");
  }
  // 3-block dirt_path + headroom so NPCs can walk to the door
  for (let i = 1; i <= 3; i++) {
    layPathCell(dim, x, y - 1, z - i);
    set(dim, x, y, z - i, "air");
    set(dim, x, y + 1, z - i, "air");
  }
}

/** Foot + head pair. +Z is south in Bedrock; default head toward +Z. */
function placeBed(dim, x, y, z, along = "z") {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  if (along === "x") {
    cmd(
      dim,
      `setblock ${xi} ${yi} ${zi} bed ["direction"=3,"head_piece_bit"=false,"occupied_bit"=false]`
    );
    cmd(
      dim,
      `setblock ${xi + 1} ${yi} ${zi} bed ["direction"=3,"head_piece_bit"=true,"occupied_bit"=false]`
    );
  } else {
    cmd(
      dim,
      `setblock ${xi} ${yi} ${zi} bed ["direction"=0,"head_piece_bit"=false,"occupied_bit"=false]`
    );
    cmd(
      dim,
      `setblock ${xi} ${yi} ${zi + 1} bed ["direction"=0,"head_piece_bit"=true,"occupied_bit"=false]`
    );
  }
  set(dim, xi, yi + 1, zi, "air");
  set(dim, along === "x" ? xi + 1 : xi, yi + 1, along === "x" ? zi : zi + 1, "air");
}

/** Plaza bell — vanilla gather cue at meet time. */
function placePlazaBell(dim, x, y, z) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  set(dim, xi, yi, zi, "mossy_cobblestone");
  set(dim, xi, yi + 1, zi, "bell");
  set(dim, xi, yi + 2, zi, "tikimod:tiki_torch");
  return { bellX: xi, bellY: yi + 1, bellZ: zi };
}

/** Style 0: classic log cabin with gable roof (N-S). */
function placeCabin(dim, ox, oy, oz, w = 7, d = 6) {
  const x2 = ox + w - 1;
  const z2 = oz + d - 1;
  fill(dim, ox, oy, oz, x2, oy, z2, "jungle_planks");
  // log corners + plank walls
  for (let h = 1; h <= 3; h++) {
    fill(dim, ox, oy + h, oz, x2, oy + h, oz, "jungle_planks");
    fill(dim, ox, oy + h, z2, x2, oy + h, z2, "jungle_planks");
    fill(dim, ox, oy + h, oz, ox, oy + h, z2, "jungle_planks");
    fill(dim, x2, oy + h, oz, x2, oy + h, z2, "jungle_planks");
    set(dim, ox, oy + h, oz, "jungle_log");
    set(dim, x2, oy + h, oz, "jungle_log");
    set(dim, ox, oy + h, z2, "jungle_log");
    set(dim, x2, oy + h, z2, "jungle_log");
  }
  clearInterior(dim, ox + 1, oy + 1, oz + 1, x2 - 1, oy + 3, z2 - 1);
  doorSouth(dim, ox + Math.floor(w / 2), oy + 1, oz);
  // window
  set(dim, ox + 2, oy + 2, oz, "air");
  set(dim, x2 - 2, oy + 2, oz, "air");
  roofGableNS(dim, ox - 1, oy + 4, oz - 1, x2 + 1, z2 + 1, "jungle_planks");
  placeBed(dim, ox + 1, oy + 1, z2 - 2, "z");
  set(dim, x2 - 1, oy + 1, oz + 1, "chest");
  set(dim, ox + 1, oy + 1, oz + 2, "tikimod:tiki_wood");
  set(dim, ox + Math.floor(w / 2), oy + 2, z2, "tikimod:tiki_torch");
}

/** Style 1: longhouse (long gable E-W). */
function placeLonghouse(dim, ox, oy, oz) {
  const w = 11;
  const d = 6;
  const x2 = ox + w - 1;
  const z2 = oz + d - 1;
  fill(dim, ox, oy, oz, x2, oy, z2, "jungle_planks");
  for (let h = 1; h <= 3; h++) {
    fill(dim, ox, oy + h, oz, x2, oy + h, oz, "jungle_log");
    fill(dim, ox, oy + h, z2, x2, oy + h, z2, "jungle_log");
    fill(dim, ox, oy + h, oz, ox, oy + h, z2, "jungle_planks");
    fill(dim, x2, oy + h, oz, x2, oy + h, z2, "jungle_planks");
  }
  clearInterior(dim, ox + 1, oy + 1, oz + 1, x2 - 1, oy + 3, z2 - 1);
  // center posts
  set(dim, ox + 3, oy + 1, oz + 2, "jungle_log");
  set(dim, ox + 3, oy + 2, oz + 2, "jungle_log");
  set(dim, ox + 7, oy + 1, oz + 2, "jungle_log");
  set(dim, ox + 7, oy + 2, oz + 2, "jungle_log");
  doorSouth(dim, ox + 5, oy + 1, oz);
  set(dim, ox + 2, oy + 2, oz, "air");
  set(dim, ox + 8, oy + 2, oz, "air");
  roofGableEW(dim, ox - 1, oy + 4, oz - 1, x2 + 1, z2 + 1, "jungle_planks");
  // bunks along sides — pairs along X so they don't eat the south door aisle
  placeBed(dim, ox + 1, oy + 1, oz + 1, "x");
  placeBed(dim, ox + 1, oy + 1, z2 - 1, "x");
  placeBed(dim, x2 - 2, oy + 1, oz + 1, "x");
  placeBed(dim, x2 - 2, oy + 1, z2 - 1, "x");
  set(dim, ox + 5, oy + 1, z2 - 1, "chest");
  set(dim, ox + 5, oy + 1, oz + 3, "campfire");
}

/** Style 2: stilt hut (raised floor + stairs). */
function placeStiltHut(dim, ox, oy, oz) {
  const w = 6;
  const d = 6;
  const x2 = ox + w - 1;
  const z2 = oz + d - 1;
  // stilts
  for (const [sx, sz] of [
    [ox, oz],
    [x2, oz],
    [ox, z2],
    [x2, z2],
  ]) {
    fill(dim, sx, oy + 1, sz, sx, oy + 2, sz, "jungle_log");
  }
  // raised floor
  fill(dim, ox, oy + 3, oz, x2, oy + 3, z2, "jungle_planks");
  for (let h = 4; h <= 6; h++) {
    fill(dim, ox, oy + h, oz, x2, oy + h, oz, "jungle_planks");
    fill(dim, ox, oy + h, z2, x2, oy + h, z2, "jungle_planks");
    fill(dim, ox, oy + h, oz, ox, oy + h, z2, "jungle_planks");
    fill(dim, x2, oy + h, oz, x2, oy + h, z2, "jungle_planks");
  }
  clearInterior(dim, ox + 1, oy + 4, oz + 1, x2 - 1, oy + 6, z2 - 1);
  // ladder access
  set(dim, ox + 2, oy + 1, oz - 1, "jungle_fence");
  set(dim, ox + 2, oy + 2, oz - 1, "jungle_fence");
  set(dim, ox + 2, oy + 3, oz, "air");
  set(dim, ox + 2, oy + 4, oz, "air");
  cmd(dim, `setblock ${ox + 2} ${oy + 1} ${oz} ladder ["facing_direction"=3]`);
  cmd(dim, `setblock ${ox + 2} ${oy + 2} ${oz} ladder ["facing_direction"=3]`);
  cmd(dim, `setblock ${ox + 2} ${oy + 3} ${oz} ladder ["facing_direction"=3]`);
  for (let i = 1; i <= 3; i++) {
    layPathCell(dim, ox + 2, oy, oz - i);
    set(dim, ox + 2, oy + 1, oz - i, "air");
    set(dim, ox + 2, oy + 2, oz - i, "air");
  }
  roofHip(dim, ox - 1, oy + 7, oz - 1, x2 + 1, z2 + 1, "jungle_planks");
  placeBed(dim, ox + 1, oy + 4, z2 - 2, "z");
  set(dim, x2 - 1, oy + 4, oz + 1, "chest");
  set(dim, ox + 3, oy + 4, oz + 3, "tikimod:tiki_wood");
}

/** Style 3: open pavilion / shrine (columns + hip roof). */
function placePavilion(dim, ox, oy, oz) {
  const w = 7;
  const d = 7;
  const x2 = ox + w - 1;
  const z2 = oz + d - 1;
  fill(dim, ox + 1, oy, oz + 1, x2 - 1, oy, z2 - 1, "mossy_cobblestone");
  // columns
  for (const [cx, cz] of [
    [ox + 1, oz + 1],
    [x2 - 1, oz + 1],
    [ox + 1, z2 - 1],
    [x2 - 1, z2 - 1],
    [ox + 3, oz + 1],
    [ox + 3, z2 - 1],
  ]) {
    fill(dim, cx, oy + 1, cz, cx, oy + 3, cz, "jungle_log");
  }
  roofHip(dim, ox, oy + 4, oz, x2, z2, "tikimod:tiki_wood");
  set(dim, ox + 3, oy + 1, oz + 3, "tikimod:tiki_wood");
  set(dim, ox + 3, oy + 2, oz + 3, "carved_pumpkin");
  set(dim, ox + 2, oy + 1, oz + 3, "tikimod:tiki_torch");
  set(dim, ox + 4, oy + 1, oz + 3, "tikimod:tiki_torch");
}

/** Style 4: market stall (awning, barrels). */
function placeMarketStall(dim, ox, oy, oz) {
  fill(dim, ox, oy + 1, oz, ox + 4, oy + 1, oz, "jungle_fence");
  fill(dim, ox, oy + 1, oz, ox, oy + 1, oz + 2, "jungle_fence");
  fill(dim, ox + 4, oy + 1, oz, ox + 4, oy + 1, oz + 2, "jungle_fence");
  set(dim, ox, oy + 1, oz, "jungle_log");
  set(dim, ox + 4, oy + 1, oz, "jungle_log");
  set(dim, ox, oy + 2, oz, "jungle_log");
  set(dim, ox + 4, oy + 2, oz, "jungle_log");
  fill(dim, ox, oy + 3, oz - 1, ox + 4, oy + 3, oz + 2, "jungle_planks");
  set(dim, ox + 1, oy + 1, oz + 1, "barrel");
  set(dim, ox + 2, oy + 1, oz + 1, "chest");
  set(dim, ox + 3, oy + 1, oz + 1, "barrel");
  set(dim, ox + 2, oy + 2, oz, "tikimod:tiki_torch");
}

/** Style 5: watchtower — square tower + ladder + torch crown. */
function placeWatchtower(dim, ox, oy, oz) {
  const h = 8;
  fill(dim, ox, oy, oz, ox + 3, oy, oz + 3, "cobblestone");
  for (let y = 1; y <= h; y++) {
    fill(dim, ox, oy + y, oz, ox + 3, oy + y, oz, "jungle_log");
    fill(dim, ox, oy + y, oz + 3, ox + 3, oy + y, oz + 3, "jungle_log");
    fill(dim, ox, oy + y, oz, ox, oy + y, oz + 3, "jungle_log");
    fill(dim, ox + 3, oy + y, oz, ox + 3, oy + y, oz + 3, "jungle_log");
    clearInterior(dim, ox + 1, oy + y, oz + 1, ox + 2, oy + y, oz + 2);
  }
  for (let y = 1; y <= h; y++) {
    cmd(dim, `setblock ${ox + 1} ${oy + y} ${oz + 1} ladder ["facing_direction"=3]`);
  }
  fill(dim, ox - 1, oy + h + 1, oz - 1, ox + 4, oy + h + 1, oz + 4, "jungle_planks");
  set(dim, ox + 1, oy + h + 2, oz + 1, "tikimod:tiki_torch");
  set(dim, ox + 2, oy + h + 2, oz + 2, "tikimod:tiki_torch");
  doorSouth(dim, ox + 1, oy + 1, oz);
}

/** Style 6: well — ring + water + roof. */
function placeWell(dim, ox, oy, oz) {
  fill(dim, ox, oy, oz, ox + 3, oy, oz + 3, "cobblestone");
  fill(dim, ox + 1, oy, oz + 1, ox + 2, oy - 2, oz + 2, "water");
  set(dim, ox, oy + 1, oz, "cobblestone");
  set(dim, ox + 3, oy + 1, oz, "cobblestone");
  set(dim, ox, oy + 1, oz + 3, "cobblestone");
  set(dim, ox + 3, oy + 1, oz + 3, "cobblestone");
  set(dim, ox, oy + 2, oz, "jungle_fence");
  set(dim, ox + 3, oy + 2, oz, "jungle_fence");
  set(dim, ox, oy + 2, oz + 3, "jungle_fence");
  set(dim, ox + 3, oy + 2, oz + 3, "jungle_fence");
  fill(dim, ox, oy + 3, oz, ox + 3, oy + 3, oz + 3, "jungle_planks");
  set(dim, ox + 1, oy + 4, oz + 1, "tikimod:tiki_torch");
}

/** Style 7: granary — tall store silo for food. */
function placeGranary(dim, ox, oy, oz) {
  const x2 = ox + 5;
  const z2 = oz + 5;
  fill(dim, ox, oy, oz, x2, oy, z2, "jungle_planks");
  for (let h = 1; h <= 5; h++) {
    fill(dim, ox, oy + h, oz, x2, oy + h, oz, "jungle_log");
    fill(dim, ox, oy + h, z2, x2, oy + h, z2, "jungle_log");
    fill(dim, ox, oy + h, oz, ox, oy + h, z2, "jungle_log");
    fill(dim, x2, oy + h, oz, x2, oy + h, z2, "jungle_log");
  }
  clearInterior(dim, ox + 1, oy + 1, oz + 1, x2 - 1, oy + 5, z2 - 1);
  doorSouth(dim, ox + 2, oy + 1, oz);
  set(dim, ox + 1, oy + 1, oz + 2, "barrel");
  set(dim, ox + 2, oy + 1, oz + 2, "barrel");
  set(dim, ox + 3, oy + 1, oz + 2, "barrel");
  set(dim, ox + 2, oy + 1, oz + 3, "chest");
  set(dim, ox + 1, oy + 1, oz + 3, "composter");
  roofHip(dim, ox - 1, oy + 6, oz - 1, x2 + 1, z2 + 1, "jungle_planks");
}

/** Style 8: blacksmith — furnace row + anvil + loft. */
function placeBlacksmith(dim, ox, oy, oz) {
  const x2 = ox + 7;
  const z2 = oz + 6;
  fill(dim, ox, oy, oz, x2, oy, z2, "cobblestone");
  for (let h = 1; h <= 3; h++) {
    fill(dim, ox, oy + h, oz, x2, oy + h, oz, "cobblestone");
    fill(dim, ox, oy + h, z2, x2, oy + h, z2, "cobblestone");
    fill(dim, ox, oy + h, oz, ox, oy + h, z2, "cobblestone");
    fill(dim, x2, oy + h, oz, x2, oy + h, z2, "cobblestone");
  }
  clearInterior(dim, ox + 1, oy + 1, oz + 1, x2 - 1, oy + 3, z2 - 1);
  doorSouth(dim, ox + 3, oy + 1, oz);
  // Furnaces on the BACK wall — never in the door aisle (ox+3, oz+1)
  set(dim, ox + 1, oy + 1, z2 - 1, "blast_furnace");
  set(dim, ox + 2, oy + 1, z2 - 1, "furnace");
  set(dim, ox + 3, oy + 1, z2 - 1, "blast_furnace");
  set(dim, ox + 5, oy + 1, oz + 3, "anvil");
  set(dim, ox + 5, oy + 1, oz + 4, "chest");
  set(dim, ox + 1, oy + 1, oz + 3, "barrel");
  set(dim, ox + 6, oy + 2, oz + 1, "tikimod:tiki_torch");
  roofGableNS(dim, ox - 1, oy + 4, oz - 1, x2 + 1, z2 + 1, "jungle_planks");
}

/** Style 9: farmhouse — small cabin + farm porch. */
function placeFarmhouse(dim, ox, oy, oz) {
  placeCabin(dim, ox, oy, oz, 6, 5);
  // porch — keep the door approach (ox+3, oz-1..oz-3) empty
  fill(dim, ox, oy, oz - 2, ox + 5, oy, oz - 1, "jungle_planks");
  set(dim, ox, oy + 1, oz - 2, "jungle_fence");
  set(dim, ox + 5, oy + 1, oz - 2, "jungle_fence");
  set(dim, ox, oy + 1, oz - 1, "composter");
  set(dim, ox + 5, oy + 1, oz - 1, "barrel");
}

/** Style 10: twin cabin — two connected rooms under shared ridge. */
function placeTwinCabin(dim, ox, oy, oz) {
  placeCabin(dim, ox, oy, oz, 5, 5);
  placeCabin(dim, ox + 6, oy, oz, 5, 5);
  // connector breezeway
  fill(dim, ox + 4, oy, oz + 1, ox + 6, oy, oz + 3, "jungle_planks");
  fill(dim, ox + 4, oy + 1, oz + 1, ox + 6, oy + 3, oz + 1, "jungle_fence");
  fill(dim, ox + 4, oy + 1, oz + 3, ox + 6, oy + 3, oz + 3, "jungle_fence");
  fill(dim, ox + 4, oy + 4, oz + 1, ox + 6, oy + 4, oz + 3, "jungle_planks");
  set(dim, ox + 5, oy + 1, oz + 2, "tikimod:tiki_torch");
  set(dim, ox + 5, oy + 1, oz + 1, "air");
  set(dim, ox + 5, oy + 2, oz + 1, "air");
}

/** Style 11: chief lodge — wide hall, throne log, double door. */
function placeChiefLodge(dim, ox, oy, oz) {
  const x2 = ox + 10;
  const z2 = oz + 8;
  fill(dim, ox, oy, oz, x2, oy, z2, "jungle_planks");
  for (let h = 1; h <= 4; h++) {
    fill(dim, ox, oy + h, oz, x2, oy + h, oz, "jungle_log");
    fill(dim, ox, oy + h, z2, x2, oy + h, z2, "jungle_log");
    fill(dim, ox, oy + h, oz, ox, oy + h, z2, "jungle_log");
    fill(dim, x2, oy + h, oz, x2, oy + h, z2, "jungle_log");
  }
  clearInterior(dim, ox + 1, oy + 1, oz + 1, x2 - 1, oy + 4, z2 - 1);
  doorSouth(dim, ox + 4, oy + 1, oz);
  doorSouth(dim, ox + 5, oy + 1, oz);
  doorSouth(dim, ox + 6, oy + 1, oz);
  // throne dais
  fill(dim, ox + 3, oy + 1, z2 - 2, ox + 7, oy + 1, z2 - 1, "tikimod:tiki_wood");
  set(dim, ox + 5, oy + 2, z2 - 1, "carved_pumpkin");
  set(dim, ox + 4, oy + 2, z2 - 1, "tikimod:tiki_torch");
  set(dim, ox + 6, oy + 2, z2 - 1, "tikimod:tiki_torch");
  placeBed(dim, ox + 1, oy + 1, oz + 3, "z");
  placeBed(dim, ox + 8, oy + 1, oz + 3, "z");
  set(dim, ox + 2, oy + 1, oz + 5, "chest");
  set(dim, ox + 8, oy + 1, oz + 5, "barrel");
  roofGableEW(dim, ox - 1, oy + 5, oz - 1, x2 + 1, z2 + 1, "tikimod:tiki_wood");
  // front porch — floor only; doorSouth already cleared the approach
  fill(dim, ox + 3, oy, oz - 1, ox + 7, oy, oz - 1, "jungle_planks");
  set(dim, ox + 3, oy + 1, oz - 1, "jungle_fence");
  set(dim, ox + 7, oy + 1, oz - 1, "jungle_fence");
}

/** Style 12: lookout platform — raised deck with ladder + railings. */
function placeLookout(dim, ox, oy, oz) {
  const x2 = ox + 5;
  const z2 = oz + 5;
  // stilts
  for (const [sx, sz] of [
    [ox, oz],
    [x2, oz],
    [ox, z2],
    [x2, z2],
    [ox + 2, oz],
    [ox + 2, z2],
  ]) {
    fill(dim, sx, oy + 1, sz, sx, oy + 4, sz, "jungle_log");
  }
  fill(dim, ox, oy + 5, oz, x2, oy + 5, z2, "jungle_planks");
  // railings
  for (let x = ox; x <= x2; x++) {
    set(dim, x, oy + 6, oz, "jungle_fence");
    set(dim, x, oy + 6, z2, "jungle_fence");
  }
  for (let z = oz; z <= z2; z++) {
    set(dim, ox, oy + 6, z, "jungle_fence");
    set(dim, x2, oy + 6, z, "jungle_fence");
  }
  for (let y = 1; y <= 5; y++) {
    cmd(dim, `setblock ${ox + 1} ${oy + y} ${oz} ladder ["facing_direction"=3]`);
  }
  set(dim, ox + 1, oy + 5, oz, "air");
  cmd(dim, `setblock ${ox + 1} ${oy + 5} ${oz} ladder ["facing_direction"=3]`);
  for (let i = 1; i <= 3; i++) {
    layPathCell(dim, ox + 1, oy, oz - i);
    set(dim, ox + 1, oy + 1, oz - i, "air");
  }
  set(dim, ox + 2, oy + 6, oz + 2, "tikimod:tiki_torch");
  set(dim, ox + 3, oy + 6, oz + 3, "chest");
  // Bed off the ladder hatch at (ox+1, oz)
  placeBed(dim, ox + 3, oy + 6, oz + 1, "x");
}

/** Style 13: spirit shrine — ring of posts + central idol pad. */
function placeSpiritShrine(dim, ox, oy, oz) {
  const cx = ox + 3;
  const cz = oz + 3;
  fill(dim, ox, oy, oz, ox + 6, oy, oz + 6, "mossy_cobblestone");
  // outer post ring
  for (const [px, pz] of [
    [ox, oz],
    [ox + 3, oz],
    [ox + 6, oz],
    [ox, oz + 3],
    [ox + 6, oz + 3],
    [ox, oz + 6],
    [ox + 3, oz + 6],
    [ox + 6, oz + 6],
  ]) {
    fill(dim, px, oy + 1, pz, px, oy + 3, pz, "jungle_log");
    set(dim, px, oy + 4, pz, "tikimod:tiki_torch");
  }
  set(dim, cx, oy + 1, cz, "tikimod:tiki_wood");
  set(dim, cx, oy + 2, cz, "carved_pumpkin");
  set(dim, cx - 1, oy + 1, cz, "barrel");
  set(dim, cx + 1, oy + 1, cz, "barrel");
  set(dim, cx, oy + 1, cz + 1, "oak_fence");
  placeStandingSign(dim, cx, oy + 2, cz + 1, "SPIRIT SHRINE\nLeave fruit\n& grove idols");
  set(dim, cx - 1, oy + 1, cz - 1, "tikimod:tiki_torch");
  set(dim, cx + 1, oy + 1, cz - 1, "tikimod:tiki_torch");
  // low hip canopy
  roofHip(dim, ox + 1, oy + 4, oz + 1, ox + 5, oz + 5, "jungle_planks");
}

/** Style 14: mess hall — long tables, kitchen nook, hip roof. */
function placeMessHall(dim, ox, oy, oz) {
  const x2 = ox + 9;
  const z2 = oz + 7;
  fill(dim, ox, oy, oz, x2, oy, z2, "jungle_planks");
  for (let h = 1; h <= 3; h++) {
    fill(dim, ox, oy + h, oz, x2, oy + h, oz, "jungle_planks");
    fill(dim, ox, oy + h, z2, x2, oy + h, z2, "jungle_planks");
    fill(dim, ox, oy + h, oz, ox, oy + h, z2, "jungle_planks");
    fill(dim, x2, oy + h, oz, x2, oy + h, z2, "jungle_planks");
    set(dim, ox, oy + h, oz, "jungle_log");
    set(dim, x2, oy + h, oz, "jungle_log");
    set(dim, ox, oy + h, z2, "jungle_log");
    set(dim, x2, oy + h, z2, "jungle_log");
  }
  clearInterior(dim, ox + 1, oy + 1, oz + 1, x2 - 1, oy + 3, z2 - 1);
  doorSouth(dim, ox + 4, oy + 1, oz);
  doorSouth(dim, ox + 5, oy + 1, oz);
  // long tables — two blocks inside so the door aisle stays walkable
  fill(dim, ox + 2, oy + 1, oz + 3, ox + 7, oy + 1, oz + 3, "jungle_fence");
  fill(dim, ox + 2, oy + 1, oz + 5, ox + 7, oy + 1, oz + 5, "jungle_fence");
  // kitchen
  set(dim, ox + 1, oy + 1, z2 - 1, "furnace");
  set(dim, ox + 2, oy + 1, z2 - 1, "smoker");
  set(dim, ox + 3, oy + 1, z2 - 1, "barrel");
  set(dim, ox + 4, oy + 1, z2 - 1, "chest");
  set(dim, ox + 8, oy + 1, oz + 3, "campfire");
  set(dim, ox + 1, oy + 2, oz + 1, "tikimod:tiki_torch");
  roofHip(dim, ox - 1, oy + 4, oz - 1, x2 + 1, z2 + 1, "jungle_planks");
}

/** Style 15: drum circle — logs, campfire, seating. */
function placeDrumCircle(dim, ox, oy, oz) {
  fill(dim, ox, oy, oz, ox + 6, oy, oz + 6, "dirt_path");
  set(dim, ox + 3, oy + 1, oz + 3, "campfire");
  for (const [dx, dz] of [
    [1, 1],
    [5, 1],
    [1, 5],
    [5, 5],
    [3, 0],
    [3, 6],
    [0, 3],
    [6, 3],
  ]) {
    set(dim, ox + dx, oy + 1, oz + dz, "jungle_fence");
    set(dim, ox + dx, oy + 2, oz + dz, "tikimod:tiki_wood");
  }
  set(dim, ox + 3, oy + 1, oz + 1, "tikimod:tiki_torch");
}

/** Style 16: vine pergola — walk-through shade. */
function placePergola(dim, ox, oy, oz) {
  for (const [dx, dz] of [
    [0, 0],
    [4, 0],
    [0, 4],
    [4, 4],
  ]) {
    fill(dim, ox + dx, oy + 1, oz + dz, ox + dx, oy + 3, oz + dz, "jungle_log");
  }
  fill(dim, ox, oy + 4, oz, ox + 4, oy + 4, oz + 4, "jungle_leaves");
  fill(dim, ox, oy, oz, ox + 4, oy, oz + 4, "dirt_path");
  set(dim, ox + 2, oy + 1, oz + 2, "air");
  set(dim, ox + 2, oy + 2, oz + 2, "air");
  set(dim, ox + 2, oy + 5, oz + 2, "tikimod:tiki_torch");
}

/** Style 17: spring shrine — moss bowl + water. */
function placeWaterShrine(dim, ox, oy, oz) {
  fill(dim, ox, oy, oz, ox + 4, oy, oz + 4, "mossy_cobblestone");
  set(dim, ox + 2, oy, oz + 2, "water");
  set(dim, ox + 1, oy + 1, oz + 1, "jungle_fence");
  set(dim, ox + 3, oy + 1, oz + 1, "jungle_fence");
  set(dim, ox + 1, oy + 1, oz + 3, "jungle_fence");
  set(dim, ox + 3, oy + 1, oz + 3, "jungle_fence");
  set(dim, ox + 2, oy + 1, oz + 4, "tikimod:tiki_wood");
  set(dim, ox + 2, oy + 2, oz + 4, "tikimod:tiki_torch");
}

/** Style 18: totem row. */
function placeTotemRow(dim, ox, oy, oz) {
  for (let i = 0; i < 3; i++) {
    const x = ox + i * 2;
    fill(dim, x, oy + 1, oz, x, oy + 3, oz, "tikimod:tiki_wood");
    set(dim, x, oy + 4, oz, "carved_pumpkin");
    set(dim, x, oy + 1, oz + 1, "tikimod:tiki_torch");
    layPathCell(dim, x, oy, oz + 2);
  }
}

/** Style 19: hammock hut — open sleep porch. */
function placeHammockHut(dim, ox, oy, oz) {
  fill(dim, ox, oy, oz, ox + 5, oy, oz + 4, "jungle_planks");
  set(dim, ox, oy + 1, oz, "jungle_log");
  set(dim, ox + 5, oy + 1, oz, "jungle_log");
  set(dim, ox, oy + 1, oz + 4, "jungle_log");
  set(dim, ox + 5, oy + 1, oz + 4, "jungle_log");
  fill(dim, ox, oy + 3, oz, ox + 5, oy + 3, oz + 4, "jungle_leaves");
  placeBed(dim, ox + 1, oy + 1, oz + 2, "x");
  doorSouth(dim, ox + 2, oy + 1, oz);
  set(dim, ox + 4, oy + 1, oz + 1, "tikimod:tiki_torch");
}

/** Style 20: spice shed — barrels and trapdoor roof. */
function placeSpiceShed(dim, ox, oy, oz) {
  fill(dim, ox, oy, oz, ox + 4, oy, oz + 4, "jungle_planks");
  for (let h = 1; h <= 2; h++) {
    fill(dim, ox, oy + h, oz, ox + 4, oy + h, oz, "jungle_planks");
    fill(dim, ox, oy + h, oz + 4, ox + 4, oy + h, oz + 4, "jungle_planks");
    fill(dim, ox, oy + h, oz, ox, oy + h, oz + 4, "jungle_planks");
    fill(dim, ox + 4, oy + h, oz, ox + 4, oy + h, oz + 4, "jungle_planks");
  }
  clearInterior(dim, ox + 1, oy + 1, oz + 1, ox + 3, oy + 2, oz + 3);
  doorSouth(dim, ox + 2, oy + 1, oz);
  set(dim, ox + 1, oy + 1, oz + 3, "barrel");
  set(dim, ox + 3, oy + 1, oz + 3, "barrel");
  set(dim, ox + 2, oy + 1, oz + 3, "chest");
  fill(dim, ox, oy + 3, oz, ox + 4, oy + 3, oz + 4, "jungle_planks");
}

/** Style 21: smokehouse — hanging meats / smoker. */
function placeSmokehouse(dim, ox, oy, oz) {
  fill(dim, ox, oy, oz, ox + 4, oy, oz + 4, "cobblestone");
  for (let h = 1; h <= 3; h++) {
    fill(dim, ox, oy + h, oz, ox + 4, oy + h, oz, "jungle_log");
    fill(dim, ox, oy + h, oz + 4, ox + 4, oy + h, oz + 4, "jungle_log");
    fill(dim, ox, oy + h, oz, ox, oy + h, oz + 4, "jungle_log");
    fill(dim, ox + 4, oy + h, oz, ox + 4, oy + h, oz + 4, "jungle_log");
  }
  clearInterior(dim, ox + 1, oy + 1, oz + 1, ox + 3, oy + 3, oz + 3);
  doorSouth(dim, ox + 2, oy + 1, oz);
  set(dim, ox + 1, oy + 1, oz + 3, "smoker");
  set(dim, ox + 3, oy + 1, oz + 3, "smoker");
  set(dim, ox + 2, oy + 1, oz + 3, "barrel");
  set(dim, ox + 1, oy + 2, oz + 3, "hay_block");
  roofHip(dim, ox - 1, oy + 4, oz - 1, ox + 5, oz + 5, "jungle_planks");
}

/** Style 22: weaver hut — loom + wool. */
function placeWeaverHut(dim, ox, oy, oz) {
  fill(dim, ox, oy, oz, ox + 5, oy, oz + 4, "jungle_planks");
  for (let h = 1; h <= 2; h++) {
    fill(dim, ox, oy + h, oz, ox + 5, oy + h, oz, "jungle_planks");
    fill(dim, ox, oy + h, oz + 4, ox + 5, oy + h, oz + 4, "jungle_planks");
    fill(dim, ox, oy + h, oz, ox, oy + h, oz + 4, "jungle_planks");
    fill(dim, ox + 5, oy + h, oz, ox + 5, oy + h, oz + 4, "jungle_planks");
  }
  clearInterior(dim, ox + 1, oy + 1, oz + 1, ox + 4, oy + 2, oz + 3);
  doorSouth(dim, ox + 2, oy + 1, oz);
  set(dim, ox + 1, oy + 1, oz + 3, "loom");
  set(dim, ox + 4, oy + 1, oz + 3, "chest");
  set(dim, ox + 1, oy + 1, oz + 2, "white_wool");
  set(dim, ox + 4, oy + 1, oz + 2, "orange_wool");
  roofGableNS(dim, ox - 1, oy + 3, oz - 1, ox + 6, oz + 5, "jungle_planks");
}

/** Style 23: rain cistern — walk-around bowl. */
function placeCistern(dim, ox, oy, oz) {
  fill(dim, ox, oy, oz, ox + 4, oy, oz + 4, "mossy_cobblestone");
  fill(dim, ox + 1, oy, oz + 1, ox + 3, oy, oz + 3, "water");
  for (const [dx, dz] of [
    [0, 0],
    [4, 0],
    [0, 4],
    [4, 4],
  ]) {
    set(dim, ox + dx, oy + 1, oz + dz, "jungle_fence");
  }
  set(dim, ox + 2, oy + 1, oz, "tikimod:tiki_wood");
  set(dim, ox + 2, oy + 2, oz, "tikimod:tiki_torch");
  layPathCell(dim, ox + 2, oy, oz - 1);
}

/** Style 24: canoe rack — open boat store. */
function placeCanoeRack(dim, ox, oy, oz) {
  fill(dim, ox, oy, oz, ox + 6, oy, oz + 3, "jungle_planks");
  set(dim, ox, oy + 1, oz, "jungle_log");
  set(dim, ox + 6, oy + 1, oz, "jungle_log");
  set(dim, ox, oy + 1, oz + 3, "jungle_log");
  set(dim, ox + 6, oy + 1, oz + 3, "jungle_log");
  fill(dim, ox, oy + 3, oz, ox + 6, oy + 3, oz + 3, "jungle_planks");
  set(dim, ox + 2, oy + 1, oz + 1, "jungle_planks");
  set(dim, ox + 3, oy + 1, oz + 1, "jungle_planks");
  set(dim, ox + 1, oy + 1, oz + 2, "chest");
  set(dim, ox + 5, oy + 1, oz + 1, "tikimod:tiki_torch");
  for (let i = 1; i <= 3; i++) layPathCell(dim, ox + 3, oy, oz - i);
}

/** Style 25: lantern walk — shaded torch path. */
function placeLanternWalk(dim, ox, oy, oz) {
  fill(dim, ox, oy, oz, ox + 8, oy, oz + 2, "dirt_path");
  for (let i = 0; i <= 8; i += 2) {
    set(dim, ox + i, oy + 1, oz, "jungle_fence");
    set(dim, ox + i, oy + 1, oz + 2, "jungle_fence");
    set(dim, ox + i, oy + 2, oz, "tikimod:tiki_torch");
    set(dim, ox + i, oy + 2, oz + 2, "tikimod:tiki_torch");
  }
  fill(dim, ox, oy + 3, oz, ox + 8, oy + 3, oz + 2, "jungle_leaves");
}

/** Style 26: guest lodge — two beds, chest, door aisle. */
function placeGuestLodge(dim, ox, oy, oz) {
  fill(dim, ox, oy, oz, ox + 6, oy, oz + 5, "jungle_planks");
  for (let h = 1; h <= 3; h++) {
    fill(dim, ox, oy + h, oz, ox + 6, oy + h, oz, "jungle_planks");
    fill(dim, ox, oy + h, oz + 5, ox + 6, oy + h, oz + 5, "jungle_planks");
    fill(dim, ox, oy + h, oz, ox, oy + h, oz + 5, "jungle_planks");
    fill(dim, ox + 6, oy + h, oz, ox + 6, oy + h, oz + 5, "jungle_planks");
  }
  clearInterior(dim, ox + 1, oy + 1, oz + 1, ox + 5, oy + 3, oz + 4);
  doorSouth(dim, ox + 3, oy + 1, oz);
  placeBed(dim, ox + 1, oy + 1, oz + 3, "z");
  placeBed(dim, ox + 4, oy + 1, oz + 3, "z");
  set(dim, ox + 3, oy + 1, oz + 4, "chest");
  set(dim, ox + 5, oy + 2, oz + 1, "tikimod:tiki_torch");
  roofGableNS(dim, ox - 1, oy + 4, oz - 1, ox + 7, oz + 6, "jungle_planks");
}

/** Style 27: honey nook — campfire + flowers, open. */
function placeHoneyNook(dim, ox, oy, oz) {
  fill(dim, ox, oy, oz, ox + 4, oy, oz + 4, "grass_block");
  fill(dim, ox + 1, oy, oz + 1, ox + 3, oy, oz + 3, "dirt_path");
  set(dim, ox + 2, oy + 1, oz + 2, "campfire");
  set(dim, ox, oy + 1, oz, "oak_fence");
  set(dim, ox + 4, oy + 1, oz, "oak_fence");
  set(dim, ox, oy + 1, oz + 4, "oak_fence");
  set(dim, ox + 4, oy + 1, oz + 4, "oak_fence");
  set(dim, ox + 1, oy + 1, oz, "dandelion");
  set(dim, ox + 3, oy + 1, oz, "poppy");
  set(dim, ox + 2, oy + 1, oz + 4, "tikimod:tiki_torch");
}

/** Style 28: dye hut — cauldrons + flowers. */
function placeDyeHut(dim, ox, oy, oz) {
  fill(dim, ox, oy, oz, ox + 4, oy, oz + 4, "jungle_planks");
  for (let h = 1; h <= 2; h++) {
    fill(dim, ox, oy + h, oz, ox + 4, oy + h, oz, "jungle_planks");
    fill(dim, ox, oy + h, oz + 4, ox + 4, oy + h, oz + 4, "jungle_planks");
    fill(dim, ox, oy + h, oz, ox, oy + h, oz + 4, "jungle_planks");
    fill(dim, ox + 4, oy + h, oz, ox + 4, oy + h, oz + 4, "jungle_planks");
  }
  clearInterior(dim, ox + 1, oy + 1, oz + 1, ox + 3, oy + 2, oz + 3);
  doorSouth(dim, ox + 2, oy + 1, oz);
  set(dim, ox + 1, oy + 1, oz + 3, "cauldron");
  set(dim, ox + 3, oy + 1, oz + 3, "cauldron");
  set(dim, ox + 2, oy + 1, oz + 3, "chest");
  fill(dim, ox, oy + 3, oz, ox + 4, oy + 3, oz + 4, "jungle_planks");
}

/** Number of placeVariedBuilding styles (0..STYLE_COUNT-1). */
export const STYLE_COUNT = 29;

/**
 * Farm plot 7×7 with water center + cross-aisles (path-integrity).
 * N–S aisle at local x=3, E–W at local z=3; crops in quadrants.
 * Job target = aisle cell (not crop/water center) so walkers never cut soil.
 * Marker: farm_aisle
 * @returns {{fx:number,fy:number,fz:number}}
 */
/** Steward orchard west of the lumber gate — saplings gatherers tend, not wild felling. */
export function placeOrchard(dim, ox, oy, oz) {
  fill(dim, ox, oy, oz, ox + 8, oy, oz + 6, "dirt");
  fill(dim, ox - 1, oy, oz - 1, ox + 9, oy, oz - 1, "dirt_path");
  fill(dim, ox - 1, oy, oz + 7, ox + 9, oy, oz + 7, "dirt_path");
  for (let x = 0; x < 4; x++) {
    for (let z = 0; z < 3; z++) {
      set(dim, ox + 1 + x * 2, oy + 1, oz + 1 + z * 2, "jungle_sapling");
    }
  }
  set(dim, ox, oy + 1, oz, "oak_fence");
  placeStandingSign(dim, ox, oy + 2, oz, "ORCHARD\nReplant\nDon't strip");
  set(dim, ox + 8, oy + 1, oz, "tikimod:tiki_torch");
  return { ox, oy, oz };
}

export function placeFarmPlot(dim, ox, oy, oz) {
  const x2 = ox + 6;
  const z2 = oz + 6;
  const ax = ox + 3; // N–S aisle
  const az = oz + 3; // E–W aisle + water
  fill(dim, ox, oy - 1, oz, x2, oy - 1, z2, "dirt");
  // farmland only in crop quadrants (not aisle cells)
  for (let x = ox; x <= x2; x++) {
    for (let z = oz; z <= z2; z++) {
      if (x === ax || z === az) continue;
      set(dim, x, oy, z, "farmland");
    }
  }
  set(dim, ax, oy - 1, az, "water");
  set(dim, ax, oy, az, "water");
  // ring path
  for (let x = ox - 1; x <= x2 + 1; x++) {
    set(dim, x, oy, oz - 1, "dirt_path");
    set(dim, x, oy, z2 + 1, "dirt_path");
  }
  for (let z = oz; z <= z2; z++) {
    set(dim, ox - 1, oy, z, "dirt_path");
    set(dim, x2 + 1, oy, z, "dirt_path");
  }
  // farm_aisle: 1-wide N–S + E–W cross through plot (overwrites any crop footing)
  for (let z = oz; z <= z2; z++) {
    if (z === az) continue; // water cell
    set(dim, ax, oy, z, "dirt_path");
  }
  for (let x = ox; x <= x2; x++) {
    if (x === ax) continue; // water cell at cross
    set(dim, x, oy, az, "dirt_path");
  }
  // starter crops on farmland quadrants only (not aisles / water)
  for (let x = ox; x <= x2; x++) {
    for (let z = oz; z <= z2; z++) {
      if (x === ax || z === az) continue;
      if ((x + z) % 2 === 0) set(dim, x, oy + 1, z, "wheat");
    }
  }
  set(dim, ox - 1, oy + 1, oz - 1, "tikimod:tiki_torch");
  // Job stand: N–S aisle north of water (walkable path, not crop center)
  return { fx: ax, fy: oy + 1, fz: az - 1 };
}

/**
 * Worksite post players can rebuild; marks mine or lumber site.
 * kind: "mine" | "lumber"
 */
export function placeWorksitePost(dim, x, y, z, kind) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  set(dim, xi, yi, zi, "oak_fence");
  const label =
    kind === "mine"
      ? "MINE CAMP\nLadder down\nBring timber"
      : "LUMBER YARD\nFell trees\noutside walls";
  placeStandingSign(dim, xi, yi + 1, zi, label);
  if (kind === "mine") {
    set(dim, xi, yi - 1, zi, "cobblestone");
    set(dim, xi + 1, yi, zi, "blast_furnace");
  } else {
    set(dim, xi, yi - 1, zi, "dirt");
    set(dim, xi + 1, yi, zi, "composter");
  }
  set(dim, xi, yi + 2, zi, "tikimod:tiki_torch");
  return { x: xi, y: yi, z: zi, kind };
}

/** Request board next to storehouse — script announces needs nearby. */
export function placeRequestBoard(dim, x, y, z) {
  fill(dim, x - 1, y - 1, z - 1, x + 2, y - 1, z + 1, "mossy_cobblestone");
  set(dim, x, y, z, "oak_fence");
  placeStandingSign(dim, x, y + 1, z, "STORES\nWood —\nOre —\nFood —");
  set(dim, x, y + 2, z, "tikimod:tiki_torch");
  set(dim, x + 1, y, z, "barrel");
  set(dim, x - 1, y, z, "oak_fence");
  placeStandingSign(dim, x - 1, y + 1, z, "NEED\nput sample\nin barrel\nto ASK");
  return { bx: x, by: y + 1, bz: z };
}

/** Mine-mouth shrine — idol pad + offering barrel for player gifts. */
export function placeMineShrine(dim, mx, my, mz) {
  const x = Math.floor(mx) - 2;
  const y = Math.floor(my);
  const z = Math.floor(mz) + 2;
  set(dim, x, y - 1, z, "mossy_cobblestone");
  set(dim, x, y, z, "tikimod:tiki_wood");
  set(dim, x, y + 1, z, "carved_pumpkin");
  set(dim, x + 1, y, z, "barrel");
  set(dim, x, y + 1, z + 1, "tikimod:tiki_torch");
  set(dim, x - 1, y, z, "oak_fence");
  placeStandingSign(dim, x - 1, y + 1, z, "MINE SHRINE\nLeave gifts\nfor the crew");
  return { ox: x + 1, oy: y, oz: z };
}

/** Water grotto / spirit spring shrine near capital. */
export function placeGrottoShrine(dim, ox, oy, oz) {
  const x = Math.floor(ox);
  const y = Math.floor(oy);
  const z = Math.floor(oz);
  fill(dim, x, y - 1, z, x + 5, y - 1, z + 5, "stone");
  fill(dim, x + 1, y - 2, z + 1, x + 4, y - 1, z + 4, "water");
  for (const [px, pz] of [
    [x, z],
    [x + 5, z],
    [x, z + 5],
    [x + 5, z + 5],
  ]) {
    fill(dim, px, y, pz, px, y + 1, pz, "jungle_log");
    set(dim, px, y + 2, pz, "tikimod:tiki_torch");
  }
  fill(dim, x + 2, y - 1, z + 2, x + 3, y - 1, z + 3, "mossy_cobblestone");
  set(dim, x + 2, y, z + 2, "tikimod:tiki_wood");
  set(dim, x + 3, y, z + 2, "tikimod:tiki_wood");
  set(dim, x + 2, y + 1, z + 2, "carved_pumpkin");
  set(dim, x + 1, y, z + 1, "sea_pickle");
  set(dim, x + 4, y, z + 4, "sea_pickle");
  fill(dim, x + 2, y, z - 2, x + 3, y, z, "dirt_path");
  return { gx: x + 2, gy: y, gz: z + 2 };
}

/**
 * Central storehouse — shelved vault: WOOD | ORE | FOOD rows.
 * @returns {{sx:number,sy:number,sz:number, woodX:number, oreX:number, foodX:number}}
 */
export function placeStorehouse(dim, ox, oy, oz) {
  const w = 11;
  const d = 9;
  const x2 = ox + w - 1;
  const z2 = oz + d - 1;
  fill(dim, ox, oy, oz, x2, oy, z2, "cobblestone");
  for (let h = 1; h <= 4; h++) {
    fill(dim, ox, oy + h, oz, x2, oy + h, oz, "jungle_log");
    fill(dim, ox, oy + h, z2, x2, oy + h, z2, "jungle_log");
    fill(dim, ox, oy + h, oz, ox, oy + h, z2, "jungle_log");
    fill(dim, x2, oy + h, oz, x2, oy + h, z2, "jungle_log");
  }
  clearInterior(dim, ox + 1, oy + 1, oz + 1, x2 - 1, oy + 4, z2 - 1);
  doorSouth(dim, ox + 5, oy + 1, oz);
  doorSouth(dim, ox + 6, oy + 1, oz);
  // Loft + hatch so the ladder isn't buried in planks
  fill(dim, ox + 1, oy + 3, oz + 5, x2 - 1, oy + 3, z2 - 1, "jungle_planks");
  set(dim, ox + 1, oy + 3, z2 - 1, "air");
  cmd(dim, `setblock ${ox + 1} ${oy + 1} ${z2 - 1} ladder ["facing_direction"=2]`);
  cmd(dim, `setblock ${ox + 1} ${oy + 2} ${z2 - 1} ladder ["facing_direction"=2]`);
  cmd(dim, `setblock ${ox + 1} ${oy + 3} ${z2 - 1} ladder ["facing_direction"=2]`);

  // SHELVES — three aisles (wood / ore / food)
  // Wood row (west)
  const woodX = ox + 2;
  set(dim, woodX, oy + 1, oz + 2, "barrel");
  set(dim, woodX, oy + 1, oz + 3, "barrel");
  set(dim, woodX, oy + 1, oz + 4, "chest");
  set(dim, woodX, oy + 2, oz + 2, "jungle_log"); // visual label
  // Ore row (center)
  const oreX = ox + 5;
  set(dim, oreX, oy + 1, oz + 2, "barrel");
  set(dim, oreX, oy + 1, oz + 3, "barrel");
  set(dim, oreX, oy + 1, oz + 4, "chest");
  set(dim, oreX, oy + 2, oz + 2, "cobblestone");
  // Food row (east)
  const foodX = ox + 8;
  set(dim, foodX, oy + 1, oz + 2, "barrel");
  set(dim, foodX, oy + 1, oz + 3, "barrel");
  set(dim, foodX, oy + 1, oz + 4, "chest");
  set(dim, foodX, oy + 2, oz + 2, "hay_block");
  // aisle markers — flanks, never in the double-door cells (ox+5 / ox+6, oz+1)
  set(dim, woodX, oy + 1, oz + 1, "oak_fence");
  set(dim, ox + 4, oy + 1, oz + 1, "oak_fence");
  set(dim, foodX, oy + 1, oz + 1, "oak_fence");
  placeStandingSign(dim, woodX, oy + 2, oz + 1, "WOOD");
  placeStandingSign(dim, ox + 4, oy + 2, oz + 1, "ORE");
  placeStandingSign(dim, foodX, oy + 2, oz + 1, "FOOD");
  // loft overflow
  set(dim, ox + 3, oy + 4, z2 - 1, "chest");
  set(dim, ox + 6, oy + 4, z2 - 1, "barrel");
  set(dim, ox + 8, oy + 4, z2 - 1, "barrel");
  roofGableEW(dim, ox - 1, oy + 5, oz - 1, x2 + 1, z2 + 1, "jungle_planks");
  fill(dim, ox + 4, oy, oz - 2, ox + 7, oy, oz - 1, "dirt_path");
  set(dim, ox + 5, oy + 1, oz - 1, "tikimod:tiki_torch");
  // request board outside
  placeRequestBoard(dim, ox - 2, oy + 1, oz + 2);
  return {
    sx: oreX,
    sy: oy + 1,
    sz: oz + 4,
    woodX,
    oreX,
    foodX,
    storeY: oy + 1,
    storeZ: oz + 4,
  };
}

/**
 * Place a varied house by style index (0–28).
 */
export function placeVariedBuilding(dim, ox, oy, oz, style) {
  const s = ((style % STYLE_COUNT) + STYLE_COUNT) % STYLE_COUNT;
  if (s === 0) placeCabin(dim, ox, oy, oz, 7, 6);
  else if (s === 1) placeLonghouse(dim, ox, oy, oz);
  else if (s === 2) placeStiltHut(dim, ox, oy, oz);
  else if (s === 3) placePavilion(dim, ox, oy, oz);
  else if (s === 4) placeMarketStall(dim, ox, oy, oz);
  else if (s === 5) placeWatchtower(dim, ox, oy, oz);
  else if (s === 6) placeWell(dim, ox, oy, oz);
  else if (s === 7) placeGranary(dim, ox, oy, oz);
  else if (s === 8) placeBlacksmith(dim, ox, oy, oz);
  else if (s === 9) placeFarmhouse(dim, ox, oy, oz);
  else if (s === 10) placeTwinCabin(dim, ox, oy, oz);
  else if (s === 11) placeChiefLodge(dim, ox, oy, oz);
  else if (s === 12) placeLookout(dim, ox, oy, oz);
  else if (s === 13) placeSpiritShrine(dim, ox, oy, oz);
  else if (s === 14) placeMessHall(dim, ox, oy, oz);
  else if (s === 15) placeDrumCircle(dim, ox, oy, oz);
  else if (s === 16) placePergola(dim, ox, oy, oz);
  else if (s === 17) placeWaterShrine(dim, ox, oy, oz);
  else if (s === 18) placeTotemRow(dim, ox, oy, oz);
  else if (s === 19) placeHammockHut(dim, ox, oy, oz);
  else if (s === 20) placeSpiceShed(dim, ox, oy, oz);
  else if (s === 21) placeSmokehouse(dim, ox, oy, oz);
  else if (s === 22) placeWeaverHut(dim, ox, oy, oz);
  else if (s === 23) placeCistern(dim, ox, oy, oz);
  else if (s === 24) placeCanoeRack(dim, ox, oy, oz);
  else if (s === 25) placeLanternWalk(dim, ox, oy, oz);
  else if (s === 26) placeGuestLodge(dim, ox, oy, oz);
  else if (s === 27) placeHoneyNook(dim, ox, oy, oz);
  else placeDyeHut(dim, ox, oy, oz);
}

function placeHut(dim, ox, oy, oz, size = 6) {
  // backward-compatible default → cabin
  placeCabin(dim, ox, oy, oz, Math.max(6, size), Math.max(5, size - 1));
}

/**
 * Air-carve a 2-block outside + wall-line strip so walls are visible on hills.
 * Plant-time only — pulse repair must not recarve extras at size+1.
 */
function carveWallClearance(dim, ox, oy, oz, size, height) {
  const e = size - 1;
  const y1 = oy + 1;
  const y2 = oy + height;
  fillSegmented(dim, ox - 2, y1, oz - 2, ox + e + 2, y2, oz, "air");
  fillSegmented(dim, ox - 2, y1, oz + e, ox + e + 2, y2, oz + e + 2, "air");
  fillSegmented(dim, ox - 2, y1, oz - 2, ox, y2, oz + e + 2, "air");
  fillSegmented(dim, ox + e, y1, oz - 2, ox + e + 2, y2, oz + e + 2, "air");
}

/**
 * Wall ring with tier materials.
 * tier 0 log, 1 cobble base+log, 2 stone brick, 3 tiki battlements
 */
function placeWallRing(dim, ox, oy, oz, size, height = 5, tier = 0) {
  const e = size - 1;
  const wall =
    tier >= 2 ? "stone_bricks" : tier >= 1 ? "cobblestone" : "jungle_log";
  const top = tier >= 3 ? "tikimod:tiki_wood" : tier >= 1 ? "mossy_cobblestone" : "jungle_log";
  let ok = true;
  for (let h = 1; h <= height; h++) {
    const mat = h === height ? top : wall;
    ok = fillSegmented(dim, ox, oy + h, oz, ox + e, oy + h, oz, mat) && ok;
    ok = fillSegmented(dim, ox, oy + h, oz + e, ox + e, oy + h, oz + e, mat) && ok;
    ok = fillSegmented(dim, ox, oy + h, oz, ox, oy + h, oz + e, mat) && ok;
    ok = fillSegmented(dim, ox + e, oy + h, oz, ox + e, oy + h, oz + e, mat) && ok;
  }
  const mid = Math.floor(size / 2);
  const put = (x, y, z, block) => {
    ok = set(dim, x, y, z, block) && ok;
  };
  // gate openings 3 wide × 3 high — NPCs walk dirt_path through, never climb walls
  for (let h = 1; h <= 3; h++) {
    put(ox + mid - 1, oy + h, oz, "air");
    put(ox + mid, oy + h, oz, "air");
    put(ox + mid + 1, oy + h, oz, "air");
    put(ox + mid - 1, oy + h, oz + e, "air");
    put(ox + mid, oy + h, oz + e, "air");
    put(ox + mid + 1, oy + h, oz + e, "air");
    put(ox, oy + h, oz + mid - 1, "air");
    put(ox, oy + h, oz + mid, "air");
    put(ox, oy + h, oz + mid + 1, "air");
    put(ox + e, oy + h, oz + mid - 1, "air");
    put(ox + e, oy + h, oz + mid, "air");
    put(ox + e, oy + h, oz + mid + 1, "air");
  }
  // Gate threshold path (3-wide) so follow_mob prefers the opening
  for (let d = -1; d <= 1; d++) {
    put(ox + mid + d, oy, oz, "dirt_path");
    put(ox + mid + d, oy, oz + e, "dirt_path");
    put(ox, oy, oz + mid + d, "dirt_path");
    put(ox + e, oy, oz + mid + d, "dirt_path");
  }
  // gate frames
  if (tier >= 1) {
    for (const [gx, gz] of [
      [mid, 0],
      [mid, e],
      [0, mid],
      [e, mid],
    ]) {
      put(ox + gx - 2, oy + 1, oz + gz, wall);
      put(ox + gx + 2, oy + 1, oz + gz, wall);
      put(ox + gx - 2, oy + 4, oz + gz, top);
      put(ox + gx + 2, oy + 4, oz + gz, top);
      put(ox + gx, oy + 4, oz + gz, "tikimod:tiki_torch");
    }
  }
  // corner towers — failures must fail the ring so ensureWallRing retries
  const towerH = height + (tier >= 2 ? 3 : 2);
  for (const [tx, tz] of [
    [0, 0],
    [e - 2, 0],
    [0, e - 2],
    [e - 2, e - 2],
  ]) {
    ok = fill(dim, ox + tx, oy + 1, oz + tz, ox + tx + 2, oy + towerH, oz + tz + 2, wall) && ok;
    ok =
      fill(
        dim,
        ox + tx,
        oy + towerH + 1,
        oz + tz,
        ox + tx + 2,
        oy + towerH + 1,
        oz + tz + 2,
        top
      ) && ok;
    put(ox + tx + 1, oy + towerH + 2, oz + tz + 1, "tikimod:tiki_torch");
  }
  return ok;
}

/**
 * Apply wall upgrade in-place for existing village (tier 1–3).
 */
export function upgradeWalls(dim, v, tier) {
  if (!v || tier < 1) return false;
  const size =
    v.size || (v.kind === "outpost" ? OUTPOST_SIZE : CAPITAL_SIZE);
  const ox = Math.floor(v.x) - Math.floor(size / 2);
  const oy = Math.floor(v.y);
  const oz = Math.floor(v.z) - Math.floor(size / 2);
  const h = v.kind === "outpost" ? 5 : 7;
  return placeWallRing(dim, ox, oy, oz, size, h, Math.min(3, tier));
}

/**
 * Next town-upgrade snapshot for chat / offering altar.
 * Costs match tryTownUpgrade in jobs.js.
 */
export function nextTownUpgradeNeed(v, sup, mineDepth = 0) {
  const st = getTownUpgrade(v);
  const wood = (sup && sup.storeWood) || 0;
  const ore = (sup && sup.storeOre) || 0;
  let want = 0;
  if (mineDepth >= 15 || ore >= 15) want = 1;
  if (mineDepth >= 30 || (ore >= 40 && wood >= 20)) want = 2;
  if (mineDepth >= 45 || (ore >= 80 && wood >= 40)) want = 3;
  const tier = st.tier || 0;
  if (want <= tier) {
    return { want: tier, tier, done: true, costW: 0, costO: 0, wood, ore, ready: false };
  }
  const costW = 8 + want * 6;
  const costO = 6 + want * 8;
  return {
    want,
    tier,
    done: false,
    costW,
    costO,
    wood,
    ore,
    ready: wood >= costW && ore >= costO,
  };
}

function siteLooksClear(dim, ox, oy, oz, w, d) {
  let checked = 0;
  for (let x = ox; x < ox + w; x += 2) {
    for (let z = oz; z < oz + d; z += 2) {
      checked++;
      try {
        const b = dim.getBlock({
          x: Math.floor(x),
          y: Math.floor(oy) + 1,
          z: Math.floor(z),
        });
        const id = (b && b.typeId) || "minecraft:air";
        if (
          id.includes("chest") ||
          id.includes("bed") ||
          id.includes("furnace") ||
          id.includes("plank") ||
          id.includes("log") ||
          id.includes("tiki_wood") ||
          id.includes("door") ||
          id.includes("bell") ||
          id.includes("ladder") ||
          id.includes("barrel")
        ) {
          return false;
        }
      } catch (_) {
        return false;
      }
    }
  }
  return checked > 0;
}

/**
 * Pick a clear pad outside the wall ring for a prestige / extra house.
 */
export function findClearBuildSite(dim, v, w = 8, d = 8) {
  const half = Math.floor((v.size || CAPITAL_SIZE) / 2);
  const oy = Math.floor(v.y);
  for (let r = half + 4; r <= half + 16; r += 3) {
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2 + 0.41;
      const bx = Math.floor(v.x + Math.cos(ang) * r);
      const bz = Math.floor(v.z + Math.sin(ang) * r);
      const dx = bx - v.x;
      const dz = bz - v.z;
      if (dx * dx + dz * dz < 10 * 10) continue;
      if (siteLooksClear(dim, bx, oy, bz, w, d)) {
        return { x: bx, y: snapSiteY(dim, bx, bz, oy, w, d), z: bz };
      }
    }
  }
  const fx = Math.floor(v.x + half + 6);
  const fz = Math.floor(v.z + 8);
  return {
    x: fx,
    y: snapSiteY(dim, fx, fz, oy, w, d),
    z: fz,
  };
}

/** Session: plaza offering court already planted. */
const offeringReady = new Map();

/**
 * Plaza offering court — gold pad + idol + two barrels.
 * Players put wood / stone / fruit / idol here to grow the town.
 */
export function placeOfferingAltar(dim, cx, cy, cz) {
  const x = Math.floor(cx);
  const y = Math.floor(cy);
  const z = Math.floor(cz);
  fill(dim, x - 2, y, z - 2, x + 2, y, z + 2, "mossy_cobblestone");
  set(dim, x, y, z, "gold_block");
  set(dim, x, y + 1, z, "tikimod:tiki_wood");
  set(dim, x, y + 2, z, "carved_pumpkin");
  set(dim, x - 1, y + 1, z, "barrel");
  set(dim, x + 1, y + 1, z, "barrel");
  set(dim, x, y + 1, z + 2, "oak_fence");
  placeStandingSign(dim, x, y + 2, z + 2, "OFFERINGS\nWood · Ore\nFruit · Idol");
  set(dim, x - 2, y + 1, z - 2, "tikimod:tiki_torch");
  set(dim, x + 2, y + 1, z - 2, "tikimod:tiki_torch");
  set(dim, x - 2, y + 1, z + 2, "tikimod:tiki_torch");
  set(dim, x + 2, y + 1, z + 2, "tikimod:tiki_torch");
  return { offerX: x, offerY: y + 1, offerZ: z };
}

/** Repair-plant the offering court on old capitals (once per session). */
export function ensureOfferingAltar(dim, v) {
  if (!v) return null;
  const key = `${Math.floor(v.x)},${Math.floor(v.z)}`;
  if (offeringReady.get(key)) return null;
  const size = v.size || 40;
  const mid = Math.floor(size / 2);
  const ox = Math.floor(v.x) - mid;
  const oz = Math.floor(v.z) - mid;
  // Capital lock (32,31). Never fall back to v.z+6 (plaza-south overlap).
  const x = v.offerX != null ? v.offerX : size >= 81 ? ox + 32 : Math.floor(v.x);
  const z = v.offerZ != null ? v.offerZ : size >= 81 ? oz + 31 : Math.floor(v.z) + 6;
  const y = Math.floor(v.y);
  try {
    const idol = dim.getBlock({ x, y: y + 1, z });
    const id = (idol && idol.typeId) || "";
    if (id.includes("tiki_wood") || id.includes("pumpkin")) {
      offeringReady.set(key, true);
      return null;
    }
  } catch (_) {
    /* rebuild if we cannot see the pad */
  }
  const placed = placeOfferingAltar(dim, x, y, z);
  if (v.offerX == null) {
    v.offerX = placed.offerX;
    v.offerY = placed.offerY;
    v.offerZ = placed.offerZ;
  }
  offeringReady.set(key, true);
  return placed;
}

function placeKeep(dim, kx, oy, kz) {
  const s = 10;
  fill(dim, kx, oy, kz, kx + s, oy, kz + s, "tikimod:tiki_wood");
  for (let h = 1; h <= 7; h++) {
    fill(dim, kx, oy + h, kz, kx + s, oy + h, kz, "jungle_log");
    fill(dim, kx, oy + h, kz + s, kx + s, oy + h, kz + s, "jungle_log");
    fill(dim, kx, oy + h, kz, kx, oy + h, kz + s, "jungle_log");
    fill(dim, kx + s, oy + h, kz, kx + s, oy + h, kz + s, "jungle_log");
  }
  clearInterior(dim, kx + 1, oy + 1, kz + 1, kx + s - 1, oy + 6, kz + s - 1);
  fill(dim, kx + 1, oy + 3, kz + 1, kx + s - 1, oy + 3, kz + s - 1, "jungle_planks");
  fill(dim, kx + 1, oy + 6, kz + 1, kx + s - 1, oy + 6, kz + s - 1, "jungle_planks");
  // stair well
  set(dim, kx + 2, oy + 3, kz + 2, "air");
  set(dim, kx + 2, oy + 2, kz + 2, "air");
  cmd(dim, `setblock ${kx + 2} ${oy + 1} ${kz + 2} ladder ["facing_direction"=3]`);
  cmd(dim, `setblock ${kx + 2} ${oy + 2} ${kz + 2} ladder ["facing_direction"=3]`);
  cmd(dim, `setblock ${kx + 2} ${oy + 3} ${kz + 2} ladder ["facing_direction"=3]`);
  cmd(dim, `setblock ${kx + 2} ${oy + 4} ${kz + 2} ladder ["facing_direction"=3]`);
  cmd(dim, `setblock ${kx + 2} ${oy + 5} ${kz + 2} ladder ["facing_direction"=3]`);
  cmd(dim, `setblock ${kx + 2} ${oy + 6} ${kz + 2} ladder ["facing_direction"=3]`);
  // gabled keep roof
  roofGableNS(dim, kx - 1, oy + 8, kz - 1, kx + s + 1, kz + s + 1, "jungle_planks");
  // battlement corners
  for (const [tx, tz] of [
    [0, 0],
    [s, 0],
    [0, s],
    [s, s],
  ]) {
    set(dim, kx + tx, oy + 8, kz + tz, "tikimod:tiki_wood");
    set(dim, kx + tx, oy + 9, kz + tz, "tikimod:tiki_torch");
  }
  doorSouth(dim, kx + 5, oy + 1, kz);
  doorSouth(dim, kx + 4, oy + 1, kz);
  // Re-seat the stair well after floors so the ladder is never buried
  set(dim, kx + 2, oy + 3, kz + 2, "air");
  set(dim, kx + 2, oy + 6, kz + 2, "air");
  cmd(dim, `setblock ${kx + 2} ${oy + 1} ${kz + 2} ladder ["facing_direction"=3]`);
  cmd(dim, `setblock ${kx + 2} ${oy + 2} ${kz + 2} ladder ["facing_direction"=3]`);
  cmd(dim, `setblock ${kx + 2} ${oy + 3} ${kz + 2} ladder ["facing_direction"=3]`);
  cmd(dim, `setblock ${kx + 2} ${oy + 4} ${kz + 2} ladder ["facing_direction"=3]`);
  cmd(dim, `setblock ${kx + 2} ${oy + 5} ${kz + 2} ladder ["facing_direction"=3]`);
  cmd(dim, `setblock ${kx + 2} ${oy + 6} ${kz + 2} ladder ["facing_direction"=3]`);
  set(dim, kx + 5, oy + 1, kz + 7, "tikimod:tiki_wood");
  set(dim, kx + 5, oy + 2, kz + 7, "carved_pumpkin");
  set(dim, kx + 3, oy + 1, kz + 3, "chest");
  set(dim, kx + 7, oy + 1, kz + 3, "chest");
  placeBed(dim, kx + 1, oy + 1, kz + 7, "z");
  placeBed(dim, kx + 7, oy + 1, kz + 7, "z");
  set(dim, kx + 1, oy + 7, kz + 1, "tikimod:tiki_torch");
  set(dim, kx + s - 1, oy + 7, kz + 1, "tikimod:tiki_torch");
  set(dim, kx + 1, oy + 7, kz + s - 1, "tikimod:tiki_torch");
  set(dim, kx + s - 1, oy + 7, kz + s - 1, "tikimod:tiki_torch");
}

// ---------- town upgrade persistence ----------
export function getTownUpgrade(v) {
  const key = `${Math.floor(v.x)},${Math.floor(v.z)}`;
  try {
    const raw = world.getDynamicProperty(UPGRADE_PROP);
    let all = {};
    if (typeof raw === "string" && raw.length > 2) {
      try {
        all = JSON.parse(raw);
      } catch (_) {
        all = {};
      }
    }
    if (!all[key]) all[key] = { tier: 0, walls: 0, store: 0, plaza: 0 };
    return all[key];
  } catch (_) {
    return { tier: 0, walls: 0, store: 0, plaza: 0 };
  }
}

export function saveTownUpgrade(v, st) {
  const key = `${Math.floor(v.x)},${Math.floor(v.z)}`;
  try {
    let all = {};
    const raw = world.getDynamicProperty(UPGRADE_PROP);
    if (typeof raw === "string" && raw.length > 2) {
      try {
        all = JSON.parse(raw);
      } catch (_) {
        all = {};
      }
    }
    all[key] = st;
    writeTrimmedJson(UPGRADE_PROP, all);
  } catch (_) {
    /* optional */
  }
}

/**
 * CAPITAL — expanded walled town (CAPITAL_SIZE) with keep, civic ring, dock pond.
 * @returns {{ok:boolean, rec:object|null}}
 */
/**
 * @param {boolean} [snapToGround=true] worldgen/blueprint: place on terrain surface
 */
export function placeCapitalTown(dim, cx, cy, cz, snapToGround = true) {
  const size = CAPITAL_SIZE;
  let groundY = Math.floor(cy);
  if (snapToGround) {
    const gy = resolveTownGroundY(dim, cx, cy, cz, size);
    if (gy == null) {
      console.warn(
        `[tikimod] capital: no solid ground at ${Math.floor(cx)},${Math.floor(cz)} — skip`
      );
      return { ok: false, rec: null };
    }
    groundY = gy;
  }
  const ox = Math.floor(cx) - Math.floor(size / 2);
  const oy = groundY;
  const oz = Math.floor(cz) - Math.floor(size / 2);
  const mid = Math.floor(size / 2);
  if (
    !villageLedgerAccepts(
      pessimisticLedgerRec("capital", ox + mid, oy, oz + mid, size)
    )
  ) {
    console.warn("[tikimod] capital: grove ledger full — skip");
    return { ok: false, rec: null, reason: "ledger" };
  }

  try {
    // Probe hillside BEFORE the terrace fill hides it, then flatten + stilt.
    const stiltSamples = collectStiltSamples(
      dim,
      townStiltPoints(ox, oz, size),
      oy
    );
    let structureOk = true;
    structureOk =
      fillSegmented(dim, ox - 2, oy - 1, oz - 2, ox + size + 1, oy - 1, oz + size + 1, "dirt") &&
      structureOk;
    structureOk =
      fillSegmented(dim, ox - 1, oy, oz - 1, ox + size, oy, oz + size, "grass_block") &&
      structureOk;
    thickenTownPad(dim, ox, oy, oz, size, 8);
    applyLogStilts(dim, stiltSamples, oy);
    structureOk =
      fillSegmented(dim, ox, oy + 1, oz, ox + size - 1, oy + 9, oz + size - 1, "air") &&
      structureOk;
    carveWallClearance(dim, ox, oy, oz, size, 7);
    structureOk = placeWallRing(dim, ox, oy, oz, size, 7) && structureOk;

    // cross paths
    fill(dim, ox + mid - 1, oy, oz + 3, ox + mid + 1, oy, oz + size - 4, "dirt_path");
    fill(dim, ox + 3, oy, oz + mid - 1, ox + size - 4, oy, oz + mid + 1, "dirt_path");

    // plaza (center) — campfire OFFSET south of true center
    fill(dim, ox + mid - 4, oy, oz + mid - 4, ox + mid + 4, oy, oz + mid + 4, "mossy_cobblestone");
    set(dim, ox + mid, oy + 1, oz + mid + 2, "campfire");
    // boss pad NORTH of plaza (safe)
    fill(dim, ox + mid - 2, oy, oz + mid - 6, ox + mid + 2, oy, oz + mid - 4, "tikimod:tiki_wood");
    set(dim, ox + mid, oy + 1, oz + mid - 5, "tikimod:tiki_torch");
    set(dim, ox + mid - 2, oy + 1, oz + mid - 5, "tikimod:tiki_torch");
    set(dim, ox + mid + 2, oy + 1, oz + mid - 5, "tikimod:tiki_torch");

    // keep NE — V28 (67,6) = size-14, 6; west corridor x 61–66 empty
    placeKeep(dim, ox + size - 14, oy, oz + 6);

    // Spread buildings — V28 81 pad table (min AABB gap 4)
    const buildings = [
      [4, 4, 0], // cabin
      [16, 4, 1], // longhouse
      [4, 15, 2], // stilt
      [4, 27, 9], // farmhouse
      [16, 15, 7], // granary
      [28, 16, 6], // well
      [52, 4, 5], // watchtower
      [52, 13, 4], // market
      [52, 21, 3], // pavilion
      [67, 21, 8], // blacksmith
      [50, 50, 10], // twin cabin
      [4, 59, 14], // mess hall
      [18, 62, 11], // chief lodge
      [57, 62, 12], // lookout
      [46, 62, 13], // spirit shrine
    ];
    for (const [hx, hz, style] of buildings) {
      placeVariedBuilding(dim, ox + hx, oy, oz + hz, style);
    }

    // STOREHOUSE SW civic (V28 16,49) — not glued to kitchen
    const store = placeStorehouse(dim, ox + 16, oy, oz + 49);
    placeMarketStall(dim, ox + 47, oy, oz + 32);
    placeMarketStall(dim, ox + 30, oy, oz + 46);
    placeMarketStall(dim, ox + 46, oy, oz + 16);

    // Farm + civic annexes — farm/dock sit outside the terrace, so snap to hillside
    const farmY = snapSiteY(dim, ox - 16, oz + mid - 4, oy, 7, 7);
    settleFootprint(dim, ox - 16, farmY, oz + mid - 4, 7, 7, oy);
    const farm = placeFarmPlot(dim, ox - 16, farmY, oz + mid - 4);
    const kitchen = placeKitchen(dim, ox + 4, oy, oz + 49);
    const mason = placeMasonYard(dim, ox + 70, oy, oz + 50);
    const dockY = snapSiteY(dim, ox - 16, oz + mid + 10, oy, 5, 6);
    settleFootprint(dim, ox - 16, dockY, oz + mid + 10, 5, 4, oy);
    const dock = placeFishDock(dim, ox - 16, dockY, oz + mid + 10);
    const offering = placeOfferingAltar(dim, ox + 32, oy, oz + 31);
    const status = placeStatusBoard(dim, ox + mid - 4, oy + 1, oz + mid + 7);
    const bell = placePlazaBell(dim, ox + mid, oy, oz + mid);

    // JOB CHESTS + worksite posts
    const gx = ox + mid - 8;
    const gy = oy + 1;
    const gz = oz + mid;
    set(dim, gx, gy, gz, "chest");
    set(dim, gx, gy, gz - 1, "composter");
    set(dim, gx, gy + 1, gz, "tikimod:tiki_torch");
    const lumberY = snapColumnY(dim, ox - 4, oz + mid, oy);
    const lumberPost = placeWorksitePost(dim, ox - 4, lumberY + 1, oz + mid, "lumber");
    const orchY = snapSiteY(dim, ox - 25, oz + mid - 11, oy, 9, 7);
    settleFootprint(dim, ox - 25, orchY, oz + mid - 11, 9, 7, oy);
    const orch = placeOrchard(dim, ox - 25, orchY, oz + mid - 11);
    // Mine sits east of the east gate on local ground
    const mx = ox + size + 14;
    const mz = oz + mid;
    const my = snapColumnY(dim, mx, mz, oy) + 1;
    ensureMineCamp(dim, mx, my, mz, ox + mid, oy, oz + mid);
    const minePost = placeWorksitePost(dim, mx - 2, my, mz + 2, "mine");

    // Gate openings (3-high; placeWallRing already punched 3-wide)
    for (let h = 1; h <= 3; h++) {
      set(dim, ox, oy + h, oz + mid - 1, "air");
      set(dim, ox, oy + h, oz + mid, "air");
      set(dim, ox, oy + h, oz + mid + 1, "air");
      set(dim, ox + size - 1, oy + h, oz + mid - 1, "air");
      set(dim, ox + size - 1, oy + h, oz + mid, "air");
      set(dim, ox + size - 1, oy + h, oz + mid + 1, "air");
    }
    // Rings + forest radials so gatherers leave through gates, not walls
    placeTownCirculation(dim, ox, oy, oz, size);
    // Tour paths — terrace inside walls, real ground outside (no floating dirt_path)
    layTourPath(dim, ox + mid, oz + mid - 1, ox + size + 14, oz + mid + 1, ox, oz, size, oy);
    layTourPath(dim, ox - 4, oz + mid - 1, ox + mid, oz + mid + 1, ox, oz, size, oy);
    layTourPath(dim, ox - 16, oz + mid - 1, ox - 4, oz + mid + 1, ox, oz, size, oy);
    layTourPath(dim, ox - 16, oz + mid - 5, ox - 4, oz + mid - 3, ox, oz, size, oy);
    layTourPath(dim, ox + 16, oz + 49, ox + mid - 4, oz + mid + 6, ox, oz, size, oy);
    layTourPath(dim, ox - 16, oz + mid + 8, ox - 10, oz + mid + 11, ox, oz, size, oy);
    layKeepAlleyPath(dim, ox, oy, oz, size);

    // Sleeping porch — SW, off arterial (V28 4,72)
    fill(dim, ox + 4, oy, oz + 72, ox + 16, oy, oz + 75, "dirt_path");
    for (let i = 0; i < 4; i++) {
      placeBed(dim, ox + 4 + i * 3, oy + 1, oz + 72, "z");
    }
    set(dim, ox + 4, oy + 1, oz + 72, "tikimod:tiki_torch");
    set(dim, ox + 16, oy + 1, oz + 72, "tikimod:tiki_torch");
    for (const [tx, tz] of [
      [mid - 4, mid - 4],
      [mid + 4, mid - 4],
      [mid - 4, mid + 4],
      [mid + 4, mid + 4],
    ]) {
      set(dim, ox + tx, oy + 1, oz + tz, "tikimod:tiki_torch");
    }

    const rec = {
      x: ox + mid,
      y: oy,
      z: oz + mid,
      kind: "capital",
      size: CAPITAL_SIZE,
      gx,
      gy,
      gz,
      mx,
      my,
      mz,
      sx: store.sx,
      sy: store.sy,
      sz: store.sz,
      woodX: store.woodX,
      oreX: store.oreX,
      foodX: store.foodX,
      storeZ: store.storeZ,
      fx: farm.fx,
      fy: farm.fy,
      fz: farm.fz,
      lumberX: lumberPost.x,
      lumberZ: lumberPost.z,
      orchardX: orch.ox + 4,
      orchardY: orch.oy + 1,
      orchardZ: orch.oz + 3,
      orchardOx: orch.ox,
      orchardOz: orch.oz,
      minePostX: minePost.x,
      minePostZ: minePost.z,
      boardX: ox + mid - 18,
      boardZ: oz + mid + 8,
      bellX: bell.bellX,
      bellY: bell.bellY,
      bellZ: bell.bellZ,
      bossX: ox + mid,
      bossY: oy + 1,
      bossZ: oz + mid - 5,
      kx: kitchen.kx,
      ky: kitchen.ky,
      kz: kitchen.kz,
      msx: mason.msx,
      msy: mason.msy,
      msz: mason.msz,
      messX: ox + 4 + 5,
      messZ: oz + 59 + 4,
      dockX: dock.dx,
      dockY: dock.dy,
      dockZ: dock.dz,
      statusX: status.statusX,
      statusY: status.statusY,
      statusZ: status.statusZ,
      offerX: offering.offerX,
      offerY: offering.offerY,
      offerZ: offering.offerZ,
      watchX: ox + 52,
      watchY: oy + 1,
      watchZ: oz + 4,
      hasSmith: true,
      hasGranary: true,
      spec: "capital",
      biome: "jungle",
    };
    // Extras on gate radials (hypot < scanBeds r=46 at size 81).
    try {
      const extras = [
        [ox + mid + 4, oz + size + 1],
        [ox + mid - 12, oz + size + 1],
        [ox + size + 1, oz + mid - 12],
        [ox + size + 1, oz + mid + 4],
      ];
      rec.extras = [];
      for (const [ex, ez] of extras) {
        const style = 15 + Math.floor(Math.random() * (STYLE_COUNT - 15));
        placeGroundedBuilding(dim, ex, ez, style, oy, 8, 8);
        rec.extras.push(style);
        if (rec.extras.length > 8) rec.extras = rec.extras.slice(-8);
      }
    } catch (_) {
      /* ignore */
    }
    // Spirit grotto spring (NW outside walls)
    try {
      const grottoY = snapSiteY(dim, ox - 10, oz - 8, oy, 6, 6);
      settleFootprint(dim, ox - 10, grottoY, oz - 8, 6, 6, oy);
      const grotto = placeGrottoShrine(dim, ox - 10, grottoY, oz - 8);
      rec.grottoX = grotto.gx;
      rec.grottoY = grotto.gy;
      rec.grottoZ = grotto.gz;
      layTourPath(dim, ox - 3, oz + mid - 1, ox + 2, oz + mid + 1, ox, oz, size, oy);
      layTourPath(dim, ox - 8, oz - 4, ox - 3, oz + 2, ox, oz, size, oy);
    } catch (_) {
      /* ignore */
    }
    if (!structureOk) {
      console.warn("[tikimod] capital: terrace or wall ring failed");
      return { ok: false, rec: null, reason: "structure" };
    }
    if (!registerVillage(rec)) {
      console.warn("[tikimod] capital: grove ledger refused the record");
      return { ok: false, rec: null, reason: "ledger" };
    }
    saveTownUpgrade(rec, { tier: 0, walls: 0, store: 1, plaza: 0 });
    console.warn(
      `[tikimod] CAPITAL ${CAPITAL_SIZE}×${CAPITAL_SIZE} at ${rec.x},${rec.y},${rec.z}`
    );
    return { ok: true, rec };
  } catch (e) {
    console.warn("[tikimod] capital fail:", e);
    return { ok: false, rec: null };
  }
}

/**
 * Mine mouth camp: platform, chest, furnace, torch, ladder top, quota post.
 * Path from plaza toward mine should be placed by caller.
 *
 * Coordinate SOT (DESIGNER contract):
 *  - campAnchor / deposit chest = (mx, my, mz)  — never dig column through chest
 *  - gap cell (mx+1) so the chest is not on the drop
 *  - shaft mouth (ladder + headframe) = (mx+2, my, mz)  — matches mining.mineShaftMouth
 *  - dig 2×2 + placeShaftLevel use mouth as origin, not the chest
 */
/**
 * Mine camp: deposit chest + gap + ladder mouth (mx+2) + z+1 approach ring.
 * Plant order (mouth_path_protect): platform → path on zRing → ladder LAST.
 * Path excludes ladder cell (mouthX,y-1..y,z) and does not path-through chest.
 * N-MINE-PAD terminal = (mouthX, pathY, z+1).
 */
/** Session: village mouth already fully planted (repair-only after this). */
const mineCampReady = new Map();

function mineCampKey(mx, mz) {
  return `${Math.floor(mx)},${Math.floor(mz)}`;
}

function campBlockId(dim, x, y, z) {
  try {
    const b = dim.getBlock({
      x: Math.floor(x),
      y: Math.floor(y),
      z: Math.floor(z),
    });
    return b && b.typeId ? b.typeId : "";
  } catch (_) {
    return null;
  }
}

function campHasChest(dim, x, y, z) {
  const id = campBlockId(dim, x, y, z);
  if (id == null) return null;
  return id.includes("chest") || id.includes("barrel");
}

function placeMouthLadder(dim, mouthX, y, z) {
  set(dim, mouthX, y, z, "air");
  set(dim, mouthX, y + 1, z, "air");
  cmd(
    dim,
    `setblock ${mouthX} ${Math.floor(y)} ${z} ladder ["facing_direction"=5]`
  );
  cmd(
    dim,
    `setblock ${mouthX} ${Math.floor(y) - 1} ${z} ladder ["facing_direction"=5]`
  );
}

function cullExtraChestMinecarts(dim, x, y, z) {
  try {
    const carts = dim.getEntities({
      type: "minecraft:chest_minecart",
      location: { x: x + 0.5, y: y + 0.2, z: z + 0.5 },
      maxDistance: 8,
    });
    if (!carts || carts.length <= 1) return;
    for (let i = 1; i < carts.length; i++) {
      try {
        carts[i].remove();
      } catch (_) {
        /* ignore */
      }
    }
  } catch (_) {
    /* ignore */
  }
}

/**
 * Repair deposit chest / furnace / mouth ladder without wiping the pad.
 * Old versions fill-aired the camp every miner pulse and summoned a new
 * chest_minecart each time — that is the surface chest-spam.
 */
function seedShaftLadders(dim, mouthX, y, z) {
  // First plant only: hang 4 ladders. Repair must NOT recarve these every pulse
  // (that ripped the top ladder out from under miners and sent them climbing).
  for (let dy = 0; dy <= 4; dy++) {
    const yi = y - dy;
    if (yi <= -60) break;
    const lid = campBlockId(dim, mouthX, yi, z);
    if (lid && String(lid).includes("ladder")) continue;
    set(dim, mouthX, yi, z, "air");
    cmd(
      dim,
      `setblock ${mouthX} ${yi} ${z} ladder ["facing_direction"=5]`
    );
  }
}

function clearClimbColumn(dim, mouthX, y, z) {
  // Climb headroom: never leave log/fence/beam on the stand column
  for (let dy = 0; dy <= 3; dy++) {
    const id = campBlockId(dim, mouthX, y + dy, z);
    if (!id) continue;
    const s = String(id);
    if (
      s.includes("air") ||
      s.includes("ladder") ||
      s.includes("torch")
    ) {
      continue;
    }
    set(dim, mouthX, y + dy, z, "air");
  }
}

function placeLadderBacking(dim, x, y, z, mouthX) {
  // Solid west wall so the east-facing ladder has something to hang on.
  // Chest stays at x; this pillar is the one-block gap at x+1.
  const bx = mouthX - 1;
  set(dim, bx, y - 1, z, "cobblestone");
  set(dim, bx, y, z, "cobblestone");
  set(dim, bx, y + 1, z, "cobblestone");
}

function punchShaftDrop(dim, mouthX, y, z) {
  set(dim, mouthX, y - 1, z, "air");
  set(dim, mouthX + 1, y - 1, z, "air");
  set(dim, mouthX, y - 1, z - 1, "air");
  set(dim, mouthX + 1, y - 1, z - 1, "air");
}

function clearNorthApproach(dim, x, y, z, mouthX) {
  // z+1 ring is the walk pad. No fence, sign, or chest on it.
  const zRing = z + 1;
  for (let xi = x - 1; xi <= mouthX; xi++) {
    const id = campBlockId(dim, xi, y, zRing) || "";
    const up = campBlockId(dim, xi, y + 1, zRing) || "";
    const s = String(id);
    const u = String(up);
    if (
      s.includes("fence") ||
      s.includes("sign") ||
      s.includes("log") ||
      s.includes("chest") ||
      s.includes("hopper") ||
      s.includes("furnace")
    ) {
      set(dim, xi, y, zRing, "air");
    }
    if (u.includes("fence") || u.includes("sign") || u.includes("log")) {
      set(dim, xi, y + 1, zRing, "air");
    }
    const floor = campBlockId(dim, xi, y - 1, zRing);
    if (!floor || String(floor).includes("air")) {
      set(dim, xi, y - 1, zRing, "cobblestone");
    }
    set(dim, xi, y, zRing, "dirt_path");
    set(dim, xi, y + 1, zRing, "air");
  }
}

function placeQuotaOffPath(dim, x, y, z) {
  // South of the hopper — not on the north approach ring
  set(dim, x - 1, y, z - 2, "oak_fence");
  placeStandingSign(dim, x - 1, y + 1, z - 2, "WOOD QUOTA\nGatherers:\nbring timber");
}

function repairMineAnchor(dim, x, y, z, mouthX) {
  if (campHasChest(dim, x, y, z) === false) {
    set(dim, x, y, z, "chest");
  }
  const hop = campBlockId(dim, x - 1, y, z);
  if (hop != null && !String(hop).includes("hopper")) {
    cmd(
      dim,
      `setblock ${x - 1} ${y} ${z} hopper ["facing_direction"=5]`
    );
  }
  const furn = campBlockId(dim, x, y, z - 1);
  if (furn != null && !furn.includes("furnace") && !furn.includes("blast")) {
    set(dim, x, y, z - 1, "blast_furnace");
  }
  placeLadderBacking(dim, x, y, z, mouthX);
  punchShaftDrop(dim, mouthX, y, z);
  const lid = campBlockId(dim, mouthX, y, z);
  if (lid != null && !String(lid).includes("ladder")) {
    placeMouthLadder(dim, mouthX, y, z);
  }
  clearClimbColumn(dim, mouthX, y, z);
  clearNorthApproach(dim, x, y, z, mouthX);
  placeQuotaOffPath(dim, x, y, z);
  cullExtraChestMinecarts(dim, x - 2, y, z);
}

export function ensureMineCamp(dim, mx, my, mz, plazaX, plazaY, plazaZ) {
  const x = Math.floor(mx);
  const y = Math.floor(my);
  const z = Math.floor(mz);
  const mouthX = x + 2; // ladder column — leave a gap so chest is not on the drop
  const zRing = z + 1; // approach ring north of chest/ladder line
  const readyKey = mineCampKey(x, z);

  // Already planted this session, or chest still sitting on the pad → repair only
  if (mineCampReady.get(readyKey) || campHasChest(dim, x, y, z) === true) {
    repairMineAnchor(dim, x, y, z, mouthX);
    mineCampReady.set(readyKey, true);
    return;
  }

  // 1) FIRST PLANT only — probe hillside, then cobble pad + stilts (no plaza-Y floating road)
  const campStilts = collectStiltSamples(
    dim,
    [
      [x - 2, z - 2],
      [x + 3, z - 2],
      [x - 2, z + 2],
      [x + 3, z + 2],
      [x - 2, z],
      [x + 3, z],
    ],
    y
  );
  fill(dim, x - 2, y - 1, z - 2, x + 3, y - 1, z + 2, "cobblestone");
  fill(dim, x - 2, y, z - 2, x + 3, y + 3, z + 2, "air");
  set(dim, x, y - 1, z, "cobblestone");
  applyLogStilts(dim, campStilts, y);
  punchShaftDrop(dim, mouthX, y, z);
  placeLadderBacking(dim, x, y, z, mouthX);
  fill(dim, x - 1, y - 1, zRing - 1, x + 2, y - 1, zRing + 1, "cobblestone");
  punchShaftDrop(dim, mouthX, y, z);
  placeLadderBacking(dim, x, y, z, mouthX);
  const x0 = Math.min(x - 1, mouthX);
  const x1 = Math.max(x + 2, mouthX);
  fill(dim, x0, y, zRing, x1, y, zRing, "dirt_path");
  set(dim, mouthX, y, z, "air");
  set(dim, mouthX, y + 1, z, "air");
  if (plazaX != null) {
    const py = Math.floor(plazaY);
    if (canPlaceTorchTour(dim, x + 3, py + 1, zRing + 2)) {
      set(dim, x + 3, (y > py ? y : py) + 1, zRing + 2, "tikimod:tiki_torch");
    }
  }
  clearNorthApproach(dim, x, y, z, mouthX);
  set(dim, x, y, z, "chest");
  cmd(dim, `setblock ${x - 1} ${y} ${z} hopper ["facing_direction"=5]`);
  set(dim, x, y, z - 1, "blast_furnace");
  set(dim, x, y + 1, z - 1, "tikimod:tiki_torch");
  seedShaftLadders(dim, mouthX, y, z);
  set(dim, mouthX, y, z, "air");
  set(dim, mouthX, y + 1, z, "air");
  set(dim, mouthX, y + 2, z, "air");
  set(dim, mouthX, y + 3, z, "air");
  cmd(
    dim,
    `setblock ${mouthX} ${y} ${z} ladder ["facing_direction"=5]`
  );
  cmd(
    dim,
    `setblock ${mouthX} ${y - 1} ${z} ladder ["facing_direction"=5]`
  );
  // Headframe SOUTH of the 2×2 only — never on the climb column or the north pad
  set(dim, mouthX, y, z - 1, "air");
  set(dim, mouthX, y + 1, z - 1, "air");
  set(dim, mouthX, y + 2, z - 1, "jungle_log");
  set(dim, mouthX + 1, y + 1, z - 1, "jungle_fence");
  set(dim, mouthX + 1, y + 2, z - 1, "jungle_log");
  set(dim, x + 3, y + 1, z + 1, "tikimod:tiki_torch");
  placeQuotaOffPath(dim, x, y, z);
  // Mine shrine (offering barrel + idol)
  try {
    placeMineShrine(dim, x, y, z);
  } catch (_) {
    /* ignore */
  }
  // Powered-rail loop west of camp — cart actually rides (Bedrock rails)
  try {
    set(dim, x - 2, y - 1, z, "cobblestone");
    set(dim, x - 3, y - 1, z, "redstone_block");
    set(dim, x - 4, y - 1, z, "cobblestone");
    set(dim, x - 2, y - 1, z + 1, "cobblestone");
    set(dim, x - 3, y - 1, z + 1, "redstone_block");
    set(dim, x - 4, y - 1, z + 1, "cobblestone");
    set(dim, x - 2, y, z, "detector_rail");
    set(dim, x - 3, y, z, "golden_rail");
    set(dim, x - 4, y, z, "golden_rail");
    set(dim, x - 4, y, z + 1, "golden_rail");
    set(dim, x - 3, y, z + 1, "golden_rail");
    set(dim, x - 2, y, z + 1, "rail");
    cullExtraChestMinecarts(dim, x - 3, y, z);
    const carts = dim.getEntities({
      type: "minecraft:chest_minecart",
      location: { x: x - 2.5, y: y + 0.2, z: z + 0.5 },
      maxDistance: 6,
    });
    if (!carts || carts.length === 0) {
      cmd(dim, `summon chest_minecart ${x - 2.5} ${y + 0.2} ${z + 0.5}`);
    }
  } catch (_) {
    /* ignore */
  }
  mineCampReady.set(readyKey, true);
}

function canPlaceTorchTour(dim, x, y, z) {
  try {
    // always try — set() is safe enough
    return true;
  } catch (_) {
    return false;
  }
}

/** Kitchen / bakery annex for wheat → bread loop. */
export function placeKitchen(dim, ox, oy, oz) {
  const x2 = ox + 6;
  const z2 = oz + 5;
  fill(dim, ox, oy, oz, x2, oy, z2, "jungle_planks");
  for (let h = 1; h <= 3; h++) {
    fill(dim, ox, oy + h, oz, x2, oy + h, oz, "jungle_planks");
    fill(dim, ox, oy + h, z2, x2, oy + h, z2, "jungle_planks");
    fill(dim, ox, oy + h, oz, ox, oy + h, z2, "jungle_planks");
    fill(dim, x2, oy + h, oz, x2, oy + h, z2, "jungle_planks");
  }
  clearInterior(dim, ox + 1, oy + 1, oz + 1, x2 - 1, oy + 3, z2 - 1);
  doorSouth(dim, ox + 3, oy + 1, oz);
  // Appliances on the back wall — door aisle (ox+3, oz+1) stays empty
  set(dim, ox + 1, oy + 1, z2 - 1, "smoker");
  set(dim, ox + 2, oy + 1, z2 - 1, "furnace");
  set(dim, ox + 5, oy + 1, z2 - 1, "crafting_table");
  set(dim, ox + 1, oy + 1, oz + 2, "barrel");
  set(dim, ox + 5, oy + 1, oz + 2, "chest");
  set(dim, ox + 1, oy + 1, oz + 3, "composter");
  set(dim, ox + 2, oy + 1, oz + 3, "hay_block");
  roofGableNS(dim, ox - 1, oy + 4, oz - 1, x2 + 1, z2 + 1, "jungle_planks");
  return { kx: ox + 3, ky: oy + 1, kz: oz + 2 };
}

/** Mason yard — cobble stockpile for wall upgrades. */
export function placeMasonYard(dim, ox, oy, oz) {
  fill(dim, ox, oy, oz, ox + 5, oy, oz + 4, "cobblestone");
  fill(dim, ox, oy + 1, oz, ox + 5, oy + 1, oz, "cobblestone_wall");
  fill(dim, ox, oy + 1, oz + 4, ox + 5, oy + 1, oz + 4, "cobblestone_wall");
  set(dim, ox + 1, oy + 1, oz + 1, "stonecutter");
  set(dim, ox + 2, oy + 1, oz + 1, "stonecutter");
  set(dim, ox + 3, oy + 1, oz + 2, "chest");
  set(dim, ox + 4, oy + 1, oz + 2, "barrel");
  set(dim, ox + 1, oy + 1, oz + 3, "cobblestone");
  set(dim, ox + 2, oy + 1, oz + 3, "stone_bricks");
  set(dim, ox + 2, oy + 2, oz + 1, "tikimod:tiki_torch");
  return { msx: ox + 3, msy: oy + 1, msz: oz + 2 };
}

/** Fisherman dock on water edge. */
export function placeFishDock(dim, ox, oy, oz) {
  fill(dim, ox, oy, oz, ox + 4, oy, oz + 3, "jungle_planks");
  fill(dim, ox, oy - 1, oz + 2, ox + 4, oy - 1, oz + 5, "water");
  set(dim, ox, oy + 1, oz, "jungle_fence");
  set(dim, ox + 4, oy + 1, oz, "jungle_fence");
  set(dim, ox + 2, oy + 1, oz + 1, "barrel");
  set(dim, ox + 1, oy + 1, oz + 1, "chest");
  set(dim, ox + 3, oy + 1, oz, "tikimod:tiki_torch");
  set(dim, ox + 2, oy, oz + 3, "oak_fence");
  return { dx: ox + 2, dy: oy + 1, dz: oz + 1 };
}

/** Colony status board (fence + sign + barrel) near plaza. */
export function placeStatusBoard(dim, x, y, z) {
  set(dim, x, y, z, "oak_fence");
  placeStandingSign(dim, x, y + 1, z, "GROVE\nStocked\nW — O —\noffer altar");
  set(dim, x, y + 2, z, "tikimod:tiki_torch");
  set(dim, x + 1, y, z, "barrel");
  set(dim, x - 1, y, z, "barrel");
  return { statusX: x, statusY: y + 1, statusZ: z };
}

/**
 * Smaller OUTPOST — capital-lite; optional biome table for materials/spec.
 * @param {object} [biomeTable] from biomeTableFor()
 */
/**
 * @param {boolean} [snapToGround=true] worldgen: always sit on real terrain surface
 */
export function placeOutpostTown(dim, cx, cy, cz, biomeTable = null, snapToGround = true) {
  const size = OUTPOST_SIZE;
  const mid = Math.floor(size / 2);
  let groundY = Math.floor(cy);
  if (snapToGround) {
    const gy = resolveTownGroundY(dim, cx, cy, cz, size);
    if (gy == null) {
      console.warn(
        `[tikimod] outpost: no solid ground at ${Math.floor(cx)},${Math.floor(cz)} — skip`
      );
      return { ok: false, rec: null };
    }
    groundY = gy;
  }
  const ox = Math.floor(cx) - mid;
  const oy = groundY;
  const oz = Math.floor(cz) - mid;
  const flavor = biomeTable || biomeTableFor("minecraft:plains");
  if (
    !villageLedgerAccepts(
      pessimisticLedgerRec("outpost", ox + mid, oy, oz + mid, size)
    )
  ) {
    console.warn("[tikimod] outpost: grove ledger full — skip");
    return { ok: false, rec: null, reason: "ledger" };
  }
  try {
    const stiltSamples = collectStiltSamples(
      dim,
      townStiltPoints(ox, oz, size),
      oy
    );
    let structureOk = true;
    structureOk =
      fillSegmented(dim, ox, oy - 1, oz, ox + size - 1, oy - 1, oz + size - 1, "dirt") &&
      structureOk;
    structureOk =
      fillSegmented(
        dim,
        ox,
        oy,
        oz,
        ox + size - 1,
        oy,
        oz + size - 1,
        flavor.floor || "grass_block"
      ) && structureOk;
    thickenTownPad(dim, ox, oy, oz, size, 8);
    applyLogStilts(dim, stiltSamples, oy);
    structureOk =
      fillSegmented(dim, ox, oy + 1, oz, ox + size - 1, oy + 6, oz + size - 1, "air") &&
      structureOk;
    carveWallClearance(dim, ox, oy, oz, size, 5);
    structureOk = placeWallRing(dim, ox, oy, oz, size, 5) && structureOk;
    const path = flavor.path || "dirt_path";
    fill(dim, ox + mid - 1, oy, oz + 2, ox + mid + 1, oy, oz + size - 3, path);
    fill(dim, ox + 2, oy, oz + mid - 1, ox + size - 3, oy, oz + mid + 1, path);
    fill(dim, ox + mid - 2, oy, oz + mid - 2, ox + mid + 2, oy, oz + mid + 2, "mossy_cobblestone");
    set(dim, ox + mid, oy + 1, oz + mid + 2, "campfire");
    const offering = placeOfferingAltar(dim, ox + 16, oy, oz + 34);
    const bell = placePlazaBell(dim, ox + mid, oy, oz + mid - 1);
    fill(dim, ox + mid - 1, oy, oz + mid - 4, ox + mid + 1, oy, oz + mid - 3, "tikimod:tiki_wood");
    placeVariedBuilding(dim, ox + 3, oy, oz + 3, 0); // cabin 7×6
    placeVariedBuilding(dim, ox + 15, oy, oz + 3, 5); // watchtower 4×4
    placeVariedBuilding(dim, ox + 24, oy, oz + 3, 1); // longhouse 11×6
    placeVariedBuilding(dim, ox + 3, oy, oz + 13, 13); // shrine 7×7
    placeVariedBuilding(dim, ox + 24, oy, oz + 13, 8); // blacksmith 8×7
    placeVariedBuilding(dim, ox + 24, oy, oz + 26, 12); // lookout 6×6
    const store = placeStorehouse(dim, ox + 3, oy, oz + 25);
    const farmY = snapSiteY(dim, ox - 10, oz + mid - 3, oy, 7, 7);
    settleFootprint(dim, ox - 10, farmY, oz + mid - 3, 7, 7, oy);
    const farm = placeFarmPlot(dim, ox - 10, farmY, oz + mid - 3);
    const gx = ox + mid - 5;
    const gy = oy + 1;
    const gz = oz + mid;
    set(dim, gx, gy, gz, "chest");
    set(dim, gx, gy, gz - 1, "composter");
    set(dim, gx, gy + 1, gz, "tikimod:tiki_torch");
    const lumberY = snapColumnY(dim, ox - 2, oz + mid, oy);
    const lumberPost = placeWorksitePost(dim, ox - 2, lumberY + 1, oz + mid, "lumber");
    const mx = ox + size + 12;
    const mz = oz + mid;
    const my = snapColumnY(dim, mx, mz, oy) + 1;
    ensureMineCamp(dim, mx, my, mz, ox + mid, oy, oz + mid);
    const minePost = placeWorksitePost(dim, mx - 2, my, mz + 2, "mine");
    for (let h = 1; h <= 3; h++) {
      set(dim, ox, oy + h, oz + mid - 1, "air");
      set(dim, ox, oy + h, oz + mid, "air");
      set(dim, ox, oy + h, oz + mid + 1, "air");
      set(dim, ox + size - 1, oy + h, oz + mid - 1, "air");
      set(dim, ox + size - 1, oy + h, oz + mid, "air");
      set(dim, ox + size - 1, oy + h, oz + mid + 1, "air");
    }
    placeTownCirculation(dim, ox, oy, oz, size);
    layTourPath(dim, ox + mid, oz + mid - 1, ox + size + 12, oz + mid + 1, ox, oz, size, oy);
    // South porch bunks (stride 3); skip 3-wide south-gate column mid±1
    for (let i = 0; i < 11; i++) {
      const lx = 1 + i * 3;
      if (lx >= mid - 1 && lx <= mid + 1) continue;
      if (lx < 1 || lx > size - 2) continue;
      placeBed(dim, ox + lx, oy + 1, oz + size - 4, "z");
    }
    set(dim, ox + mid, oy + 1, oz + mid - 3, "tikimod:tiki_torch");
    let orch = null;
    try {
      const orchY = snapSiteY(dim, ox - 15, oz + mid - 15, oy, 9, 7);
      settleFootprint(dim, ox - 15, orchY, oz + mid - 15, 9, 7, oy);
      orch = placeOrchard(dim, ox - 15, orchY, oz + mid - 15);
    } catch (_) {
      /* optional */
    }
    // Spec: prefer biome table, else random
    const specs = ["lumber", "mine", "farm"];
    let spec = flavor.preferSpec || "farm";
    if (Math.random() < 0.35) {
      spec = specs[Math.floor(Math.random() * specs.length)];
    }
    const rec = {
      x: ox + mid,
      y: oy,
      z: oz + mid,
      kind: "outpost",
      size: OUTPOST_SIZE,
      gx,
      gy,
      gz,
      mx,
      my,
      mz,
      sx: store.sx,
      sy: store.sy,
      sz: store.sz,
      woodX: store.woodX,
      oreX: store.oreX,
      foodX: store.foodX,
      storeZ: store.storeZ,
      fx: farm.fx,
      fy: farm.fy,
      fz: farm.fz,
      lumberX: lumberPost.x,
      lumberZ: lumberPost.z,
      orchardX: orch ? orch.ox + 4 : undefined,
      orchardY: orch ? orch.oy + 1 : undefined,
      orchardZ: orch ? orch.oz + 3 : undefined,
      orchardOx: orch ? orch.ox : undefined,
      orchardOz: orch ? orch.oz : undefined,
      minePostX: minePost.x,
      minePostZ: minePost.z,
      boardX: store.woodX - 4,
      boardZ: store.storeZ - 2,
      bellX: bell.bellX,
      bellY: bell.bellY,
      bellZ: bell.bellZ,
      offerX: offering.offerX,
      offerY: offering.offerY,
      offerZ: offering.offerZ,
      watchX: ox + 15,
      watchY: oy + 1,
      watchZ: oz + 3,
      hasSmith: true,
      bossX: ox + mid,
      bossY: oy + 1,
      bossZ: oz + mid - 3,
      spec,
      biome: flavor.key,
      biomeLabel: flavor.label,
    };
    // Spec buildings sit outside the walls so they never overlap the inner pads
    try {
      if (rec.spec === "lumber") {
        const ly = snapColumnY(dim, ox - 1, oz + mid - 4, oy);
        placeWorksitePost(dim, ox - 1, ly + 1, oz + mid - 4, "lumber");
        placeGroundedBuilding(dim, ox + 4, oz + size + 3, 7, oy, 6, 6);
      } else if (rec.spec === "mine") {
        placeWorksitePost(dim, mx - 1, my, mz + 3, "mine");
        const msY = snapSiteY(dim, ox + size + 3, oz + 4, oy, 6, 5);
        settleFootprint(dim, ox + size + 3, msY, oz + 4, 6, 5, oy);
        placeMasonYard(dim, ox + size + 3, msY, oz + 4);
      } else {
        const fy2 = snapSiteY(dim, ox - 6, oz + mid + 4, oy, 7, 7);
        settleFootprint(dim, ox - 6, fy2, oz + mid + 4, 7, 7, oy);
        placeFarmPlot(dim, ox - 6, fy2, oz + mid + 4);
        const kitY = snapSiteY(dim, ox + 4, oz + size + 3, oy, 7, 6);
        settleFootprint(dim, ox + 4, kitY, oz + size + 3, 7, 6, oy);
        placeKitchen(dim, ox + 4, kitY, oz + size + 3);
      }
      placeStatusBoard(dim, ox + mid + 3, oy + 1, oz + mid + 1);
      const extraStyle = 15 + Math.floor(Math.random() * (STYLE_COUNT - 15));
      placeGroundedBuilding(dim, ox + size + 3, oz + 18, extraStyle, oy, 8, 8);
      rec.extraA = extraStyle;
    } catch (_) {
      /* ignore */
    }
    if (!structureOk) {
      console.warn("[tikimod] outpost: terrace or wall ring failed");
      return { ok: false, rec: null, reason: "structure" };
    }
    if (!registerVillage(rec)) {
      console.warn("[tikimod] outpost: grove ledger refused the record");
      return { ok: false, rec: null, reason: "ledger" };
    }
    saveTownUpgrade(rec, { tier: 0, walls: 0, store: 1, plaza: 0 });
    console.warn(
      `[tikimod] OUTPOST ${flavor.label}/${rec.spec} at ${rec.x},${rec.y},${rec.z}`
    );
    return { ok: true, rec };
  } catch (e) {
    console.warn("[tikimod] outpost fail:", e);
    return { ok: false, rec: null };
  }
}

/** Blueprint plants a CAPITAL town. */
export function placeGroveVillage(dim, cx, cy, cz) {
  const r = placeCapitalTown(dim, cx, cy, cz);
  return r.ok;
}

/**
 * @param {import("@minecraft/server").Player} player
 * @param {{x:number,y:number,z:number}} loc
 * @param {"capital"|"outpost"} [kind]
 */
export function tryPlaceVillageFromBlueprint(player, loc, kind = "capital") {
  try {
    if (!player || !loc) return false;
    const now = Date.now();
    const prev = lastPlace.get(player.name) ?? 0;
    if (now - prev < PLACE_COOLDOWN_MS) {
      player.sendMessage(
        `§7Grove settling… ${Math.ceil((PLACE_COOLDOWN_MS - (now - prev)) / 1000)}s§r`
      );
      return false;
    }
    lastPlace.set(player.name, now);
    player.sendMessage(
      kind === "capital"
        ? "§eRaising a walled Tiki Capital…§r"
        : "§eRaising a Grove Outpost…§r"
    );
    const built =
      kind === "outpost"
        ? placeOutpostTown(player.dimension, loc.x, loc.y + 1, loc.z)
        : placeCapitalTown(player.dimension, loc.x, loc.y + 1, loc.z);
    if (built.ok && built.rec) {
      player.sendMessage(
        "§a§lTown complete!§r §eWooden walls, keep, beds, job chests.§r"
      );
      system.runTimeout(() => {
        spawnTownRoster(player.dimension, built.rec);
      }, 25);
      return true;
    }
    player.sendMessage(
      built && built.reason === "ledger"
        ? "§cThe grove ledger is full. Walk farther, or let an outpost go quiet.§r"
        : "§cBuild failed — try flatter land + cheats on.§r"
    );
    return false;
  } catch (e) {
    console.warn("[tikimod] blueprint:", e);
    return false;
  }
}

/**
 * @param {import("@minecraft/server").Dimension} dim
 * @param {object} rec
 */
export function spawnTownRoster(dim, rec) {
  // Multi-crew + storekeeper (villager near storehouse)
  const sx = (rec.sx != null ? rec.sx : rec.x - 6) - rec.x;
  const sz = (rec.sz != null ? rec.sz : rec.z + 5) - rec.z;
  const spots = [
    ["tikimod:tiki_host", -3, 2],
    ["tikimod:tiki_chief", 3, 2],
    ["tikimod:tiki_guard", -5, 0],
    ["tikimod:tiki_warrior", 5, 0],
    ["tikimod:tiki_gatherer", -4, -2],
    ["tikimod:tiki_gatherer", -2, -3],
    ["tikimod:tiki_miner", 4, -2],
    ["tikimod:tiki_miner", 6, -1],
    ["tikimod:tiki_miner", 8, -3], // third shaft hand
    ["tikimod:tiki_villager", -2, 4], // builder
    ["tikimod:tiki_villager", sx, sz], // storekeeper at storehouse
    ["tikimod:tiki_villager", -12, 0], // farmer (west plot)
    ["tikimod:tiki_villager", 2, 6], // baker / extra civic hands
    ["tikimod:tiki_shaman", 2, 4],
    ["tikimod:tiki_scout", 0, 6],
    ["tikimod:tiki_boss", 0, 0, true],
  ];
  spots.forEach((row, i) => {
    const [id, dx, dz, isBoss] = row;
    system.runTimeout(() => {
      try {
        let x = rec.x + dx;
        let y = rec.y + 1;
        let z = rec.z + dz;
        if (isBoss) {
          x = rec.bossX ?? rec.x;
          y = (rec.bossY ?? rec.y + 1) + 0.5;
          z = rec.bossZ ?? rec.z - 4;
        }
        dim.spawnEntity(id, { x, y, z });
      } catch (e) {
        try {
          dim.runCommand(
            `summon ${id} ${Math.floor(rec.x + dx)} ${Math.floor(rec.y + 1)} ${Math.floor(rec.z + dz)}`
          );
        } catch (e2) {
          console.warn("[tikimod] roster spawn", id, e2);
        }
      }
    }, i * 12);
  });
}

function vkeyOf(v) {
  return `${Math.floor(v.x)},${Math.floor(v.z)}`;
}

export function getBoardAsk(v) {
  try {
    const raw = world.getDynamicProperty(BOARD_ASK_PROP);
    const all = typeof raw === "string" && raw.length > 2 ? JSON.parse(raw) : {};
    return all[vkeyOf(v)] || { wood: 0, ore: 0, food: 0 };
  } catch (_) {
    return { wood: 0, ore: 0, food: 0 };
  }
}

export function setBoardAsk(v, ask) {
  try {
    const raw = world.getDynamicProperty(BOARD_ASK_PROP);
    const all = typeof raw === "string" && raw.length > 2 ? JSON.parse(raw) : {};
    all[vkeyOf(v)] = ask;
    writeTrimmedJson(BOARD_ASK_PROP, all);
  } catch (_) {
    /* ignore */
  }
}

function readSupplySnapshot(v) {
  try {
    const raw = world.getDynamicProperty("tikimod:village_supplies");
    const all = typeof raw === "string" && raw.length > 2 ? JSON.parse(raw) : {};
    return all[vkeyOf(v)] || {};
  } catch (_) {
    return {};
  }
}

function readBarrelAsks(dim, v) {
  const bx = (v.boardX != null ? v.boardX : Math.floor(v.x) - 8) + 1;
  const bz = v.boardZ != null ? v.boardZ : Math.floor(v.z) + 5;
  const by = Math.floor(v.y) + 1;
  const ask = { wood: 0, ore: 0, food: 0 };
  try {
    const block = dim.getBlock({ x: bx, y: by, z: bz });
    const inv =
      block &&
      (block.getComponent("inventory") || block.getComponent("minecraft:inventory"));
    const c = inv && inv.container;
    if (c) {
      for (let i = 0; i < c.size; i++) {
        const it = c.getItem(i);
        if (!it) continue;
        const id = it.typeId || "";
        const n = it.amount || 1;
        if (id.includes("log") || id.includes("plank") || id.includes("sapling")) {
          ask.wood += n;
        } else if (
          id.includes("ore") ||
          id.includes("ingot") ||
          id.includes("raw_iron") ||
          id.includes("cobble")
        ) {
          ask.ore += n;
        } else if (
          id.includes("wheat") ||
          id.includes("fruit") ||
          id.includes("apple") ||
          id.includes("bread") ||
          id.includes("berry")
        ) {
          ask.food += n;
        }
      }
    }
  } catch (_) {
    /* ignore */
  }
  return ask;
}

export function writeBoardSign(dim, v, ask, stock) {
  const x = v.boardX != null ? v.boardX : Math.floor(v.x) - 8;
  const z = v.boardZ != null ? v.boardZ : Math.floor(v.z) + 5;
  const y = Math.floor(v.y) + 2;
  const sup = stock || {};
  const wood = (sup.storeWood || 0) + (sup.wood || 0);
  const ore = (sup.storeOre || 0) + (sup.ore || 0);
  const food = (sup.storeFood || 0) + (sup.food || 0);
  writeSign(dim, x, y, z, `STORES\nWood ${wood}\nOre ${ore}\nFood ${food}`);
  const need = nextTownUpgradeNeed(v, sup, 0);
  const wNeed = wood < 8 ? `Wood +${8 - wood}` : ask && ask.wood > 0 ? `ASK wood` : "Wood ok";
  const oNeed = ore < 8 ? `Ore +${8 - ore}` : ask && ask.ore > 0 ? `ASK ore` : "Ore ok";
  let last = "Food ok";
  if (food < 4) last = `Food +${4 - food}`;
  else if (ask && ask.food > 0) last = "ASK food";
  else if (need && !need.done) {
    last = need.ready ? "Walls READY" : `t${need.want} ${need.costW}W`;
  }
  writeSign(dim, x - 1, y, z, `NEED\n${wNeed}\n${oNeed}\n${last}`);
  if (v.statusX != null && v.statusY != null) {
    const line = need && !need.done
      ? need.ready
        ? `GROVE t${need.tier}\nWalls READY\nW${wood} O${ore}\noffer altar`
        : `GROVE t${need.tier}\nNeed ${need.costW}W\n${need.costO} ore\nW${wood} O${ore}`
      : `GROVE\nStocked\nW${wood} O${ore}\nFood ${food}`;
    writeSign(dim, v.statusX, v.statusY, v.statusZ, line);
  }
}

/** Read the request barrel + village stores and refresh both signs. */
export function refreshRequestBoard(dim, v, stock) {
  const ask = readBarrelAsks(dim, v);
  setBoardAsk(v, ask);
  const sup = stock && typeof stock === "object" ? stock : readSupplySnapshot(v);
  writeBoardSign(dim, v, ask, sup);
  return ask;
}

export function listBuildPads(v) {
  try {
    const raw = world.getDynamicProperty(BUILD_PAD_PROP);
    const all = typeof raw === "string" && raw.length > 2 ? JSON.parse(raw) : [];
    if (!Array.isArray(all)) return [];
    const vk = vkeyOf(v);
    return all.filter((p) => p && p.vk === vk && !p.done);
  } catch (_) {
    return [];
  }
}

export function markBuildPad(player, loc) {
  const list = listVillages();
  let v = null;
  let best = 1e12;
  for (const cand of list) {
    const d = (cand.x - loc.x) ** 2 + (cand.z - loc.z) ** 2;
    if (d < best) {
      best = d;
      v = cand;
    }
  }
  if (!v) {
    player.sendMessage("§7No grove nearby to raise a house.§r");
    return false;
  }
  if (isInsideTownWalls(v, loc.x, loc.z)) {
    player.sendMessage("§7Mark a pad §eoutside§7 the walls.§r");
    return false;
  }
  const pad = {
    vk: vkeyOf(v),
    x: Math.floor(loc.x),
    y: snapColumnY(player.dimension, loc.x, loc.z, v.y),
    z: Math.floor(loc.z),
    style: 15 + Math.floor(Math.random() * (STYLE_COUNT - 15)),
    done: false,
  };
  try {
    const raw = world.getDynamicProperty(BUILD_PAD_PROP);
    const all = typeof raw === "string" && raw.length > 2 ? JSON.parse(raw) : [];
    const arr = Array.isArray(all) ? all : [];
    arr.push(pad);
    world.setDynamicProperty(BUILD_PAD_PROP, JSON.stringify(arr.slice(-24)));
  } catch (_) {
    /* ignore */
  }
  const dim = player.dimension;
  fill(dim, pad.x - 1, pad.y, pad.z - 1, pad.x + 1, pad.y, pad.z + 1, "mossy_cobblestone");
  set(dim, pad.x, pad.y + 1, pad.z, "oak_fence");
  placeStandingSign(dim, pad.x, pad.y + 2, pad.z, "BUILD HERE\nBuilders:\nraise a house");
  player.sendMessage("§aBuild pad marked.§r §7Builders will raise a grove house here.§r");
  return true;
}

export function completeBuildPad(pad) {
  try {
    const raw = world.getDynamicProperty(BUILD_PAD_PROP);
    const all = typeof raw === "string" && raw.length > 2 ? JSON.parse(raw) : [];
    const arr = Array.isArray(all) ? all : [];
    for (const p of arr) {
      if (p && p.x === pad.x && p.z === pad.z && p.vk === pad.vk) p.done = true;
    }
    const kept = arr.filter((p) => p && !p.done).slice(-24);
    world.setDynamicProperty(BUILD_PAD_PROP, JSON.stringify(kept));
  } catch (_) {
    /* ignore */
  }
}

export function forestFellCount(v) {
  try {
    const day = Math.floor(world.getAbsoluteTime() / 24000);
    const raw = world.getDynamicProperty(FOREST_DAY_PROP);
    const all = typeof raw === "string" && raw.length > 2 ? JSON.parse(raw) : {};
    const rec = all[vkeyOf(v)];
    if (!rec || rec.day !== day) return 0;
    return rec.n || 0;
  } catch (_) {
    return 0;
  }
}

export function bumpForestFell(v) {
  try {
    const day = Math.floor(world.getAbsoluteTime() / 24000);
    const raw = world.getDynamicProperty(FOREST_DAY_PROP);
    const all = typeof raw === "string" && raw.length > 2 ? JSON.parse(raw) : {};
    const rec = all[vkeyOf(v)] && all[vkeyOf(v)].day === day ? all[vkeyOf(v)] : { day, n: 0 };
    rec.n = (rec.n || 0) + 1;
    rec.day = day;
    const pruned = {};
    for (const [k, val] of Object.entries(all)) {
      if (val && val.day === day) pruned[k] = val;
    }
    pruned[vkeyOf(v)] = rec;
    writeTrimmedJson(FOREST_DAY_PROP, pruned);
    return rec.n;
  } catch (_) {
    return 1;
  }
}

export { GROVE_BLUEPRINT_ID };
