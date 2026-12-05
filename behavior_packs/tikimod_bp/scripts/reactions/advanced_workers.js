/**
 * Advanced workers v2.7 / pack 1.4.9 — DESIGNER clearAccessCell contract.
 *
 * Core: ONE block per pulse (individual mining / gathering / access).
 * Structural mine progress stays in mining.js advanceMine.
 *
 * Markers: clearAccessCell, placeAccessFloor, ensureHeadroom, clearTowardGoal,
 * runMineAccessClear, runAccessCorridor, tryStuckUnblock, runGathererAccessClear,
 * isSoftClearId, isDiggableId, isProtectedWorkerId, advancedMinerPlan,
 * advancedBuilderPlan, advancedGathererPlan, clearPathAccess
 */

export const ADVANCED_WORKERS_VERSION = "1.4.9";
export const FREEZE_LABEL = "v2.7";

/** Pace gates (ms) — design §4 */
export const DIG_CELL_MS = 3000;
export const SOFT_CLEAR_MS = 800;
export const PATH_FLOOR_MS = 1200;
export const STUCK_CLEAR_MS = 35000;

const SOFT_SUB = Object.freeze([
  "leaves",
  "leaf",
  "vine",
  "snow",
  "flower",
  "tall_grass",
  "short_grass",
  "fern",
  "deadbush",
  "dead_bush",
  "seagrass",
  "kelp",
  "bamboo",
  "sugar_cane",
  "cocoa",
  "sweet_berry",
  "glow_lichen",
  "hanging_roots",
  "spore_blossom",
  "moss_carpet",
  "pink_petals",
  "web",
  "cobweb",
  "azalea",
]);

const DIG_SUB = Object.freeze([
  "dirt",
  "gravel",
  "sand",
  "clay",
  "mud",
  "stone",
  "deepslate",
  "cobblestone",
  "andesite",
  "diorite",
  "granite",
  "tuff",
  "netherrack",
  "basalt",
  "blackstone",
  "calcite",
  "dripstone",
  "sandstone",
  "ore",
  "raw_iron",
  "raw_copper",
  "raw_gold",
  "moss_block",
]);

const PROTECTED_SUB = Object.freeze([
  "fence",
  "wall",
  "plank",
  "door",
  "gate",
  "chest",
  "barrel",
  "furnace",
  "blast",
  "smoker",
  "composter",
  "bed",
  "ladder",
  "rail",
  "cart",
  "torch",
  "tikimod:tiki_wood",
  "tikimod:tiki_torch",
  "stone_brick",
  "mossy_cobble",
  "beacon",
  "shulker",
  "spawner",
  "bedrock",
  "command",
  "structure",
  "jigsaw",
  "barrier",
  "light_block",
  "portal",
  "spawn",
]);

/** @type {Map<string, number>} villageKey:kind → step index */
const accessStep = new Map();
/** @type {Map<string, number>} last soft clear ms per entity or village */
const lastSoftMs = new Map();
/** @type {Map<string, number>} last dig cell ms */
const lastDigMs = new Map();
/** @type {Map<string, number>} last path floor ms */
const lastFloorMs = new Map();

export function isProtectedWorkerId(id) {
  if (!id || id === "minecraft:air" || id === "air") return false;
  const s = String(id).toLowerCase();
  if (s.includes("bedrock") || s.includes("barrier")) return true;
  for (const p of PROTECTED_SUB) {
    if (s.includes(p)) return true;
  }
  return false;
}

export function isSoftClearId(id) {
  if (!id || id === "minecraft:air" || id === "air") return false;
  const s = String(id).toLowerCase();
  if (isProtectedWorkerId(id)) return false;
  if (s.includes("grass_block")) return false;
  if (
    s.includes("tall_grass") ||
    s.includes("short_grass") ||
    s.endsWith(":grass") ||
    s.includes("double_plant")
  ) {
    return true;
  }
  for (const soft of SOFT_SUB) {
    if (soft === "azalea" && s.includes("azalea") && !s.includes("log")) return true;
    if (soft !== "azalea" && s.includes(soft)) return true;
  }
  return false;
}

export function isDiggableId(id) {
  if (!id || id === "minecraft:air" || id === "air") return false;
  if (isProtectedWorkerId(id)) return false;
  const s = String(id).toLowerCase();
  if (s.includes("bedrock") || s.includes("water") || s.includes("lava")) return false;
  for (const d of DIG_SUB) {
    if (d === "moss_block") {
      if (s.includes("moss_block") && !s.includes("carpet")) return true;
      continue;
    }
    if (s.includes(d)) return true;
  }
  return false;
}

