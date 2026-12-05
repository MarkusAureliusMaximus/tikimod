/**
 * Miner industry v1.9 — deep shafts toward y≈-54, y=0 smelting hall (5×5×30),
 * 3×3 deep galleries, multi-miner tasks (shaft / tunnel / smelt / haul).
 *
 * Pace: DIG_EVERY job-calls per block (slow). Never dig into bedrock (y≤-60).
 * Absolute Y used so mines work from any surface height.
 */
import { world } from "@minecraft/server";

/** last shuttle move per village key */
const lastCartMove = new Map();

export const LEVEL_SPACING = 15;
export const BRANCH_MAX = 14;
export const SIDE_LEN = 5;
export const SIDE_EVERY = 4;
/** Job pulse is already ~10s; DIG_MS is the real rate limit. */
export const DIG_EVERY = 1;
/** Min ms between world digs per village (shared — 10 miners ≠ 10× speed) */
export const DIG_MS = 3000;
/** Stay above bedrock (-64); leave buffer */
export const MIN_MINE_Y = -54;
/** World Y of industrial floor + furnace hall */
export const HALL_FLOOR_Y = 0;
export const HALL_LEN = 30;
export const HALL_W = 5;
export const HALL_H = 5;

export const DIRS = Object.freeze([
  { name: "w", dx: -1, dz: 0 },
  { name: "e", dx: 1, dz: 0 },
  { name: "n", dx: 0, dz: -1 },
  { name: "s", dx: 0, dz: 1 },
]);

const MINE_PROP = "tikimod:mine_state";
/** In-session cache so we do not JSON.parse the world property every pulse. */
let mineAllCache = null;
let mineAllRaw = null;

/**
 * @typedef {{
 *   levels: number,
 *   level: number,
 *   dir: number,
 *   branch: number,
 *   shaft: number,
 *   rails: number,
 *   carts: number,
 *   phase: string,
 *   pace: number,
 *   side: number,
 *   sideDir: number,
 *   hallBuilt: number,
 *   hallStep: number,
 *   ingots: number,
 *   lastDigMs: number,
 *   lastLoot?: [string, number]
 * }} MineState
 */

function defaultState() {
  return {
    levels: 1,
    level: 0,
    dir: 0,
    branch: 0,
    shaft: 0,
    rails: 0,
    carts: 0,
    phase: "shaft",
    pace: 0,
    side: 0,
    sideDir: 1,
    hallBuilt: 0,
    hallStep: 0,
    ingots: 0,
    lastDigMs: 0,
  };
}

export function getMineState(key) {
  try {
    const raw = world.getDynamicProperty(MINE_PROP);
    let all = {};
    if (mineAllCache && raw === mineAllRaw) {
      all = mineAllCache;
    } else if (typeof raw === "string" && raw.length > 2) {
      try {
        all = JSON.parse(raw);
      } catch (_) {
        all = {};
      }
      mineAllCache = all;
      mineAllRaw = raw;
    } else {
      mineAllCache = all;
      mineAllRaw = raw;
    }
    if (!all[key]) all[key] = defaultState();
    const st = all[key];
    if (st.pace == null) st.pace = 0;
    if (st.side == null) st.side = 0;
    if (st.sideDir == null) st.sideDir = 1;
    if (st.hallBuilt == null) st.hallBuilt = 0;
    if (st.hallStep == null) st.hallStep = 0;
    if (st.ingots == null) st.ingots = 0;
    if (st.lastDigMs == null) st.lastDigMs = 0;
    // Migrate: old short-shaft stuck above deep work
    if (
      st.phase === "branch" &&
      (st.level || 0) === 0 &&
      (st.shaft || 0) < 5 &&
      !st.hallBuilt
    ) {
      st.phase = "shaft";
      st.branch = 0;
      st.dir = 0;
    }
    // Old "complete" mines: reopen deep if never reached deep Y
    if (st.phase === "haul" || st.phase === "rail") {
      /* keep — may re-enter dig via haul loop */
    }
    return st;
  } catch (_) {
    return defaultState();
  }
}

export function saveMineState(key, st) {
  try {
    let all = mineAllCache && typeof mineAllCache === "object" ? mineAllCache : {};
    if (!mineAllCache) {
      const raw = world.getDynamicProperty(MINE_PROP);
      if (typeof raw === "string" && raw.length > 2) {
        try {
          all = JSON.parse(raw);
        } catch (_) {
          all = {};
        }
      }
    }
    all[key] = {
      levels: st.levels || 1,
      level: st.level || 0,
      dir: st.dir || 0,
      branch: st.branch || 0,
      shaft: st.shaft || 0,
      rails: st.rails || 0,
      carts: st.carts || 0,
      phase: st.phase || "shaft",
      pace: st.pace || 0,
      side: st.side || 0,
      sideDir: st.sideDir == null ? 1 : st.sideDir,
      hallBuilt: st.hallBuilt || 0,
      hallStep: st.hallStep || 0,
      ingots: st.ingots || 0,
      lastDigMs: st.lastDigMs || 0,
      dropReady: st.dropReady || 0,
    };
    let encoded = JSON.stringify(all);
    if (encoded.length > 30000) {
      const keys = Object.keys(all);
      const trimmed = {};
      for (const k of keys.slice(-16)) trimmed[k] = all[k];
      all = trimmed;
      encoded = JSON.stringify(all);
    }
    mineAllCache = all;
    mineAllRaw = encoded;
    world.setDynamicProperty(MINE_PROP, encoded);
  } catch (_) {
    /* optional */
  }
}