export function isLogId(id) {
  if (!id) return false;
  const s = String(id).toLowerCase();
  if (s.includes("tikimod:")) return false;
  return (
    (s.includes("_log") || s.includes("_wood") || s.includes("stem")) &&
    !s.includes("stripped_bamboo")
  );
}

/**
 * Classify for offline tests / planning.
 * @returns {"air"|"soft"|"miner_solid"|"protected"|"solid"|"log"}
 */
export function classifyBlockForClear(id) {
  if (!id || id === "minecraft:air" || id === "air") return "air";
  if (isProtectedWorkerId(id)) return "protected";
  if (isSoftClearId(id)) return "soft";
  if (isLogId(id)) return "log";
  if (isDiggableId(id)) return "miner_solid";
  return "solid";
}

/**
 * Path soil ids — used by placeAccessFloor convert only.
 * path_no_cut: approach roles MUST NOT dig these (trail-cut root).
 * Roles: path | miner_path → soft-only clear (see shouldClearForAccess).
 */
export function isPathSoilId(id) {
  if (!id) return false;
  const s = String(id).toLowerCase();
  if (isProtectedWorkerId(id)) return false;
  // grass_block is path soil (convert via placeAccessFloor), not soft plant
  if (s.includes("grass_block") || s.includes("podzol") || s.includes("mycelium")) {
    return true;
  }
  return (
    s.includes("dirt") ||
    s.includes("gravel") ||
    s.includes("sand") ||
    s.includes("mud") ||
    s.includes("clay")
  );
}

export function isPathApproachRole(role) {
  return role === "path" || role === "miner_path";
}

/**
 * path_no_cut contract (soft-only path):
 * path/miner_path/gatherer/farmer/builder/any → soft flora only for clear-to-air.
 * Soil dig REFUSE (use placeAccessFloor to convert, never dig-as-trail).
 * logs: gatherer/builder tree job only.
 * stone/ore: worksite role=miner only (advanceMine partner).
 */
export function shouldClearForAccess(id, role = "any") {
  const kind = classifyBlockForClear(id);
  if (kind === "air" || kind === "protected") return false;
  if (kind === "soft") return true;

  // path_no_cut: approach roles soft only — never soil/stone
  if (isPathApproachRole(role)) {
    return false;
  }

  if (kind === "log" && (role === "gatherer" || role === "builder")) {
    return true;
  }
  // Full diggable (stone/ore/soil structural) only for worksite miner — not path
  if (kind === "miner_solid" && role === "miner") return true;
  // path_no_cut: builder/gatherer/farmer/any — no freefire soil dig for trail
  return false;
}

function readId(dim, x, y, z) {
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

function setBlockCmd(dim, x, y, z, block) {
  if (Math.floor(y) <= -60) return false;
  let id = block;
  if (id.startsWith("minecraft:")) id = id.slice("minecraft:".length);
  if (id === "grass_path") id = "dirt_path";
  try {
    dim.runCommand(
      `setblock ${Math.floor(x)} ${Math.floor(y)} ${Math.floor(z)} ${id}`
    );
    return true;
  } catch (_) {
    return false;
  }
}

/**
 * ONE block clear — design core primitive.
 * @returns {{ok:boolean,kind:'soft'|'dig'|'log'|'none',id:string}}
 */
export function clearAccessCell(dim, x, y, z, role = "any", setBlock = setBlockCmd) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  if (yi <= -60) return { ok: false, kind: "none", id: "bedrock_layer" };
  const id = readId(dim, xi, yi, zi);
  if (!id || id === "minecraft:air" || id === "air") {
    return { ok: false, kind: "none", id: id || "minecraft:air" };
  }
  if (isProtectedWorkerId(id)) return { ok: false, kind: "none", id };

  // Soft always (all roles including path) — path_soft_ok
  if (isSoftClearId(id)) {
    if (setBlock(dim, xi, yi, zi, "air")) {
      return { ok: true, kind: "soft", id };
    }
    return { ok: false, kind: "none", id };
  }

  // path_no_cut: path / miner_path — soft only already handled; refuse soil/stone dig
  if (isPathApproachRole(role)) {
    return { ok: false, kind: "none", id };
  }

  // Worksite miner only — full diggable including stone (advanceMine partner)
  if (role === "miner" && isDiggableId(id)) {
    if (setBlock(dim, xi, yi, zi, "air")) {
      return { ok: true, kind: "dig", id };
    }
    return { ok: false, kind: "none", id };
  }

  // town_fabric_protect: never strip logs on access — capital walls are jungle_log.
  // Tree felling is forestry.fellTreeImmediate only.
  if (isLogId(id)) {
    return { ok: false, kind: "none", id };
  }

  // path_no_cut: builder/farmer/gatherer — no freefire soil dig for trail
  // Surface convert is placeAccessFloor only (not clear-to-air).
  return { ok: false, kind: "none", id };
}