function cmd(dim, c) {
  try {
    dim.runCommand(c);
    return true;
  } catch (_) {
    return false;
  }
}

function set(dim, x, y, z, block) {
  const yi = Math.floor(y);
  // Never touch bedrock layer
  if (yi <= -60) return false;
  let id = block;
  if (id.startsWith("minecraft:")) id = id.slice("minecraft:".length);
  return cmd(
    dim,
    `setblock ${Math.floor(x)} ${yi} ${Math.floor(z)} ${id}`
  );
}

function getId(dim, x, y, z) {
  try {
    const b = dim.getBlock({
      x: Math.floor(x),
      y: Math.floor(y),
      z: Math.floor(z),
    });
    return (b && b.typeId) || "minecraft:air";
  } catch (_) {
    return "minecraft:air";
  }
}

/** M1: credit only if dug typeId contains `_ore`. pickLoot / cobble is not ore. */
function creditOreIfDug(dim, x, y, z, sup) {
  const id = getId(dim, x, y, z);
  if (id && id.includes("_ore")) {
    sup.ore = (sup.ore || 0) + 1;
    return true;
  }
  return false;
}

/**
 * Dig one Y of the 2×2 shaft. Ladder on (sx,y,sz).
 * West wall at (sx-1,*) is the ladder backing (mx+1). Chest is sx-2 — never written here.
 * @param {number} [surfaceY] mouth surface Y (sy); unused, kept for call-site compatibility
 */
function placeShaftLevel(dim, sx, y, sz, surfaceY) {
  if (y <= -60) return;
  // 2×2 ladder shaft (compact climb) — allowlist dig cells only
  set(dim, sx, y, sz, "air");
  set(dim, sx + 1, y, sz, "air");
  set(dim, sx, y, sz - 1, "air");
  set(dim, sx + 1, y, sz - 1, "air");
  // West wall is the ladder backing (sx-1 = mx+1). Chest is sx-2 — never touch it.
  set(dim, sx - 1, y, sz, "cobblestone");
  set(dim, sx - 1, y, sz - 1, "cobblestone");
  cmd(
    dim,
    `setblock ${Math.floor(sx)} ${Math.floor(y)} ${Math.floor(sz)} ladder ["facing_direction"=5]`
  );
  set(dim, sx + 1, y, sz, "air");
}

/**
 * Walkable landing east of the shaft — miners stand here, not in the drop.
 * 3×3 pad, 2-high air, torch + chest off the walk line.
 */
function placeShaftLanding(dim, sx, y, sz) {
  if (y <= -60) return;
  for (let dx = 2; dx <= 4; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      set(dim, sx + dx, y - 1, sz + dz, "cobblestone");
      set(dim, sx + dx, y, sz + dz, "air");
      set(dim, sx + dx, y + 1, sz + dz, "air");
    }
  }
  set(dim, sx + 2, y, sz, "dirt_path");
  set(dim, sx + 3, y, sz, "dirt_path");
  set(dim, sx + 4, y, sz - 1, "torch");
  set(dim, sx + 4, y, sz + 1, "barrel");
  // timber posts at pad corners — not in the walk cells
  set(dim, sx + 2, y, sz - 1, "jungle_fence");
  set(dim, sx + 2, y + 1, sz - 1, "jungle_fence");
}

function perp(d) {
  return { dx: d.dz, dz: -d.dx };
}

/** 2×2 gallery (shallow levels above y=0). */
function tunnelMain2x2(dim, x, y, z, d, support, woodOk) {
  const p = perp(d);
  const cells = [
    [x, z],
    [x + p.dx, z + p.dz],
  ];
  for (const [cx, cz] of cells) {
    set(dim, cx, y, cz, "air");
    set(dim, cx, y + 1, cz, "air");
    set(dim, cx, y - 1, cz, "cobblestone");
  }
  if (support && woodOk) {
    const ox = x - p.dx;
    const oz = z - p.dz;
    const ox2 = x + p.dx * 2;
    const oz2 = z + p.dz * 2;
    set(dim, ox, y, oz, "jungle_fence");
    set(dim, ox, y + 1, oz, "jungle_fence");
    set(dim, ox2, y, oz2, "jungle_fence");
    set(dim, ox2, y + 1, oz2, "jungle_fence");
    set(dim, x, y + 2, z, "jungle_log");
    set(dim, x + p.dx, y + 2, z + p.dz, "jungle_log");
    set(dim, x, y + 1, z, "torch");
    return true;
  }
  if (support) set(dim, x, y + 1, z, "torch");
  return false;
}

/** Deep 3×3 main gallery (y≤0 industrial levels). */
function tunnelMain3x3(dim, x, y, z, d, support, woodOk) {
  const p = perp(d);
  for (let w = -1; w <= 1; w++) {
    const cx = x + p.dx * w;
    const cz = z + p.dz * w;
    for (let h = 0; h <= 2; h++) {
      set(dim, cx, y + h, cz, "air");
    }
    set(dim, cx, y - 1, cz, "cobblestone");
  }
  if (support && woodOk) {
    set(dim, x - p.dx * 2, y, z - p.dz * 2, "jungle_fence");
    set(dim, x - p.dx * 2, y + 1, z - p.dz * 2, "jungle_fence");
    set(dim, x + p.dx * 2, y, z + p.dz * 2, "jungle_fence");
    set(dim, x + p.dx * 2, y + 1, z + p.dz * 2, "jungle_fence");
    set(dim, x, y + 3, z, "jungle_log");
    set(dim, x, y + 1, z, "torch");
    return true;
  }
  if (support) set(dim, x, y + 1, z, "torch");
  return false;
}

function tunnelSide1x2(dim, x, y, z, support, woodOk, wdx = 0, wdz = 0) {
  // 2-wide × 2-high spur. Width is along the main gallery (wdx/wdz), never hardcoded +X.
  set(dim, x, y, z, "air");
  set(dim, x, y + 1, z, "air");
  const wx = x + (wdx || 0);
  const wz = z + (wdz || 0);
  if (wx !== x || wz !== z) {
    set(dim, wx, y, wz, "air");
    set(dim, wx, y + 1, wz, "air");
    set(dim, wx, y - 1, wz, "cobblestone");
  }
  set(dim, x, y - 1, z, "cobblestone");
  if (support && woodOk) {
    set(dim, x, y + 2, z, "jungle_log");
    set(dim, x, y + 1, z, "torch");
    return true;
  }
  if (support) set(dim, x, y + 1, z, "torch");
  return false;
}

/**
 * One slice of the 5×5×30 smelting hall (extends +X from shaft).
 * Furnace row + chests + aisle for haulers.
 */
/** Credit every cell placeHallSlice will air (5×5), then the caller digs. */
function creditHallSlice(dim, sx, sz, step, sup) {
  const y = HALL_FLOOR_Y;
  const baseX = sx + 3 + step;
  const midZ = sz;
  const half = Math.floor(HALL_W / 2);
  for (let dz = -half; dz <= half; dz++) {
    for (let dy = 0; dy < HALL_H; dy++) {
      creditOreIfDug(dim, baseX, y + dy, midZ + dz, sup);
    }
  }
}

function placeHallSlice(dim, sx, sz, step) {
  const y = HALL_FLOOR_Y;
  // Center aisle along +X from shaft east
  const baseX = sx + 3 + step;
  const midZ = sz;
  const half = Math.floor(HALL_W / 2); // 2 → width 5
  for (let dz = -half; dz <= half; dz++) {
    for (let dy = 0; dy < HALL_H; dy++) {
      set(dim, baseX, y + dy, midZ + dz, "air");
    }
    set(dim, baseX, y - 1, midZ + dz, "cobblestone");
    set(dim, baseX, y + HALL_H, midZ + dz, "cobblestone");
  }
  // Side walls
  set(dim, baseX, y, midZ - half - 1, "cobblestone");
  set(dim, baseX, y + 1, midZ - half - 1, "cobblestone");
  set(dim, baseX, y, midZ + half + 1, "cobblestone");
  set(dim, baseX, y + 1, midZ + half + 1, "cobblestone");
  // Furnace bank on south wall every 2 steps
  if (step % 2 === 0) {
    set(dim, baseX, y, midZ - half, "blast_furnace");
    set(dim, baseX, y, midZ - half + 1, "furnace");
    set(dim, baseX, y + 1, midZ - half, "torch");
  } else {
    set(dim, baseX, y, midZ + half, "blast_furnace");
    set(dim, baseX, y, midZ + half - 1, "furnace");
  }
  // Ore/ingot chests on the wall — never in the aisle (blocks hall path)
  if (step % 5 === 0) {
    set(dim, baseX, y, midZ + half, "chest");
    set(dim, baseX, y + 1, midZ + half, "torch");
  }
  // Powered rail down the aisle so the camp cart can ride into the hall
  if (step % 4 === 0) {
    set(dim, baseX, y - 1, midZ, "redstone_block");
    set(dim, baseX, y, midZ, "golden_rail");
  } else {
    set(dim, baseX, y, midZ, "rail");
  }
  // End bulkhead when finished
  if (step === HALL_LEN - 1) {
    for (let dz = -half; dz <= half; dz++) {
      for (let dy = 0; dy < HALL_H; dy++) {
        set(dim, baseX + 1, y + dy, midZ + dz, "cobblestone");
      }
    }
  }
}

function pickLoot(level, deepY) {
  const deep = deepY < 0 || level >= 2;
  const relicRoll = Math.random();
  if (relicRoll < 0.035 + level * 0.015) {
    const relics = [
      ["tikimod:grove_idol", 1],
      ["tikimod:tiki_wood", 1],
      ["tikimod:canopy_fruit", 2],
      ["minecraft:emerald", 1],
      ["minecraft:gold_nugget", 3],
      ["minecraft:diamond", 1],
    ];
    return relics[Math.floor(Math.random() * relics.length)];
  }
  if (deepY < -20) {
    const deepLoot = [
      ["minecraft:deepslate", 2],
      ["minecraft:cobbled_deepslate", 2],
      ["minecraft:raw_iron", 1],
      ["minecraft:raw_gold", 1],
      ["minecraft:raw_copper", 1],
      ["minecraft:coal", 1],
      ["minecraft:redstone", 2],
      ["minecraft:lapis_lazuli", 1],
    ];
    return deepLoot[Math.floor(Math.random() * deepLoot.length)];
  }
  const loot = deep
    ? [
        ["minecraft:cobblestone", 2],
        ["minecraft:deepslate", 1],
        ["minecraft:coal", 1],
        ["minecraft:raw_iron", 1],
        ["minecraft:raw_copper", 1],
      ]
    : [
        ["minecraft:cobblestone", 2],
        ["minecraft:coal", 1],
        ["minecraft:raw_iron", 1],
        ["minecraft:dirt", 2],
      ];
  return loot[Math.floor(Math.random() * loot.length)];
}