/** Convert surface to dirt_path or place path on solid below. */
export function placeAccessFloor(dim, x, y, z, setBlock = setBlockCmd) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const here = readId(dim, xi, yi, zi);
  if (isProtectedWorkerId(here)) return false;
  const below = readId(dim, xi, yi - 1, zi);
  // Convert walkable soil at this y
  if (
    here.includes("grass") ||
    here.includes("dirt") ||
    here.includes("podzol") ||
    here.includes("mud") ||
    here.includes("path") ||
    here.includes("moss") ||
    here.includes("sand")
  ) {
    return setBlock(dim, xi, yi, zi, "dirt_path");
  }
  // Floor is air: path on solid below means place at yi if below solid
  if (
    (here === "minecraft:air" || here === "air" || isSoftClearId(here)) &&
    below !== "minecraft:air" &&
    !below.includes("water") &&
    !below.includes("lava") &&
    !isProtectedWorkerId(below)
  ) {
    if (isSoftClearId(here)) setBlock(dim, xi, yi, zi, "air");
    // place path on the solid surface (yi-1 is solid → convert yi-1)
    const b = below.toLowerCase();
    if (
      b.includes("grass") ||
      b.includes("dirt") ||
      b.includes("podzol") ||
      b.includes("mud") ||
      b.includes("sand") ||
      b.includes("path")
    ) {
      return setBlock(dim, xi, yi - 1, zi, "dirt_path");
    }
  }
  return false;
}

/** Clear soft at feet + head (max 2 cells; still individual calls). */
export function ensureHeadroom(dim, x, y, z, role = "any", setBlock = setBlockCmd) {
  let n = 0;
  const r0 = clearAccessCell(dim, x, y, z, role, setBlock);
  if (r0.ok) n++;
  const r1 = clearAccessCell(dim, x, y + 1, z, role, setBlock);
  if (r1.ok) n++;
  return n;
}

/**
 * Next integer cell between from→to on XZ (pure math).
 * @returns {{x:number,y:number,z:number}}
 */
export function nextCellToward(from, to) {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const dist = Math.sqrt(dx * dx + dz * dz) || 1;
  const step = Math.min(1.0, dist);
  return {
    x: Math.floor(from.x + (dx / dist) * step),
    y: Math.floor(from.y != null ? from.y : to.y != null ? to.y : 64),
    z: Math.floor(from.z + (dz / dist) * step),
  };
}

/**
 * Clear at most maxCells (default 1) toward goal. Optional footing place.
 * @returns {number} cells cleared
 */
export function clearTowardGoal(
  e,
  dim,
  goal,
  role = "any",
  maxCells = 1,
  setBlock = setBlockCmd
) {
  if (!e || !goal) return 0;
  const loc = e.location || e;
  const cell = nextCellToward(
    { x: loc.x, y: loc.y, z: loc.z },
    { x: goal.x, y: goal.y != null ? goal.y : loc.y, z: goal.z }
  );
  let n = 0;
  // Prefer feet then head — still maxCells total
  for (const dy of [0, 1]) {
    if (n >= maxCells) break;
    const r = clearAccessCell(dim, cell.x, cell.y + dy, cell.z, role, setBlock);
    if (r.ok) n++;
  }
  // One support if hole under next stand (builder/path/miner worksite)
  if (
    n === 0 &&
    (role === "builder" ||
      role === "miner" ||
      isPathApproachRole(role) ||
      role === "any")
  ) {
    const below = readId(dim, cell.x, cell.y - 1, cell.z);
    if (
      below === "minecraft:air" ||
      below === "air" ||
      below.includes("water")
    ) {
      if (setBlock(dim, cell.x, cell.y - 1, cell.z, "dirt")) {
        /* footing placed — counts as access help, not a clear */
      }
    }
  }
  return n;
}