/** Smelt raw stock → ingots (virtual + physical chest items via jobs). */
function pickIngot() {
  const table = [
    ["minecraft:iron_ingot", 1],
    ["minecraft:iron_ingot", 1],
    ["minecraft:copper_ingot", 1],
    ["minecraft:gold_ingot", 1],
    ["minecraft:coal", 2],
  ];
  return table[Math.floor(Math.random() * table.length)];
}

/**
 * Single source of truth for shaft mouth (ladder column top).
 * campAnchor chest stays at (mx,my,mz); gap at mx+1; mouth = ladder (mx+2, my, mz).
 * Aligns dig/placeShaftLevel with ensureMineCamp ladder + headframe.
 * @param {{ mx?:number, my?:number, mz?:number, x?:number, y?:number, z?:number }} v
 * @returns {{ sx:number, sy:number, sz:number }}
 */
export function mineShaftMouth(v) {
  const mx = Math.floor(v.mx != null ? v.mx : (v.x != null ? v.x + 10 : 0));
  const my = Math.floor(
    v.my != null ? v.my : v.y != null ? v.y + 1 : 64
  );
  const mz = Math.floor(v.mz != null ? v.mz : (v.z != null ? v.z : 0));
  return { sx: mx + 2, sy: my, sz: mz };
}

/**
 * Dig entrance SOT — ladder mouth, not chest.
 * @deprecated Prefer mineShaftMouth; kept as alias for one release.
 */
export function mineEntrance(v) {
  return mineShaftMouth(v);
}

/**
 * One chest_minecart rides the surface loop; when the y=0 hall exists it
 * drops onto hall rails then returns to the mouth station.
 */
export function tickMinecartShuttle(dim, v) {
  if (v.mx == null || v.mz == null) return;
  const mx = Math.floor(v.mx);
  const my = Math.floor(v.my != null ? v.my : v.y + 1);
  const mz = Math.floor(v.mz);
  const key = `${Math.floor(v.x)},${Math.floor(v.z)}`;
  const now = Date.now();
  if ((lastCartMove.get(key) || 0) + 14000 > now) return;
  lastCartMove.set(key, now);

  let st = null;
  try {
    st = getMineState(key);
  } catch (_) {
    st = null;
  }
  const dropX = mx - 5;
  if (st && st.hallBuilt && !st.dropReady) {
    for (let y = HALL_FLOOR_Y; y < my; y++) {
      set(dim, dropX, y, mz, "air");
    }
    set(dim, dropX, HALL_FLOOR_Y - 1, mz, "redstone_block");
    set(dim, dropX, HALL_FLOOR_Y, mz, "golden_rail");
    const sx = mx + 2;
    for (let x = dropX; x <= sx + 4; x++) {
      if (x === dropX) continue;
      set(dim, x, HALL_FLOOR_Y - 1, mz, x % 4 === 0 ? "redstone_block" : "cobblestone");
      set(dim, x, HALL_FLOOR_Y, mz, x % 4 === 0 ? "golden_rail" : "rail");
    }
    st.dropReady = 1;
    try {
      saveMineState(key, st);
    } catch (_) {
      /* ignore */
    }
  }

  let carts = [];
  try {
    carts = dim.getEntities({
      type: "minecraft:chest_minecart",
      location: { x: mx - 2.5, y: my + 0.3, z: mz + 0.5 },
      maxDistance: 56,
    });
  } catch (_) {
    return;
  }
  const cart = (carts || []).find((c) => c && c.isValid);
  if (!cart) return;
  const loc = cart.location;
  try {
    if (st && st.hallBuilt && loc.y > my - 4) {
      cart.teleport(
        { x: dropX + 0.5, y: HALL_FLOOR_Y + 0.35, z: mz + 0.5 },
        { dimension: dim }
      );
      try {
        cart.applyImpulse({ x: 0.28, y: 0, z: 0 });
      } catch (_) {
        /* ignore */
      }
    } else if (st && st.hallBuilt && loc.y < my - 6) {
      cart.teleport(
        { x: mx - 2.5, y: my + 0.35, z: mz + 0.5 },
        { dimension: dim }
      );
      try {
        cart.applyImpulse({ x: -0.12, y: 0, z: 0.14 });
      } catch (_) {
        /* ignore */
      }
    } else {
      cart.applyImpulse({ x: -0.1, y: 0, z: 0.1 });
    }
  } catch (_) {
    /* ignore */
  }
}

/** Total shaft depth from surface mouth to MIN_MINE_Y. */
export function targetShaftDepth(sy) {
  const depth = Math.floor(sy) - MIN_MINE_Y;
  return Math.max(LEVEL_SPACING, Math.min(200, depth));
}

/**
 * Gallery floor Y for current industrial level.
 * Level 0 = HALL_FLOOR_Y (0). Deeper levels go below.
 */
function galleryY(st) {
  if (!st.hallBuilt) {
    // Pre-hall shallow galleries (if any) just below mouth landings
    return null;
  }
  // level 0 at y=0, level 1 at -15, level 2 at -30, etc.
  return HALL_FLOOR_Y - st.level * LEVEL_SPACING;
}

/**
 * One mining pulse.
 * @param {string} [task] shaft|tunnel|smelt|haul|assist
 */