/**
 * Stuck unblock: one clear or one support toward goal.
 * Call only when stuck ≥ STUCK_CLEAR_MS (jobs enforces STUCK_MS).
 */
export function tryStuckUnblock(e, dim, goal, role = "any", setBlock = setBlockCmd) {
  if (!e || !goal) return { ok: false, cleared: 0 };
  const cleared = clearTowardGoal(e, dim, goal, role, 1, setBlock);
  return { ok: cleared > 0, cleared };
}

/**
 * Mine mouth access: 1-wide dirt_path plaza→mouth, one cell per call.
 * @param {{x:number,y:number,z:number}} mouth
 * @param {{x:number,y:number,z:number}} plaza
 */
export function runMineAccessClear(
  dim,
  v,
  mouth,
  plaza,
  setBlock = setBlockCmd
) {
  const vk = `${Math.floor(v.x)},${Math.floor(v.z)}`;
  const key = `${vk}:mine`;
  const len = 16;
  const idx = (accessStep.get(key) || 0) % len;
  const t = (idx + 1) / len;
  const x = Math.floor(plaza.x + (mouth.x - plaza.x) * t);
  const z = Math.floor(plaza.z + (mouth.z - plaza.z) * t);
  const y = Math.floor(plaza.y != null ? plaza.y : v.y);
  // Path role on corridor — never freefire stone on plaza walk (R-A)
  ensureHeadroom(dim, x, y + 1, z, "miner_path", setBlock);
  clearAccessCell(dim, x, y + 1, z, "miner_path", setBlock);
  placeAccessFloor(dim, x, y, z, setBlock);
  if (idx % 7 === 0) {
    const above = readId(dim, x, y + 1, z);
    if (above === "minecraft:air" || above === "air" || isSoftClearId(above)) {
      setBlock(dim, x, y + 1, z, "tikimod:tiki_torch");
    }
  }
  accessStep.set(key, idx + 1);
  return { x, y: y + 1, z, step: idx + 1, kind: "mine" };
}

/**
 * Builder corridor segment — one step along plaza→dest.
 * kind: farm | fish | mine
 */
export function runAccessCorridor(
  dim,
  v,
  dest,
  kind,
  setBlock = setBlockCmd
) {
  const vk = `${Math.floor(v.x)},${Math.floor(v.z)}`;
  const key = `${vk}:${kind}`;
  const dx = dest.x - v.x;
  const dz = dest.z - v.z;
  const dist = Math.sqrt(dx * dx + dz * dz) || 1;
  const len = Math.max(8, Math.min(40, Math.floor(dist) + 2));
  const idx = (accessStep.get(key) || 0) % len;
  const t = (idx + 1) / len;
  const x = Math.floor(v.x + dx * t);
  const z = Math.floor(v.z + dz * t);
  const y = Math.floor(v.y);
  // Individual cells only
  ensureHeadroom(dim, x, y + 1, z, "builder", setBlock);
  clearAccessCell(dim, x, y + 1, z, "builder", setBlock);
  // Optional log on corridor
  const logId = readId(dim, x, y + 1, z);
  if (isLogId(logId)) clearAccessCell(dim, x, y + 1, z, "builder", setBlock);
  placeAccessFloor(dim, x, y, z, setBlock);
  // one cell ahead for continuity
  const t2 = Math.min(1, (idx + 2) / len);
  const x2 = Math.floor(v.x + dx * t2);
  const z2 = Math.floor(v.z + dz * t2);
  clearAccessCell(dim, x2, y + 1, z2, "builder", setBlock);
  placeAccessFloor(dim, x2, y, z2, setBlock);
  if (idx % 7 === 0) {
    const above = readId(dim, x, y + 1, z);
    if (above === "minecraft:air" || above === "air") {
      setBlock(dim, x, y + 1, z, "tikimod:tiki_torch");
    }
  }
  // fish dock stub at end
  if (kind === "fish" && idx >= len - 2) {
    const dAbove = readId(dim, Math.floor(dest.x), y + 1, Math.floor(dest.z));
    if (
      dAbove === "minecraft:air" ||
      dAbove === "air" ||
      isSoftClearId(dAbove)
    ) {
      setBlock(dim, dest.x, y + 1, dest.z, "jungle_planks");
    }
  }
  accessStep.set(key, idx + 1);
  return {
    x,
    y: y + 1,
    z,
    step: idx + 1,
    len,
    kind,
    complete: idx + 1 >= len,
  };
}

/** Gatherer: one soft/leaf/log toward tree or goal. */
export function runGathererAccessClear(
  e,
  dim,
  target,
  setBlock = setBlockCmd
) {
  // Soft-only commute (path) — never eat jungle_log walls on the way to a tree
  return clearTowardGoal(e, dim, target, "path", 1, setBlock);
}

// ---------- pure planners (offline tests) ----------

export function advancedMinerPlan(st, sup, env, task = "assist") {
  const phase = st.phase || "shaft";
  const shaft = st.shaft || 0;
  const maxShaft = env.maxShaft || 40;
  const wood = sup.wood || 0;
  const ore = sup.ore || 0;
  const ingots = st.ingots || 0;

  if (task === "access") {
    return {
      action: "mine_access_clear",
      dig: true,
      place: true,
      individual: true,
      line: "mine_path",
    };
  }
  if (task === "smelt") {
    if (ore < 1) return { action: "wait_ore", dig: false, need: "ore", line: null };
    return {
      action: "smelt",
      dig: false,
      consumeOre: 1,
      produceIngot: 1,
      line: "smelt_pulse",
    };
  }
  if (task === "haul") {
    if (ingots < 1) {
      return ore > 0
        ? advancedMinerPlan(st, sup, env, "smelt")
        : { action: "wait_ingot", dig: false, line: null };
    }
    return { action: "haul_surface", dig: false, deliver: true, line: "haul_pulse" };
  }
  if (phase === "shaft") {
    if (shaft >= maxShaft) {
      return {
        action: "shaft_complete",
        dig: false,
        nextPhase: st.hallBuilt ? "branch" : "hall",
        line: "shaft_done",
      };
    }
    return {
      action: "dig_shaft_block",
      dig: true,
      place: true,
      blocks: 4,
      individual: true,
      line: shaft % 15 === 0 ? "shaft_landing" : null,
    };
  }
  if (phase === "hall") {
    return { action: "build_hall_slice", dig: true, place: true, line: "hall_slice" };
  }
  if (phase === "branch" || phase === "side") {
    if (wood <= 0 && (st.branch || 0) > 0 && ((st.branch || 0) + 1) % 3 === 0) {
      return { action: "wait_timber", dig: false, need: "wood", line: "need_timber" };
    }
    return {
      action: phase === "side" ? "dig_side" : "dig_gallery",
      dig: true,
      place: true,
      individual: true,
      line: null,
    };
  }
  if (phase === "smelt_cycle" || phase === "haul" || phase === "rail") {
    if (task === "tunnel" || task === "shaft") {
      return { action: "expand_gallery", dig: true, place: true, line: "expand" };
    }
    return advancedMinerPlan(
      { ...st, phase: "smelt_cycle" },
      sup,
      env,
      ore > 2 ? "smelt" : "haul"
    );
  }
  return { action: "idle", dig: false, place: false, line: null };
}

export function advancedBuilderPlan(ctx) {
  const pathStep = ctx.pathStep || 0;
  const wood = (ctx.wood || 0) + (ctx.storeWood || 0);
  if (ctx.needFarmAccess) {
    return {
      action: "access_farm",
      dig: true,
      place: true,
      clearSoft: true,
      placePath: true,
      line: "farm_access",
    };
  }
  if (ctx.needMineAccess) {
    return {
      action: "access_mine",
      dig: true,
      place: true,
      clearSoft: true,
      placePath: true,
      line: "mine_access",
    };
  }
  if (ctx.needFishAccess) {
    return {
      action: "access_fish",
      dig: true,
      place: true,
      clearSoft: true,
      placeDock: true,
      line: "fish_access",
    };
  }
  if (pathStep < 80) {
    return {
      action: "build_job_paths",
      dig: true,
      place: true,
      priority: "access",
      line: "path_to_mine_or_farm",
    };
  }
  if (wood < 2) {
    return { action: "wait_wood", dig: false, need: "wood", line: "need_wood" };
  }
  return { action: "expand_or_structure", dig: false, place: true, line: "slow_build" };
}