export function advanceMine(
  dim,
  v,
  miner,
  sup,
  setAct,
  ACT_MINE,
  ACT_WORK,
  ACT_CARRY,
  task = "assist"
) {
  const key = `${Math.floor(v.x)},${Math.floor(v.z)}`;
  const st = getMineState(key);
  st.lastLoot = undefined;

  const done = (line, target, snap, dug, extra) => ({
    line,
    lastLoot: st.lastLoot,
    target,
    snap: !!snap,
    dug: !!dug,
    task: extra && extra.task ? extra.task : task,
    surfaceDeliver: extra && extra.surfaceDeliver ? extra.surfaceDeliver : null,
  });

  const { sx, sy, sz } = mineEntrance(v);
  const maxShaft = targetShaftDepth(sy);
  const gy = galleryY(st);
  const levelY = gy != null ? gy : sy - (st.level + 1) * LEVEL_SPACING;

  // --- Specialized tasks when hall exists ---
  if (task === "smelt" && st.hallBuilt) {
    return runSmeltTask(dim, v, miner, sup, st, key, sx, sy, sz, setAct, ACT_MINE, ACT_WORK, ACT_CARRY, done);
  }
  if (task === "haul" && st.hallBuilt) {
    return runHaulTask(dim, v, miner, sup, st, key, sx, sy, sz, setAct, ACT_MINE, ACT_WORK, ACT_CARRY, done);
  }

  // --- Shared dig rate: wall-clock so many miners don't dig N× faster ---
  // Decree "dig" shortens cooldown slightly (spirit fire).
  let digMs = DIG_MS;
  try {
    // Lazy import avoid cycle — decree stored on world, read via dynamic prop
    const raw = world.getDynamicProperty("tikimod:active_decree");
    if (typeof raw === "string") {
      const all = JSON.parse(raw);
      const d = all[key];
      if (d && d.kind === "dig" && d.until > Date.now()) digMs = Math.floor(DIG_MS * 0.65);
    }
  } catch (_) {
    /* ignore */
  }
  const now = Date.now();
  st.pace = (st.pace || 0) + 1;
  const timeOk = now - (st.lastDigMs || 0) >= digMs;
  const pulseOk = st.pace % DIG_EVERY === 0;
  let shouldDig = timeOk && pulseOk;

  const needSupport =
    (st.phase === "branch" || st.phase === "side") &&
    ((st.phase === "branch" && st.branch > 0 && (st.branch + 1) % 3 === 0) ||
      (st.phase === "side" && st.side > 0 && st.side % 2 === 0));
  if (needSupport && shouldDig && (sup.wood || 0) <= 0) {
    setAct(miner, ACT_WORK);
    saveMineState(key, st);
    return done(
      "§7Miner waits for timber supports from the gatherers…§r",
      { x: sx + 0.5, y: sy, z: sz + 0.5 },
      false,
      false
    );
  }
  if (shouldDig) st.lastDigMs = now;

  let idleTarget = { x: sx + 0.5, y: levelY, z: sz + 0.5 };
  if (st.phase === "shaft") {
    idleTarget = {
      x: sx + 0.5,
      y: sy - Math.max(1, st.shaft || 1),
      z: sz + 0.5,
    };
  } else if (st.phase === "hall") {
    idleTarget = {
      x: sx + 3 + (st.hallStep || 0) + 0.5,
      y: HALL_FLOOR_Y + 1,
      z: sz + 0.5,
    };
  } else if (st.phase === "branch") {
    const d = DIRS[st.dir % 4];
    const b = Math.max(1, st.branch || 1);
    idleTarget = {
      x: sx + d.dx * b + 0.5,
      y: levelY,
      z: sz + d.dz * b + 0.5,
    };
  } else if (st.phase === "side") {
    const d = DIRS[st.dir % 4];
    const p = perp(d);
    const sdir = st.sideDir || 1;
    const b = Math.max(1, st.branch || 1);
    const s = Math.max(1, st.side || 1);
    idleTarget = {
      x: sx + d.dx * b + p.dx * sdir * s + 0.5,
      y: levelY,
      z: sz + d.dz * b + p.dz * sdir * s + 0.5,
    };
  }

  // Smelt/haul miners idle-pose at hall while diggers dig
  if ((task === "smelt" || task === "haul") && !st.hallBuilt) {
    setAct(miner, ACT_WORK);
    saveMineState(key, st);
    return done(null, { x: sx + 0.5, y: sy, z: sz + 0.5 }, false, false);
  }

  if (!shouldDig) {
    setAct(miner, ACT_MINE);
    saveMineState(key, st);
    return done(null, idleTarget, false, false);
  }

  // ========== HALL BUILD (y=0 industrial floor) ==========
  if (st.phase === "hall") {
    setAct(miner, ACT_MINE);
    const step = st.hallStep || 0;
    if (step < HALL_LEN) {
      // M1: credit every cell the slice will air, then dig
      creditHallSlice(dim, sx, sz, step, sup);
      if (step === 0) {
        for (let i = 0; i < 3; i++) {
          for (let dy = 0; dy <= 2; dy++) {
            creditOreIfDug(dim, sx + 1 + i, HALL_FLOOR_Y + dy, sz, sup);
          }
        }
      }
      placeHallSlice(dim, sx, sz, step);
      st.hallStep = step + 1;
      // Connect shaft to hall entrance
      if (step === 0) {
        for (let i = 0; i < 3; i++) {
          set(dim, sx + 1 + i, HALL_FLOOR_Y, sz, "air");
          set(dim, sx + 1 + i, HALL_FLOOR_Y + 1, sz, "air");
          set(dim, sx + 1 + i, HALL_FLOOR_Y + 2, sz, "air");
        }
        // Ladder landing platform at y=0
        for (let dx = -1; dx <= 2; dx++) {
          for (let dz = -1; dz <= 1; dz++) {
            creditOreIfDug(dim, sx + dx, HALL_FLOOR_Y, sz + dz, sup);
            creditOreIfDug(dim, sx + dx, HALL_FLOOR_Y + 1, sz + dz, sup);
            set(dim, sx + dx, HALL_FLOOR_Y - 1, sz + dz, "cobblestone");
            set(dim, sx + dx, HALL_FLOOR_Y, sz + dz, "air");
            set(dim, sx + dx, HALL_FLOOR_Y + 1, sz + dz, "air");
          }
        }
      }
      st.lastLoot = ["minecraft:cobblestone", 2];
      saveMineState(key, st);
      return done(
        step % 5 === 0
          ? `§6Smelting hall grows… ${step + 1}/${HALL_LEN} (y=0 furnace wing)§r`
          : null,
        {
          x: sx + 3 + step + 0.5,
          y: HALL_FLOOR_Y + 1,
          z: sz + 0.5,
        },
        step % 6 === 0,
        true
      );
    }
    st.hallBuilt = 1;
    // First industrial level at y=0: open 3×3 galleries, then shaft digs deeper
    st.phase = "branch";
    st.level = 0;
    st.levels = 1;
    st.branch = 0;
    st.dir = 0;
    st.side = 0;
    saveMineState(key, st);
    return done(
      "§6§lSmelting hall complete!§r §e5×5×30 furnace wing at y=0 — next: 3×3 galleries, then deep shaft.§r",
      { x: sx + 10, y: HALL_FLOOR_Y + 1, z: sz + 0.5 },
      true,
      false
    );
  }

  // ========== SHAFT (surface → deep, pause at y=0 for hall) ==========
  if (st.phase === "shaft") {
    setAct(miner, ACT_MINE);
    if (st.shaft < maxShaft) {
      st.shaft += 1;
      const y = sy - st.shaft;

      // Cross or hit y=0 → build hall before going deeper (exact or skip-safe)
      if (!st.hallBuilt && y <= HALL_FLOOR_Y) {
        creditOreIfDug(dim, sx, Math.max(y, HALL_FLOOR_Y), sz, sup);
        placeShaftLevel(dim, sx, Math.max(y, HALL_FLOOR_Y), sz, sy);
        // Ensure ladder through y=0
        placeShaftLevel(dim, sx, HALL_FLOOR_Y, sz, sy);
        st.phase = "hall";
        st.hallStep = 0;
        // Align shaft counter to y=0 so resume continues deeper correctly
        st.shaft = Math.max(st.shaft, sy - HALL_FLOOR_Y);
        st.lastLoot = pickLoot(0, HALL_FLOOR_Y);
        saveMineState(key, st);
        return done(
          "§6Shaft reaches y=0 — miners open a great smelting hall!§r",
          { x: sx + 0.5, y: HALL_FLOOR_Y, z: sz + 0.5 },
          true,
          true
        );
      }

      // After hall: if we reached a new industrial landing, open galleries there
      if (st.hallBuilt && y < HALL_FLOOR_Y) {
        const wantLevel = Math.floor((HALL_FLOOR_Y - y) / LEVEL_SPACING);
        const landingY = HALL_FLOOR_Y - wantLevel * LEVEL_SPACING;
        if (
          y === landingY &&
          wantLevel > (st.level || 0) &&
          y >= MIN_MINE_Y
        ) {
          creditOreIfDug(dim, sx, y, sz, sup);
          placeShaftLevel(dim, sx, y, sz, sy);
          st.level = wantLevel;
          st.levels = wantLevel + 1;
          st.phase = "branch";
          st.branch = 0;
          st.dir = 0;
          st.side = 0;
          st.lastLoot = pickLoot(st.level, y);
          saveMineState(key, st);
          return done(
            `§7Shaft landing at y=${y} — opening 3×3 galleries (level ${wantLevel})…§r`,
            { x: sx + 0.5, y: y, z: sz + 0.5 },
            true,
            true
          );
        }
      }

      if (y > -60) {
        creditOreIfDug(dim, sx, y, sz, sup);
        placeShaftLevel(dim, sx, y, sz, sy);
        if (st.shaft % LEVEL_SPACING === 0 && y < HALL_FLOOR_Y - 2) {
          // Landings only below the y=0 hall so the +X pad never eats the furnace wing
          placeShaftLanding(dim, sx, y, sz);
          if (sup.wood > 0) sup.wood -= 1;
        }
        cmd(
          dim,
          `setblock ${Math.floor(sx)} ${Math.floor(y)} ${Math.floor(sz)} ladder ["facing_direction"=5]`
        );
        st.lastLoot = pickLoot(Math.floor(st.shaft / LEVEL_SPACING), y);
      }

      saveMineState(key, st);
      return done(
        st.shaft % LEVEL_SPACING === 0
          ? `§7Shaft landing at y=${y} (depth ${st.shaft}/${maxShaft})…§r`
          : null,
        { x: sx + 0.5, y: y, z: sz + 0.5 },
        st.shaft % 6 === 0,
        true
      );
    }

    // Shaft complete to deep — galleries or smelt cycle
    if (!st.hallBuilt) {
      st.phase = "hall";
      st.hallStep = 0;
      saveMineState(key, st);
      return done(
        "§6Shaft ready — building smelting hall at y=0…§r",
        { x: sx + 0.5, y: HALL_FLOOR_Y + 1, z: sz + 0.5 },
        true,
        false
      );
    }
    // Deep shaft done: ensure galleries on deepest level then production
    st.phase = "branch";
    st.branch = 0;
    st.dir = 0;
    st.side = 0;
    const deepLevels = Math.max(
      1,
      Math.floor((HALL_FLOOR_Y - MIN_MINE_Y) / LEVEL_SPACING)
    );
    st.level = Math.min(st.level || 0, deepLevels - 1);
    st.levels = deepLevels;
    saveMineState(key, st);
    return done(
      `§7Main shaft complete to y≈${MIN_MINE_Y} — finishing deep 3×3 galleries.§r`,
      { x: sx + 0.5, y: galleryY(st) || MIN_MINE_Y, z: sz + 0.5 },
      true,
      false
    );
  }

  // ========== SIDE SPURS ==========
  if (st.phase === "side") {
    setAct(miner, ACT_MINE);
    const d = DIRS[st.dir % 4];
    const p = perp(d);
    const sdir = st.sideDir || 1;
    st.side = (st.side || 0) + 1;
    const b = Math.max(1, st.branch || 1);
    const x = sx + d.dx * b + p.dx * sdir * st.side;
    const y = levelY;
    const z = sz + d.dz * b + p.dz * sdir * st.side;
    creditOreIfDug(dim, x, y, z, sup);
    const used = tunnelSide1x2(
      dim,
      x,
      y,
      z,
      st.side % 2 === 0,
      sup.wood > 0,
      d.dx,
      d.dz
    );
    if (used) sup.wood -= 1;
    st.lastLoot = pickLoot(st.level, y);
    if (st.side >= SIDE_LEN) {
      st.side = 0;
      st.phase = "branch";
    }
    saveMineState(key, st);
    return done(
      st.side === 0 ? "§7Side spur cut — back to the main gallery.§r" : null,
      { x: x + 0.5, y: y, z: z + 0.5 },
      false,
      true
    );
  }

  // ========== BRANCH: 3×3 deep or 2×2 shallow ==========
  if (st.phase === "branch") {
    setAct(miner, ACT_MINE);
    const d = DIRS[st.dir % 4];
    st.branch += 1;
    const x = sx + d.dx * st.branch;
    const y = levelY;
    const z = sz + d.dz * st.branch;
    creditOreIfDug(dim, x, y, z, sup);
    const deep = st.hallBuilt && y <= HALL_FLOOR_Y;
    const usedWood = deep
      ? tunnelMain3x3(
          dim,
          x,
          y,
          z,
          d,
          st.branch % 3 === 0,
          sup.wood > 0
        )
      : tunnelMain2x2(
          dim,
          x,
          y,
          z,
          d,
          st.branch % 3 === 0,
          sup.wood > 0
        );
    if (usedWood) sup.wood -= 1;

    st.lastLoot = pickLoot(st.level, y);

    let line = null;

    if (st.branch < BRANCH_MAX && st.branch % SIDE_EVERY === 0) {
      st.phase = "side";
      st.side = 0;
      st.sideDir = st.branch % (SIDE_EVERY * 2) === 0 ? 1 : -1;
      saveMineState(key, st);
      return done(
        deep
          ? "§7Miners cut a side spur off the 3×3 gallery…§r"
          : "§7Miners cut a narrow side tunnel…§r",
        { x: x + 0.5, y: y, z: z + 0.5 },
        false,
        true
      );
    }

    if (st.branch >= BRANCH_MAX) {
      st.branch = 0;
      st.dir += 1;
      // Level 0 at y=0: hall occupies +X — skip east galleries
      if (st.hallBuilt && (st.level || 0) === 0 && y === HALL_FLOOR_Y && st.dir === 1) {
        st.dir = 2;
      }
      if (st.dir >= 4) {
        st.dir = 0;
        // Next deeper industrial level — resume shaft so ladders reach it
        const nextY = HALL_FLOOR_Y - (st.level + 1) * LEVEL_SPACING;
        if (nextY >= MIN_MINE_Y && st.hallBuilt) {
          // Dig shaft down to nextY (st.shaft advances until sy - shaft <= nextY)
          st.phase = "shaft";
          st.branch = 0;
          // Ensure shaft counter can still grow
          const needShaft = sy - nextY;
          if (st.shaft >= needShaft) {
            // Already deep enough — open galleries immediately
            st.level += 1;
            st.levels = st.level + 1;
            st.phase = "branch";
          }
          // else: shaft phase continues; landing handler sets level + branch
          saveMineState(key, st);
          return done(
            st.phase === "branch"
              ? `§7Miners open a new 3×3 level at y=${nextY}…§r`
              : `§7Digging shaft deeper toward y=${nextY} for the next gallery…§r`,
            { x: sx + 0.5, y: nextY, z: sz + 0.5 },
            true,
            true
          );
        }
        // All deep levels done — smelt/haul cycle
        st.phase = "smelt_cycle";
        line =
          "§6Deep galleries complete — furnace crews and haulers keep the lift full.§r";
      }
    }
    saveMineState(key, st);
    if (!line && st.branch % 4 === 0) {
      line = deep
        ? `§7Main 3×3 gallery ${d.name.toUpperCase()} (y=${y})…§r`
        : `§7Main 2×2 gallery ${d.name.toUpperCase()}…§r`;
    }
    return done(line, { x: x + 0.5, y: y, z: z + 0.5 }, false, true);
  }

  // ========== SMELT CYCLE (post-dig production) ==========
  if (st.phase === "smelt_cycle" || st.phase === "haul" || st.phase === "rail") {
    // Rotate: dig a bit more OR smelt/haul
    if (task === "smelt" || (task === "assist" && (sup.ore || 0) > 2)) {
      return runSmeltTask(
        dim,
        v,
        miner,
        sup,
        st,
        key,
        sx,
        sy,
        sz,
        setAct,
        ACT_MINE,
        ACT_WORK,
        ACT_CARRY,
        done
      );
    }
    if (task === "haul" || (st.ingots || 0) > 0) {
      return runHaulTask(
        dim,
        v,
        miner,
        sup,
        st,
        key,
        sx,
        sy,
        sz,
        setAct,
        ACT_MINE,
        ACT_WORK,
        ACT_CARRY,
        done
      );
    }
    // Random expand a gallery spur
    if (Math.random() < 0.35) {
      st.phase = "branch";
      st.branch = Math.min(st.branch || 0, BRANCH_MAX - 3);
      st.dir = Math.floor(Math.random() * 4);
      saveMineState(key, st);
      return done(
        "§7Miners expand a deep wing…§r",
        { x: sx + 0.5, y: levelY, z: sz + 0.5 },
        false,
        false
      );
    }
    return runSmeltTask(
      dim,
      v,
      miner,
      sup,
      st,
      key,
      sx,
      sy,
      sz,
      setAct,
      ACT_MINE,
      ACT_WORK,
      ACT_CARRY,
      done
    );
  }

  saveMineState(key, st);
  return done(null, null, false, false);
}

function runSmeltTask(
  dim,
  v,
  miner,
  sup,
  st,
  key,
  sx,
  sy,
  sz,
  setAct,
  ACT_MINE,
  ACT_WORK,
  ACT_CARRY,
  done
) {
  setAct(miner, ACT_WORK);
  const hallX = sx + 8;
  const hallZ = sz;
  // Need raw ore stock
  if ((sup.ore || 0) < 1) {
    setAct(miner, ACT_WORK);
    saveMineState(key, st);
    return done(
      null,
      { x: hallX + 0.5, y: HALL_FLOOR_Y + 1, z: hallZ + 0.5 },
      false,
      false,
      { task: "smelt" }
    );
  }
  // Consume ore → produce ingots (slow: every call when tasked)
  if ((st.pace || 0) % 2 !== 0) {
    setAct(miner, ACT_MINE);
    saveMineState(key, st);
    return done(
      null,
      { x: hallX + 0.5, y: HALL_FLOOR_Y + 1, z: hallZ + 0.5 },
      false,
      false,
      { task: "smelt" }
    );
  }
  // Decree dig/smelt bonus is applied in jobs via dig; here always smelt 1
  sup.ore -= 1;
  st.ingots = (st.ingots || 0) + 1;
  st.lastLoot = pickIngot();
  // Also bump store ore proxy as refined
  sup.storeOre = (sup.storeOre || 0) + 1;
  // Visible smelt FX at hall furnaces
  try {
    dim.spawnParticle("minecraft:basic_flame_particle", {
      x: hallX + 0.5,
      y: HALL_FLOOR_Y + 1.2,
      z: hallZ + 0.5,
    });
    dim.spawnParticle("minecraft:basic_flame_particle", {
      x: hallX + 2.5,
      y: HALL_FLOOR_Y + 1.1,
      z: hallZ - 1.5,
    });
  } catch (_) {
    /* optional */
  }
  try {
    dim.playSound("fire.ignite", {
      x: hallX,
      y: HALL_FLOOR_Y + 1,
      z: hallZ,
    }, { volume: 0.4, pitch: 0.9 });
  } catch (_) {
    /* ignore */
  }
  saveMineState(key, st);
  return done(
    Math.random() < 0.12
      ? "§eFurnace crew smelts ore into ingots at y=0…§r"
      : null,
    { x: hallX + 0.5, y: HALL_FLOOR_Y + 1, z: hallZ + 0.5 },
    false,
    true,
    { task: "smelt" }
  );
}