export function advancedGathererPlan(ctx) {
  if (ctx.pendingCarry) {
    return { action: "deposit_lumber", dig: false, place: false, line: "deposit" };
  }
  const phase = ctx.phase != null ? ctx.phase : 0;
  if (ctx.pathBlocked && ctx.hasTree) {
    return {
      action: "strip_access",
      dig: true,
      place: false,
      individual: true,
      line: "strip",
    };
  }
  if (ctx.inJungle && (phase === 1 || phase === 9)) {
    return {
      action: "brush_path",
      dig: true,
      place: true,
      clearSoft: true,
      line: "brush",
    };
  }
  if (
    ctx.mineNeedsWood &&
    (ctx.wood || 0) >= 3 &&
    ctx.lastMineDeliverOk &&
    phase === 2
  ) {
    return { action: "deliver_mine_timber", dig: false, place: false, line: "mine_timber" };
  }
  if (phase === 6 || phase === 8) {
    return { action: "forage", dig: true, place: true, line: "forage" };
  }
  if (ctx.hasTree && (phase <= 5 || (ctx.wood || 0) < 4)) {
    return {
      action: "fell_tree",
      dig: true,
      place: true,
      individual: true,
      line: "fell",
    };
  }
  return { action: "idle_lumber_yard", dig: false, place: false, line: null };
}

// ---------- multi-action path assist (fluidWalk bulk, max 3) ----------

export function dimGetBlockFn(dim) {
  return (x, y, z) => readId(dim, x, y, z);
}

export function computeAccessActions(from, to, getBlock, role = "any") {
  const actions = [];
  const cell = nextCellToward(from, to);
  const fy = Math.floor(from.y);
  for (const dy of [0, 1]) {
    const id = getBlock(cell.x, fy + dy, cell.z) || "minecraft:air";
    if (shouldClearForAccess(id, role)) {
      actions.push({
        op: "break",
        x: cell.x,
        y: fy + dy,
        z: cell.z,
        reason: `clear_${classifyBlockForClear(id)}`,
      });
    }
  }
  const below = getBlock(cell.x, fy - 1, cell.z) || "minecraft:air";
  if (
    (classifyBlockForClear(below) === "air" ||
      String(below).includes("water")) &&
    (role === "builder" || role === "miner" || role === "any")
  ) {
    actions.push({
      op: "place",
      x: cell.x,
      y: fy - 1,
      z: cell.z,
      block: "dirt",
      reason: "place_footing",
    });
  }
  return actions.slice(0, 4);
}

export function applyAccessAlongPath(
  dim,
  from,
  to,
  role,
  getBlock,
  setBlock,
  maxOps = 1
) {
  // Prefer single-cell clearAccessCell for individual block semantics
  const cell = nextCellToward(from, to);
  let n = 0;
  if (maxOps >= 1) {
    const r = clearAccessCell(
      dim,
      cell.x,
      Math.floor(from.y),
      cell.z,
      role,
      setBlock
    );
    if (r.ok) n++;
  }
  if (maxOps >= 2) {
    const r2 = clearAccessCell(
      dim,
      cell.x,
      Math.floor(from.y) + 1,
      cell.z,
      role,
      setBlock
    );
    if (r2.ok) n++;
  }
  if (n === 0 && maxOps >= 1) {
    // footing only
    const actions = computeAccessActions(from, to, getBlock, role);
    for (const a of actions) {
      if (a.op === "place" && a.block) {
        if (setBlock(dim, a.x, a.y, a.z, a.block)) n++;
        break;
      }
    }
  }
  return n;
}

/** Legacy alias — still one-cell-first (max 1 by default for design compliance). */
export function clearPathAccess(dim, from, to, role, setBlock) {
  return applyAccessAlongPath(
    dim,
    from,
    to,
    role,
    dimGetBlockFn(dim),
    setBlock,
    1
  );
}

// pace helpers for jobs (optional)
export function canSoftClear(key, now = Date.now()) {
  if ((lastSoftMs.get(key) || 0) + SOFT_CLEAR_MS > now) return false;
  lastSoftMs.set(key, now);
  return true;
}

export function canDigCell(key, now = Date.now()) {
  if ((lastDigMs.get(key) || 0) + DIG_CELL_MS > now) return false;
  lastDigMs.set(key, now);
  return true;
}

export function canPlaceFloor(key, now = Date.now()) {
  if ((lastFloorMs.get(key) || 0) + PATH_FLOOR_MS > now) return false;
  lastFloorMs.set(key, now);
  return true;
}

/** Cooldown maps are safe to wipe — they only pace work. */
export function pruneWorkerPace() {
  if (lastSoftMs.size > 180) lastSoftMs.clear();
  if (lastDigMs.size > 180) lastDigMs.clear();
  if (lastFloorMs.size > 180) lastFloorMs.clear();
  if (accessStep.size > 80) accessStep.clear();
}

void ADVANCED_WORKERS_VERSION;
void FREEZE_LABEL;