function runHaulTask(
  dim,
  v,
  miner,
  sup,
  st,
  key,
  sx,
  sy,
  sz,
  setAct,
  ACT_MINE,
  ACT_WORK,
  ACT_CARRY,
  done
) {
  setAct(miner, ACT_CARRY);
  if ((st.ingots || 0) < 1) {
    // Nothing to haul — help smelt if ore available
    if ((sup.ore || 0) > 0) {
      return runSmeltTask(
        dim,
        v,
        miner,
        sup,
        st,
        key,
        sx,
        sy,
        sz,
        setAct,
        ACT_MINE,
        ACT_WORK,
        ACT_CARRY,
        done
      );
    }
    saveMineState(key, st);
    return done(
      null,
      { x: sx + 0.5, y: sy, z: sz + 0.5 },
      false,
      false,
      { task: "haul" }
    );
  }
  st.ingots -= 1;
  const ingot = pickIngot();
  st.lastLoot = ingot;
  // Surface deliver handled by jobs putInChest at mine mouth
  saveMineState(key, st);
  return done(
    Math.random() < 0.15
      ? "§aHauler sends ingots up the ladder to the village chest!§r"
      : null,
    { x: sx + 0.5, y: sy, z: sz + 0.5 },
    false,
    true,
    { task: "haul", surfaceDeliver: ingot }
  );
}
