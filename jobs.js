/**
 * Village life AI v2.8 — POI life (beds/workstations/schedule/path graph)
 * + personal-leash pathing + profession jobs.
 *
 * Movement (Bedrock has no entity.navigateTo / village POI API):
 *  1) poi_life: claim bed + workstation, day schedule, path-graph hops
 *  2) PERSONAL LEASH: one path_marker slot per NPC + BP follow_mob
 *     (vanilla-style walk, doors, preferred_path). Shared village:role
 *     markers stay pinned at workstations and are never yanked.
 *  3) Fluid assist ONLY when stuck or climbing; full TP only gatherer tree climb
 *
 * Work: schedule WORK phases → presence at site → job scripts → deposit walks
 * act: 0 idle | 1 work | 2 mine | 3 wave | 4 sleep | 5 carry
 */
import {
  system,
  world,
  ItemStack,
  EquipmentSlot,
  EntityWaypoint,
  LocationWaypoint,
  WaypointTexture,
  WeatherType,
  DisplaySlotId,
  ObjectiveSortOrder,
} from "@minecraft/server";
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
  TIKI_NPC_IDS,
  DUSK_POLL_TICKS,
  CANOPY_SATCHEL_ID,
  GROVE_SPEAR_ID,
} from "../constants.js";
import {
  listVillages,
  ensureMineCamp,
  getTownUpgrade,
  saveTownUpgrade,
  upgradeWalls,
  placeVariedBuilding,
  placeGroundedBuilding,
  snapSiteY,
  snapColumnY,
  settleFootprint,
  findClearBuildSite,
  ensureOfferingAltar,
  nextTownUpgradeNeed,
  isJungleBiomeId,
  readBiomeId,
  forestGatherMinR,
  routeViaNearestGate,
  writeSign,
  ensureTownCirculation,
  ensureWallRing,
  refreshRequestBoard,
  getBoardAsk,
  listBuildPads,
  completeBuildPad,
  forestFellCount,
  bumpForestFell,
  STYLE_COUNT,
  writeVillageBoard,
  persistVillageNow,
  placeStorehouse,
  placeKitchen,
  placeFarmPlot,
  placeMasonYard,
  townHalf,
  villageGates,
} from "./grove_village.js";
import {
  advanceMine,
  getMineState,
  HALL_FLOOR_Y,
  mineShaftMouth,
  tickMinecartShuttle,
} from "./mining.js";
import {
  findNearbyTree,
  fellTreeImmediate,
  depositWood,
  inOrchardAABB,
} from "./forestry.js";
import {
  runVillageRites,
  tryMarketFestival,
  placeSpiritMarker,
  placeVineBridgeSegment,
  tryMaskRites,
  getActiveDecree,
  getRealmSettings,
  scanVillageGifts,
} from "./grove_rites.js";
import {
  PHASE,
  bootstrapVillagePOIs,
  resolvePathAwareGoal,
  releaseStalePOIClaims,
  releaseDeadPOIClaim,
  prunePoiCache,
  isWorkPhase,
  getBedPOI,
  nextPathHop,
  getVillagePOI,
  scanBeds,
} from "./poi_life.js";
import { noteNightWatch } from "./ceremonial_greeting.js";
import {
  isCompanion,
  steerCompanion,
  startGroveBondPulse,
} from "./grove_rites.js";
import {
  clearPathAccess,
  applyAccessAlongPath,
  advancedMinerPlan,
  advancedBuilderPlan,
  advancedGathererPlan,
  dimGetBlockFn,
  clearAccessCell,
  clearTowardGoal,
  tryStuckUnblock,
  runMineAccessClear,
  runAccessCorridor,
  runGathererAccessClear,
  ensureHeadroom,
  placeAccessFloor,
  canSoftClear,
  pruneWorkerPace,
} from "./advanced_workers.js";

let started = false;

/** @type {Map<string, number>} */
const expandStep = new Map();
const supplies = new Map();
const lastWave = new Map();
const lastNudge = new Map();
const chestCache = new Map();
const jobClaims = new Map();
const lastBabyAt = new Map();
const lastMarketAt = new Map();
const lastQuotaAt = new Map();
const lastRequestAt = new Map();
const pathStep = new Map();
const scoutTrail = new Map();
const equippedTools = new Map();
const lastDefenseAt = new Map();
/** village key → no-threat flag (undefined = never defended) */
const lastAllClear = new Map();
/** per-warrior dart throttle */
const dartShotAt = new WeakMap();
/** pulse warrior roster by village (lex-smallest id → watch) */
const pulseWarriorsByV = new Map();
/** pulse NPC counts by village (builder beds vs rosterAlive+2) */
const pulseRosterByV = new Map();
const outpostRoadStep = new Map();
/** @type {Map<string, number>} gatherer id → last mine timber top-up ms */
const lastMineDeliverAt = new Map();
/** @type {Map<string, number>} village key → last farm harvest ms */
const lastFarmAt = new Map();
/** @type {Map<string, {x:number,y:number,z:number,kind:string,until:number}>} */
const npcGoals = new Map();
/** @type {Map<string, {x:number,z:number,t:number}>} */
const lastPos = new Map();
/** @type {Map<string, number>} village key → last industry chat ms */
const lastVillageChat = new Map();
/** @type {Map<string, boolean>} entity id → adult job seed done */
const adultJobSeeded = new Map();
/** @type {Map<string, {x:number,y:number,z:number,until:number}>} farmer crop cell */
const farmCells = new Map();
/** @type {Map<string, number>} village key → courier step */
const courierStep = new Map();
/** @type {Map<string, number>} last storm msg */
const lastStormAt = new Map();
/** Jungle brush-path progress per village */
const brushPathStep = new Map();
/** Canopy bridge progress per village */
const canopyBridgeStep = new Map();
/** Slow-build structure index per village */
const slowBuildStep = new Map();
/** village key → last plaza bell ms */
const lastBellAt = new Map();
const lastBoardWrite = new Map();
/** village key → night-skip already fired this night */
const nightSkipDone = new Map();
/** village key → last mess supper day index */
const lastSupperDay = new Map();
/** village key → last mason ore mint ms */
const lastMasonOreAt = new Map();
/** village key → mason inner-ring step */
const masonRingStep = new Map();
/** village key → last wall repair ms */
const lastMasonRepairAt = new Map();
/** village key → last path stitch ms */
const lastMasonPathAt = new Map();
/** village key → drum supper nudge day */
const drumSupperNudge = new Map();
/** village key → last dawn kitchen day */
const lastBreakfastDay = new Map();
/** village key → last courier finish ms */
const lastCourierAt = new Map();
/** scout entity id → locator waypoint */
const scoutWaypoints = new Map();

const ACT = { IDLE: 0, WORK: 1, MINE: 2, WAVE: 3, SLEEP: 4, CARRY: 5 };
const MINE_DELIVER_COOLDOWN_MS = 60000;
const FARM_HARVEST_COOLDOWN_MS = 45000;
/** Up to 10 miners with split tasks (shaft / tunnel / smelt / haul) */
const MAX_MINERS = 10;
const MAX_MINER_SHAFT = 3;
const MAX_MINER_TUNNEL = 5;
const MAX_MINER_SMELT = 2;
const MAX_MINER_HAUL = 2;
const MAX_GATHERERS = 3;
const MAX_FARMERS = 1;
const MAX_STOREKEEPERS = 1;
const MAX_BUILDERS = 3;
const MAX_BAKERS = 1;
const MAX_MASONS = 1;
const MAX_FISHERS = 1;
const MAX_NIGHT_SCOUTS = 1;
const BABY_COOLDOWN_MS = 120000;
const MARKET_COOLDOWN_MS = 180000;
const REQUEST_COOLDOWN_MS = 90000;
const DEFENSE_COOLDOWN_MS = 20000;
const CHAT_BUDGET_MS = 15000;
const GOAL_TTL_MS = 50000;
/** Soft stuck: if not moving ~35s, rescue step */
const STUCK_MS = 35000;
const SUPPLY_PROP = "tikimod:village_supplies";
const PATH_MARKER_ID = "tikimod:path_marker";
/** Fluid walk pulse ticks (~0.25s) — small steps look like real walking */
const WALK_PULSE_TICKS = 5;
/** Blocks per fluid step (villager-ish ~1.6–2.0 b/s at 5 ticks) */
const WALK_STEP = 0.42;
const WALK_STEP_FAR = 0.55;

/**
 * Village+role → live path_marker entity (real BP pathfinding attractor).
 * @type {Map<string, import("@minecraft/server").Entity>}
 */
const pathMarkers = new Map();
/** How many unique follow_mob families the BP entities expose. */
const LEASH_SLOTS = 24;
/** @type {Map<string, number>} entity id → leash slot 0..LEASH_SLOTS-1 */
const leashSlot = new Map();
/** @type {Map<number, string>} slot → owning entity id */
const slotOwner = new Map();
/** @type {Map<number, import("@minecraft/server").Entity>} slot → marker */
const slotMarkers = new Map();
/** entity id → last walk face yaw */
const lastWalkYaw = new Map();
/**
 * Pending carry deposits: walk to chest/shelf before filling.
 * @type {Map<string, {kind:string, items:Array<[string,number]>, until:number}>}
 */
const carryPending = new Map();
/** entity id → seeds equipped once */
const seedsGiven = new Map();
/**
 * Once NPC reaches workstation this work block, free to field-task
 * (trees, builds, forage) without schedule yanking them back every pulse.
 * @type {Map<string, {pk:string, until:number}>}
 */
const workClockIn = new Map();

let suppliesLoaded = false;
let lastSupplySave = 0;

function isNight() {
  try {
    const t = world.getTimeOfDay();
    return t >= 12500 && t < 23000;
  } catch (_) {
    return false;
  }
}

let lastWeather = null;
try {
  world.afterEvents.weatherChange.subscribe((ev) => {
    lastWeather = ev.newWeather;
  });
} catch (_) {
  /* weatherChange optional until first event */
}

/** Incense calls this in the same tick as setWeather, before weatherChange. */
export function noteWeather(kind) {
  lastWeather = kind;
}

function isStorming() {
  return (
    lastWeather === WeatherType.Rain ||
    lastWeather === WeatherType.Thunder ||
    lastWeather === "Rain" ||
    lastWeather === "Thunder"
  );
}

function vkey(v) {
  return `${Math.floor(v.x)},${Math.floor(v.z)}`;
}

function otherGroves(home) {
  const hk = vkey(home);
  const out = [];
  try {
    for (const o of listVillages()) {
      if (vkey(o) !== hk) out.push(o);
    }
  } catch (_) {
    /* ignore */
  }
  return out;
}

/**
 * Wall-clock haul TTL freezes while the grove is unloaded. One grace window
 * lets the NPC finish the walk after the player comes back hours later.
 */
function touchCarry(pending) {
  if (!pending) return false;
  if (pending.until >= Date.now()) return true;
  if (!pending.grace) {
    pending.grace = 1;
    pending.until = Date.now() + 90000;
    return true;
  }
  return false;
}

function loadSuppliesOnce() {
  if (suppliesLoaded) return;
  suppliesLoaded = true;
  try {
    const raw = world.getDynamicProperty(SUPPLY_PROP);
    if (typeof raw !== "string" || raw.length < 3) return;
    const all = JSON.parse(raw);
    if (!all || typeof all !== "object") return;
    for (const [k, s] of Object.entries(all)) {
      if (s && typeof s === "object") supplies.set(k, s);
    }
  } catch (_) {
    /* ignore */
  }
}

function saveSupplies(force = false) {
  const now = Date.now();
  if (!force && now - lastSupplySave < 8000) return;
  lastSupplySave = now;
  try {
    const live = new Set();
    try {
      for (const v of listVillages()) live.add(vkey(v));
    } catch (_) {
      /* keep all */
    }
    const all = {};
    for (const [k, s] of [...supplies.entries()]) {
      if (live.size && !live.has(k)) {
        supplies.delete(k);
        continue;
      }
      all[k] = {
        wood: s.wood || 0,
        ore: s.ore || 0,
        food: s.food || 0,
        storeWood: s.storeWood || 0,
        storeOre: s.storeOre || 0,
        storeFood: s.storeFood || 0,
      };
    }
    let encoded = JSON.stringify(all);
    if (encoded.length > 30000) {
      const keys = Object.keys(all);
      const trimmed = {};
      for (const k of keys.slice(-24)) trimmed[k] = all[k];
      encoded = JSON.stringify(trimmed);
    }
    world.setDynamicProperty(SUPPLY_PROP, encoded);
  } catch (_) {
    /* ignore */
  }
}

function getSup(v) {
  loadSuppliesOnce();
  const k = vkey(v);
  // storeWood / storeOre = consolidated storehouse stock builders draw from
  if (!supplies.has(k)) {
    supplies.set(k, {
      wood: 6,
      ore: 0,
      food: 2,
      storeWood: 4,
      storeOre: 0,
      storeFood: 2,
    });
  }
  const s = supplies.get(k);
  if (s.storeWood == null) s.storeWood = 0;
  if (s.storeOre == null) s.storeOre = 0;
  if (s.storeFood == null) s.storeFood = 0;
  return s;
}

/**
 * Sticky goal — hop (x,y,z) + optional final destination for multi-hop paths.
 * movePulse advances hop when near intermediate without waiting for job pulse.
 */
function setGoal(e, x, y, z, kind, ttlMs = GOAL_TTL_MS, final = null) {
  try {
    const fy = final && final.y != null ? final.y : y != null ? y : e.location.y;
    npcGoals.set(String(e.id), {
      x,
      y: y != null ? y : e.location.y,
      z,
      kind: kind || "work",
      until: Date.now() + ttlMs,
      finalX: final && final.x != null ? final.x : x,
      finalY: fy,
      finalZ: final && final.z != null ? final.z : z,
    });
  } catch (_) {
    /* ignore */
  }
}

function getGoal(e) {
  const id = String(e.id);
  const g = npcGoals.get(id);
  if (!g) return null;
  if (Date.now() > g.until) {
    npcGoals.delete(id);
    setWalking(e, false);
    return null;
  }
  return g;
}

/**
 * Map job kind → path_marker family role (matches entity follow_mob filters).
 */
function markerRoleForKind(kind, typeId) {
  const k = String(kind || "");
  if (k === "bed" || k === "home") return "plaza";
  if (k.startsWith("mine") || (k === "deliver" && typeId === TIKI_MINER_ID)) return "mine";
  if (k === "tree" || k === "forage" || k === "lumber" || k.includes("timber")) return "lumber";
  if (k === "farm") return "farm";
  if (
    k === "build" ||
    k === "slow_build" ||
    k === "build_pad" ||
    k === "house" ||
    k === "canopy_bridge" ||
    k === "canopy_bless" ||
    k === "brush_path"
  ) {
    return "build";
  }
  if (
    k === "store" ||
    k === "wait_store" ||
    k === "bake" ||
    k === "mason" ||
    k === "fish" ||
    (k === "deliver" && typeId === TIKI_GATHERER_ID)
  ) {
    return "store";
  }
  if (k === "trail" || k === "scout" || k === "courier") return "scout";
  if (k === "defend" || k === "night_watch") return "defend";
  if (k === "plaza" || k === "meet") return "plaza";
  if (typeId === TIKI_MINER_ID) return "mine";
  if (typeId === TIKI_GATHERER_ID) return "lumber";
  if (typeId === TIKI_SCOUT_ID) return "scout";
  if (typeId === TIKI_WARRIOR_ID) return "defend";
  if (typeId === TIKI_VILLAGER_ID) return "farm";
  return "plaza";
}

/**
 * Infer job role string for POI workstation claims.
 */
function inferJobRole(e, v) {
  try {
    if (e.typeId === TIKI_MINER_ID) return "miner";
    if (e.typeId === TIKI_GATHERER_ID) return "gatherer";
    if (e.typeId === TIKI_SCOUT_ID) return "scout";
    if (e.typeId === TIKI_WARRIOR_ID) return "warrior";
    if (e.typeId === TIKI_GUARD_ID) return "guard";
    if (e.typeId === TIKI_HOST_ID) return "host";
    if (e.typeId === TIKI_CHIEF_ID) return "chief";
    if (e.typeId === TIKI_SHAMAN_ID) return "shaman";
    if (e.typeId === TIKI_VILLAGER_ID) {
      if (hasClaim(v, "farmer", e)) return "farmer";
      if (hasClaim(v, "storekeeper", e)) return "storekeeper";
      if (hasClaim(v, "builder", e)) return "builder";
      if (hasClaim(v, "baker", e)) return "baker";
      if (hasClaim(v, "mason", e)) return "mason";
      if (hasClaim(v, "fisher", e)) return "fisher";
      return "farmer";
    }
  } catch (_) {
    /* ignore */
  }
  return "plaza";
}

/**
 * True if sticky goal is a field task away from the station POI.
 * Must NOT include schedule commute kinds (lumber/farm/mine_work/plaza/…)
 * or NPCs skip “clock in” and never path to their workstation.
 */
function isFieldTaskKind(kind) {
  if (!kind) return false;
  const k = String(kind);
  // Explicit field / job subgoals (profession scripts set these)
  return (
    k === "tree" ||
    k === "forage" ||
    k === "slow_build" ||
    k === "build_pad" ||
    k === "house" ||
    k === "brush_path" ||
    k === "canopy_bridge" ||
    k === "canopy_bless" ||
    k === "trail" ||
    k === "courier" ||
    k === "deliver" ||
    k === "wait_store" ||
    k === "pad" ||
    k === "night_watch" ||
    (k.startsWith("mine_") && k !== "mine_work")
  );
  // Note: "build"/"farm"/"lumber"/"store"/"mine_work" are station commute kinds — clock-in handles those.
}

/** Morning work vs afternoon work2 — re-check station like villagers. */
function workBlockKey(phase) {
  if (phase === PHASE.WORK2) return "work2";
  return "work1"; // WAKE + WORK
}

/**
 * Schedule gate: path along graph to bed/work/plaza before job scripts.
 * Mirrors villager day: commute to station → work freely in role → meet → home.
 * @returns {"continue_job"|"done"} continue_job = run profession AI
 */
function applyScheduleAndPath(dim, v, e) {
  const eid = String(e.id);

  // Pending carries always win (deposit walks must finish)
  const pending = carryPending.get(eid);
  if (pending) {
    if (touchCarry(pending)) return "continue_job";
    carryPending.delete(eid);
    hideHaul(e);
  }

  // Night specialists: scout watch + shaman lights handled in night block
  try {
    const t = world.getTimeOfDay();
    const nightNow = t >= 12500 && t < 23000;
    if (
      nightNow &&
      (e.typeId === TIKI_SCOUT_ID || e.typeId === TIKI_SHAMAN_ID)
    ) {
      return "continue_job";
    }
  } catch (_) {
    /* ignore */
  }

  const role = inferJobRole(e, v);
  const goal = resolvePathAwareGoal(dim, v, e, role);
  if (!goal) return "continue_job";

  const phase = goal.phase;
  const final = goal.finalGoal || goal;

  // Miners / gatherers keep working through plaza meet + afternoon wander.
  // Yanking them to the drums stopped shafts and tree-felling every midday.
  const industry =
    e.typeId === TIKI_MINER_ID || e.typeId === TIKI_GATHERER_ID;
  if (industry && (phase === PHASE.MEET || phase === PHASE.WANDER)) {
    return "continue_job";
  }
  // Worksite arrival radius — large enough for farm/mine pads
  const arriveR =
    phase === PHASE.SLEEP || phase === PHASE.HOME
      ? 2.8
      : phase === PHASE.MEET
        ? 6
        : 12;
  const nearFinal = nearEnough(e, final.x, final.z, arriveR);

  // --- SLEEP / HOME: claimed bed (warriors patrol walls) ---
  if (phase === PHASE.SLEEP || phase === PHASE.HOME) {
    workClockIn.delete(eid);
    if (e.typeId === TIKI_MINER_ID) {
      try {
        const mouthY = v.my != null ? v.my : v.y;
        if (e.location.y < mouthY - 4) {
          const mx = (v.mx != null ? v.mx : v.x) + 2;
          const mz = v.mz != null ? v.mz : v.z;
          atOrSteer(e, dim, mx, mouthY, mz, "mine", 3);
          return "done";
        }
      } catch (_) {
        /* fall through to bed */
      }
    }
    if (e.typeId === TIKI_BOSS_ID) {
      setAct(e, ACT.SLEEP);
      setWalking(e, false);
      return "done";
    }
    // Warriors / guards: path to defend POI, stay awake
    if (e.typeId === TIKI_WARRIOR_ID || e.typeId === TIKI_GUARD_ID) {
      if (!nearFinal) {
        atOrSteer(e, dim, goal.x, goal.y, goal.z, "defend", 6, final);
      } else {
        setAct(e, ACT.IDLE);
        setWalking(e, false);
      }
      return "done";
    }
    if (!nearFinal) {
      setAct(e, ACT.IDLE);
      atOrSteer(e, dim, goal.x, goal.y, goal.z, "bed", 3, final);
      return "done";
    }
    restOnBed(e);
    return "done";
  }

  // --- WAKE: dawn kitchen overlay (not MEET / S1 supper) ---
  if (phase === PHASE.WAKE) {
    if (tryDawnKitchen(dim, v, e)) return "done";
  }

  // --- MEET: plaza social ---
  if (phase === PHASE.MEET) {
    workClockIn.delete(eid);
    if (tryMessSupper(dim, v, e)) return "done";
    ringPlazaBell(dim, v);
    if (!nearFinal) {
      atOrSteer(e, dim, goal.x, goal.y, goal.z, "plaza", 6, final);
      return "done";
    }
    setWalking(e, false);
    trySocialGlance(dim, e);
    if (e.typeId === TIKI_HOST_ID || e.typeId === TIKI_SHAMAN_ID) {
      setAct(e, Math.random() < 0.35 ? ACT.WAVE : ACT.IDLE);
    } else {
      setAct(e, Math.random() < 0.12 ? ACT.WAVE : ACT.IDLE);
    }
    return "done";
  }

  // --- WANDER: soft stroll ---
  if (phase === PHASE.WANDER) {
    workClockIn.delete(eid);
    if (Math.random() < 0.45) {
      atOrSteer(e, dim, goal.x, goal.y, goal.z, "plaza", 10, final);
    } else {
      setAct(e, ACT.IDLE);
      setWalking(e, false);
    }
    return "done";
  }

  // --- WAKE / WORK / WORK2 ---
  // Like villagers: report to workstation once per work block, then field-task freely.
  if (isWorkPhase(phase)) {
    // Mid field task (tree/build/mine subgoal) — do not pull back to station
    const g = getGoal(e);
    if (g && isFieldTaskKind(g.kind) && Date.now() < g.until) {
      return "continue_job";
    }

    const pk = workBlockKey(phase);
    const clock = workClockIn.get(eid);
    if (clock && clock.pk === pk && clock.until > Date.now()) {
      // Already clocked in this morning/afternoon — profession AI free
      return "continue_job";
    }

    if (!nearFinal) {
      setAct(e, ACT.IDLE);
      atOrSteer(e, dim, goal.x, goal.y, goal.z, goal.kind || "plaza", 5, final);
      return "done";
    }

    // Arrived at station — clock in (~until next work block / 20 min)
    workClockIn.set(eid, { pk, until: Date.now() + 20 * 60 * 1000 });
    setWalking(e, false);
    return "continue_job";
  }

  return "continue_job";
}

/** Shared marker_farm groups pull the nearest grove. Personal leash only. */
function syncVillagerPathGroup(_e, _role) {
  void _e;
  void _role;
}

/**
 * Place / move a role path_marker so BP follow_mob pathfinds to the job site.
 * Keys: `${villageKey}:${role}`
 */
/**
 * Seed default worksite markers ONCE (do not reset every pulse).
 * Active atOrSteer moves markers to current hops/goals — overwriting fixed
 * sites every pulse was yanking bed-bound NPCs back to plaza.
 */
function ensureVillageWaypoints(dim, v) {
  try {
    const vk = vkey(v);
    const chests = resolveChests(dim, v);
    // onlySpawn=true → create missing markers at default sites, never teleport existing
    placePathMarker(dim, vk, "plaza", v.x, v.y + 1, v.z, true);
    if (chests.mx != null) {
      // "mine" waypoint = ladder mouth surface (not deposit chest)
      const mouth = mineShaftMouth(chests);
      placePathMarker(dim, vk, "mine", mouth.sx, mouth.sy, mouth.sz, true);
    }
    if (chests.gx != null) {
      placePathMarker(dim, vk, "lumber", chests.gx, chests.gy, chests.gz, true);
    }
    if (chests.sx != null) {
      placePathMarker(dim, vk, "store", chests.sx, chests.sy, chests.sz, true);
    }
    const fx = v.fx != null ? v.fx : v.x - 10;
    const fz = v.fz != null ? v.fz : v.z;
    const fy = v.fy != null ? v.fy : v.y + 1;
    placePathMarker(dim, vk, "farm", fx, fy, fz, true);
  } catch (_) {
    /* ignore */
  }
}

/**
 * @param {boolean} [onlyIfMissing] if true, do not move an existing marker
 */
function placePathMarker(dim, villageKey, role, x, y, z, onlyIfMissing = false) {
  const key = `${villageKey}:${role}`;
  // Goals may already be *.5 from POI registry — avoid double offset
  const tx = Number.isFinite(x) ? (Math.abs(x - Math.floor(x) - 0.5) < 0.05 ? x : x + 0.5) : 0.5;
  const tz = Number.isFinite(z) ? (Math.abs(z - Math.floor(z) - 0.5) < 0.05 ? z : z + 0.5) : 0.5;
  const ty = (y != null && Number.isFinite(y) ? y : 64) + 0.05;
  try {
    let m = pathMarkers.get(key);
    if (m) {
      try {
        if (!m.isValid) m = null;
      } catch (_) {
        m = null;
      }
    }
    if (!m) {
      try {
        const found = dim.getEntities({
          type: PATH_MARKER_ID,
          location: { x: tx, y: ty, z: tz },
          maxDistance: 96,
        });
        for (const cand of found || []) {
          try {
            const tags =
              typeof cand.getTags === "function" ? cand.getTags() : [];
            if (
              tags.includes(`tikirole:${role}`) &&
              tags.includes(`tikiv:${villageKey}`)
            ) {
              m = cand;
              break;
            }
          } catch (_) {
            /* ignore */
          }
        }
      } catch (_) {
        /* ignore */
      }
    }
    if (m && onlyIfMissing) {
      pathMarkers.set(key, m);
      return m;
    }
    if (!m) {
      m = dim.spawnEntity(PATH_MARKER_ID, { x: tx, y: ty, z: tz });
      try {
        m.triggerEvent(`tikimod:as_${role}`);
      } catch (_) {
        /* ignore */
      }
      try {
        m.addTag(`tikirole:${role}`);
        m.addTag(`tikiv:${villageKey}`);
        m.nameTag = "";
      } catch (_) {
        /* ignore */
      }
      pathMarkers.set(key, m);
    } else {
      try {
        m.teleport({ x: tx, y: ty, z: tz }, { dimension: dim });
      } catch (_) {
        try {
          pathMarkers.delete(key);
          m = dim.spawnEntity(PATH_MARKER_ID, { x: tx, y: ty, z: tz });
          m.triggerEvent(`tikimod:as_${role}`);
          m.addTag(`tikirole:${role}`);
          m.addTag(`tikiv:${villageKey}`);
          pathMarkers.set(key, m);
        } catch (_) {
          /* ignore */
        }
      }
    }
    return m;
  } catch (err) {
    console.warn("[tikimod] path marker:", role, err);
    return null;
  }
}

/**
 * Assign a stable personal-leash slot so follow_mob tracks THIS npc's
 * marker, not the nearest shared village:role dummy.
 */
function assignLeashSlot(e) {
  const id = String(e.id);
  const existing = leashSlot.get(id);
  if (existing != null && slotOwner.get(existing) === id) return existing;
  for (let i = 0; i < LEASH_SLOTS; i++) {
    const owner = slotOwner.get(i);
    if (!owner) {
      leashSlot.set(id, i);
      slotOwner.set(i, id);
      return i;
    }
  }
  // Never steal a live NPC's slot — extras use fluidWalk until a slot frees.
  return null;
}

/**
 * Move this NPC's personal path_marker to (x,y,z) and switch their
 * follow_mob filter to that slot family. Native navigation.walk does the rest.
 */
function nearestSafeStand(dim, x, y, z) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const z0 = Math.floor(z);
  if (canStandAt(dim, x0 + 0.5, y0, z0 + 0.5)) {
    return { x: x0 + 0.5, y: y0, z: z0 + 0.5 };
  }
  const spots = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
    [2, 0],
    [-2, 0],
    [0, 2],
    [0, -2],
  ];
  for (const [dx, dz] of spots) {
    if (canStandAt(dim, x0 + dx + 0.5, y0, z0 + dz + 0.5)) {
      return { x: x0 + dx + 0.5, y: y0, z: z0 + dz + 0.5 };
    }
  }
  return null;
}

function entityOnFire(e) {
  try {
    const c =
      e.getComponent("minecraft:onfire") || e.getComponent("onfire");
    if (c) return true;
  } catch (_) {
    /* ignore */
  }
  return false;
}

function standIsHazard(dim, x, y, z) {
  try {
    const feet = dim.getBlock({
      x: Math.floor(x),
      y: Math.floor(y),
      z: Math.floor(z),
    });
    const below = dim.getBlock({
      x: Math.floor(x),
      y: Math.floor(y) - 1,
      z: Math.floor(z),
    });
    return (
      isHazardId((feet && feet.typeId) || "") ||
      isHazardId((below && below.typeId) || "")
    );
  } catch (_) {
    return false;
  }
}

/** Step off fire/campfire/lava. If only still-burning after leaving, just snuff. */
function fleeHazard(e, dim) {
  try {
    if (!e || !e.isValid || !dim) return false;
    const loc = e.location;
    const onHazard = standIsHazard(dim, loc.x, loc.y, loc.z);
    const burning = entityOnFire(e);
    if (!onHazard && !burning) return false;
    if (onHazard) {
      const safe = nearestSafeStand(dim, loc.x, loc.y, loc.z);
      if (
        safe &&
        (Math.abs(safe.x - loc.x) > 0.35 || Math.abs(safe.z - loc.z) > 0.35)
      ) {
        try {
          e.teleport(
            { x: safe.x, y: safe.y, z: safe.z },
            { dimension: dim, keepVelocity: false }
          );
        } catch (_) {
          /* ignore */
        }
        setWalking(e, true);
      }
    }
    if (burning) {
      try {
        if (typeof e.extinguishFire === "function") e.extinguishFire(true);
      } catch (_) {
        /* ignore */
      }
    }
    return onHazard;
  } catch (_) {
    return false;
  }
}

function placeLeashMarker(e, dim, x, y, z) {
  if (!e || !dim) return null;
  // Only reroute when the target cell itself is fire/lava/campfire.
  // Do not steal shaft ladder goals onto a neighbor cobble wall.
  try {
    const yy = y != null ? y : e.location.y;
    if (standIsHazard(dim, x, yy, z)) {
      const safe = nearestSafeStand(dim, x, yy, z);
      if (safe) {
        x = safe.x;
        y = safe.y;
        z = safe.z;
      }
    }
  } catch (_) {
    /* keep original */
  }
  const slot = assignLeashSlot(e);
  if (slot == null) return null;
  const tx = Number.isFinite(x)
    ? Math.abs(x - Math.floor(x) - 0.5) < 0.05
      ? x
      : x + 0.5
    : 0.5;
  const tz = Number.isFinite(z)
    ? Math.abs(z - Math.floor(z) - 0.5) < 0.05
      ? z
      : z + 0.5
    : 0.5;
  const ty = (y != null && Number.isFinite(y) ? y : 64) + 0.05;
  try {
    e.triggerEvent(`tikimod:follow_slot_${slot}`);
  } catch (_) {
    /* old entity defs until world reload */
  }
  try {
    let m = slotMarkers.get(slot);
    if (m) {
      try {
        if (!m.isValid) m = null;
      } catch (_) {
        m = null;
      }
    }
    if (!m) {
      try {
        const found = dim.getEntities({
          type: PATH_MARKER_ID,
          location: { x: tx, y: ty, z: tz },
          maxDistance: 48,
        });
        for (const cand of found || []) {
          try {
            const tags =
              typeof cand.getTags === "function" ? cand.getTags() : [];
            if (tags.includes(`tikislot:${slot}`)) {
              m = cand;
              break;
            }
          } catch (_) {
            /* ignore */
          }
        }
      } catch (_) {
        /* ignore */
      }
    }
    if (!m) {
      m = dim.spawnEntity(PATH_MARKER_ID, { x: tx, y: ty, z: tz });
      try {
        m.triggerEvent(`tikimod:as_slot_${slot}`);
      } catch (_) {
        /* ignore */
      }
      try {
        m.addTag(`tikislot:${slot}`);
        m.addTag("tikileash");
        m.nameTag = "";
      } catch (_) {
        /* ignore */
      }
      slotMarkers.set(slot, m);
    } else {
      try {
        m.teleport({ x: tx, y: ty, z: tz }, { dimension: dim });
      } catch (_) {
        try {
          slotMarkers.delete(slot);
          m = dim.spawnEntity(PATH_MARKER_ID, { x: tx, y: ty, z: tz });
          m.triggerEvent(`tikimod:as_slot_${slot}`);
          m.addTag(`tikislot:${slot}`);
          m.addTag("tikileash");
          slotMarkers.set(slot, m);
        } catch (_) {
          /* ignore */
        }
      }
    }
    return m;
  } catch (err) {
    console.warn("[tikimod] leash marker:", slot, err);
    return null;
  }
}

function releaseLeash(id) {
  const slot = leashSlot.get(id);
  leashSlot.delete(id);
  if (slot == null || slotOwner.get(slot) !== id) return;
  slotOwner.delete(slot);
  const m = slotMarkers.get(slot);
  slotMarkers.delete(slot);
  try {
    if (m && m.isValid) m.remove();
  } catch (_) {
    /* unloaded */
  }
}

let lastMarkerCull = 0;
function cullPathMarkers(dim, liveKeys) {
  const now = Date.now();
  if (now - lastMarkerCull < 45000) return;
  lastMarkerCull = now;
  let all = [];
  try {
    all = dim.getEntities({ type: PATH_MARKER_ID });
  } catch (_) {
    return;
  }
  if (!all || !all.length) return;
  const keep = new Set();
  for (const m of pathMarkers.values()) {
    try {
      if (m && m.isValid) keep.add(String(m.id));
    } catch (_) {
      /* ignore */
    }
  }
  for (const m of slotMarkers.values()) {
    try {
      if (m && m.isValid) keep.add(String(m.id));
    } catch (_) {
      /* ignore */
    }
  }
  let popVillages = 1;
  try {
    popVillages = liveKeys && liveKeys.size ? liveKeys.size : listVillages().length;
  } catch (_) {
    popVillages = liveKeys && liveKeys.size ? liveKeys.size : 1;
  }
  const worldCap = 24 + 5 * popVillages;
  const seenSlot = new Set();
  const seenRole = new Set();
  let kept = 0;
  for (const e of all) {
    if (!e || !e.isValid) continue;
    try {
      const id = String(e.id);
      const tags = typeof e.getTags === "function" ? e.getTags() : [];
      const slotTag = (tags || []).find((t) => String(t).startsWith("tikislot:"));
      const roleTag = (tags || []).find((t) => String(t).startsWith("tikirole:"));
      const vkTag = (tags || []).find((t) => String(t).startsWith("tikiv:"));
      if (vkTag && liveKeys && liveKeys.size) {
        const vk = String(vkTag).slice("tikiv:".length);
        if (!liveKeys.has(vk)) {
          e.remove();
          continue;
        }
      }
      if (!slotTag && !roleTag) {
        e.remove();
        continue;
      }
      if (all.length < 24 && keep.has(id)) {
        kept += 1;
        continue;
      }
      if (keep.has(id)) {
        kept += 1;
        continue;
      }
      if (slotTag) {
        if (seenSlot.has(slotTag) || kept >= worldCap) {
          e.remove();
          continue;
        }
        seenSlot.add(slotTag);
        kept += 1;
        continue;
      }
      if (roleTag && vkTag) {
        const rk = `${vkTag}:${roleTag}`;
        if (seenRole.has(rk) || kept >= worldCap) {
          e.remove();
          continue;
        }
        seenRole.add(rk);
        kept += 1;
        continue;
      }
      e.remove();
    } catch (_) {
      /* ignore */
    }
  }
}

/** True if this NPC has not moved ~8s — native path needs a script assist. */
function isWalkFrozen(e, minMs = 8000) {
  try {
    const prev = lastPos.get(String(e.id));
    if (!prev) return false;
    return Date.now() - prev.t >= minMs;
  } catch (_) {
    return false;
  }
}

function setWalking(e, on) {
  try {
    e.setProperty("tikimod:walking", on ? 1 : 0);
  } catch (_) {
    /* property may be missing on pre-update entities until respawn */
  }
}

/**
 * Steer toward goal until within nearR (XZ).
 * Places path_marker (BP walks there) + fluid steps as assist.
 * @param {{x:number,y:number,z:number}|null} [finalDest] ultimate destination (for hop chain)
 * @returns {boolean} true if close enough to work
 */
function atOrSteer(e, dim, x, y, z, kind, nearR = 8, finalDest = null) {
  const final = finalDest || { x, y, z };
  setGoal(e, x, y, z, kind, GOAL_TTL_MS, final);
  // Near final destination?
  if (nearEnough(e, final.x, final.z, nearR)) {
    setWalking(e, false);
    return true;
  }
  try {
    e.isSneaking = false;
  } catch (_) {
    /* rest pose off while commuting */
  }
  // Near hop only — still traveling toward final
  // Traveling — idle act + walking flag so walk anim plays
  setAct(e, ACT.IDLE);
  setWalking(e, true);

  let wx = Number.isFinite(x) ? x : e.location.x;
  let wz = Number.isFinite(z) ? z : e.location.z;
  let wy = y != null && Number.isFinite(y) ? y : e.location.y;
  // Cross the wall ring at a gate — never leash NPCs through jungle_log walls.
  // Skip while climbing / hired: gate Y is surface and would yank miners off the shaft.
  try {
    const k = String(kind || "");
    const skipGate =
      k.startsWith("mine") ||
      k === "companion" ||
      Math.abs(wy - e.location.y) > 2;
    const v = skipGate ? null : nearestVillage(e.location, e);
    if (v) {
      const hop = routeViaNearestGate(v, e.location.x, e.location.z, wx, wz, wy);
      if (hop) {
        wx = hop.x;
        wy = hop.y;
        wz = hop.z;
      }
    }
  } catch (_) {
    /* optional */
  }
  // Personal leash: BP follow_mob walks around doors/jumps on dirt_path.
  // Hired blades use companion follow_player — a slot marker would overwrite it
  // and steal one of the 24 global follow slots from grove workers.
  const hired = kind === "companion" || isCompanion(e);
  if (hired) {
    releaseLeash(String(e.id));
  } else {
    placeLeashMarker(e, dim, wx, wy, wz);
  }

  // Script assist only when native path is frozen or the hop is a climb.
  const dy = Math.abs(wy - e.location.y);
  if (isWalkFrozen(e, 8000) || dy > 2.5) {
    fluidWalk(e, dim, wx, wy, wz, isWalkFrozen(e, STUCK_MS));
  }
  return false;
}

/** Stuck recovery — if XZ frozen ~35s, one clearAccessCell then rescue step. */
function checkStuck(e, dim, v) {
  try {
    const id = String(e.id);
    const loc = e.location;
    const now = Date.now();
    const prev = lastPos.get(id);
    if (!prev) {
      lastPos.set(id, { x: loc.x, z: loc.z, t: now });
      return;
    }
    const moved = Math.abs(loc.x - prev.x) + Math.abs(loc.z - prev.z);
    if (moved > 0.8) {
      lastPos.set(id, { x: loc.x, z: loc.z, t: now });
      return;
    }
    if (now - prev.t < STUCK_MS) return;
    lastPos.set(id, { x: loc.x, z: loc.z, t: now });
    lastNudge.set(id, 0);
    const g = getGoal(e);
    const aRole = accessRoleFor(e);
    if (g) {
      // Design: one individual clear or footing toward goal
      try {
        tryStuckUnblock(
          e,
          dim,
          { x: g.x, y: g.y, z: g.z },
          aRole,
          setBlock
        );
      } catch (_) {
        /* ignore */
      }
      setWalking(e, true);
      placeLeashMarker(e, dim, g.x, g.y, g.z);
      fluidWalk(e, dim, g.x, g.y, g.z, true);
    } else if (v) {
      try {
        tryStuckUnblock(
          e,
          dim,
          { x: v.x, y: v.y + 1, z: v.z },
          aRole,
          setBlock
        );
      } catch (_) {
        /* ignore */
      }
      fluidWalk(e, dim, v.x, v.y + 1, v.z, true);
    }
  } catch (_) {
    /* ignore */
  }
}

function hasClaim(v, role, e) {
  const vk = vkey(v);
  const eid = String(e.id);
  for (let s = 0; s < 6; s++) {
    if (jobClaims.get(`${vk}:${role}:${s}`) === eid) return true;
  }
  return false;
}

function hasAnyClaim(v, role) {
  const vk = vkey(v);
  for (let s = 0; s < 6; s++) {
    if (jobClaims.get(`${vk}:${role}:${s}`)) return true;
  }
  return false;
}

/** Seed adult job claim once (babies grow into roles). */
function seedAdultJob(v, e, announce = false) {
  const id = String(e.id);
  if (adultJobSeeded.get(id)) return;
  let role = "";
  try {
    let prefer = "";
    try {
      prefer = String(e.getDynamicProperty("tikimod:grow_role") || "");
    } catch (_) {
      prefer = "";
    }
    if (e.typeId === TIKI_MINER_ID || prefer === "miner") {
      if (claimJob(v, "miner", e, MAX_MINERS)) role = "miner";
    } else if (e.typeId === TIKI_GATHERER_ID || prefer === "gatherer") {
      if (claimJob(v, "gatherer", e, MAX_GATHERERS)) role = "gatherer";
    } else if (e.typeId === TIKI_SCOUT_ID || prefer === "scout") {
      if (claimJob(v, "night_scout", e, MAX_NIGHT_SCOUTS)) role = "scout";
    } else if (e.typeId === TIKI_VILLAGER_ID || prefer) {
      const civic = [
        ["farmer", MAX_FARMERS],
        ["baker", MAX_BAKERS],
        ["mason", MAX_MASONS],
        ["fisher", MAX_FISHERS],
        ["storekeeper", MAX_STOREKEEPERS],
        ["builder", MAX_BUILDERS],
      ];
      if (prefer) {
        const hit = civic.find((c) => c[0] === prefer);
        if (hit && claimJob(v, hit[0], e, hit[1])) role = hit[0];
      }
      if (!role) {
        for (const [r, max] of civic) {
          if (claimJob(v, r, e, max)) {
            role = r;
            break;
          }
        }
      }
    }
  } catch (_) {
    /* ignore */
  }
  if (role) adultJobSeeded.set(id, true);
  if (announce && role) {
    msgNear(
      e.dimension,
      e.location,
      `§dA young tiki comes of age as the grove ${role}.§r`,
      22
    );
    playFx(e.dimension, e.location, "random.levelup", "minecraft:heart_particle");
  }
}

function toolVanity(dim, loc, kind) {
  if (Math.random() > 0.1) return;
  playFx(dim, loc, kind === "wood" ? "dig.wood" : "dig.stone", "minecraft:critical_hit_emitter");
  if (Math.random() < 0.4) {
    msgNear(
      dim,
      loc,
      kind === "wood"
        ? "§7A gatherer's tool nicks the bark…§r"
        : "§7A pick rings off stone — tools wear, the mine endures.§r",
      16
    );
  }
}

function setAct(e, act) {
  try {
    e.setProperty("tikimod:act", act);
  } catch (_) {
    /* ignore */
  }
}

/** Crouch + sleep pose on the claimed bed (Bedrock has no script sleep API). */
function ringPlazaBell(dim, v) {
  const vk = vkey(v);
  const now = Date.now();
  if ((lastBellAt.get(vk) || 0) + 28000 > now) return;
  lastBellAt.set(vk, now);
  const bx = v.bellX != null ? v.bellX : v.x;
  const by = v.bellY != null ? v.bellY : v.y + 1;
  const bz = v.bellZ != null ? v.bellZ : v.z;
  playFx(dim, { x: bx, y: by + 0.4, z: bz }, "note.bell", "minecraft:villager_happy");
  try {
    dim.playSound("note.bell", { x: bx, y: by + 0.5, z: bz }, { volume: 1.3, pitch: 0.95 });
  } catch (_) {
    /* ignore */
  }
  msgNear(
    dim,
    { x: bx, y: by, z: bz },
    "§6The grove bell calls everyone to the plaza.§r",
    32
  );
}

function dayIndex() {
  try {
    return Math.floor(world.getAbsoluteTime() / 24000);
  } catch (_) {
    return 0;
  }
}

function messStand(v) {
  if (!v) return null;
  if (v.messX != null && v.messZ != null) {
    return { x: v.messX, y: (v.y || 64) + 1, z: v.messZ };
  }
  if (v.kind === "capital" && (v.size || 0) >= 81) {
    const h = townHalf(v);
    return { x: v.x - h + 9, y: (v.y || 64) + 1, z: v.z - h + 63 };
  }
  return null;
}

function isSupperRoster(e) {
  const t = e && e.typeId;
  return (
    t === TIKI_HOST_ID ||
    t === TIKI_CHIEF_ID ||
    t === TIKI_SHAMAN_ID ||
    t === TIKI_VILLAGER_ID
  );
}

function tryMessSupper(dim, v, e) {
  const mess = messStand(v);
  if (!mess) return false;
  const vk = vkey(v);
  const day = dayIndex();
  if (lastSupperDay.get(vk) === day) return false;
  const sup = getSup(v);
  if ((sup.storeFood || 0) < 4 && !drumSupperNudge.get(vk)) return false;
  if (!isSupperRoster(e)) return false;
  atOrSteer(e, dim, mess.x, mess.y, mess.z, "mess", 6);
  setAct(e, ACT.WAVE);
  if (lastSupperDay.get(vk) === day) return true;
  let bakerNear = false;
  let n = 0;
  try {
    const near = dim.getEntities({
      location: mess,
      maxDistance: 12,
      families: ["tiki"],
    });
    for (const o of near || []) {
      if (!o || !o.isValid) continue;
      n += 1;
      if (o.typeId !== TIKI_VILLAGER_ID) continue;
      if (
        (hasClaim(v, "baker", o) || hasClaim(v, "storekeeper", o)) &&
        nearEnough(o, mess.x, mess.z, 6)
      ) {
        bakerNear = true;
      }
    }
  } catch (_) {
    return true;
  }
  if (bakerNear && n >= 3) {
    sup.storeFood = Math.max(0, (sup.storeFood || 0) - 1);
    lastSupperDay.set(vk, day);
    drumSupperNudge.delete(vk);
    saveSupplies(true);
    try {
      const crowd = dim.getEntities({
        location: mess,
        maxDistance: 12,
        families: ["tiki"],
      });
      let fx = 0;
      for (const o of crowd || []) {
        if (fx >= 8) break;
        playFx(dim, o.location, "mob.villager.yes", "minecraft:heart_particle");
        fx += 1;
      }
    } catch (_) {
      playFx(dim, mess, "mob.villager.yes", "minecraft:heart_particle");
    }
    msgNear(
      dim,
      mess,
      "§6The mess hall fills — fruit and bread under the beams.§r",
      28
    );
  }
  return true;
}

function tryDawnKitchen(dim, v, e) {
  if (!v || v.kx == null) return false;
  const vk = vkey(v);
  const day = dayIndex();
  if (lastBreakfastDay.get(vk) === day) return false;
  const sup = getSup(v);
  if ((sup.storeFood || 0) < 2) return false;
  if (e.typeId === TIKI_MINER_ID || e.typeId === TIKI_GATHERER_ID) return false;
  let surface = true;
  try {
    surface = e.location.y >= v.y - 4;
  } catch (_) {
    surface = true;
  }
  if (!surface) return false;
  const civic =
    e.typeId === TIKI_HOST_ID ||
    e.typeId === TIKI_CHIEF_ID ||
    e.typeId === TIKI_SHAMAN_ID ||
    e.typeId === TIKI_VILLAGER_ID;
  if (!civic) return false;
  const kx = v.kx;
  const kz = v.kz != null ? v.kz : v.z;
  const ky = v.ky != null ? v.ky : v.y + 1;
  atOrSteer(e, dim, kx, ky, kz, "bake", 6);
  setAct(e, ACT.WAVE);
  const bakerHere =
    e.typeId === TIKI_VILLAGER_ID &&
    hasClaim(v, "baker", e) &&
    nearEnough(e, kx, kz, 6);
  let n = 0;
  let bakerNear = bakerHere;
  try {
    const near = dim.getEntities({
      location: { x: kx, y: ky, z: kz },
      maxDistance: 10,
      families: ["tiki"],
    });
    for (const o of near || []) {
      if (!o || !o.isValid) continue;
      const t = o.typeId;
      if (
        t !== TIKI_HOST_ID &&
        t !== TIKI_CHIEF_ID &&
        t !== TIKI_SHAMAN_ID &&
        t !== TIKI_VILLAGER_ID
      ) {
        continue;
      }
      n += 1;
      if (t === TIKI_VILLAGER_ID && hasClaim(v, "baker", o) && nearEnough(o, kx, kz, 6)) {
        bakerNear = true;
      }
    }
  } catch (_) {
    return true;
  }
  if (bakerNear && n >= 2) {
    sup.storeFood = Math.max(0, (sup.storeFood || 0) - 1);
    lastBreakfastDay.set(vk, day);
    saveSupplies(true);
    playFx(dim, { x: kx, y: ky, z: kz }, "mob.villager.yes", "minecraft:campfire_smoke_particle");
    let fx = 0;
    try {
      const crowd = dim.getEntities({
        location: { x: kx, y: ky, z: kz },
        maxDistance: 10,
        families: ["tiki"],
      });
      for (const o of crowd || []) {
        if (fx >= 6) break;
        playFx(dim, o.location, null, "minecraft:heart_particle");
        fx += 1;
      }
    } catch (_) {
      /* optional */
    }
    msgNear(
      dim,
      { x: kx, y: ky, z: kz },
      "§6The kitchen wakes — bread and fruit before the grove works.§r",
      28
    );
  }
  return true;
}

export function onGroveDrumUse(player) {
  try {
    if (!player) return false;
    const loc = player.location;
    let best = null;
    let bestD = 32 * 32;
    for (const v of listVillages()) {
      const dx = loc.x - v.x;
      const dz = loc.z - v.z;
      const d = dx * dx + dz * dz;
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    if (!best) return false;
    ringPlazaBell(player.dimension, best);
    const sup = getSup(best);
    if ((sup.storeFood || 0) >= 4) drumSupperNudge.set(vkey(best), dayIndex());
    playFx(player.dimension, loc, "note.bell", "minecraft:villager_happy");
    return true;
  } catch (_) {
    return false;
  }
}

function innerRingPosts(v) {
  const h = Math.max(4, townHalf(v) - 3);
  return [
    { x: v.x, z: v.z - h },
    { x: v.x + h, z: v.z - h },
    { x: v.x + h, z: v.z },
    { x: v.x + h, z: v.z + h },
    { x: v.x, z: v.z + h },
    { x: v.x - h, z: v.z + h },
    { x: v.x - h, z: v.z },
    { x: v.x - h, z: v.z - h },
  ];
}

function wallCellForPost(v, i) {
  const h = townHalf(v);
  const dirs = [
    [0, -1],
    [1, -1],
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [-1, -1],
  ];
  const d = dirs[i % 8];
  return {
    x: Math.floor(v.x + d[0] * h),
    y: Math.floor(v.y) + 1,
    z: Math.floor(v.z + d[1] * h),
  };
}

function isGateOpening(v, x, z) {
  try {
    for (const g of villageGates(v)) {
      if (g.id === "e" || g.id === "w") {
        if (Math.abs(x - g.x) <= 0.6 && Math.abs(z - g.z) <= 1.6) return true;
      } else if (Math.abs(z - g.z) <= 0.6 && Math.abs(x - g.x) <= 1.6) {
        return true;
      }
    }
  } catch (_) {
    /* ignore */
  }
  return false;
}

function isKeepWestAisle(v, x) {
  const h = townHalf(v);
  const lx = x - (v.x - h);
  return lx >= 61 && lx <= 66;
}

function isMineMouthCell(v, x, z) {
  const mx = (v.mx != null ? v.mx : v.x) + 2;
  const mz = v.mz != null ? v.mz : v.z;
  return Math.abs(x - mx) <= 1 && Math.abs(z - mz) <= 1;
}

function countLanternPosts(dim, v) {
  let n = 0;
  const y = Math.floor(v.y) + 1;
  for (const p of innerRingPosts(v)) {
    try {
      const b = dim.getBlock({ x: Math.floor(p.x), y, z: Math.floor(p.z) });
      if (b && b.typeId && String(b.typeId).includes("tiki_torch")) n += 1;
    } catch (_) {
      /* ignore */
    }
  }
  return n;
}

function tryPlaceLanternPost(dim, v, post, litCap) {
  const bx = Math.floor(post.x);
  const by = Math.floor(v.y) + 1;
  const bz = Math.floor(post.z);
  if (litCap >= 16) return false;
  if (!canBuildAt(dim, bx, by, bz)) return false;
  setBlock(dim, bx, by, bz, "tikimod:tiki_torch");
  playFx(
    dim,
    { x: bx + 0.5, y: by + 0.5, z: bz + 0.5 },
    "fire.ignite",
    "minecraft:basic_flame_particle"
  );
  return true;
}

function readNpcMind(e) {
  try {
    const raw = e.getDynamicProperty("tikimod:npc_mind");
    if (typeof raw === "string" && raw.length > 2) return JSON.parse(raw);
  } catch (_) {
    /* ignore */
  }
  return {};
}

function writeNpcMind(e, patch) {
  try {
    let cur = {};
    const raw = e.getDynamicProperty("tikimod:npc_mind");
    if (typeof raw === "string" && raw.length > 2) cur = JSON.parse(raw);
    Object.assign(cur, patch);
    const s = JSON.stringify(cur);
    if (s.length <= 512) e.setDynamicProperty("tikimod:npc_mind", s);
  } catch (_) {
    /* optional */
  }
}

function tryVillageNightSkip(dim, v, adults, home) {
  const vk = vkey(v);
  if (!isNight()) {
    nightSkipDone.delete(vk);
    return;
  }
  if (nightSkipDone.get(vk)) return;
  if (adults < 3 || home < Math.ceil(adults * 0.75)) return;
  let playerNear = false;
  try {
    for (const p of world.getAllPlayers()) {
      if (p.dimension.id !== dim.id) continue;
      const dx = p.location.x - v.x;
      const dz = p.location.z - v.z;
      if (dx * dx + dz * dz < 70 * 70) playerNear = true;
    }
  } catch (_) {
    playerNear = false;
  }
  if (!playerNear) return;
  try {
    world.setTimeOfDay(23460);
    nightSkipDone.set(vk, true);
    msgNear(
      dim,
      { x: v.x, y: v.y + 1, z: v.z },
      "§7The grove is home and at rest — dawn comes.§r",
      36
    );
  } catch (_) {
    /* ignore */
  }
}

function syncScoutLocator(e) {
  if (!e || e.typeId !== TIKI_SCOUT_ID) return;
  const id = String(e.id);
  const sel = {
    textureBoundsList: [{ lowerBound: 0, texture: WaypointTexture.Circle }],
  };
  const color = { red: 0.2, green: 0.82, blue: 0.35 };
  let wp = scoutWaypoints.get(id);
  if (!wp) {
    try {
      wp = new EntityWaypoint(
        e,
        sel,
        { showDead: false, showInvisible: true, showSneaking: true },
        color
      );
    } catch (_) {
      try {
        wp = new LocationWaypoint(
          {
            dimension: e.dimension,
            x: e.location.x,
            y: e.location.y + 1,
            z: e.location.z,
          },
          sel,
          color
        );
      } catch (_2) {
        return;
      }
    }
    scoutWaypoints.set(id, wp);
  } else if (typeof wp.setDimensionLocation === "function") {
    try {
      wp.setDimensionLocation({
        dimension: e.dimension,
        x: e.location.x,
        y: e.location.y + 1,
        z: e.location.z,
      });
    } catch (_) {
      /* ignore */
    }
  }
  try {
    for (const p of world.getAllPlayers()) {
      if (p.dimension.id !== e.dimension.id) continue;
      const bar = p.locatorBar;
      if (!bar) continue;
      try {
        if (typeof bar.hasWaypoint === "function" && bar.hasWaypoint(wp)) continue;
        bar.addWaypoint(wp);
      } catch (_) {
        /* limit / already exists */
      }
    }
  } catch (_) {
    /* locator optional */
  }
}

function restOnBed(e) {
  setAct(e, ACT.SLEEP);
  setWalking(e, false);
  try {
    e.isSneaking = true;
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

/**
 * Bedrock setblock helper — bare ids only (no Java block state [] syntax except ladders).
 */
function setBlock(dim, x, y, z, block) {
  let id = block;
  if (id.startsWith("minecraft:")) id = id.slice("minecraft:".length);
  // Bedrock aliases / safe swaps
  if (id === "oak_sign" || id === "oak_standing_sign") id = "standing_sign";
  if (id === "grass_path") id = "dirt_path";
  if (id === "grass" && !id.includes("block")) id = "grass_block";
  return cmd(
    dim,
    `setblock ${Math.floor(x)} ${Math.floor(y)} ${Math.floor(z)} ${id}`
  );
}

/**
 * Deposit into chest/barrel/trapped_chest via Script inventory, with
 * replaceitem fallback (more reliable on some Bedrock builds).
 */
function putInChest(dim, x, y, z, itemId, count) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const n = Math.max(1, Math.min(64, count | 0));
  // Normalize item id for Bedrock (always namespace)
  const fullId = itemId.includes(":") ? itemId : `minecraft:${itemId}`;
  try {
    const block = dim.getBlock({ x: xi, y: yi, z: zi });
    if (block) {
      const tid = block.typeId || "";
      if (
        tid.includes("chest") ||
        tid.includes("barrel") ||
        tid.includes("hopper") ||
        tid.includes("shulker")
      ) {
        // Script API: prefer bare "inventory"; some builds use namespaced id
        let inv = null;
        try {
          inv = block.getComponent("inventory");
        } catch (_) {
          inv = null;
        }
        if (!inv) {
          try {
            inv = block.getComponent("minecraft:inventory");
          } catch (_) {
            inv = null;
          }
        }
        if (inv && inv.container) {
          try {
            inv.container.addItem(new ItemStack(fullId, n));
            return true;
          } catch (_) {
            /* chest full */
          }
        }
      }
    }
  } catch (_) {
    /* fall through */
  }
  try {
    dim.spawnItem(new ItemStack(fullId, n), {
      x: xi + 0.5,
      y: yi + 1,
      z: zi + 0.5,
    });
    return true;
  } catch (_) {
    return false;
  }
}

/** Prefer hopper (feeds the one chest) then the deposit chest. */
function putInMineStore(dim, chests, itemId, count) {
  if (
    chests.mx != null &&
    putInChest(dim, chests.mx - 1, chests.my, chests.mz, itemId, count)
  ) {
    return true;
  }
  return putInChest(dim, chests.mx, chests.my, chests.mz, itemId, count);
}

/**
 * Find / cache gather + mine job chests for a village.
 * Scans plaza if registered coords missing or block is not a chest.
 */
function chestProbe(dim, x, y, z) {
  if (x == null || y == null || z == null) return "missing";
  try {
    const b = dim.getBlock({
      x: Math.floor(x),
      y: Math.floor(y),
      z: Math.floor(z),
    });
    const id = b && b.typeId ? b.typeId : "";
    if (id.includes("chest") || id.includes("barrel")) return "yes";
    return "no";
  } catch (_) {
    return "unknown";
  }
}

function resolveChests(dim, v) {
  const k = vkey(v);
  const cached = chestCache.get(k);
  if (cached && cached.mx != null && cached.gx != null) {
    const mineP = chestProbe(dim, cached.mx, cached.my, cached.mz);
    const gatherP = chestProbe(dim, cached.gx, cached.gy, cached.gz);
    // Unloaded or still present → keep cache. Never relocate a known mine.
    if (mineP !== "no" && gatherP !== "no") {
      if (v.woodX != null) cached.woodX = v.woodX;
      if (v.oreX != null) cached.oreX = v.oreX;
      if (v.foodX != null) cached.foodX = v.foodX;
      if (v.storeZ != null) cached.storeZ = v.storeZ;
      if (cached.woodX == null) cached.woodX = cached.sx;
      if (cached.oreX == null) cached.oreX = cached.sx;
      if (cached.foodX == null) cached.foodX = cached.sx;
      if (cached.storeZ == null) cached.storeZ = cached.sz;
      return cached;
    }
  }

  let gx = v.gx;
  let gy = v.gy != null ? v.gy : v.y + 1;
  let gz = v.gz;
  let mx = v.mx;
  let my = v.my != null ? v.my : v.y + 1;
  let mz = v.mz;
  let sx = v.sx;
  let sy = v.sy != null ? v.sy : v.y + 1;
  let sz = v.sz;

  const mineKnown = v.mx != null && v.mz != null;
  const gatherKnown = v.gx != null && v.gz != null;

  // Only scan when a job site was never registered (old worlds / outposts).
  if ((!mineKnown || !gatherKnown) && (chestProbe(dim, mx, my, mz) !== "yes" || chestProbe(dim, gx, gy, gz) !== "yes")) {
    const found = scanChestsNear(dim, v.x, v.y + 1, v.z, 18);
    if (found.length > 0) {
      let mine = found[0];
      let gather = found[found.length > 1 ? found.length - 1 : 0];
      for (const c of found) {
        if (nearBlock(dim, c.x, c.y, c.z, ["blast_furnace", "furnace", "smoker"])) {
          mine = c;
        }
        if (nearBlock(dim, c.x, c.y, c.z, ["composter", "barrel"])) {
          gather = c;
        }
      }
      if (!mineKnown && chestProbe(dim, mx, my, mz) !== "yes") {
        mx = mine.x;
        my = mine.y;
        mz = mine.z;
      }
      if (!gatherKnown && chestProbe(dim, gx, gy, gz) !== "yes") {
        gx = gather.x;
        gy = gather.y;
        gz = gather.z;
      }
    }
  }

  // Repair at the REGISTERED mine pad only — never invent a new plaza+8 camp.
  if (mineKnown && chestProbe(dim, mx, my, mz) === "no") {
    setBlock(dim, mx, my, mz, "chest");
    if (chestProbe(dim, mx, my, mz - 1) === "no") {
      setBlock(dim, mx, my, mz - 1, "blast_furnace");
    }
  } else if (!mineKnown && chestProbe(dim, mx, my, mz) !== "yes") {
    mx = Math.floor(v.x + 8);
    my = Math.floor(v.y + 1);
    mz = Math.floor(v.z);
    setBlock(dim, mx, my, mz, "chest");
    setBlock(dim, mx, my, mz - 1, "blast_furnace");
  }
  if (gatherKnown && chestProbe(dim, gx, gy, gz) === "no") {
    setBlock(dim, gx, gy, gz, "chest");
  } else if (!gatherKnown && chestProbe(dim, gx, gy, gz) !== "yes") {
    gx = Math.floor(v.x - 8);
    gy = Math.floor(v.y + 1);
    gz = Math.floor(v.z);
    setBlock(dim, gx, gy, gz, "chest");
    setBlock(dim, gx, gy, gz - 1, "composter");
  }
  // Storehouse primary chest (south of plaza default)
  const storeKnown = v.sx != null && v.sz != null;
  const storeP = chestProbe(dim, sx, sy, sz);
  if (storeKnown && storeP === "no") {
    setBlock(dim, sx, sy, sz, "chest");
  } else if (!storeKnown && storeP !== "yes") {
    const found = scanChestsNear(dim, v.x - 6, v.y + 1, v.z + 6, 10);
    if (found.length > 0) {
      sx = found[0].x;
      sy = found[0].y;
      sz = found[0].z;
    } else {
      sx = Math.floor(v.x - 6);
      sy = Math.floor(v.y + 1);
      sz = Math.floor(v.z + 6);
      setBlock(dim, sx, sy, sz, "chest");
      setBlock(dim, sx + 1, sy, sz, "barrel");
      setBlock(dim, sx + 2, sy, sz, "chest");
    }
  }

  v.mx = mx;
  v.my = my;
  v.mz = mz;
  v.gx = gx;
  v.gy = gy;
  v.gz = gz;
  v.sx = sx;
  v.sy = sy;
  v.sz = sz;

  // Shelf aisles (storehouse wood/ore/food) — fall back to primary store chest
  const woodX = v.woodX != null ? v.woodX : sx;
  const oreX = v.oreX != null ? v.oreX : sx;
  const foodX = v.foodX != null ? v.foodX : sx;
  const storeZ = v.storeZ != null ? v.storeZ : sz;

  const rec = {
    gx,
    gy,
    gz,
    mx,
    my,
    mz,
    sx,
    sy,
    sz,
    woodX,
    oreX,
    foodX,
    storeZ,
  };
  chestCache.set(k, rec);
  return rec;
}

function isChest(dim, x, y, z) {
  if (x == null || y == null || z == null) return false;
  try {
    const b = dim.getBlock({
      x: Math.floor(x),
      y: Math.floor(y),
      z: Math.floor(z),
    });
    const id = b && b.typeId ? b.typeId : "";
    return id.includes("chest") || id.includes("barrel");
  } catch (_) {
    return false;
  }
}

function nearBlock(dim, x, y, z, names) {
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      try {
        const b = dim.getBlock({
          x: Math.floor(x + dx),
          y: Math.floor(y),
          z: Math.floor(z + dz),
        });
        const id = (b && b.typeId) || "";
        for (const n of names) {
          if (id.includes(n)) return true;
        }
      } catch (_) {
        /* ignore */
      }
    }
  }
  return false;
}

function scanChestsNear(dim, cx, cy, cz, r) {
  const out = [];
  const y0 = Math.floor(cy);
  for (let x = Math.floor(cx - r); x <= cx + r; x += 1) {
    for (let z = Math.floor(cz - r); z <= cz + r; z += 1) {
      for (let dy = -1; dy <= 2; dy++) {
        if (isChest(dim, x, y0 + dy, z)) {
          out.push({ x, y: y0 + dy, z });
        }
      }
    }
  }
  return out;
}

function villageContaining(loc, list, pad) {
  let best = null;
  let bestD = 1e12;
  for (const v of list) {
    const half = ((v.size || 40) / 2) + pad;
    const dx = loc.x - v.x;
    const dz = loc.z - v.z;
    if (Math.abs(dx) <= half && Math.abs(dz) <= half) {
      const d = dx * dx + dz * dz;
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
  }
  return best;
}

function stampHomeVillage(e, v) {
  if (!e || !v) return;
  try {
    e.setDynamicProperty("tikimod:home_vkey", vkey(v));
  } catch (_) {
    /* optional */
  }
}

function readHomeVillage(e, list) {
  if (!e || !list || !list.length) return null;
  let homeKey = "";
  try {
    homeKey = String(e.getDynamicProperty("tikimod:home_vkey") || "");
  } catch (_) {
    homeKey = "";
  }
  if (!homeKey) {
    try {
      const raw = e.getDynamicProperty("tikimod:home_pos");
      if (typeof raw === "string" && raw.includes(",")) {
        const p = raw.split(",");
        const hl = { x: Number(p[0]), z: Number(p[2]) };
        if (Number.isFinite(hl.x) && Number.isFinite(hl.z)) {
          const hv = villageContaining(hl, list, 16);
          if (hv) {
            stampHomeVillage(e, hv);
            return hv;
          }
        }
      }
    } catch (_) {
      /* ignore */
    }
  }
  if (!homeKey) return null;
  for (const v of list) {
    if (vkey(v) === homeKey) return v;
  }
  return null;
}

function closestVillage(loc, list) {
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
  if (!best) return null;
  const half = (best.size || 40) / 2;
  const attach = Math.max(180, half + 48);
  return bestD < attach * attach ? best : null;
}

/**
 * Prefer the NPC's home grove so two towns next to each other don't steal
 * miners/gatherers. Switch only after walking inside another town's walls.
 * @param {{x:number,z:number}} loc
 * @param {import("@minecraft/server").Entity} [e]
 */
function nearestVillage(loc, e) {
  const list = listVillages();
  if (!list.length) return null;
  const inside = villageContaining(loc, list, 0);
  if (e) {
    let hired = false;
    try {
      hired = isCompanion(e);
    } catch (_) {
      hired = false;
    }
    const home = readHomeVillage(e, list);
    if (hired) {
      // Hired blades travel with the player — never re-home them into a neighbor grove.
      return home || closestVillage(loc, list);
    }
    if (home) {
      const stillHome = villageContaining(loc, [home], 2);
      if (stillHome) return home;
      // Only switch after leaving home AND standing inside another town's walls.
      if (inside && vkey(inside) !== vkey(home)) {
        stampHomeVillage(e, inside);
        return inside;
      }
      return home;
    }
    const pick = inside || closestVillage(loc, list);
    if (pick) stampHomeVillage(e, pick);
    return pick;
  }
  return inside || closestVillage(loc, list);
}

function msgNear(dim, loc, text, r = 22) {
  // Quiet night: no industry chatter after dusk
  if (isNight()) return;
  // Realm quiet mode
  try {
    if (getRealmSettings().chatQuiet) return;
  } catch (_) {
    /* ignore */
  }
  // Chat budget: max ~1 industry line per village per 15s
  try {
    const v = nearestVillage(loc);
    if (v) {
      const vk = vkey(v);
      const now = Date.now();
      if ((lastVillageChat.get(vk) || 0) + CHAT_BUDGET_MS > now) return;
      lastVillageChat.set(vk, now);
    }
  } catch (_) {
    /* ignore */
  }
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

/** Quiet-aware message that still works at night for defense only (no budget) */
function msgNearForce(dim, loc, text, r = 22) {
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

function isOutsideWalls(v, loc) {
  const half = Math.max(8, ((v.size || 40) / 2) * 0.75);
  const dx = Math.abs(loc.x - v.x);
  const dz = Math.abs(loc.z - v.z);
  return dx > half || dz > half;
}

function showHaul(e, kind) {
  if (!e) return;
  const id = String(e.id);
  let item = "minecraft:jungle_log";
  if (kind === "food") item = "minecraft:wheat";
  else if (kind === "ore" || kind === "mine") item = "minecraft:raw_iron";
  try {
    const tag =
      kind === "food"
        ? "§6food"
        : kind === "ore" || kind === "mine"
          ? "§7ore"
          : "§2timber";
    e.nameTag = `§e§lHAUL§r ${tag} §f→`;
  } catch (_) {
    /* ignore */
  }
  try {
    const eq =
      e.getComponent("equippable") || e.getComponent("minecraft:equippable");
    if (eq && eq.setEquipment) {
      eq.setEquipment(EquipmentSlot.Mainhand, new ItemStack(item, 1));
      equippedTools.set(id, "haul");
      return;
    }
  } catch (_) {
    /* replaceitem fallback */
  }
  try {
    const short = item.replace("minecraft:", "");
    if (typeof e.runCommand === "function") {
      e.runCommand(
        `replaceitem entity @s slot.weapon.mainhand 0 ${short} 1`
      );
    }
    equippedTools.set(id, "haul");
  } catch (_) {
    /* ignore */
  }
}

function hideHaul(e) {
  if (!e) return;
  const id = String(e.id);
  if (equippedTools.get(id) !== "haul") return;
  equippedTools.delete(id);
  try {
    if (!isCompanion(e)) e.nameTag = "";
  } catch (_) {
    /* ignore */
  }
  try {
    const eq =
      e.getComponent("equippable") || e.getComponent("minecraft:equippable");
    if (
      eq &&
      eq.setEquipment &&
      e.typeId !== TIKI_MINER_ID &&
      e.typeId !== TIKI_WARRIOR_ID &&
      e.typeId !== TIKI_GUARD_ID
    ) {
      eq.setEquipment(EquipmentSlot.Mainhand, undefined);
    }
  } catch (_) {
    /* ignore */
  }
  ensureProfessionTools(e);
}

function ensureProfessionTools(e) {
  const id = String(e.id);
  if (equippedTools.get(id)) return;
  let ok = false;
  try {
    const eq =
      e.getComponent("equippable") || e.getComponent("minecraft:equippable");
    if (eq && eq.setEquipment) {
      if (e.typeId === TIKI_MINER_ID) {
        eq.setEquipment(
          EquipmentSlot.Mainhand,
          new ItemStack("minecraft:iron_pickaxe", 1)
        );
        ok = true;
      } else if (e.typeId === TIKI_GATHERER_ID) {
        // Satchel is chest-wearable armor in this pack
        try {
          eq.setEquipment(
            EquipmentSlot.Chest,
            new ItemStack(CANOPY_SATCHEL_ID, 1)
          );
          ok = true;
        } catch (_s) {
          eq.setEquipment(
            EquipmentSlot.Mainhand,
            new ItemStack("minecraft:shears", 1)
          );
          ok = true;
        }
      } else if (e.typeId === TIKI_WARRIOR_ID || e.typeId === TIKI_GUARD_ID) {
        try {
          eq.setEquipment(
            EquipmentSlot.Mainhand,
            new ItemStack(GROVE_SPEAR_ID || "minecraft:wooden_sword", 1)
          );
        } catch (_sp) {
          eq.setEquipment(
            EquipmentSlot.Mainhand,
            new ItemStack("minecraft:wooden_sword", 1)
          );
        }
        ok = true;
      }
    }
  } catch (_) {
    /* fall through to replaceitem */
  }
  // Bedrock replaceitem fallback (works even without equippable component)
  if (!ok && typeof e.runCommand === "function") {
    try {
      const type = e.typeId;
      if (type === TIKI_MINER_ID) {
        e.runCommand(
          "replaceitem entity @s slot.weapon.mainhand 0 iron_pickaxe 1"
        );
      } else if (type === TIKI_GATHERER_ID) {
        e.runCommand(
          `replaceitem entity @s slot.armor.chest 0 ${CANOPY_SATCHEL_ID} 1`
        );
      } else if (type === TIKI_WARRIOR_ID || type === TIKI_GUARD_ID) {
        e.runCommand(
          "replaceitem entity @s slot.weapon.mainhand 0 wooden_sword 1"
        );
      }
    } catch (_) {
      /* mark done so we don't spam */
    }
  }
  equippedTools.set(id, true);
}

/** Deposit into a specific store shelf (wood / ore / food). */
function putOnShelf(dim, chests, kind, itemId, n) {
  const z = chests.storeZ != null ? chests.storeZ : chests.sz;
  const y = chests.sy != null ? chests.sy : chests.y;
  let x = chests.sx;
  if (kind === "wood" && chests.woodX != null) x = chests.woodX;
  if (kind === "ore" && chests.oreX != null) x = chests.oreX;
  if (kind === "food" && chests.foodX != null) x = chests.foodX;
  return putInChest(dim, x, y, z, itemId, n);
}

function announceRequests(dim, v, sup, chests) {
  if (isNight()) return;
  const vk = vkey(v);
  const now = Date.now();
  if ((lastRequestAt.get(vk) || 0) + REQUEST_COOLDOWN_MS > now) return;
  const needs = [];
  if ((sup.storeWood || 0) < 6 || (sup.wood || 0) < 2) {
    needs.push("§ewood§r for walls & mine supports");
  }
  if ((sup.storeOre || 0) < 8) needs.push("§7stone/ore§r for upgrades");
  if ((sup.storeFood || 0) < 4) needs.push("§afood§r for the people");
  try {
    const ms = getMineState(`${Math.floor(v.x)},${Math.floor(v.z)}`);
    const need = nextTownUpgradeNeed(v, sup, ms.shaft || 0);
    if (!need.done) {
      needs.push(
        need.ready
          ? `§atier ${need.want} walls ready§r`
          : `§6tier ${need.want}§r (${need.costW} wood / ${need.costO} ore)`
      );
    }
  } catch (_) {
    /* optional */
  }
  if (needs.length === 0) return;
  lastRequestAt.set(vk, now);
  const board =
    v.offerX != null
      ? { x: v.offerX, y: v.y + 1, z: v.offerZ }
      : v.boardX != null
        ? { x: v.boardX, y: v.y + 1, z: v.boardZ }
        : { x: chests.sx, y: chests.sy, z: chests.sz };
  msgNear(
    dim,
    board,
    `§e§lOffering court / board:§r Need ${needs.join(", ")}.`,
    28
  );
}

function tryDefenseCall(dim, v, warriors) {
  if (!warriors || warriors.length === 0) return;
  const vk = vkey(v);
  const now = Date.now();
  let monsters = [];
  try {
    monsters = dim.getEntities({
      location: { x: v.x, y: v.y + 1, z: v.z },
      maxDistance: 28,
      families: ["monster"],
    });
  } catch (_) {
    try {
      monsters = dim.getEntities({
        location: { x: v.x, y: v.y + 1, z: v.z },
        maxDistance: 28,
      }).filter((en) => {
        try {
          const id = en.typeId || "";
          return (
            id.includes("zombie") ||
            id.includes("skeleton") ||
            id.includes("creeper") ||
            id.includes("spider") ||
            id.includes("pillager")
          );
        } catch (_) {
          return false;
        }
      });
    } catch (_2) {
      monsters = [];
    }
  }
  if (!monsters || monsters.length === 0) {
    lastAllClear.set(vk, true);
    return;
  }
  lastAllClear.set(vk, false);
  if ((lastDefenseAt.get(vk) || 0) + DEFENSE_COOLDOWN_MS > now) return;
  lastDefenseAt.set(vk, now);

  // Ranged overlay: xz 8–18 spawnEntity tikimod:grove_dart + shoot; <8 melee.
  let dartTier = 0;
  try {
    dartTier = (getTownUpgrade(v).tier || 0);
  } catch (_) {
    dartTier = 0;
  }
  if (dartTier >= 1) {
    let shots = 0;
    for (const warrior of warriors) {
      if (shots >= 2) break;
      try {
        if (!warrior || !warrior.isValid) continue;
        const lastShot = dartShotAt.get(warrior) || 0;
        if (lastShot + 1500 > now) continue;
        let nearest = null;
        let best = 1e9;
        const wloc = warrior.location;
        for (const m of monsters) {
          try {
            if (!m || !m.isValid) continue;
            const dx = wloc.x - m.location.x;
            const dz = wloc.z - m.location.z;
            const d = Math.sqrt(dx * dx + dz * dz);
            if (d < best) {
              best = d;
              nearest = m;
            }
          } catch (_) {
            /* skip */
          }
        }
        if (!nearest || best < 8 || best > 18) continue;
        const head = warrior.getHeadLocation();
        let th = nearest.location;
        try {
          th = nearest.getHeadLocation();
        } catch (_) {
          th = nearest.location;
        }
        const vx = th.x - head.x;
        const vy = th.y - head.y;
        const vz = th.z - head.z;
        const len = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1;
        const dart = dim.spawnEntity("tikimod:grove_dart", head);
        const comp = dart.getComponent("minecraft:projectile");
        if (!comp) continue;
        comp.owner = warrior;
        comp.shoot(
          { x: (vx / len) * 1.8, y: (vy / len) * 1.8, z: (vz / len) * 1.8 },
          { uncertainty: 2 }
        );
        dartShotAt.set(warrior, now);
        setAct(warrior, ACT.WORK);
        try {
          dim.playSound("random.bow", head, { volume: 0.4, pitch: 1 });
        } catch (_) {
          /* ignore */
        }
        shots += 1;
      } catch (_) {
        /* LocationInUnloadedChunkError / LocationOutOfWorldBoundariesError */
      }
    }
  }

  // Inside breach: let BP melee fight — do NOT pull warriors to walls
  let inside = false;
  let outside = false;
  for (const m of monsters) {
    try {
      if (isOutsideWalls(v, m.location)) outside = true;
      else inside = true;
    } catch (_) {
      outside = true;
    }
  }

  if (inside && !outside) {
    warriors.forEach((w) => {
      setAct(w, ACT.WORK); // combat anim bias; BP hunts
    });
    msgNearForce(
      dim,
      { x: v.x, y: v.y + 1, z: v.z },
      "§c§lBreach!§r §7Monsters inside the grove — hold the plaza!§r",
      32
    );
    playFx(
      dim,
      { x: v.x, y: v.y + 2, z: v.z },
      "mob.villager.no",
      "minecraft:villager_angry"
    );
    return;
  }

  // Outside walls: bias warriors to wall midpoints
  const half = (v.size || 40) / 2 - 1;
  const walls = [
    { x: v.x, z: v.z - half },
    { x: v.x, z: v.z + half },
    { x: v.x - half, z: v.z },
    { x: v.x + half, z: v.z },
  ];
  warriors.forEach((w, i) => {
    const spot = walls[i % walls.length];
    setAct(w, ACT.WORK);
    setGoal(w, spot.x, v.y + 1, spot.z, "defend");
    microNudge(w, dim, spot.x, v.y + 1, spot.z);
  });
  msgNearForce(
    dim,
    { x: v.x, y: v.y + 1, z: v.z },
    "§c§lDefense call!§r §7Warriors to the walls — monsters near the grove!§r",
    32
  );
  playFx(
    dim,
    { x: v.x, y: v.y + 2, z: v.z },
    "mob.villager.no",
    "minecraft:villager_angry"
  );
}

/** Build dirt_path toward nearest other village (outpost ↔ capital roads). */
function buildOutpostRoad(dim, v) {
  const list = listVillages();
  let best = null;
  let bestD = 1e12;
  for (const o of list) {
    if (Math.floor(o.x) === Math.floor(v.x) && Math.floor(o.z) === Math.floor(v.z)) {
      continue;
    }
    const dx = o.x - v.x;
    const dz = o.z - v.z;
    const d = dx * dx + dz * dz;
    if (d < bestD && d > 80 * 80 && d < 400 * 400) {
      bestD = d;
      best = o;
    }
  }
  if (!best) return;
  const vk = vkey(v);
  const step = (outpostRoadStep.get(vk) || 0) + 1;
  if (step > 120) return;
  outpostRoadStep.set(vk, step);
  const t = step / 120;
  const x = Math.floor(v.x + (best.x - v.x) * t);
  const z = Math.floor(v.z + (best.z - v.z) * t);
  const y = Math.floor(v.y);
  try {
    const g = dim.getBlock({ x, y, z });
    const id = (g && g.typeId) || "";
    if (
      id.includes("grass") ||
      id.includes("dirt") ||
      id.includes("path") ||
      id.includes("sand")
    ) {
      setBlock(dim, x, y, z, "dirt_path");
      if (step % 8 === 0 && canBuildAt(dim, x, y + 1, z)) {
        setBlock(dim, x, y + 1, z, "tikimod:tiki_torch");
      }
    }
  } catch (_) {
    /* ignore */
  }
}

/**
 * Farmer: walk to plot → tend/plant → carry harvest to food shelf (presence).
 * Mirrors vanilla villager: work site then storage, not remote chest fill.
 */
function runFarmer(dim, v, e, sup, chests) {
  ensureJobSeeds(e);
  const fx = v.fx != null ? v.fx : v.x - 10;
  const fz = v.fz != null ? v.fz : v.z;
  const fy = v.fy != null ? v.fy : v.y + 1;
  const foodX = chests.foodX != null ? chests.foodX : chests.sx;
  const foodY = chests.foodY != null ? chests.foodY : chests.sy;
  const foodZ = chests.foodZ != null ? chests.foodZ : chests.sz;
  const eid = String(e.id);
  const pending = carryPending.get(eid);

  // Deposit walk — after harvest, must reach shelf like a real villager
  if (pending && pending.kind === "food") {
    setAct(e, ACT.CARRY);
    if (!atOrSteer(e, dim, foodX, foodY, foodZ, "store", 5)) return;
    for (const [id, n] of pending.items) {
      putOnShelf(dim, chests, "food", id, n);
    }
    interactWork(dim, e, foodX, foodY, foodZ, "chest");
    carryPending.delete(eid);
    hideHaul(e);
    setAct(e, ACT.WORK);
    setWalking(e, false);
    if (Math.random() < 0.2) {
      playFx(dim, e.location, null, "minecraft:villager_happy");
    }
    return;
  }

  setAct(e, ACT.WORK);
  // Soft clear one cell toward farm pad if blocked (design §8.1)
  try {
    if (!nearEnough(e, fx, fz, 10) && canSoftClear(`farm:${eid}`)) {
      clearTowardGoal(
        e,
        dim,
        { x: fx, y: fy, z: fz },
        "farmer",
        1,
        setBlock
      );
    }
  } catch (_) {
    /* ignore */
  }

  // Walk to one crop cell, tend that cell — not remote 6x6 from the pad.
  let cell = farmCells.get(eid);
  if (!cell || cell.until < Date.now()) {
    const cx = Math.floor(fx + (Math.random() * 6 - 3));
    const cz = Math.floor(fz + (Math.random() * 6 - 3));
    cell = { x: cx + 0.5, y: fy, z: cz + 0.5, until: Date.now() + 18000 };
    farmCells.set(eid, cell);
  }
  if (!atOrSteer(e, dim, cell.x, cell.y, cell.z, "farm", 2.6)) return;

  // Clear one soft plant on the cell
  try {
    clearAccessCell(dim, Math.floor(cell.x), Math.floor(cell.y), Math.floor(cell.z), "farmer", setBlock);
  } catch (_) {
    /* ignore */
  }

  let tended = 0;
  const x = Math.floor(cell.x);
  const z = Math.floor(cell.z);
  const y = Math.floor(v.y);
  try {
    const soil = dim.getBlock({ x, y, z });
    const above = dim.getBlock({ x, y: y + 1, z });
    const sid = (soil && soil.typeId) || "";
    const aid = (above && above.typeId) || "";
    if (sid.includes("dirt") || sid.includes("grass_block") || sid === "minecraft:grass") {
      setBlock(dim, x, y, z, "farmland");
      tended++;
    }
    if (aid.includes("wheat")) {
      setBlock(dim, x, y + 1, z, "air");
      setBlock(dim, x, y + 1, z, "wheat");
      tended++;
    } else if (
      (sid.includes("farmland") || sid.includes("dirt")) &&
      (aid.includes("air") || aid === "")
    ) {
      setBlock(dim, x, y + 1, z, "wheat");
      tended++;
    }
  } catch (_) {
    /* ignore */
  }
  if (tended > 0) {
    interactWork(dim, e, cell.x, cell.y, cell.z, "farm");
    tryPickupNearby(e, dim, ["wheat", "seed", "carrot", "potato", "beetroot"], 4);
    farmCells.delete(eid);
  }

  const foodLow = (sup.storeFood || 0) < 12;
  const vk = vkey(v);
  const now = Date.now();
  if (!foodLow && (lastFarmAt.get(vk) || 0) + FARM_HARVEST_COOLDOWN_MS > now) {
    return;
  }
  if ((sup.storeFood || 0) >= 24) return;

  lastFarmAt.set(vk, now);
  sup.storeFood = (sup.storeFood || 0) + 2;
  sup.food = (sup.food || 0) + 1;
  // Carry to shelf next pulses (don't remote-fill chests)
  carryPending.set(eid, {
    kind: "food",
    items: [
      ["minecraft:wheat", 2],
      ["tikimod:canopy_fruit", 1],
    ],
    until: now + 60000,
  });
  showHaul(e, "food");
  setAct(e, ACT.CARRY);
  atOrSteer(e, dim, foodX, foodY, foodZ, "store", 5);
}

/**
 * Fluid village walking (v2.5):
 * - Mid-range: trust BP follow_mob pathfinding; only face + light impulse
 * - Far / stuck: small assist steps (do not hop across town)
 * - walking property keeps walk anim while pathing
 */
function distXZ(ax, az, bx, bz) {
  const dx = ax - bx;
  const dz = az - bz;
  return Math.sqrt(dx * dx + dz * dz);
}

function nearEnough(e, x, z, maxD) {
  try {
    return distXZ(e.location.x, e.location.z, x, z) <= maxD;
  } catch (_) {
    return false;
  }
}

/** Yaw facing +X/+Z direction (Bedrock degrees). */
function yawToward(dx, dz) {
  return (Math.atan2(-dx, dz) * 180) / Math.PI;
}

function isHazardId(id) {
  if (!id) return false;
  const s = String(id);
  return (
    s.includes("fire") ||
    s.includes("lava") ||
    s.includes("magma") ||
    s.includes("campfire") ||
    s.includes("cactus") ||
    s.includes("wither_rose") ||
    s.includes("powder_snow")
  );
}

function isPassableId(id) {
  if (!id || id === "minecraft:air" || id.endsWith(":air")) return true;
  if (isHazardId(id)) return false;
  if (id.includes("grass_block") || id.includes("dirt_path")) return false;
  return (
    id.includes("ladder") ||
    id.includes("torch") ||
    id.includes("carpet") ||
    id.includes("pressure") ||
    id.includes("flower") ||
    id.includes("tall_grass") ||
    id.includes("short_grass") ||
    id.includes("fern") ||
    id.includes("rail") ||
    id.includes("door") ||
    id.includes("sign") ||
    id.includes("button") ||
    id.includes("vine") ||
    id.includes("snow_layer") ||
    (id.includes("grass") && !id.includes("block") && !id.includes("path"))
  );
}

function isLadderId(id) {
  return !!(id && id.includes("ladder"));
}

/** True if feet-level block is non-solid air-ish for stepping. */
function canStandAt(dim, x, y, z) {
  try {
    const feet = dim.getBlock({ x: Math.floor(x), y: Math.floor(y), z: Math.floor(z) });
    const head = dim.getBlock({
      x: Math.floor(x),
      y: Math.floor(y) + 1,
      z: Math.floor(z),
    });
    const below = dim.getBlock({
      x: Math.floor(x),
      y: Math.floor(y) - 1,
      z: Math.floor(z),
    });
    const fid = (feet && feet.typeId) || "minecraft:air";
    const hid = (head && head.typeId) || "minecraft:air";
    const bid = (below && below.typeId) || "minecraft:air";
    if (isHazardId(fid) || isHazardId(hid) || isHazardId(bid)) return false;
    const onLadder = isLadderId(fid) || isLadderId(bid);
    const clear = isPassableId(fid);
    const headClear =
      isPassableId(hid) || hid.includes("fence") || hid.includes("sign");
    const solidBelow =
      onLadder ||
      (bid !== "minecraft:air" &&
        !bid.includes("water") &&
        !bid.includes("lava") &&
        !bid.includes("torch") &&
        !isPassableId(bid));
    return clear && headClear && solidBelow;
  } catch (_) {
    return false;
  }
}

function canClimbAt(dim, x, y, z) {
  try {
    const b = dim.getBlock({
      x: Math.floor(x),
      y: Math.floor(y),
      z: Math.floor(z),
    });
    const id = (b && b.typeId) || "minecraft:air";
    return isPassableId(id) || isLadderId(id);
  } catch (_) {
    return false;
  }
}

function safeTeleport(e, dim, x, y, z, extra = {}) {
  // Air with no floor is not a stand — ladder/footing only (not generic passable)
  if (!canStandAt(dim, x, y, z)) return false;
  try {
    e.teleport(
      { x, y, z },
      { dimension: dim, keepVelocity: false, ...extra }
    );
    return true;
  } catch (_) {
    return false;
  }
}

/** Face a point without moving (helps BP path + walk look). */
/** Civic NPCs glance/wave at a nearby tiki — villager-like socialize. */
function trySocialGlance(dim, e) {
  try {
    if (
      e.typeId === TIKI_MINER_ID ||
      e.typeId === TIKI_GATHERER_ID ||
      e.typeId === TIKI_BOSS_ID
    ) {
      return;
    }
    const id = String(e.id);
    const now = Date.now();
    if ((lastWave.get(id) || 0) + 16000 > now) return;
    const others = dim.getEntities({
      location: e.location,
      maxDistance: 2.8,
      families: ["tiki"],
    });
    if (!others || others.length < 2) return;
    lastWave.set(id, now);
    setAct(e, ACT.WAVE);
  } catch (_) {
    /* ignore */
  }
}

/** Soft step-apart so plaza crowds don't stack in one block. Skip ladder climbs. */
function tryUncrowd(e, dim) {
  try {
    const feet = dim.getBlock({
      x: Math.floor(e.location.x),
      y: Math.floor(e.location.y),
      z: Math.floor(e.location.z),
    });
    const fid = (feet && feet.typeId) || "";
    if (fid.includes("ladder")) return;
    const others = dim.getEntities({
      location: e.location,
      maxDistance: 1.15,
      families: ["tiki"],
    });
    if (!others || others.length < 2) return;
    const loc = e.location;
    let ax = 0;
    let az = 0;
    let n = 0;
    for (const o of others) {
      if (!o || String(o.id) === String(e.id)) continue;
      ax += loc.x - o.location.x;
      az += loc.z - o.location.z;
      n++;
    }
    if (n === 0) return;
    if (ax === 0 && az === 0) {
      ax = (Math.random() - 0.5) * 0.4;
      az = (Math.random() - 0.5) * 0.4;
    }
    e.applyImpulse({
      x: (ax / n) * 0.09,
      y: 0,
      z: (az / n) * 0.09,
    });
  } catch (_) {
    /* ignore */
  }
}

function faceToward(e, dim, tx, tz) {
  try {
    const loc = e.location;
    const yaw = yawToward(tx - loc.x, tz - loc.z);
    lastWalkYaw.set(String(e.id), yaw);
    e.teleport(loc, {
      dimension: dim,
      rotation: { x: 0, y: yaw },
      keepVelocity: true,
    });
  } catch (_) {
    /* ignore */
  }
}

/**
 * Worksite interact vanity — sound + particles at job objects.
 * @param {"farm"|"mine"|"chest"|"tree"|"bed"} kind
 */
function interactWork(dim, e, x, y, z, kind) {
  try {
    const loc = {
      x: (x != null ? x : e.location.x) + 0.5,
      y: (y != null ? y : e.location.y) + 0.2,
      z: (z != null ? z : e.location.z) + 0.5,
    };
    faceToward(e, dim, loc.x, loc.z);
    if (kind === "farm") {
      playFx(dim, loc, "dig.grass", "minecraft:crop_growth_emitter");
    } else if (kind === "mine") {
      playFx(dim, loc, "dig.stone", "minecraft:critical_hit_emitter");
    } else if (kind === "chest") {
      playFx(dim, loc, "random.chestopen", "minecraft:villager_happy");
    } else if (kind === "tree") {
      playFx(dim, loc, "dig.wood", "minecraft:crop_growth_emitter");
    } else {
      playFx(dim, loc, null, "minecraft:villager_happy");
    }
  } catch (_) {
    /* ignore */
  }
}

/** Give farmer/villager wheat seeds once so BP harvest_farm_block can plant. */
function ensureJobSeeds(e) {
  const id = String(e.id);
  if (seedsGiven.get(id)) return;
  seedsGiven.set(id, true);
  try {
    const inv = e.getComponent("inventory");
    if (inv && inv.container) {
      inv.container.addItem(new ItemStack("minecraft:wheat_seeds", 16));
      return;
    }
  } catch (_) {
    /* ignore */
  }
  try {
    const dim = e.dimension;
    const loc = e.location;
    // fallback: drop at feet then BP pickup can grab
    dim.spawnItem(
      new ItemStack("minecraft:wheat_seeds", 8),
      { x: loc.x, y: loc.y + 0.5, z: loc.z }
    );
  } catch (_) {
    /* ignore */
  }
}

/**
 * Script-assisted ground loot (supplements BP pickup_items).
 * Collects matching item entities near the NPC (despawn item, queue for job use).
 */
function tryPickupNearby(e, dim, nameIncludes, maxDist = 4) {
  try {
    const loc = e.location;
    const items = dim.getEntities({
      location: loc,
      maxDistance: maxDist,
      type: "minecraft:item",
    });
    let n = 0;
    for (const it of items || []) {
      if (n >= 4) break;
      try {
        const stack = it.getComponent("item")?.itemStack;
        const tid = (stack && stack.typeId) || "";
        if (!tid) continue;
        const ok = nameIncludes.some((s) => tid.includes(s));
        if (!ok) continue;
        try {
          const bag = e.getComponent("inventory")?.container;
          if (bag && stack) bag.addItem(stack);
        } catch (_) {
          /* warrior/chief have no inventory */
        }
        it.remove();
        n++;
      } catch (_) {
        /* ignore one item */
      }
    }
    if (n > 0) {
      playFx(dim, e.location, "random.pop", null);
      return n;
    }
  } catch (_) {
    /* ignore */
  }
  return 0;
}

/**
 * Map entity type → PATHING clear role (R-A residual).
 * Miners use miner_path on approach/stuck — soft+soil only, never stone.
 * Full diggable stone is worksite-only (advanceMine / task dig with role miner).
 */
function accessRoleFor(e) {
  try {
    if (e.typeId === TIKI_MINER_ID) return "miner_path";
    // Gatherers never strip logs on the commute — walls are jungle_log.
    // Tree felling is forestry.fellTreeImmediate only.
    if (e.typeId === TIKI_GATHERER_ID) return "path";
    if (e.typeId === TIKI_VILLAGER_ID) {
      return "path";
    }
  } catch (_) {
    /* ignore */
  }
  return "path";
}

/**
 * One fluid walk assist step.
 * Mid-range: face + impulse only (BP follow_mob does real path).
 * Far/stuck: clear soft blocks / place footing, then small teleport step.
 * @param {boolean} [rescue]
 */
function fluidWalk(e, dim, tx, ty, tz, rescue = false) {
  try {
    const loc = e.location;
    const dx = tx - loc.x;
    const dy = (ty != null ? ty : loc.y) - loc.y;
    const dz = tz - loc.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    const id = String(e.id);
    const now = Date.now();
    // DESIGNER B′ / §3.7: XZ tight must NOT silent-exit when |dy| large (all NPCs).
    if (dist < 1.6) {
      if (Math.abs(dy) > 1.2) {
        if ((lastNudge.get(id) || 0) + 280 > now) {
          setWalking(e, true);
          return false;
        }
        lastNudge.set(id, now);
        setWalking(e, true);
        try {
          e.applyImpulse({
            x: 0,
            y: Math.max(-0.12, Math.min(0.12, Math.sign(dy) * 0.1)),
            z: 0,
          });
        } catch (_) {
          /* ignore */
        }
        // Micro-TP ≤0.85 when |dy|>2.0 (B′) or rescue — never full-depth TP
        if (rescue || Math.abs(dy) > 2.0) {
          const hop = Math.max(-0.85, Math.min(0.85, dy));
          const ny = loc.y + hop;
          if (canStandAt(dim, loc.x, ny, loc.z)) {
            try {
              e.teleport(
                { x: loc.x, y: ny, z: loc.z },
                { dimension: dim, keepVelocity: false }
              );
            } catch (_) {
              /* ignore */
            }
          }
        }
        return true;
      }
      setWalking(e, false);
      return false;
    }

    const inv = dist > 0.001 ? 1 / dist : 0;
    const nx = dx * inv;
    const nz = dz * inv;
    setWalking(e, true);
    faceToward(e, dim, tx, tz);

    // Path access: clear individual soft (or miner solid) blocks / place footing
    // when stuck, far, or destination cell is blocked — paced 1–3 ops.
    if (rescue || dist >= 12) {
      try {
        clearPathAccess(
          dim,
          { x: loc.x, y: loc.y, z: loc.z },
          { x: tx, y: ty != null ? ty : loc.y, z: tz },
          accessRoleFor(e),
          setBlock
        );
      } catch (_) {
        /* optional */
      }
    }

    // Mid-range: let BP navigation work; only gentle impulse (no teleport fight)
    if (!rescue && dist < 28) {
      if ((lastNudge.get(id) || 0) + 250 > now) return false;
      lastNudge.set(id, now);
      try {
        e.applyImpulse({
          x: nx * 0.11,
          y: Math.max(-0.01, Math.min(0.05, dy * 0.015)),
          z: nz * 0.11,
        });
      } catch (_) {
        /* ignore */
      }
      return true;
    }

    // Far or rescue: small assist steps toward goal
    const minGap = rescue ? 220 : 280;
    if ((lastNudge.get(id) || 0) + minGap > now) {
      try {
        e.applyImpulse({ x: nx * 0.1, y: 0.02, z: nz * 0.1 });
      } catch (_) {
        /* ignore */
      }
      return false;
    }
    lastNudge.set(id, now);

    const step = rescue
      ? Math.min(2.8, Math.max(1.3, dist * 0.18))
      : dist > 48
        ? Math.min(1.1, WALK_STEP_FAR + 0.2)
        : WALK_STEP_FAR;

    const tryAngles = [0, 0.55, -0.55, 1.0, -1.0];
    let dest = null;
    for (const a of tryAngles) {
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const rx = nx * cos - nz * sin;
      const rz = nx * sin + nz * cos;
      const px = loc.x + rx * step;
      const pz = loc.z + rz * step;
      let py = loc.y;
      if (Math.abs(dy) > 0.5) {
        py = loc.y + Math.max(-0.85, Math.min(0.85, Math.sign(dy) * 0.4));
      }
      // If blocked, try clearPathAccess toward this cell then re-check
      if (!canStandAt(dim, px, py, pz)) {
        try {
          applyAccessAlongPath(
            dim,
            loc,
            { x: px, y: py, z: pz },
            accessRoleFor(e),
            dimGetBlockFn(dim),
            setBlock,
            2
          );
        } catch (_) {
          /* ignore */
        }
      }
      if (canStandAt(dim, px, py, pz)) {
        dest = { x: px, y: py, z: pz, rx, rz };
        break;
      }
    }
    if (!dest) return false;

    const yaw = yawToward(dest.rx, dest.rz);
    if (
      !safeTeleport(e, dim, dest.x, dest.y, dest.z, {
        rotation: { x: 0, y: yaw },
      })
    ) {
      return false;
    }
    try {
      e.applyImpulse({ x: dest.rx * 0.07, y: 0.02, z: dest.rz * 0.07 });
    } catch (_) {
      /* ignore */
    }
    return true;
  } catch (_) {
    return false;
  }
}

/** @deprecated name kept for call sites — delegates to fluidWalk */
function microNudge(e, dim, tx, ty, tz) {
  return fluidWalk(e, dim, tx, ty, tz, false);
}

/** Blocks the grove must never destroy (walls, builds, town fabric). town_fabric_protect */
function isProtectedId(id) {
  if (!id || id === "minecraft:air") return false;
  return (
    id.includes("fence") ||
    id.includes("wall") ||
    id.includes("plank") ||
    id.includes("door") ||
    id.includes("gate") ||
    id.includes("chest") ||
    id.includes("furnace") ||
    id.includes("blast") ||
    id.includes("smoker") ||
    id.includes("composter") ||
    id.includes("bed") ||
    id.includes("ladder") ||
    id.includes("rail") ||
    id.includes("torch") ||
    id.includes("tikimod:tiki_wood") ||
    id.includes("tikimod:tiki_torch") ||
    id.includes("cobblestone") ||
    id.includes("stone_brick") ||
    id.includes("mossy") ||
    id.includes("sign")
  );
}

function canBuildAt(dim, x, y, z) {
  try {
    const here = dim.getBlock({ x, y, z });
    const below = dim.getBlock({ x, y: y - 1, z });
    const id = (here && here.typeId) || "minecraft:air";
    const bid = (below && below.typeId) || "minecraft:air";
    if (isProtectedId(id)) return false;
    if (!id.includes("air") && !id.includes("grass") && !id.includes("flower")) {
      return false;
    }
    if (bid.includes("air")) return false;
    if (isProtectedId(bid) && bid.includes("fence")) return false;
    return true;
  } catch (_) {
    return false;
  }
}

// ---------- FX (Bedrock-safe sound + particle IDs only) ----------
/** Map friendly names → known-good Bedrock sound events */
const BEDROCK_SOUNDS = {
  "dig.stone": "dig.stone",
  "dig.wood": "dig.wood",
  "fire.ignite": "fire.ignite",
  "mob.villager.yes": "mob.villager.yes",
  "random.levelup": "random.levelup",
};

/** Prefer particles known on Bedrock Script API */
const BEDROCK_PARTICLES = {
  "minecraft:villager_happy": "minecraft:villager_happy",
  "minecraft:basic_flame_particle": "minecraft:basic_flame_particle",
  "minecraft:heart_particle": "minecraft:heart_particle",
  "minecraft:critical_hit_emitter": "minecraft:critical_hit_emitter",
  "minecraft:crop_growth_emitter": "minecraft:crop_growth_emitter",
  "minecraft:totem_particle": "minecraft:totem_particle",
  "minecraft:villager_angry": "minecraft:villager_angry",
  "minecraft:falling_dust_sand_particle": "minecraft:falling_dust_sand_particle",
  "minecraft:basic_smoke_particle": "minecraft:basic_smoke_particle",
  "minecraft:spore_blossom_shower_particle": "minecraft:spore_blossom_shower_particle",
  "minecraft:endrod": "minecraft:endrod",
  "minecraft:evocation_fang_particle": "minecraft:evocation_fang_particle",
  "minecraft:campfire_smoke_particle": "minecraft:campfire_smoke_particle",
  "minecraft:redstone_ore_dust_particle": "minecraft:redstone_ore_dust_particle",
  "minecraft:water_drip_particle": "minecraft:water_drip_particle",
};

function playFx(dim, loc, sound, particle) {
  if (!dim || !loc) return;
  const pos = {
    x: loc.x,
    y: (loc.y != null ? loc.y : 64) + 0.4,
    z: loc.z,
  };
  if (sound) {
    const sid = BEDROCK_SOUNDS[sound] || sound;
    try {
      dim.playSound(sid, pos, {
        volume: 0.7,
        pitch: 0.95 + Math.random() * 0.1,
      });
    } catch (_) {
      try {
        dim.runCommand(
          `playsound ${sid} @a ${Math.floor(pos.x)} ${Math.floor(pos.y)} ${Math.floor(pos.z)} 0.7 1`
        );
      } catch (_2) {
        /* ignore */
      }
    }
  }
  if (particle) {
    const pid =
      BEDROCK_PARTICLES[particle] || "minecraft:villager_happy";
    try {
      dim.spawnParticle(pid, pos);
    } catch (_) {
      /* optional on some builds */
    }
  }
}

// ---------- Job claims (multi-crew) ----------
function claimJob(v, role, e, maxSlots) {
  const vk = vkey(v);
  const eid = String(e.id);
  // already claimed?
  for (let s = 0; s < maxSlots; s++) {
    const k = `${vk}:${role}:${s}`;
    if (jobClaims.get(k) === eid) return true;
  }
  // free slot?
  for (let s = 0; s < maxSlots; s++) {
    const k = `${vk}:${role}:${s}`;
    if (!jobClaims.has(k)) {
      jobClaims.set(k, eid);
      return true;
    }
  }
  return false;
}

/**
 * Unloaded NPCs keep their jobs. Only drop claims for groves that no longer
 * exist in the village list — deaths go through noteNpcDeath.
 * @param {Set<string>} [_aliveIds]
 */
function releaseStaleClaims(_aliveIds) {
  void _aliveIds;
  let live = null;
  try {
    live = new Set();
    for (const v of listVillages()) live.add(vkey(v));
  } catch (_) {
    return;
  }
  if (!live.size) return;
  for (const k of [...jobClaims.keys()]) {
    const vk = String(k).split(":")[0];
    if (!live.has(vk)) jobClaims.delete(k);
  }
}

/** Real death (entityDie) — free job slots, beds, and assist maps. */
function noteNpcDeath(id) {
  if (!id) return;
  const eid = String(id);
  for (const [k, owner] of [...jobClaims.entries()]) {
    if (owner === eid) jobClaims.delete(k);
  }
  adultJobSeeded.delete(eid);
  releaseLeash(eid);
  npcGoals.delete(eid);
  lastPos.delete(eid);
  workClockIn.delete(eid);
  carryPending.delete(eid);
  lastNudge.delete(eid);
  equippedTools.delete(eid);
  climbBackoff.delete(eid);
  lastClimbProg.delete(eid);
  lastClimbHop.delete(eid);
  lastMineDeliverAt.delete(eid);
  farmCells.delete(eid);
  lastMineTarget.delete(eid);
  seedsGiven.delete(eid);
  lastWalkYaw.delete(eid);
  lastWave.delete(eid);
  scoutWaypoints.delete(eid);
  try {
    releaseDeadPOIClaim(eid);
  } catch (_) {
    /* optional */
  }
}

// ---------- Beds ----------
function findNearbyBed(dim, cx, cy, cz, r) {
  const y0 = Math.floor(cy);
  for (let x = Math.floor(cx - r); x <= cx + r; x++) {
    for (let z = Math.floor(cz - r); z <= cz + r; z++) {
      // Cover stilt (oy+4) and lookout (oy+6); claimed POI is still preferred.
      for (let dy = 0; dy <= 6; dy++) {
        try {
          const b = dim.getBlock({ x, y: y0 + dy, z });
          if (b && b.typeId && b.typeId.includes("bed")) {
            return { x: x + 0.5, y: y0 + dy, z: z + 0.5 };
          }
        } catch (_) {
          /* ignore */
        }
      }
    }
  }
  return null;
}

function runNightSleep(dim, v, e) {
  // Boss stays on pad — sleep pose only
  if (e.typeId === TIKI_BOSS_ID) {
    setAct(e, ACT.SLEEP);
    setWalking(e, false);
    return;
  }
  // Prefer claimed bed POI (villager-like link), else nearest free bed
  let bed = null;
  try {
    const claimed = getBedPOI(v, e);
    if (claimed) bed = { x: claimed.x, y: claimed.y, z: claimed.z };
  } catch (_) {
    /* ignore */
  }
  if (!bed) bed = findNearbyBed(dim, v.x, v.y + 1, v.z, 36);
  if (!bed) {
    if (!atOrSteer(e, dim, v.x, v.y + 1, v.z, "plaza", 6)) {
      setAct(e, ACT.IDLE);
      return;
    }
    restOnBed(e);
    return;
  }
  if (!atOrSteer(e, dim, bed.x, bed.y, bed.z, "bed", 2.5)) {
    setAct(e, ACT.IDLE);
    return;
  }
  restOnBed(e);
}

// ---------- Food → baby (no breedable component) ----------
function countFoodInChest(dim, x, y, z) {
  try {
    const block = dim.getBlock({
      x: Math.floor(x),
      y: Math.floor(y),
      z: Math.floor(z),
    });
    const inv = block && block.getComponent("inventory");
    if (!inv || !inv.container) return 0;
    let n = 0;
    const c = inv.container;
    for (let i = 0; i < c.size; i++) {
      const it = c.getItem(i);
      if (!it) continue;
      const id = it.typeId || "";
      if (
        id.includes("apple") ||
        id.includes("berry") ||
        id.includes("bread") ||
        id.includes("canopy_fruit") ||
        id.includes("carrot") ||
        id.includes("potato") ||
        id.includes("wheat") ||
        id.includes("beef") ||
        id.includes("pork") ||
        id.includes("chicken") ||
        id.includes("fish")
      ) {
        n += it.amount || 1;
      }
    }
    return n;
  } catch (_) {
    return 0;
  }
}

function trySpawnBaby(dim, v, chests, tikiCount, sup) {
  const vk = vkey(v);
  const now = Date.now();
  if ((lastBabyAt.get(vk) || 0) + BABY_COOLDOWN_MS > now) return;
  if (tikiCount >= 22) return;
  // Food from gather chest + food shelf + virtual store (village prosperity)
  const foodChest = countFoodInChest(dim, chests.gx, chests.gy, chests.gz);
  const foodShelf =
    chests.foodX != null
      ? countFoodInChest(
          dim,
          chests.foodX,
          chests.sy,
          chests.storeZ != null ? chests.storeZ : chests.sz
        )
      : 0;
  const foodStore = (sup && sup.storeFood) || 0;
  if (foodChest + foodShelf + foodStore < 10) return;
  lastBabyAt.set(vk, now);
  if (foodStore >= 2 && sup) sup.storeFood -= 2;
  const roles = [
    TIKI_VILLAGER_ID,
    TIKI_GATHERER_ID,
    TIKI_MINER_ID,
    TIKI_HOST_ID,
  ];
  const id = roles[Math.floor(Math.random() * roles.length)];
  const x = v.x + (Math.random() * 4 - 2);
  const y = v.y + 1;
  const z = v.z + (Math.random() * 4 - 2);
  try {
    const baby = dim.spawnEntity(id, { x, y, z });
    try {
      baby.triggerEvent("minecraft:entity_born");
    } catch (_) {
      /* baby group may apply */
    }
    try {
      baby.setDynamicProperty("tikimod:was_baby", true);
      let grow = "builder";
      if (id === TIKI_MINER_ID) grow = "miner";
      else if (id === TIKI_GATHERER_ID) grow = "gatherer";
      else if (id === TIKI_VILLAGER_ID) {
        if (!hasAnyClaim(v, "farmer")) grow = "farmer";
        else if (!hasAnyClaim(v, "baker") && v.kx != null) grow = "baker";
        else if (!hasAnyClaim(v, "builder")) grow = "builder";
        else grow = "storekeeper";
      } else grow = "plaza";
      baby.setDynamicProperty("tikimod:grow_role", grow);
    } catch (_) {
      /* optional */
    }
    playFx(
      dim,
      { x, y, z },
      "random.levelup",
      "minecraft:heart_particle"
    );
    msgNear(
      dim,
      { x, y, z },
      "§dA young tiki joins the grove — the people grow with the forest.§r",
      28
    );
  } catch (_) {
    try {
      dim.runCommand(
        `summon ${id} ${Math.floor(x)} ${Math.floor(y)} ${Math.floor(z)}`
      );
    } catch (_2) {
      /* ignore */
    }
  }
}

// ---------- Market day ----------
function tryMarketDay(dim, v, chests, host) {
  const vk = vkey(v);
  const now = Date.now();
  if ((lastMarketAt.get(vk) || 0) + MARKET_COOLDOWN_MS > now) return;
  const foodChest = countFoodInChest(dim, chests.gx, chests.gy, chests.gz);
  const foodShelf =
    chests.foodX != null
      ? countFoodInChest(dim, chests.foodX, chests.sy, chests.storeZ ?? chests.sz)
      : 0;
  const sup = getSup(v);
  const food =
    foodChest + foodShelf + (sup.storeFood || 0) + (sup.food || 0);
  const ore = (sup.storeOre || 0) + (sup.ore || 0);
  // Need either decent food OR ore stock (store-aware, not job-chest only)
  if (food < 6 && ore < 8) return;
  lastMarketAt.set(vk, now);
  setAct(host, ACT.WAVE);
  playFx(
    dim,
    { x: v.x, y: v.y + 1, z: v.z },
    "mob.villager.yes",
    "minecraft:villager_happy"
  );
  msgNear(
    dim,
    { x: v.x, y: v.y + 1, z: v.z },
    "§6§lMarket day!§r §eThe grove opens its chests — trade while the drums are light.§r",
    32
  );
}

// ---------- Wood quota board ----------
function announceWoodQuota(dim, v, chests, waiting) {
  if (!waiting) return;
  const vk = vkey(v);
  const now = Date.now();
  if ((lastQuotaAt.get(vk) || 0) + 45000 > now) return;
  lastQuotaAt.set(vk, now);
  msgNear(
    dim,
    { x: chests.mx, y: chests.my, z: chests.mz },
    "§e§lWood quota:§r §7Mine waits on timber — gatherers, the forest calls.§r",
    26
  );
  // South of hopper — never on the north approach ring miners walk
  setBlock(dim, chests.mx - 1, chests.my, chests.mz - 2, "oak_fence");
  setBlock(dim, chests.mx - 1, chests.my + 1, chests.mz - 2, "standing_sign");
  writeSign(
    dim,
    chests.mx - 1,
    chests.my + 1,
    chests.mz - 2,
    "WOOD QUOTA\nMine waits\non timber"
  );
}

// ---------- Path builder: gate → mine, gate → forest ----------
function buildJobPaths(dim, v, chests) {
  const vk = vkey(v);
  const step = (pathStep.get(vk) || 0) + 1;
  pathStep.set(vk, step);
  if (step > 80) return;
  const t = step / 80;
  // path A: plaza → shaft mouth (ladder), not deposit chest
  const mouth = mineShaftMouth(chests);
  const x1 = Math.floor(v.x + (mouth.sx - v.x) * t);
  const z1 = Math.floor(v.z + (mouth.sz - v.z) * t);
  const y = Math.floor(v.y);
  try {
    const g = dim.getBlock({ x: x1, y, z: z1 });
    const id = (g && g.typeId) || "";
    if (
      id.includes("grass") ||
      id.includes("dirt") ||
      id.includes("path") ||
      id.includes("sand")
    ) {
      setBlock(dim, x1, y, z1, "dirt_path");
    }
  } catch (_) {
    /* ignore */
  }
  // path B: plaza → west forest
  const x2 = Math.floor(v.x - t * 28);
  const z2 = Math.floor(v.z + Math.sin(step) * 2);
  try {
    const g2 = dim.getBlock({ x: x2, y, z: z2 });
    const id2 = (g2 && g2.typeId) || "";
    if (
      id2.includes("grass") ||
      id2.includes("dirt") ||
      id2.includes("path")
    ) {
      setBlock(dim, x2, y, z2, "dirt_path");
    }
  } catch (_) {
    /* ignore */
  }
}

function isBaby(e) {
  try {
    return !!e.getComponent("minecraft:is_baby");
  } catch (_) {
    return false;
  }
}

/** True if village is in/near jungle (record or live biome sample). */
function villageInJungle(dim, v) {
  if (v.biome === "jungle" || (v.biomeLabel && String(v.biomeLabel).includes("canopy"))) {
    return true;
  }
  try {
    const id = readBiomeId(dim, v.x, v.y, v.z);
    if (isJungleBiomeId(id)) return true;
    // Sample outer ring — capital may sit on jungle edge
    for (const [dx, dz] of [
      [24, 0],
      [-24, 0],
      [0, 24],
      [0, -24],
    ]) {
      if (isJungleBiomeId(readBiomeId(dim, v.x + dx, v.y, v.z + dz))) return true;
    }
  } catch (_) {
    /* ignore */
  }
  return false;
}

/** Blocks scouts/gatherers may clear for natural paths (never walls/chests). */
function isBrushId(id) {
  if (!id || id === "minecraft:air") return false;
  if (isProtectedId(id)) return false;
  return (
    id.includes("grass") ||
    id.includes("fern") ||
    id.includes("flower") ||
    id.includes("tulip") ||
    id.includes("orchid") ||
    id.includes("allium") ||
    id.includes("lilac") ||
    id.includes("rose") ||
    id.includes("peony") ||
    id.includes("vine") ||
    id.includes("bamboo") ||
    id.includes("sugar_cane") ||
    id.includes("deadbush") ||
    id.includes("seagrass") ||
    id.includes("kelp") ||
    id.includes("leaves") ||
    id.includes("azalea") ||
    id.includes("moss_carpet") ||
    id.includes("hanging_roots") ||
    id.includes("spore_blossom")
  );
}

/**
 * Clear underbrush and lay a natural dirt_path corridor (1–2 wide).
 * Optionally frame with leaf “tunnel” walls/ceiling.
 */
function clearBrushPathSegment(dim, x, y, z, makeLeafTunnel) {
  const yi = Math.floor(y);
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = 0; dy <= 2; dy++) {
      try {
        const b = dim.getBlock({ x: x + dx, y: yi + dy, z });
        const id = (b && b.typeId) || "";
        if (isBrushId(id) || (dy > 0 && id.includes("leaves"))) {
          setBlock(dim, x + dx, yi + dy, z, "air");
        }
      } catch (_) {
        /* ignore */
      }
    }
  }
  // Floor path
  try {
    const floor = dim.getBlock({ x, y: yi, z });
    const fid = (floor && floor.typeId) || "";
    if (
      fid.includes("grass") ||
      fid.includes("dirt") ||
      fid.includes("podzol") ||
      fid.includes("mud") ||
      fid.includes("path") ||
      fid.includes("moss")
    ) {
      setBlock(dim, x, yi, z, "dirt_path");
    }
  } catch (_) {
    /* ignore */
  }
  if (makeLeafTunnel) {
    // Soft leaf walls + arch (natural tunnel look)
    for (const [dx, dy] of [
      [-2, 1],
      [2, 1],
      [-2, 2],
      [2, 2],
      [-1, 3],
      [0, 3],
      [1, 3],
    ]) {
      try {
        const b = dim.getBlock({ x: x + dx, y: yi + dy, z });
        const id = (b && b.typeId) || "";
        if (id.includes("air") || id === "" || isBrushId(id)) {
          setBlock(dim, x + dx, yi + dy, z, "jungle_leaves");
        }
      } catch (_) {
        /* ignore */
      }
    }
  }
}

/**
 * Elevated canopy bridge: leaf/plank walkway between ring points.
 */
function placeCanopyBridgeSegment(dim, x, y, z, alongX) {
  const yi = Math.floor(y) + 4; // up in the canopy
  // Support posts if air below
  for (let h = 1; h <= 4; h++) {
    try {
      const b = dim.getBlock({ x, y: Math.floor(y) + h, z });
      const id = (b && b.typeId) || "";
      if (id.includes("air") || isBrushId(id)) {
        if (h < 4) setBlock(dim, x, Math.floor(y) + h, z, "jungle_fence");
      }
    } catch (_) {
      /* ignore */
    }
  }
  // Deck
  setBlock(dim, x, yi, z, "jungle_planks");
  if (alongX) {
    setBlock(dim, x + 1, yi, z, "jungle_planks");
    setBlock(dim, x, yi + 1, z, "jungle_fence");
    setBlock(dim, x + 1, yi + 1, z, "jungle_fence");
    // Leaf roof
    setBlock(dim, x, yi + 2, z, "jungle_leaves");
    setBlock(dim, x + 1, yi + 2, z, "jungle_leaves");
  } else {
    setBlock(dim, x, yi, z + 1, "jungle_planks");
    setBlock(dim, x, yi + 1, z, "jungle_fence");
    setBlock(dim, x, yi + 1, z + 1, "jungle_fence");
    setBlock(dim, x, yi + 2, z, "jungle_leaves");
    setBlock(dim, x, yi + 2, z + 1, "jungle_leaves");
  }
  if (Math.random() < 0.25) {
    setBlock(dim, x, yi + 1, z, "tikimod:tiki_torch");
  }
}

/**
 * Scout/gatherer: cut natural jungle corridors + leaf tunnels from plaza outward.
 */
function advanceJungleBrushPaths(dim, v, worker) {
  if (!villageInJungle(dim, v)) return false;
  const vk = vkey(v);
  const step = (brushPathStep.get(vk) || 0) + 1;
  if (step > 160) return false;
  brushPathStep.set(vk, step);
  const half = Math.floor((v.size || 40) / 2);
  // Four radial trails + diagonals over time
  const dirs = [
    { dx: 1, dz: 0 },
    { dx: -1, dz: 0 },
    { dx: 0, dz: 1 },
    { dx: 0, dz: -1 },
    { dx: 1, dz: 1 },
    { dx: -1, dz: 1 },
    { dx: 1, dz: -1 },
    { dx: -1, dz: -1 },
  ];
  const d = dirs[step % dirs.length];
  // Start OUTSIDE the wall ring so brush work never walks through logs
  const dist = half + 2 + Math.floor(step / 8) % 18;
  const x = Math.floor(v.x + d.dx * dist);
  const z = Math.floor(v.z + d.dz * dist);
  const y = Math.floor(v.y);
  if (!atOrSteer(worker, dim, x, y + 1, z, "brush_path", 4.5)) {
    return true;
  }
  setAct(worker, ACT.WORK);
  const leafTunnel = step % 3 !== 0; // most segments get leaf arches
  clearBrushPathSegment(dim, x, y, z, leafTunnel);
  // Clear one step further for a continuous feel
  clearBrushPathSegment(dim, x + d.dx, y, z + d.dz, leafTunnel);
  if (step % 7 === 0 && canBuildAt(dim, x, y + 1, z)) {
    setBlock(dim, x, y + 1, z, "tikimod:tiki_torch");
  }
  if (Math.random() < 0.12) {
    msgNear(
      dim,
      worker.location,
      "§2A leaf-tunnel path opens through the underbrush…§r",
      16
    );
  }
  return true;
}

/**
 * Scout/gatherer: build aerial canopy bridges outside walls.
 */
function advanceCanopyBridges(dim, v, worker) {
  if (!villageInJungle(dim, v)) return false;
  const vk = vkey(v);
  const step = (canopyBridgeStep.get(vk) || 0) + 1;
  if (step > 80) return false;
  canopyBridgeStep.set(vk, step);
  const half = Math.floor((v.size || 40) / 2) + 2;
  const ang = (step * 0.55) % (Math.PI * 2);
  const r = half + 2 + (step % 6);
  const x = Math.floor(v.x + Math.cos(ang) * r);
  const z = Math.floor(v.z + Math.sin(ang) * r);
  const y = Math.floor(v.y);
  if (!atOrSteer(worker, dim, x, y + 1, z, "canopy_bridge", 4.5)) {
    return true;
  }
  setAct(worker, ACT.WORK);
  placeCanopyBridgeSegment(dim, x, y, z, step % 2 === 0);
  // Connect one more segment along the orbit
  const ang2 = ang + 0.2;
  const x2 = Math.floor(v.x + Math.cos(ang2) * r);
  const z2 = Math.floor(v.z + Math.sin(ang2) * r);
  placeCanopyBridgeSegment(dim, x2, y, z2, step % 2 === 0);
  if (Math.random() < 0.1) {
    msgNear(
      dim,
      worker.location,
      "§2A canopy bridge weaves through the jungle air…§r",
      16
    );
  }
  return true;
}

/**
 * Builder slow-build catalog — places varied structures over many days.
 * Types cycle: pavilion, watch, leaf hut, vine arch, log shrine, market stub, etc.
 */
function placeSlowBuildStructure(dim, v, builder) {
  const vk = vkey(v);
  const step = (slowBuildStep.get(vk) || 0) + 1;
  // Only place full structure every few expand steps
  if (step % 5 !== 0) {
    slowBuildStep.set(vk, step);
    return false;
  }
  slowBuildStep.set(vk, step);
  const pads = listBuildPads(v);
  if (pads.length > 0) {
    const pad = pads[0];
    if (!atOrSteer(builder, dim, pad.x, pad.y + 1, pad.z, "build_pad", 5)) {
      return true;
    }
    setAct(builder, ACT.WORK);
    placeGroundedBuilding(
      dim,
      pad.x - 2,
      pad.z - 2,
      pad.style != null ? pad.style : 15,
      pad.y,
      8,
      8
    );
    completeBuildPad(pad);
    const sup = getSup(v);
    sup.storeWood = Math.max(0, (sup.storeWood || 0) - 4);
    msgNear(
      dim,
      { x: pad.x, y: pad.y + 1, z: pad.z },
      "§eBuilders raise a house on the marked pad.§r",
      20
    );
    return true;
  }
  const half = Math.floor((v.size || 40) / 2);
  const ang = (step * 0.9) % (Math.PI * 2);
  const r = half + 6 + (step % 10);
  const bx = Math.floor(v.x + Math.cos(ang) * r);
  const bz = Math.floor(v.z + Math.sin(ang) * r);
  const by = snapSiteY(dim, bx, bz, v.y, 6, 6);
  if (!atOrSteer(builder, dim, bx, by + 1, bz, "slow_build", 5)) {
    return true;
  }
  setAct(builder, ACT.WORK);
  const catalog = step % 12;
  // Use varied building styles + hand-crafted mini structures
  if (catalog <= 6) {
    placeGroundedBuilding(dim, bx, bz, 15 + ((catalog + step) % 14), v.y, 8, 8);
    msgNear(
      dim,
      { x: bx, y: by + 1, z: bz },
      "§eBuilders raise a new grove structure outside the walls.§r",
      20
    );
    return true;
  }
  if (catalog === 7) {
    // Vine arch gateway
    settleFootprint(dim, bx, by, bz, 3, 2, v.y);
    setBlock(dim, bx, by + 1, bz, "jungle_log");
    setBlock(dim, bx + 2, by + 1, bz, "jungle_log");
    setBlock(dim, bx, by + 2, bz, "jungle_log");
    setBlock(dim, bx + 2, by + 2, bz, "jungle_log");
    setBlock(dim, bx, by + 3, bz, "jungle_leaves");
    setBlock(dim, bx + 1, by + 3, bz, "jungle_leaves");
    setBlock(dim, bx + 2, by + 3, bz, "jungle_leaves");
    setBlock(dim, bx + 1, by + 1, bz, "air");
    setBlock(dim, bx + 1, by + 2, bz, "air");
    setBlock(dim, bx + 1, by, bz, "dirt_path");
    msgNear(dim, builder.location, "§2Builders frame a vine arch on the trail.§r", 16);
    return true;
  }
  if (catalog === 8) {
    // Leaf gazebo (open platform + leaf roof)
    settleFootprint(dim, bx, by, bz, 4, 4, v.y);
    for (let dx = 0; dx < 4; dx++) {
      for (let dz = 0; dz < 4; dz++) {
        setBlock(dim, bx + dx, by, bz + dz, "jungle_planks");
        setBlock(dim, bx + dx, by + 3, bz + dz, "jungle_leaves");
      }
    }
    setBlock(dim, bx, by + 1, bz, "jungle_fence");
    setBlock(dim, bx + 3, by + 1, bz, "jungle_fence");
    setBlock(dim, bx, by + 1, bz + 3, "jungle_fence");
    setBlock(dim, bx + 3, by + 1, bz + 3, "jungle_fence");
    setBlock(dim, bx + 1, by + 1, bz + 1, "tikimod:tiki_torch");
    msgNear(dim, builder.location, "§2A leaf gazebo takes shape in the grove.§r", 16);
    return true;
  }
  // catalog 9: bamboo lookout stub
  for (let h = 1; h <= 4; h++) {
    setBlock(dim, bx, by + h, bz, "bamboo");
    setBlock(dim, bx + 1, by + h, bz, "bamboo");
  }
  setBlock(dim, bx, by + 5, bz, "jungle_planks");
  setBlock(dim, bx + 1, by + 5, bz, "jungle_planks");
  setBlock(dim, bx, by + 6, bz, "tikimod:tiki_torch");
  msgNear(dim, builder.location, "§eBuilders weave a bamboo lookout post.§r", 16);
  return true;
}

/**
 * Builder canopy craft — decorate living outer jungle trees (never fell).
 * Vines, fence rings, torch, occasional tiki totem post = grove aesthetic.
 */
function blessOuterTree(dim, v, builder) {
  const half = forestGatherMinR(v);
  const tree = findNearbyTree(dim, v.x, v.y, v.z, half + 28, half, otherGroves(v), v, readNpcMind(builder).lastTree);
  if (!tree) return false;
  if (!atOrSteer(builder, dim, tree.x, tree.y + 1, tree.z, "canopy_bless", 4.5)) {
    return true; // claimed the job this pulse
  }
  setAct(builder, ACT.WORK);
  const x = tree.x;
  const y = tree.y;
  const z = tree.z;
  // Vine drapes (Bedrock vine is ok as setblock)
  for (const [dx, dz] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    if (canBuildAt(dim, x + dx, y + 1, z + dz)) {
      setBlock(dim, x + dx, y + 1, z + dz, "vine");
    }
    if (canBuildAt(dim, x + dx, y + 2, z + dz)) {
      setBlock(dim, x + dx, y + 2, z + dz, "vine");
    }
  }
  // Small fence shrine at base + torch
  if (canBuildAt(dim, x + 2, y + 1, z)) {
    setBlock(dim, x + 2, y + 1, z, "jungle_fence");
    if (canBuildAt(dim, x + 2, y + 2, z)) {
      setBlock(dim, x + 2, y + 2, z, "tikimod:tiki_torch");
    }
  }
  // Occasional carved totem next to mature trees
  if (Math.random() < 0.35 && canBuildAt(dim, x - 2, y + 1, z)) {
    setBlock(dim, x - 2, y + 1, z, "tikimod:tiki_wood");
    if (canBuildAt(dim, x - 2, y + 2, z)) {
      setBlock(dim, x - 2, y + 2, z, "carved_pumpkin");
    }
  }
  // Leaf canopy patch (decorative)
  for (const [dx, dy, dz] of [
    [1, 3, 0],
    [-1, 3, 0],
    [0, 3, 1],
    [0, 4, 0],
  ]) {
    try {
      const b = dim.getBlock({ x: x + dx, y: y + dy, z: z + dz });
      const id = (b && b.typeId) || "";
      if (id.includes("air") || id === "") {
        setBlock(dim, x + dx, y + dy, z + dz, "jungle_leaves");
      }
    } catch (_) {
      /* ignore */
    }
  }
  playFx(
    dim,
    { x: x + 0.5, y: y + 1.5, z: z + 0.5 },
    null,
    "minecraft:villager_happy"
  );
  if (Math.random() < 0.2) {
    msgNear(
      dim,
      builder.location,
      "§2Builder blesses a jungle tree with vines and a spirit torch.§r",
      18
    );
  }
  return true;
}

// ---------- builders: job paths + expand outside walls (never eat walls) ----------
function expandVillage(dim, v, builder) {
  const chests = resolveChests(dim, v);
  const sup = getSup(v);
  const pStep = pathStep.get(vkey(v)) || 0;
  // Advanced builder plan — farm/mine/fish access + job paths
  let bPlan = null;
  try {
    bPlan = advancedBuilderPlan({
      pathStep: pStep,
      wood: sup.wood,
      storeWood: sup.storeWood,
      needFarmAccess: pStep >= 80 && pStep < 100,
      needMineAccess: pStep >= 100 && pStep < 120,
      needFishAccess: pStep >= 120 && pStep < 140,
      inJungle: villageInJungle(dim, v),
    });
  } catch (_) {
    bPlan = null;
  }

  // Access corridors first (design access_farm / access_fish / access_mine)
  if (
    bPlan &&
    (bPlan.action === "access_farm" ||
      bPlan.action === "access_mine" ||
      bPlan.action === "access_fish" ||
      bPlan.action === "open_farm_access" ||
      bPlan.action === "open_mine_access" ||
      bPlan.action === "open_fish_access")
  ) {
    const kind = String(bPlan.action).includes("farm")
      ? "farm"
      : String(bPlan.action).includes("mine")
        ? "mine"
        : "fish";
    if (!claimJob(v, `access_${kind}`, builder, 1) && !hasClaim(v, `access_${kind}`, builder)) {
      // another builder owns this corridor — fall through
    } else {
      setAct(builder, ACT.WORK);
      const dest =
        kind === "farm"
          ? {
              x: v.fx != null ? v.fx : v.x - 10,
              y: v.fy != null ? v.fy : v.y + 1,
              z: v.fz != null ? v.fz : v.z,
            }
          : kind === "mine"
            ? (() => {
                const m = mineShaftMouth(chests);
                return { x: m.sx, y: m.sy, z: m.sz };
              })()
            : {
                x: v.dockX != null ? v.dockX : v.x,
                y: v.y + 1,
                z:
                  v.dockZ != null
                    ? v.dockZ
                    : v.z + Math.floor((v.size || 40) / 2) + 4,
              };
      // Walk toward current corridor cell, then place one segment
      const seg = runAccessCorridor(dim, v, dest, kind, setBlock);
      if (!atOrSteer(builder, dim, seg.x, seg.y, seg.z, "build", 4.5)) {
        return;
      }
      // At cell: re-apply individual clear + floor (presence)
      ensureHeadroom(dim, seg.x, seg.y, seg.z, "builder", setBlock);
      clearAccessCell(dim, seg.x, seg.y, seg.z, "builder", setBlock);
      placeAccessFloor(
        dim,
        seg.x,
        snapColumnY(dim, seg.x, seg.z, dest.y),
        seg.z,
        setBlock
      );
      pathStep.set(vkey(v), pStep + 1);
      if (Math.random() < 0.08) {
        msgNear(
          dim,
          builder.location,
          `§2Path opens to the ${kind}.§r`,
          16
        );
      }
      return;
    }
  }

  // Prefer building path to mine / forest first
  if (pStep < 80 || (bPlan && bPlan.action === "build_job_paths")) {
    setAct(builder, ACT.WORK);
    buildJobPaths(dim, v, chests);
    return;
  }

  // Canopy craft: bless living trees
  if (Math.random() < 0.28) {
    if (blessOuterTree(dim, v, builder)) return;
  }
  // Slow variety structures over time (outside walls)
  if (Math.random() < 0.22) {
    if (placeSlowBuildStructure(dim, v, builder)) return;
  }
  // In jungle: help cut brush corridors too
  if (villageInJungle(dim, v) && Math.random() < 0.2) {
    if (advanceJungleBrushPaths(dim, v, builder)) return;
  }

  const key = vkey(v);
  const step = expandStep.get(key) || 0;
  if (step > 160) {
    // Reset slowly so building never fully stops
    if (step > 200) expandStep.set(key, 80);
    else setAct(builder, ACT.IDLE);
    return;
  }
  setAct(builder, ACT.WORK);

  // Expand outside walls using current village size (migrated capitals use 55)
  const half = ((v.size || 40) / 2) | 0;
  const ring = half + 4 + Math.floor(step / 4);
  const angle = (step * 0.71) % (Math.PI * 2);
  const bx = Math.floor(v.x + Math.cos(angle) * ring);
  const bz = Math.floor(v.z + Math.sin(angle) * ring);
  const by = Math.floor(v.y);
  // Walk to the ring cell first — do not remote-place or advance the ring
  if (!atOrSteer(builder, dim, bx, by + 1, bz, "slow_build", 5)) {
    return;
  }
  expandStep.set(key, step + 1);
  const phase = step % 6;

  if (phase === 0) {
    try {
      const g = dim.getBlock({ x: bx, y: by, z: bz });
      const id = (g && g.typeId) || "";
      if (id.includes("grass") || id.includes("dirt") || id.includes("path")) {
        setBlock(dim, bx, by, bz, "dirt_path");
      }
    } catch (_) {
      /* ignore */
    }
  } else if (phase === 1 && canBuildAt(dim, bx, by + 1, bz)) {
    setBlock(dim, bx, by + 1, bz, "tikimod:tiki_torch");
    playFx(
      dim,
      { x: bx + 0.5, y: by + 1.2, z: bz + 0.5 },
      "fire.ignite",
      "minecraft:basic_flame_particle"
    );
  } else if (phase === 2 && canBuildAt(dim, bx, by + 1, bz)) {
    setBlock(dim, bx, by + 1, bz, "jungle_fence");
  } else if (phase === 3 && canBuildAt(dim, bx, by + 1, bz)) {
    // Carved spirit posts along the ring
    setBlock(dim, bx, by + 1, bz, "tikimod:tiki_wood");
    if (Math.random() < 0.4 && canBuildAt(dim, bx, by + 2, bz)) {
      setBlock(dim, bx, by + 2, bz, "carved_pumpkin");
    }
  } else if (phase === 4 && canBuildAt(dim, bx, by + 1, bz)) {
    // Vine / stilt bridge segments between outer builds
    if (step % 3 === 0) {
      placeVineBridgeSegment(dim, bx, by, bz, step % 2 === 0);
    } else {
      try {
        const g = dim.getBlock({ x: bx, y: by, z: bz });
        const id = (g && g.typeId) || "";
        if (!isProtectedId(id)) setBlock(dim, bx, by, bz, "jungle_planks");
      } catch (_) {
        /* ignore */
      }
    }
  } else if (phase === 5 && canBuildAt(dim, bx, by + 1, bz)) {
    // Mossy “grove marker” on path edges
    setBlock(dim, bx, by + 1, bz, "mossy_cobblestone");
    if (canBuildAt(dim, bx, by + 2, bz)) {
      setBlock(dim, bx, by + 2, bz, "jungle_fence");
    }
  }
}

// ---------- miner: claim job, mine camp, ladder micro-climb, dig ----------
/**
 * Assign miner sub-task: smelt/haul when hall ready, else shaft/tunnel.
 * Overflow still digs (assist) so 10 miners always work.
 */
function assignMinerTask(v, miner, st, sup) {
  // Sticky specialized claims first
  if (hasClaim(v, "miner_smelt", miner)) return "smelt";
  if (hasClaim(v, "miner_haul", miner)) return "haul";
  if (hasClaim(v, "miner_shaft", miner)) return "shaft";
  if (hasClaim(v, "miner_tunnel", miner)) return "tunnel";
  if (hasClaim(v, "miner_access", miner)) return "access";

  const hall = st && st.hallBuilt;
  // Prefer free specialized jobs when available
  if (hall && (sup.ore || 0) > 0 && claimJob(v, "miner_smelt", miner, MAX_MINER_SMELT)) {
    return "smelt";
  }
  if (
    hall &&
    (st.ingots || 0) > 0 &&
    claimJob(v, "miner_haul", miner, MAX_MINER_HAUL)
  ) {
    return "haul";
  }
  // Shaft / tunnel first so a lone miner actually enters and digs
  if (
    (st.phase === "shaft" || st.phase === "hall") &&
    claimJob(v, "miner_shaft", miner, MAX_MINER_SHAFT)
  ) {
    return "shaft";
  }
  if (claimJob(v, "miner_tunnel", miner, MAX_MINER_TUNNEL)) {
    return "tunnel";
  }
  // Corridor only after someone is already on a dig claim
  if (
    (hasAnyClaim(v, "miner_shaft") || hasAnyClaim(v, "miner_tunnel")) &&
    claimJob(v, "miner_access", miner, 1)
  ) {
    return "access";
  }
  // All specialized full — assist primary dig (shared phase progress)
  return "assist";
}

/** Climb progress per entity — vertical stuck detection (DESIGNER §3). */
const lastClimbProg = new Map();
/** Last ladder hop ms per entity — min gap 300ms. */
const lastClimbHop = new Map();
/**
 * Climb fail→backoff per entity (DESIGNER §3.8):
 * { fails, backoffUntil, lastY, announced }
 */
const climbBackoff = new Map();
/** Last dig result.target for next-pulse steer (J11). */
const lastMineTarget = new Map();
/** shaft_enter chat throttle: villageKey → ms */
const shaftEnterMsgAt = new Map();

function nearMouthXZ(e, mouth, r = 3) {
  try {
    return (
      distXZ(e.location.x, e.location.z, mouth.sx + 0.5, mouth.sz + 0.5) <= r
    );
  } catch (_) {
    return false;
  }
}

function shaftYReady(e, workY, band = 2.5) {
  try {
    return Math.abs(e.location.y - workY) <= band;
  } catch (_) {
    return false;
  }
}

/** True while entity is in climb backoff (skip climb+dig). */
function inClimbBackoff(e) {
  try {
    const st = climbBackoff.get(String(e.id));
    return !!(st && (st.backoffUntil || 0) > Date.now());
  } catch (_) {
    return false;
  }
}

/**
 * Work Y for dig/climb: shaft dig face or hall/gallery band.
 * mouth.sy = surface ladder top.
 */
function minerWorkY(st, mouth, task) {
  if (task === "smelt" && st.hallBuilt) return HALL_FLOOR_Y + 1;
  if (st.phase === "shaft" || task === "shaft" || task === "assist") {
    return mouth.sy - Math.max(1, st.shaft || 1);
  }
  if (st.hallBuilt) {
    const gy = HALL_FLOOR_Y - (st.level || 0) * 15;
    return gy + 1;
  }
  return mouth.sy - Math.max(1, st.shaft || 1);
}

/**
 * Bedrock climb B′ + climb_on_column seat (path-integrity):
 * Off-column: SNAP PHASE — fluidWalk to ladder XZ + XZ-only snap; never hop.
 * On-column (≤1.6): marker ≤3Y → fluidWalk Y-branch → ≤1 hop/pulse (ΔY≤2.0).
 * digR band stays 2 (climb_digr2). Fail→backoff: 3 no-progress on-column → 8s.
 * @returns {boolean} true if still climbing or in backoff (caller must not dig)
 */
function climbAssistShaft(e, dim, v, mouth, goalY) {
  try {
    const loc = e.location;
    const id = String(e.id);
    const now = Date.now();
    let cb = climbBackoff.get(id) || {
      fails: 0,
      backoffUntil: 0,
      lastY: loc.y,
      lastX: loc.x,
      lastZ: loc.z,
      announced: false,
    };

    // Still in backoff — idle, no hop thrash
    if ((cb.backoffUntil || 0) > now) {
      climbBackoff.set(id, cb);
      setAct(e, ACT.WORK);
      setWalking(e, false);
      return true;
    }

    // Already in work Y band — caller may dig
    if (Math.abs(loc.y - goalY) <= 2.5) {
      cb.fails = 0;
      climbBackoff.set(id, cb);
      return false;
    }

    const sign = goalY > loc.y ? 1 : goalY < loc.y ? -1 : 0;
    if (sign === 0) {
      cb.fails = 0;
      climbBackoff.set(id, cb);
      return false;
    }

    // climb_on_column: hop only when onColumn — seat first if off-column
    const onColumn = nearMouthXZ(e, mouth, 1.6);
    if (!onColumn) {
      // SNAP PHASE — no hop off-column; walk/snap onto ladder mouth XZ.
      // Native walk will not step into a deep shaft hole, so snap as soon
      // as the miner is in the 2.5 band (do not wait for them to stand still).
      const seatY = Math.min(loc.y, mouth.sy);
      fluidWalk(e, dim, mouth.sx + 0.5, seatY, mouth.sz + 0.5, false);
      const distSeat = distXZ(
        loc.x,
        loc.z,
        mouth.sx + 0.5,
        mouth.sz + 0.5
      );
      lastClimbProg.set(id, { y: loc.y, x: loc.x, z: loc.z, t: now });
      if (distSeat <= 2.5 && (lastClimbHop.get(id) || 0) + 300 <= now) {
        // XZ-only snap onto ladder column — keep deep miners at loc.y.
        const sx = mouth.sx + 0.5;
        const sz = mouth.sz + 0.5;
        let snapY = loc.y;
        if (!canStandAt(dim, sx, loc.y, sz)) {
          if (loc.y >= mouth.sy - 3) {
            // Near the headframe only — surface ladder, never a shaft yank
            snapY = mouth.sy;
          } else {
            snapY = loc.y - 1;
          }
        }
        if (canStandAt(dim, sx, snapY, sz)) {
          try {
            e.teleport(
              { x: sx, y: snapY, z: sz },
              { dimension: dim, keepVelocity: false }
            );
            lastClimbHop.set(id, now);
            lastClimbProg.set(id, {
              y: snapY,
              x: sx,
              z: sz,
              t: now,
            });
            cb.fails = 0;
          } catch (_) {
            /* ignore */
          }
        }
      }
      climbBackoff.set(id, cb);
      return true;
    }

    // Y-fail only on-column — surface approach must not trip 8s backoff
    const dY = Math.abs(loc.y - (cb.lastY != null ? cb.lastY : loc.y));
    if (dY >= 0.5) {
      cb.fails = 0;
    } else if (dY < 0.25) {
      cb.fails = (cb.fails || 0) + 1;
      if (cb.fails >= 3) {
        cb.backoffUntil = now + 8000;
        cb.fails = 0;
        climbBackoff.set(id, cb);
        setAct(e, ACT.WORK);
        setWalking(e, false);
        return true;
      }
    }
    cb.lastY = loc.y;

    // nextY leads ≤3 blocks toward goalY (on-column only)
    let nextY = loc.y + sign * 3;
    const lo = Math.min(loc.y, goalY);
    const hi = Math.max(loc.y, goalY);
    nextY = Math.max(lo, Math.min(hi, nextY));

    // Step D — ladder repair on mouth column only; skip cells that already have a ladder
    const repairY = Math.floor(Math.min(loc.y, nextY));
    if (repairY > -60 && repairY < mouth.sy + 1) {
      try {
        const rb = dim.getBlock({
          x: Math.floor(mouth.sx),
          y: repairY,
          z: Math.floor(mouth.sz),
        });
        const rid = (rb && rb.typeId) || "";
        if (!rid.includes("ladder")) {
          dim.runCommand(
            `setblock ${Math.floor(mouth.sx)} ${repairY} ${Math.floor(
              mouth.sz
            )} ladder ["facing_direction"=5]`
          );
        }
      } catch (_) {
        /* ignore */
      }
    }

    // Step A — personal leash at nextY on mouth XZ (do not yank shared mine marker)
    placeLeashMarker(e, dim, mouth.sx + 0.5, nextY, mouth.sz + 0.5);

    // Optional first-climb announce (WRITER shaft_enter) — 1/60s/village
    try {
      if (v && Math.abs(loc.y - mouth.sy) < 2.5 && sign < 0) {
        const vk = vkey(v);
        const last = shaftEnterMsgAt.get(vk) || 0;
        if (now - last >= 60000) {
          shaftEnterMsgAt.set(vk, now);
          msgNear(dim, loc, "§7A miner steps onto the ladder…§r", 18);
        }
      }
    } catch (_) {
      /* ignore */
    }

    // Step B′ — Y-aware fluidWalk (must not XZ-only early-exit when |dy| large)
    fluidWalk(e, dim, mouth.sx + 0.5, nextY, mouth.sz + 0.5, false);

    // Step C — capped hop on-column. Max |ΔY| per hop = 2.0 (climb_digr2).
    // 1 hop/pulse; gap ≥300ms; no hop off-column.
    // stallMs >= 2000 is the old seat wait; job pulse is ~10s so it is always due.
    const prog = lastClimbProg.get(id);
    const yProg = prog ? Math.abs(loc.y - prog.y) : 999;
    const stallMs = prog ? now - prog.t : 9999;
    if (!prog || yProg >= 0.3) {
      lastClimbProg.set(id, { y: loc.y, x: loc.x, z: loc.z, t: now });
    }
    if (onColumn && (lastClimbHop.get(id) || 0) + 300 <= now) {
      const allowHop =
        Math.abs(loc.y - goalY) > 2.5 &&
        (stallMs >= 2000 || yProg < 0.3 || stallMs >= 8000);
      if (allowHop) {
        const hopΔ = Math.min(2.0, Math.abs(goalY - loc.y));
        const hopY = loc.y + sign * hopΔ;
        const sx = mouth.sx + 0.5;
        const sz = mouth.sz + 0.5;
        // Never hop into undug stone / headframe beam
        if (canStandAt(dim, sx, hopY, sz)) {
          try {
            e.teleport(
              { x: sx, y: hopY, z: sz },
              { dimension: dim, keepVelocity: false }
            );
            lastClimbHop.set(id, now);
            lastClimbProg.set(id, {
              y: hopY,
              x: sx,
              z: sz,
              t: now,
            });
            cb.fails = 0;
            cb.lastY = hopY;
          } catch (_) {
            /* ignore */
          }
        }
      }
    }
    climbBackoff.set(id, cb);
    return true;
  } catch (_) {
    return true;
  }
}

function digMineTunnel(dim, v, miner, sup) {
  // Soft cap: up to MAX_MINERS claimed as "miner" crew; extras still assist
  const hasCrew = claimJob(v, "miner", miner, MAX_MINERS);
  if (!hasCrew && !hasClaim(v, "miner", miner)) {
    // Allow overflow as assist without blocking
  }
  const chests = resolveChests(dim, v);
  v.mx = chests.mx;
  v.my = chests.my;
  v.mz = chests.mz;

  // campAnchor = chest (deposit); mouth = ladder cell via mineShaftMouth
  const mouth = mineShaftMouth(chests);
  try {
    writeNpcMind(miner, { lastShaftY: Math.floor(miner.location.y) });
  } catch (_) {
    /* optional */
  }

  try {
    ensureMineCamp(dim, chests.mx, chests.my, chests.mz, v.x, v.y, v.z);
  } catch (_) {
    /* ignore */
  }

  const key = `${Math.floor(v.x)},${Math.floor(v.z)}`;
  let st = null;
  try {
    st = getMineState(key);
  } catch (_) {
    st = { phase: "shaft", hallBuilt: 0, ingots: 0 };
  }
  const task = assignMinerTask(v, miner, st, sup);

  // Advanced miner plan (v2.7) — pure decision; world dig still via advanceMine
  let minePlan = null;
  try {
    const sy = mouth.sy;
    const maxShaft = Math.max(15, Math.min(200, Math.floor(sy) - -54));
    minePlan = advancedMinerPlan(st, sup, { sy, maxShaft }, task);
  } catch (_) {
    minePlan = null;
  }

  // Access task: plaza→N-MINE-PAD (z+1 ring), one cell per pulse — not through chest
  if (task === "access") {
    setAct(miner, ACT.WORK);
    const padPt = { x: mouth.sx, y: mouth.sy, z: mouth.sz + 1 };
    const plaza = { x: v.x, y: v.y, z: v.z };
    const seg = runMineAccessClear(dim, v, padPt, plaza, setBlock);
    if (!atOrSteer(miner, dim, seg.x, seg.y, seg.z, "mine_access", 4.5)) {
      return;
    }
    // Corridor maintenance uses path role (soft-only + placeAccessFloor)
    ensureHeadroom(dim, seg.x, seg.y, seg.z, "miner_path", setBlock);
    clearAccessCell(dim, seg.x, seg.y, seg.z, "miner_path", setBlock);
    placeAccessFloor(
      dim,
      seg.x,
      snapColumnY(dim, seg.x, seg.z, padPt.y),
      seg.z,
      setBlock
    );
    return;
  }

  // Haulers stay on the surface and carry to the mine chest — they do not climb
  if (task === "haul") {
    setAct(miner, ACT.CARRY);
    showHaul(miner, "ore");
    if (!atOrSteer(miner, dim, chests.mx, chests.my, chests.mz, "mine_haul", 4.5)) {
      return;
    }
    putInMineStore(dim, chests, "minecraft:cobblestone", 3);
    putInMineStore(dim, chests, "minecraft:raw_iron", 1);
    if ((st.ingots || 0) > 0) {
      putInMineStore(dim, chests, "minecraft:iron_ingot", 1);
    }
    hideHaul(miner);
    interactWork(dim, miner, chests.mx, chests.my, chests.mz, "chest");
    setWalking(miner, false);
    return;
  }

  const workY = minerWorkY(st, mouth, task);
  // Prefer last dig face target (J11) when still on mouth column
  let cachedT = null;
  try {
    cachedT = lastMineTarget.get(String(miner.id));
  } catch (_) {
    cachedT = null;
  }

  // Steer: N-MINE-PAD surface approach; ladder mouth on-column; hall smelt; deposit = chest later
  let gx = mouth.sx;
  let gy = mouth.sy;
  let gz = mouth.sz + 1; // pad terminal (z+1 ring) — not chest
  let nearR = 4;
  if (task === "smelt" && st.hallBuilt) {
    gx = mouth.sx + 8;
    gy = HALL_FLOOR_Y + 1;
    gz = mouth.sz;
    nearR = 6;
  } else if (
    st.phase === "shaft" ||
    task === "shaft" ||
    task === "tunnel" ||
    task === "assist" ||
    task === "haul"
  ) {
    // Approach pad first; once in climb band, goal Y = work face / last target on mouth XZ
    if (nearMouthXZ(miner, mouth, 4)) {
      gx = mouth.sx;
      gz = mouth.sz;
      if (
        cachedT &&
        Number.isFinite(cachedT.x) &&
        Number.isFinite(cachedT.y) &&
        Number.isFinite(cachedT.z) &&
        distXZ(cachedT.x, cachedT.z, mouth.sx + 0.5, mouth.sz + 0.5) < 24
      ) {
        gx = cachedT.x;
        gy = cachedT.y;
        gz = cachedT.z;
      } else {
        gy = workY;
      }
      nearR = 2.4;
    } else {
      gy = mouth.sy;
      gz = mouth.sz + 1;
      nearR = 3.5;
    }
  }

  // finalDest = dig/smelt site so hop-chain + clock-in field tasks stay aimed correctly
  if (
    !atOrSteer(miner, dim, gx, gy, gz, `mine_${task}`, nearR, {
      x: gx,
      y: gy,
      z: gz,
    })
  ) {
    // R-A: approach clear = path role only (soft+soil; stone left to advanceMine)
    try {
      clearTowardGoal(
        miner,
        dim,
        { x: gx, y: gy, z: gz },
        "miner_path",
        1,
        setBlock
      );
    } catch (_) {
      /* ignore */
    }
    return;
  }

  if (task === "haul") {
    setAct(miner, ACT.CARRY);
    showHaul(miner, "ore");
  } else if (equippedTools.get(String(miner.id)) === "haul") {
    hideHaul(miner);
  }

  // Waiting on timber/ore per advanced plan — still presence at mouth
  if (minePlan && minePlan.need === "wood") {
    setAct(miner, ACT.WORK);
    return;
  }

  // Fail→backoff: skip climb+dig thrash for 8s after 3 no-progress climbs
  if (inClimbBackoff(miner)) {
    setAct(miner, ACT.WORK);
    setWalking(miner, false);
    return;
  }

  // Presence at mouth XZ + within climb band of work Y before dig pulse;
  // climb assist §3; never TP full shaft depth. Dig only when shaftYReady.
  const needsClimb =
    task !== "smelt" &&
    task !== "haul" &&
    (st.phase === "shaft" ||
      task === "shaft" ||
      task === "tunnel" ||
      task === "assist");
  if (needsClimb) {
    let climbGoalY = workY;
    if (cachedT && Number.isFinite(cachedT.y) && cachedT.y < mouth.sy - 0.5) {
      // Last dig face in the shaft — never a surface pad that would yank miners up
      climbGoalY = Math.min(cachedT.y, workY);
    }
    const onDigCol = nearMouthXZ(miner, mouth, 2.0);
    const onClimbBand = nearMouthXZ(miner, mouth, 4);
    const yReady = shaftYReady(miner, climbGoalY, 2.5);
    // B′ dig gate: dig only on column (≤2) + shaftYReady.
    // No bare return in approach/annulus — single climb call site (A5) then re-steer.
    if (!(onDigCol && yReady)) {
      let climbing = false;
      if (onClimbBand) {
        // One call site: seats column (fluidWalk/hop) and/or moves Y toward work face
        climbing = climbAssistShaft(miner, dim, v, mouth, climbGoalY);
      }
      if (climbing) return;
      // Still not dig-ready: re-steer mouth (XZ (2,4] seat or XZ (4,10] approach) — no silent idle
      if (!onDigCol) {
        const sx = mouth.sx + 0.5;
        const sy = onClimbBand ? climbGoalY : mouth.sy;
        const sz = mouth.sz + 0.5;
        if (
          !atOrSteer(miner, dim, sx, sy, sz, `mine_${task}_col`, 2.0, {
            x: sx,
            y: sy,
            z: sz,
          })
        ) {
          try {
            clearTowardGoal(
              miner,
              dim,
              { x: sx, y: sy, z: sz },
              "miner_path",
              1,
              setBlock
            );
          } catch (_) {
            /* ignore */
          }
        }
      }
      return;
    }
  }

  // At worksite: pick ground ore/logs, then dig / smelt / haul
  tryPickupNearby(
    miner,
    dim,
    ["ore", "raw_iron", "raw_gold", "raw_copper", "coal", "ingot", "cobble", "deepslate", "diamond", "emerald", "torch"],
    6
  );

  const result = advanceMine(
    dim,
    v,
    miner,
    sup,
    setAct,
    ACT.MINE,
    ACT.WORK,
    ACT.CARRY,
    task
  );

  // Cache dig face for next pulse steer (result.target / idleTarget)
  try {
    const t =
      (result && result.target) ||
      (result && result.idleTarget) ||
      null;
    if (t && Number.isFinite(t.x) && Number.isFinite(t.y)) {
      lastMineTarget.set(String(miner.id), {
        x: t.x,
        y: t.y,
        z: t.z != null ? t.z : mouth.sz + 0.5,
      });
    }
  } catch (_) {
    /* ignore */
  }

  if (result && result.line && result.line.includes("timber")) {
    announceWoodQuota(dim, v, chests, true);
  }

  // Surface delivery (haulers + dig loot) — only when present at chest
  if (result && result.dug) {
    showHaul(miner, "ore");
  }
  if (result && result.surfaceDeliver) {
    const [id, n] = result.surfaceDeliver;
    putInMineStore(dim, chests, id, n);
    hideHaul(miner);
    if (Math.random() < 0.2) {
      putInMineStore(dim, chests, "minecraft:torch", 4);
    }
    interactWork(dim, miner, chests.mx, chests.my, chests.mz, "chest");
  } else if (result && result.dug && result.lastLoot) {
    const [id, n] = result.lastLoot;
    const isIngot =
      id.includes("ingot") || id.includes("coal") || id.includes("nugget");
    putInMineStore(dim, chests, id, n);
    if (isIngot) {
      sup.storeOre = (sup.storeOre || 0) + 1;
    }
    if (id.includes("coal") && Math.random() < 0.35) {
      putInMineStore(dim, chests, "minecraft:torch", 2);
    }
    interactWork(dim, miner, gx, gy, gz, "mine");
    toolVanity(dim, miner.location, "stone");
    if (
      id.includes("grove_idol") ||
      id.includes("tiki_wood") ||
      id.includes("emerald") ||
      id.includes("diamond")
    ) {
      msgNear(
        dim,
        miner.location,
        "§6§lRelic dig!§r §eMiners unearth a grove treasure from the deep.§r",
        24
      );
      playFx(dim, miner.location, "random.levelup", "minecraft:totem_particle");
    }
  }

  setAct(
    miner,
    result && result.dug
      ? ACT.MINE
      : task === "haul"
        ? ACT.CARRY
        : ACT.WORK
  );
  if (result && result.line) {
    msgNear(dim, miner.location, result.line);
  }
}

// ---------- gatherer: path to tree/forage → carry to lumber chest ----------
function runGatherer(dim, v, e, sup) {
  if (!claimJob(v, "gatherer", e, MAX_GATHERERS)) {
    setAct(e, ACT.IDLE);
    return;
  }
  const chests = resolveChests(dim, v);
  const phase = Math.floor(world.getAbsoluteTime() / 120) % 10;
  const eid = String(e.id);
  const now = Date.now();

  // Advanced gatherer plan + single-block strip toward tree if blocked
  let gPlan = null;
  let treeProbe = null;
  try {
    const minR = forestGatherMinR(v);
    treeProbe = findNearbyTree(dim, v.x, v.y, v.z, minR + 48, minR, otherGroves(v), v, readNpcMind(e).lastTree);
    const pathBlocked =
      !!treeProbe && !nearEnough(e, treeProbe.x, treeProbe.z, 14);
    gPlan = advancedGathererPlan({
      phase,
      wood: sup.wood,
      hasTree: !!treeProbe,
      pathBlocked,
      mineNeedsWood: (sup.wood || 0) >= 3,
      lastMineDeliverOk:
        (lastMineDeliverAt.get(eid) || 0) + MINE_DELIVER_COOLDOWN_MS <= now,
      inJungle: villageInJungle(dim, v),
      pendingCarry: !!(
        carryPending.get(eid) && carryPending.get(eid).kind === "lumber"
      ),
    });
    if (gPlan && gPlan.action === "strip_access" && treeProbe) {
      setAct(e, ACT.WORK);
      const n = runGathererAccessClear(
        e,
        dim,
        { x: treeProbe.x, y: treeProbe.y, z: treeProbe.z },
        setBlock
      );
      if (n > 0) {
        interactWork(dim, e, treeProbe.x, treeProbe.y, treeProbe.z, "tree");
      }
      atOrSteer(e, dim, treeProbe.x, treeProbe.y, treeProbe.z, "tree", 3.5);
      return;
    }
  } catch (_) {
    /* plan optional */
  }

  // Finish pending lumber deposit (presence at gather chest)
  const pending = carryPending.get(eid);
  if (pending && pending.kind === "lumber") {
    setAct(e, ACT.CARRY);
    if (!atOrSteer(e, dim, chests.gx, chests.gy, chests.gz, "lumber", 5)) return;
    for (const [id, n] of pending.items) {
      putInChest(dim, chests.gx, chests.gy, chests.gz, id, n);
    }
    interactWork(dim, e, chests.gx, chests.gy, chests.gz, "chest");
    carryPending.delete(eid);
    hideHaul(e);
    setWalking(e, false);
    playFx(dim, e.location, "random.pop", "minecraft:heart_particle");
    writeNpcMind(e, { lastTree: 0 });
    if (Math.random() < 0.2) {
      msgNear(dim, e.location, "§2Gatherer stocks the lumber chest.§r", 14);
    }
    return;
  }
  // Expire stale carry (one grace after the grove was unloaded for hours)
  if (pending && !touchCarry(pending)) {
    carryPending.delete(eid);
    hideHaul(e);
  }

  // Jungle: clear underbrush tunnels / help canopy bridges
  if (villageInJungle(dim, v)) {
    if (phase === 1 || phase === 9) {
      if (advanceJungleBrushPaths(dim, v, e)) return;
    }
    if (phase === 4 && Math.random() < 0.5) {
      if (advanceCanopyBridges(dim, v, e)) return;
    }
  }

  // Top-up mine mouth with timber (walk to mine chest)
  if (
    sup.wood >= 3 &&
    phase === 2 &&
    (lastMineDeliverAt.get(eid) || 0) + MINE_DELIVER_COOLDOWN_MS <= now
  ) {
    setAct(e, ACT.CARRY);
    showHaul(e, "wood");
    if (!atOrSteer(e, dim, chests.mx, chests.my, chests.mz, "deliver", 6)) {
      return;
    }
    const n = Math.min(3, Math.max(1, Math.floor(sup.wood / 3)));
    putInMineStore(dim, chests, "minecraft:jungle_log", n);
    putInMineStore(dim, chests, "minecraft:stick", 2);
    interactWork(dim, e, chests.mx, chests.my, chests.mz, "chest");
    hideHaul(e);
    lastMineDeliverAt.set(eid, now);
    if (Math.random() < 0.3) {
      msgNear(
        dim,
        e.location,
        "§aGatherer delivers timber for the mine supports!§r"
      );
    }
    return;
  }

  // Finish an in-flight forage walk before the 10s phase machine picks a new dest
  const inflight = getGoal(e);
  if (inflight && inflight.kind === "forage" && Date.now() < inflight.until) {
    setAct(e, ACT.WORK);
    if (
      !atOrSteer(
        e,
        dim,
        inflight.finalX,
        inflight.finalY,
        inflight.finalZ,
        "forage",
        4.5
      )
    ) {
      return;
    }
    const fx = Math.floor(inflight.finalX);
    const fz = Math.floor(inflight.finalZ);
    const fy = Math.floor(inflight.finalY);
    tryPickupNearby(
      e,
      dim,
      ["log", "sapling", "bamboo", "apple", "berry", "cocoa", "fruit", "vine"],
      6
    );
    const forage = [
      ["minecraft:bamboo", 3],
      ["minecraft:vine", 3],
      ["minecraft:cocoa_beans", 2],
      ["minecraft:melon_slice", 2],
      ["tikimod:canopy_fruit", 2],
      ["minecraft:sweet_berries", 3],
      ["minecraft:jungle_sapling", 2],
      ["minecraft:moss_block", 1],
    ];
    const [id, n] = forage[Math.floor(Math.random() * forage.length)];
    if (id.includes("bamboo") || id.includes("sapling") || id.includes("moss")) {
      sup.wood = (sup.wood || 0) + 1;
    } else {
      sup.food = (sup.food || 0) + 1;
    }
    interactWork(dim, e, fx, fy, fz, "tree");
    carryPending.set(eid, {
      kind: "lumber",
      items: [[id, n]],
      until: now + 60000,
    });
    showHaul(e, "wood");
    setAct(e, ACT.CARRY);
    atOrSteer(e, dim, chests.gx, chests.gy, chests.gz, "lumber", 5);
    return;
  }
  const finishingTree =
    inflight && inflight.kind === "tree" && Date.now() < inflight.until;
  if (finishingTree) {
    if (
      !atOrSteer(
        e,
        dim,
        inflight.finalX,
        inflight.finalY,
        inflight.finalZ,
        "tree",
        3.5
      )
    ) {
      return;
    }
  }

  // Forage pass — walk out, collect, then carry home to lumber chest
  if (!finishingTree && (phase === 6 || phase === 8)) {
    setAct(e, ACT.WORK);
    const wallR = forestGatherMinR(v);
    const ang = Math.random() * Math.PI * 2;
    const r = wallR + 4 + Math.floor(Math.random() * 12);
    const fx = Math.floor(v.x + Math.cos(ang) * r);
    const fz = Math.floor(v.z + Math.sin(ang) * r);
    const fy = Math.floor(v.y + 1);
    if (!atOrSteer(e, dim, fx, fy, fz, "forage", 4.5)) return;
    tryPickupNearby(
      e,
      dim,
      ["log", "sapling", "bamboo", "apple", "berry", "cocoa", "fruit", "vine"],
      6
    );
    const forage = [
      ["minecraft:bamboo", 3],
      ["minecraft:vine", 3],
      ["minecraft:cocoa_beans", 2],
      ["minecraft:melon_slice", 2],
      ["tikimod:canopy_fruit", 2],
      ["minecraft:sweet_berries", 3],
      ["minecraft:jungle_sapling", 2],
      ["minecraft:moss_block", 1],
    ];
    const [id, n] = forage[Math.floor(Math.random() * forage.length)];
    if (id.includes("bamboo") || id.includes("sapling") || id.includes("moss")) {
      sup.wood = (sup.wood || 0) + 1;
    } else {
      sup.food = (sup.food || 0) + 1;
    }
    if (Math.random() < 0.4) {
      try {
        const soilY = snapColumnY(dim, fx, fz, v.y);
        const soil = dim.getBlock({ x: fx, y: soilY, z: fz });
        const above = dim.getBlock({ x: fx, y: soilY + 1, z: fz });
        const sid = (soil && soil.typeId) || "";
        const aid = (above && above.typeId) || "";
        if (
          (sid.includes("dirt") || sid.includes("grass") || sid.includes("podzol")) &&
          (aid.includes("air") || aid === "")
        ) {
          setBlock(dim, fx, soilY + 1, fz, "jungle_sapling");
        }
      } catch (_) {
        /* ignore */
      }
    }
    interactWork(dim, e, fx, fy, fz, "tree");
    carryPending.set(eid, {
      kind: "lumber",
      items: [[id, n]],
      until: now + 60000,
    });
    showHaul(e, "wood");
    setAct(e, ACT.CARRY);
    atOrSteer(e, dim, chests.gx, chests.gy, chests.gz, "lumber", 5);
    return;
  }

  if (phase <= 5 || sup.wood < 4) {
    const wallR = forestGatherMinR(v);
    const fellToday = forestFellCount(v);
    const ask = getBoardAsk(v);
    const woodAsk = (ask && ask.wood) || 0;
    const cap = woodAsk > 0 ? 10 : 6;
    if (fellToday >= cap) {
      setAct(e, ACT.WORK);
      const ox = v.orchardX != null ? v.orchardX : chests.gx;
      const oy = v.orchardY != null ? v.orchardY : chests.gy;
      const oz = v.orchardZ != null ? v.orchardZ : chests.gz;
      if (!atOrSteer(e, dim, ox, oy, oz, "forage", 4.5)) return;
      if (v.orchardX != null) {
        for (let i = 0; i < 6; i++) {
          const sx = Math.floor(ox - 3 + (i % 3) * 2);
          const sz = Math.floor(oz - 2 + Math.floor(i / 3) * 2);
          const sy = snapColumnY(dim, sx, sz, oy);
          try {
            const above = dim.getBlock({ x: sx, y: sy + 1, z: sz });
            const aid = (above && above.typeId) || "";
            if (aid.includes("air") || aid === "") {
              setBlock(dim, sx, sy + 1, sz, "jungle_sapling");
            }
          } catch (_) {
            /* ignore */
          }
        }
      }
      if (Math.random() < 0.2) {
        msgNear(
          dim,
          e.location,
          "§2Gatherers tend the orchard — the wild canopy rests today.§r",
          16
        );
      }
      return;
    }
    const tree = findNearbyTree(dim, v.x, v.y, v.z, wallR + 48, wallR, otherGroves(v), v, readNpcMind(e).lastTree);
    if (tree) {
      if (!atOrSteer(e, dim, tree.x, tree.y, tree.z, "tree", 3.5)) {
        return;
      }
      const result = fellTreeImmediate(
        dim,
        e,
        tree,
        setAct,
        ACT.WORK,
        ACT.CARRY
      );
      interactWork(dim, e, tree.x, tree.y, tree.z, "tree");
      writeNpcMind(e, { lastTree: { x: tree.x, z: tree.z } });
      toolVanity(dim, e.location, "wood");
      tryPickupNearby(e, dim, ["log", "sapling", "stick", "apple"], 5);
      const gained = Math.max(1, result.wood);
      sup.wood += gained;
      bumpForestFell(v);
      const logId = result.logId || "minecraft:jungle_log";
      // Carry haul to lumber chest (and optional mine top-up) with presence
      const haul = [
        [logId, Math.min(12, gained)],
        ["minecraft:stick", 2],
        ["tikimod:canopy_fruit", 1],
        ["minecraft:jungle_sapling", 1],
      ];
      if (sup.wood >= 3) haul.push([logId, 2]);
      carryPending.set(eid, {
        kind: "lumber",
        items: haul,
        until: now + 70000,
      });
      showHaul(e, "wood");
      setAct(e, ACT.CARRY);
      atOrSteer(e, dim, chests.gx, chests.gy, chests.gz, "lumber", 5);
      msgNear(
        dim,
        e.location,
        "§2Gatherer fells a tree and hauls timber home.§r"
      );
      return;
    }
  }

  // Idle near lumber yard — stroll via BP + occasional yard interact
  if (!atOrSteer(e, dim, chests.gx, chests.gy, chests.gz, "lumber", 5)) {
    setAct(e, ACT.IDLE);
    return;
  }
  setAct(e, ACT.IDLE);
  setWalking(e, false);
  tryPickupNearby(e, dim, ["log", "sapling", "bamboo", "fruit"], 4);
}

// ---------- roles ----------
function runHost(dim, v, e) {
  const chests = resolveChests(dim, v);
  const sup = getSup(v);
  // Stay near plaza / market for greetings (villager-like hangout)
  if (!nearEnough(e, v.x, v.z, 12)) {
    atOrSteer(e, dim, v.x, v.y + 1, v.z, "plaza", 8);
    return;
  }
  // Prefer full canopy fruit festival when stock is high; else simple market day
  if (!tryMarketFestival(dim, v, e, sup)) {
    tryMarketDay(dim, v, chests, e);
  }
  for (const p of world.getAllPlayers()) {
    if (p.dimension.id !== dim.id) continue;
    const dx = p.location.x - e.location.x;
    const dz = p.location.z - e.location.z;
    if (dx * dx + dz * dz < 64) {
      const id = String(e.id);
      const now = Date.now();
      if ((lastWave.get(id) || 0) + 15000 < now) {
        lastWave.set(id, now);
        setAct(e, ACT.WAVE);
        return;
      }
    }
  }
  setAct(e, ACT.IDLE);
  setWalking(e, false);
}

function runChief(dim, v, e) {
  const half = Math.max(8, (v.size || 40) / 2 - 2);
  const board = {
    x: v.boardX != null ? v.boardX : v.x - 8,
    y: (v.boardY != null ? v.boardY : v.y) + 1,
    z: v.boardZ != null ? v.boardZ : v.z + 5,
  };
  const stops = [
    board,
    { x: v.x, y: v.y + 1, z: v.z },
    { x: v.x, y: v.y + 1, z: v.z - half },
    { x: v.x + half, y: v.y + 1, z: v.z },
  ];
  const idx = Math.floor(world.getAbsoluteTime() / 360) % stops.length;
  const dest = stops[idx];
  if (!atOrSteer(e, dim, dest.x, dest.y, dest.z, "plaza", 4.5)) return;
  setWalking(e, false);
  if (idx === 0) {
    setAct(e, ACT.WORK);
    if (Math.random() < 0.18) {
      msgNear(
        dim,
        e.location,
        "§6The chief studies the request board.§r",
        16
      );
    }
  } else if (idx >= 2) {
    setAct(e, ACT.WORK);
    if (Math.random() < 0.12) {
      msgNear(dim, e.location, "§6The chief walks the wall line.§r", 16);
    }
  } else {
    setAct(e, Math.random() < 0.2 ? ACT.WAVE : ACT.IDLE);
  }
}

/** Day wall patrol — villager-like “at post” movement for warriors/guards. */
function runWallPatrol(dim, v, e, kind) {
  const half = Math.max(8, (v.size || 40) / 2 - 2);
  const posts = [
    { x: v.x, z: v.z - half },
    { x: v.x + half, z: v.z },
    { x: v.x, z: v.z + half },
    { x: v.x - half, z: v.z },
  ];
  const eid = String(e.id);
  let salt = 0;
  for (let i = 0; i < eid.length; i++) salt = (salt + eid.charCodeAt(i)) % 4;
  const idx = (Math.floor(world.getAbsoluteTime() / 400) + salt) % posts.length;
  const spot = posts[idx];
  if (!nearEnough(e, spot.x, spot.z, 6)) {
    setAct(e, ACT.WORK);
    atOrSteer(e, dim, spot.x, v.y + 1, spot.z, kind || "defend", 5);
    return;
  }
  setAct(e, ACT.IDLE);
  setWalking(e, false);
}

function runWarrior(dim, v, e) {
  const vk = vkey(v);
  if (lastAllClear.get(vk) !== false) {
    const list = pulseWarriorsByV.get(vk) || [];
    let smallest = String(e.id);
    for (const w of list) {
      try {
        const id = String(w.id);
        if (id < smallest) smallest = id;
      } catch (_) {
        /* skip */
      }
    }
    if (String(e.id) === smallest) {
      const mid = Math.floor((v.size || 40) / 2);
      const capital = (v.size || 0) >= 81;
      const wx = v.watchX != null ? v.watchX : v.x - mid + (capital ? 52 : 15);
      const wy = v.watchY != null ? v.watchY : v.y + 1;
      const wz = v.watchZ != null ? v.watchZ : v.z - mid + (capital ? 4 : 3);
      atOrSteer(e, dim, wx, wy, wz, "watch", 5);
      return;
    }
  }
  runWallPatrol(dim, v, e, "defend");
}

function runGuard(dim, v, e) {
  // Guards stay closer to plaza gates
  const half = Math.max(6, (v.size || 40) / 2 - 4);
  const gates = [
    { x: v.x - half, z: v.z },
    { x: v.x + half, z: v.z },
  ];
  const g = gates[Math.floor(world.getAbsoluteTime() / 600) % gates.length];
  if (!nearEnough(e, g.x, g.z, 5)) {
    atOrSteer(e, dim, g.x, v.y + 1, g.z, "plaza", 5);
    return;
  }
  setAct(e, ACT.IDLE);
  setWalking(e, false);
  if (isNight()) {
    const posts = innerRingPosts(v);
    const lit = countLanternPosts(dim, v);
    if (lit < 8 && lit < 16) {
      for (const p of posts) {
        if (tryPlaceLanternPost(dim, v, p, lit)) break;
      }
    }
  }
}

function shrineSpot(v) {
  if (v.grottoX != null) {
    return {
      x: v.grottoX,
      y: (v.grottoY != null ? v.grottoY : v.y) + 1,
      z: v.grottoZ,
    };
  }
  return { x: v.x + 2, y: v.y + 1, z: v.z + 4 };
}

function runShaman(dim, v, e) {
  if (!isNight()) {
    const shrine = shrineSpot(v);
    if (!atOrSteer(e, dim, shrine.x, shrine.y, shrine.z, "plaza", 4.5)) {
      setAct(e, ACT.IDLE);
      return;
    }
    setWalking(e, false);
    setAct(e, Math.random() < 0.25 ? ACT.WAVE : ACT.WORK);
    return;
  }
  setAct(e, ACT.WORK);
  const posts = innerRingPosts(v);
  const idx = Math.floor(world.getAbsoluteTime() / 400) % 8;
  const p = posts[idx];
  if (!atOrSteer(e, dim, p.x + 0.5, v.y + 1, p.z + 0.5, "plaza", 3.5)) {
    return;
  }
  const lit = countLanternPosts(dim, v);
  if (lit >= 8 || lit >= 16) {
    playFx(dim, e.location, "fire.ignite", "minecraft:basic_flame_particle");
    return;
  }
  tryPlaceLanternPost(dim, v, p, lit);
}

/**
 * Courier: transfer a little store stock toward nearest other village along road.
 */
function runCourierLeg(dim, v, e, sup) {
  const list = listVillages();
  let best = null;
  let bestD = 1e12;
  for (const o of list) {
    if (Math.floor(o.x) === Math.floor(v.x) && Math.floor(o.z) === Math.floor(v.z)) {
      continue;
    }
    const dx = o.x - v.x;
    const dz = o.z - v.z;
    const d = dx * dx + dz * dz;
    if (d < bestD && d > 60 * 60 && d < 400 * 400) {
      bestD = d;
      best = o;
    }
  }
  if (!best) return false;
  const vk = vkey(v);
  const hop = courierStep.get(vk) || 0;
  const now = Date.now();
  if (hop === 0) {
    if ((lastCourierAt.get(vk) || 0) + 90000 > now) return false;
    if ((sup.storeWood || 0) < 4) return false;
  }
  if (!(hop < 3)) {
    courierStep.set(vk, 0);
    return false;
  }
  setAct(e, ACT.CARRY);
  const y = v.y + 1;
  let gx = v.x;
  let gz = v.z;
  let nearR = 5;
  if (hop === 0) {
    const want = best.x >= v.x ? "e" : "w";
    let gate = null;
    try {
      for (const g of villageGates(v)) {
        if (g.id === want) gate = g;
      }
    } catch (_) {
      gate = null;
    }
    gx = gate ? gate.x : v.x + (want === "e" ? townHalf(v) : -townHalf(v));
    gz = gate ? gate.z : v.z;
    nearR = 5;
  } else if (hop === 1) {
    gx = (v.x + best.x) / 2;
    gz = (v.z + best.z) / 2;
    nearR = 6;
  } else {
    gx = best.x;
    gz = best.z;
    nearR = 6;
  }
  if (!atOrSteer(e, dim, gx, y, gz, "courier", nearR)) return true;
  if (hop < 2) {
    courierStep.set(vk, hop + 1);
    return true;
  }
  if ((sup.storeWood || 0) >= 4) {
    const dest = getSup(best);
    sup.storeWood -= 1;
    dest.storeWood = (dest.storeWood || 0) + 1;
    playFx(dim, e.location, "random.pop", "minecraft:spore_blossom_shower_particle");
    writeNpcMind(e, { lastCourierVk: vkey(best) });
    msgNear(dim, e.location, "§eA courier carries timber between groves.§r", 20);
  }
  hideHaul(e);
  courierStep.set(vk, 0);
  lastCourierAt.set(vk, now);
  return true;
}

function runScout(dim, v, e) {
  setAct(e, ACT.WORK);
  syncScoutLocator(e);
  // Jungle scouts cut underbrush tunnels + canopy bridges
  if (villageInJungle(dim, v)) {
    if (Math.random() < 0.45) {
      if (advanceJungleBrushPaths(dim, v, e)) return;
    }
    if (Math.random() < 0.35) {
      if (advanceCanopyBridges(dim, v, e)) return;
    }
  }
  // Occasional inter-village courier when stock allows
  if ((getSup(v).storeWood || 0) >= 4 && Math.random() < 0.2) {
    if (runCourierLeg(dim, v, e, getSup(v))) return;
  }
  // Trail markers outside town along a slow orbit
  if (Math.random() > 0.85) return;
  const vk = vkey(v);
  const i = (scoutTrail.get(vk) || 0) + 1;
  scoutTrail.set(vk, i);
  const half = Math.floor((v.size || 40) / 2);
  const ang = (i * 0.35) % (Math.PI * 2);
  const r = half + 2 + (i % 8);
  const tx = Math.floor(v.x + Math.cos(ang) * r);
  const tz = Math.floor(v.z + Math.sin(ang) * r);
  const ty = Math.floor(v.y);
  if (!atOrSteer(e, dim, tx, ty + 1, tz, "trail", 4.5)) return;
  // Also clear brush on scout trails when jungle
  if (villageInJungle(dim, v)) {
    clearBrushPathSegment(dim, tx, ty, tz, i % 2 === 0);
  }
  try {
    const g = dim.getBlock({ x: tx, y: ty, z: tz });
    const id = (g && g.typeId) || "";
    if (id.includes("grass") || id.includes("dirt") || id.includes("path")) {
      setBlock(dim, tx, ty, tz, "dirt_path");
    }
    // Spirit path markers every few trail posts
    if (i % 6 === 0) {
      placeSpiritMarker(dim, tx, ty, tz);
    } else if (i % 4 === 0 && canBuildAt(dim, tx, ty + 1, tz)) {
      setBlock(dim, tx, ty + 1, tz, "tikimod:tiki_torch");
    }
  } catch (_) {
    /* ignore */
  }
}

/** Night watch scout — one per village stays awake on the outer ring. */
function runNightScoutWatch(dim, v, e) {
  setAct(e, ACT.WORK);
  syncScoutLocator(e);
  const half = (v.size || 40) / 2 + 2;
  const spots = [
    { x: v.x, z: v.z - half },
    { x: v.x + half, z: v.z },
    { x: v.x, z: v.z + half },
    { x: v.x - half, z: v.z },
  ];
  const i = Math.floor(Date.now() / 20000) % spots.length;
  const s = spots[i];
  atOrSteer(e, dim, s.x, v.y + 1, s.z, "night_watch", 5);
  try {
    for (const p of world.getAllPlayers()) {
      if (p.dimension.id !== dim.id) continue;
      const dx = p.location.x - e.location.x;
      const dz = p.location.z - e.location.z;
      if (dx * dx + dz * dz < 36) noteNightWatch(p);
    }
  } catch (_) {
    /* quest optional */
  }
  if (Math.random() < 0.08) {
    msgNearForce(
      dim,
      e.location,
      "§7Night watch: a scout keeps the tree line.§r",
      18
    );
  }
}

/**
 * Storekeeper: villager at storehouse consolidates village economy.
 *
 * Flow (makes sense for builders/miners/gatherers):
 *   Gatherer → gather chest + sup.wood/food
 *   Miner    → mine chest  + sup.ore
 *   Storekeeper → moves sup.* into storeWood/storeOre/storeFood + store chests
 *   Builder  → spends storeWood/storeOre for paths, walls, upgrades
 *   Mine     → still reads sup.wood for timber supports (not store)
 */
function runStorekeeper(dim, v, e, sup, chests) {
  if (chests.sx == null) {
    setAct(e, ACT.IDLE);
    return;
  }
  const eid = String(e.id);
  const now = Date.now();
  const pending = carryPending.get(eid);

  if (pending && pending.kind === "store_in" && !touchCarry(pending)) {
    if (pending.shelf === "wood") sup.wood = (sup.wood || 0) + pending.n;
    if (pending.shelf === "ore") sup.ore = (sup.ore || 0) + pending.n;
    if (pending.shelf === "food") sup.food = (sup.food || 0) + pending.n;
    carryPending.delete(eid);
    hideHaul(e);
  }

  if (pending && pending.kind === "store_in" && pending.until > Date.now()) {
    setAct(e, ACT.CARRY);
    if (!atOrSteer(e, dim, chests.sx, chests.sy, chests.sz, "store", 6)) return;
    putOnShelf(dim, chests, pending.shelf, pending.item, pending.n);
    if (pending.shelf === "wood") sup.storeWood = (sup.storeWood || 0) + pending.n;
    if (pending.shelf === "ore") sup.storeOre = (sup.storeOre || 0) + pending.n;
    if (pending.shelf === "food") sup.storeFood = (sup.storeFood || 0) + pending.n;
    carryPending.delete(eid);
    hideHaul(e);
    interactWork(dim, e, chests.sx, chests.sy, chests.sz, "chest");
    return;
  }

  // Fetch lumber chest → wood shelf
  if ((sup.wood || 0) > 3 && chests.gx != null) {
    setAct(e, ACT.CARRY);
    showHaul(e, "wood");
    if (!atOrSteer(e, dim, chests.gx, chests.gy, chests.gz, "lumber", 5)) return;
    const n = Math.min(6, sup.wood - 2);
    sup.wood -= n;
    carryPending.set(eid, {
      kind: "store_in",
      shelf: "wood",
      item: "minecraft:jungle_log",
      n,
      until: now + 60000,
    });
    atOrSteer(e, dim, chests.sx, chests.sy, chests.sz, "store", 6);
    return;
  }

  // Fetch mine chest → ore shelf
  if ((sup.ore || 0) > 3 && chests.mx != null) {
    setAct(e, ACT.CARRY);
    showHaul(e, "ore");
    if (!atOrSteer(e, dim, chests.mx, chests.my, chests.mz, "mine_fetch", 5)) return;
    const n = Math.min(6, sup.ore - 2);
    sup.ore -= n;
    carryPending.set(eid, {
      kind: "store_in",
      shelf: "ore",
      item: "minecraft:cobblestone",
      n: Math.max(1, n - 1),
      until: now + 60000,
    });
    atOrSteer(e, dim, chests.sx, chests.sy, chests.sz, "store", 6);
    return;
  }

  // after ore fetch, instead of instant food:
  if ((sup.food || 0) > 2 && v.kx != null) {
    setAct(e, ACT.CARRY);
    showHaul(e, "food");
    const ky = v.ky != null ? v.ky : v.y + 1;
    if (!atOrSteer(e, dim, v.kx, ky, v.kz, "kitchen", 5)) return;
    const n = Math.min(4, sup.food - 1);
    sup.food -= n;
    carryPending.set(eid, {
      kind: "store_in",
      shelf: "food",
      item: "tikimod:canopy_fruit",
      n,
      until: now + 60000,
    });
    atOrSteer(e, dim, chests.sx, chests.sy, chests.sz, "store", 6);
    return;
  }

  // Mine supports: walk timber to the mouth when the shaft is dry
  if ((sup.wood || 0) < 2 && (sup.storeWood || 0) > 4 && chests.mx != null) {
    setAct(e, ACT.CARRY);
    showHaul(e, "wood");
    if (!atOrSteer(e, dim, chests.mx, chests.my, chests.mz, "deliver", 5)) return;
    const n = 2;
    sup.storeWood -= n;
    sup.wood += n;
    putInMineStore(dim, chests, "minecraft:jungle_log", n);
    hideHaul(e);
    return;
  }

  hideHaul(e);
  if (!atOrSteer(e, dim, chests.sx, chests.sy, chests.sz, "store", 6)) return;
  setAct(e, ACT.WORK);
}

/**
 * Town upgrades: mine depth + storehouse stock → better walls / new builds.
 */
function tryTownUpgrade(dim, v, sup, chests) {
  const st = getTownUpgrade(v);
  let mineDepth = 0;
  try {
    const ms = getMineState(`${Math.floor(v.x)},${Math.floor(v.z)}`);
    mineDepth = ms.shaft || (ms.level || 0) * 15;
  } catch (_) {
    mineDepth = 0;
  }
  const need = nextTownUpgradeNeed(v, sup, mineDepth);
  if (need.done || !need.ready) return;
  const want = need.want;
  const costW = need.costW;
  const costO = need.costO;

  sup.storeWood -= costW;
  sup.storeOre -= costO;
  st.tier = want;
  st.walls = want;
  saveTownUpgrade(v, st);

  upgradeWalls(dim, v, want);
  // Plaza upgrade: better floor
  if (want >= 2) {
    fillPlazaRing(dim, v, want);
  }
  // t1 dart crate at watch interior (54,6) = (52,4)+(2,2) — capital only
  if (want >= 1 && (v.size || 0) >= 81) {
    const mid = Math.floor((v.size || 40) / 2);
    const crateX = Math.floor(v.x - mid + 54);
    const crateZ = Math.floor(v.z - mid + 6);
    const crateY = Math.floor(v.y) + 1;
    setBlock(dim, crateX, crateY, crateZ, "barrel");
    putInChest(dim, crateX, crateY, crateZ, "tikimod:grove_dart", 8);
  }
  // t3 prestige style 26 at P1 (16,26) only
  if (want === 3 && (v.size || 0) >= 81) {
    const mid = Math.floor(v.size / 2);
    placeGroundedBuilding(dim, v.x - mid + 16, v.z - mid + 26, 26, v.y, 10, 8);
  }

  msgNear(
    dim,
    { x: v.x, y: v.y + 1, z: v.z },
    `§6§lGrove advances to tier ${want}!§r §eWalls, store, and craft grow with the mine.§r`,
    36
  );
  playFx(
    dim,
    { x: v.x, y: v.y + 2, z: v.z },
    "random.levelup",
    "minecraft:totem_particle"
  );
}

function fillPlazaRing(dim, v, tier) {
  const mat = tier >= 3 ? "polished_andesite" : "stone_bricks";
  const r = 4;
  for (let dx = -r; dx <= r; dx++) {
    for (let dz = -r; dz <= r; dz++) {
      if (dx * dx + dz * dz > r * r) continue;
      if (dx * dx + dz * dz < 4) continue; // keep center
      try {
        const x = Math.floor(v.x + dx);
        const y = Math.floor(v.y);
        const z = Math.floor(v.z + dz);
        const b = dim.getBlock({ x, y, z });
        const id = (b && b.typeId) || "";
        if (
          id.includes("grass") ||
          id.includes("dirt") ||
          id.includes("path") ||
          id.includes("cobble") ||
          id.includes("mossy")
        ) {
          setBlock(dim, x, y, z, mat);
        }
      } catch (_) {
        /* ignore */
      }
    }
  }
}

function assignVillagerRole(v, e) {
  // Sticky: keep existing claim
  if (hasClaim(v, "farmer", e)) return "farmer";
  if (hasClaim(v, "baker", e)) return "baker";
  if (hasClaim(v, "mason", e)) return "mason";
  if (hasClaim(v, "fisher", e)) return "fisher";
  if (hasClaim(v, "storekeeper", e)) return "storekeeper";
  if (hasClaim(v, "builder", e)) return "builder";
  // Spec outposts bias roles
  const spec = v.spec || "";
  if (spec === "farm" && v.fx != null && claimJob(v, "farmer", e, MAX_FARMERS)) {
    return "farmer";
  }
  if (spec === "lumber" && claimJob(v, "builder", e, MAX_BUILDERS)) {
    return "builder";
  }
  // Assign free slot (priority: farm → baker → mason → fisher → store → build)
  if (v.fx != null && claimJob(v, "farmer", e, MAX_FARMERS)) return "farmer";
  if (v.kx != null && claimJob(v, "baker", e, MAX_BAKERS)) return "baker";
  if (v.msx != null && claimJob(v, "mason", e, MAX_MASONS)) return "mason";
  if (v.dockX != null && claimJob(v, "fisher", e, MAX_FISHERS)) return "fisher";
  if (claimJob(v, "storekeeper", e, MAX_STOREKEEPERS)) return "storekeeper";
  if (claimJob(v, "builder", e, MAX_BUILDERS)) return "builder";
  return "idle";
}

/** Baker: kitchen wheat → bread → food shelf. */
function runBaker(dim, v, e, sup, chests) {
  setAct(e, ACT.WORK);
  const kx = v.kx != null ? v.kx : v.x;
  const kz = v.kz != null ? v.kz : v.z + 8;
  const ky = v.ky != null ? v.ky : v.y + 1;
  if (!atOrSteer(e, dim, kx, ky, kz, "bake", 5)) return;
  const decree = getActiveDecree(v);
  const bonus = decree && decree.kind === "food" ? 2 : 1;
  if ((sup.storeFood || 0) > 30) {
    setAct(e, ACT.IDLE);
    return;
  }
  sup.storeFood = (sup.storeFood || 0) + bonus;
  putOnShelf(dim, chests, "food", "minecraft:bread", bonus);
  putOnShelf(dim, chests, "food", "minecraft:wheat", 1);
  if (Math.random() < 0.12) {
    playFx(dim, e.location, null, "minecraft:campfire_smoke_particle");
    msgNear(dim, e.location, "§eBaker pulls warm bread from the grove kitchen.§r", 16);
  }
}

/** Mason: cobble → store ore proxy + inner-ring wall repair / path stitch. */
function runMason(dim, v, e, sup, chests) {
  setAct(e, ACT.WORK);
  const mx = v.msx != null ? v.msx : v.x + 12;
  const mz = v.msz != null ? v.msz : v.z + 8;
  const my = v.msy != null ? v.msy : v.y + 1;
  const vk = vkey(v);
  const now = Date.now();
  const atYard = nearEnough(e, mx, mz, 5);
  if ((sup.storeOre || 0) < 2 || (!atYard && masonRingStep.get(vk) == null)) {
    if (!atOrSteer(e, dim, mx, my, mz, "mason", 5)) return;
  }
  if (atYard && (sup.storeOre || 0) < 64 && (lastMasonOreAt.get(vk) || 0) + 15000 <= now) {
    lastMasonOreAt.set(vk, now);
    sup.storeOre = (sup.storeOre || 0) + 1;
    putInChest(dim, mx, my, mz, "minecraft:cobblestone", 4);
    putInChest(dim, mx, my, mz, "minecraft:stone_bricks", 2);
    if (Math.random() < 0.1) {
      msgNear(dim, e.location, "§7Mason dresses stone for walls and plazas.§r", 16);
    }
  }
  if ((sup.storeOre || 0) < 2) return;
  const posts = innerRingPosts(v);
  const step = (masonRingStep.get(vk) || 0) % 8;
  const p = posts[step];
  if (!atOrSteer(e, dim, p.x + 0.5, my, p.z + 0.5, "plaza", 4)) return;
  masonRingStep.set(vk, step + 1);
  const wall = wallCellForPost(v, step);
  if (wall.y <= -60) return;
  if (
    !isGateOpening(v, wall.x, wall.z) &&
    !isKeepWestAisle(v, wall.x) &&
    !isMineMouthCell(v, wall.x, wall.z) &&
    Math.max(Math.abs(wall.x - v.x), Math.abs(wall.z - v.z)) === townHalf(v) &&
    (lastMasonRepairAt.get(vk) || 0) + 3000 <= now &&
    (sup.storeOre || 0) >= 1
  ) {
    let id = "";
    try {
      const b = dim.getBlock({ x: wall.x, y: wall.y, z: wall.z });
      id = (b && b.typeId) || "";
    } catch (_) {
      id = "";
    }
    if (!id || id.includes("air")) {
      setBlock(dim, wall.x, wall.y, wall.z, "jungle_log");
      sup.storeOre -= 1;
      lastMasonRepairAt.set(vk, now);
      playFx(dim, { x: wall.x, y: wall.y, z: wall.z }, "dig.stone", "minecraft:critical_hit_emitter");
      return;
    }
  }
  if ((lastMasonPathAt.get(vk) || 0) + 1200 > now) return;
  const mid = Math.floor(v.x);
  const midZ = Math.floor(v.z);
  const px = Math.floor(e.location.x);
  const pz = Math.floor(e.location.z);
  if (Math.abs(px - mid) <= 1 || Math.abs(pz - midZ) <= 1) {
    let here = "";
    try {
      const b = dim.getBlock({ x: px, y: Math.floor(v.y), z: pz });
      here = (b && b.typeId) || "";
    } catch (_) {
      here = "";
    }
    if (here && !here.includes("path") && !here.includes("air")) {
      placeAccessFloor(dim, px, v.y, pz, setBlock);
      lastMasonPathAt.set(vk, now);
      playFx(dim, e.location, "dig.stone", "minecraft:critical_hit_emitter");
    }
  }
}

function dockHasWater(dim, x, y, z) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  for (let dy = -2; dy <= 1; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        try {
          const b = dim.getBlock({ x: ix + dx, y: iy + dy, z: iz + dz });
          const id = (b && b.typeId) || "";
          if (id.includes("water")) return true;
        } catch (_) {
          /* unloaded cell */
        }
      }
    }
  }
  return false;
}

/** Fisher: dock → fish into food shelf. Still water required; rain adds a bonus. */
function runFisher(dim, v, e, sup, chests) {
  setAct(e, ACT.WORK);
  const dx = v.dockX != null ? v.dockX : v.x - 12;
  const dz = v.dockZ != null ? v.dockZ : v.z + 8;
  const dy = v.dockY != null ? v.dockY : v.y + 1;
  if (!atOrSteer(e, dim, dx, dy, dz, "fish", 5)) return;
  if (!dockHasWater(dim, dx, dy, dz)) {
    setAct(e, ACT.IDLE);
    return;
  }
  if ((sup.storeFood || 0) >= 64) {
    setAct(e, ACT.IDLE);
    return;
  }
  const decree = getActiveDecree(v);
  let bonus = decree && decree.kind === "food" ? 2 : 1;
  if (isStorming()) bonus += 1;
  sup.storeFood = Math.min(64, (sup.storeFood || 0) + bonus);
  putOnShelf(dim, chests, "food", "minecraft:cod", bonus);
  if (Math.random() < 0.2) {
    putOnShelf(dim, chests, "food", "minecraft:salmon", 1);
  }
  playFx(dim, e.location, "random.pop", "minecraft:water_drip_particle");
  if (Math.random() < 0.1) {
    msgNear(dim, e.location, "§bFisher draws a catch from the spirit water.§r", 16);
  }
}

function builderNeedSite(v, need) {
  const size = v.size || 40;
  const mid = Math.floor(size / 2);
  const ox = Math.floor(v.x) - mid;
  const oz = Math.floor(v.z) - mid;
  if (need.id === "store") {
    return { x: ox + (size >= 81 ? 16 : 3), z: oz + (size >= 81 ? 49 : 25), w: 11, d: 9 };
  }
  if (need.id === "kitchen") {
    return { x: ox + 4, z: oz + (size >= 81 ? 49 : 13), w: 7, d: 6 };
  }
  if (need.id === "farm") {
    return { x: ox - (size >= 81 ? 16 : 10), z: oz + mid - 4, w: 7, d: 7 };
  }
  if (need.id === "mine") {
    return { x: ox + size + (size >= 81 ? 14 : 12), z: oz + mid, w: 6, d: 6 };
  }
  if (need.id === "mason") {
    return {
      x: ox + (size >= 81 ? 70 : mid + 8),
      z: oz + (size >= 81 ? 50 : mid + 8),
      w: 6,
      d: 5,
    };
  }
  if (need.id === "watch") {
    return { x: ox + 52, z: oz + 4, w: 4, d: 4 };
  }
  if (need.id === "extra") {
    const n = (v.extras || []).length;
    const pads = [
      [ox + mid + 4, oz + size + 1],
      [ox + mid - 12, oz + size + 1],
      [ox + size + 1, oz + mid - 12],
      [ox + size + 1, oz + mid + 4],
    ];
    const [x, z] = pads[n % pads.length];
    return { x, z, w: 8, d: 8 };
  }
  return null;
}

function siteHitsReservedPad(v, x, z, w, d) {
  const mid = Math.floor((v.size || 40) / 2);
  const ox = Math.floor(v.x) - mid;
  const oz = Math.floor(v.z) - mid;
  const p1 = [ox + 16, oz + 26, 10, 8];
  const p3 = [ox + 58, oz + 32, 8, 6];
  const hits = (pad) =>
    !(x + w <= pad[0] || pad[0] + pad[2] <= x || z + d <= pad[1] || pad[1] + pad[3] <= z);
  return hits(p1) || hits(p3);
}

function applyBuilderNeed(dim, v, need, bx, bz) {
  const mid = Math.floor((v.size || 40) / 2);
  const ox = Math.floor(v.x) - mid;
  const oz = Math.floor(v.z) - mid;
  const oy = Math.floor(v.y);
  const locked = builderNeedSite(v, need);
  let x = locked ? locked.x : bx;
  let z = locked ? locked.z : bz;
  const w = locked ? locked.w : 8;
  const d = locked ? locked.d : 8;
  if (need.id === "extra" || need.id === "beds" || need.id === "smith" || need.id === "granary") {
    if (siteHitsReservedPad(v, x, z, w, d)) {
      x = ox + mid + 4;
      z = oz + (v.size || 40) + 1;
    }
  }
  if (need.id === "store") {
    const p = placeStorehouse(dim, x, oy, z);
    v.sx = p.sx;
    v.sy = p.sy;
    v.sz = p.sz;
    if (p.woodX != null) v.woodX = p.woodX;
    if (p.oreX != null) v.oreX = p.oreX;
    if (p.foodX != null) v.foodX = p.foodX;
  } else if (need.id === "kitchen") {
    const p = placeKitchen(dim, x, oy, z);
    v.kx = p.kx;
    v.ky = p.ky;
    v.kz = p.kz;
  } else if (need.id === "farm") {
    const fy = snapSiteY(dim, x, z, oy, 7, 7);
    settleFootprint(dim, x, fy, z, 7, 7, oy);
    const p = placeFarmPlot(dim, x, fy, z);
    v.fx = p.fx;
    v.fy = p.fy;
    v.fz = p.fz;
  } else if (need.id === "mine") {
    const my = snapColumnY(dim, x, z, oy) + 1;
    ensureMineCamp(dim, x, my, z, v.x, v.y, v.z);
    v.mx = x;
    v.my = my;
    v.mz = z;
  } else if (need.id === "mason") {
    const p = placeMasonYard(dim, x, oy, z);
    v.msx = p.msx;
    v.msy = p.msy;
    v.msz = p.msz;
  } else if (need.id === "smith") {
    placeGroundedBuilding(dim, x, z, 8, oy, 8, 7);
    v.hasSmith = true;
  } else if (need.id === "granary") {
    placeGroundedBuilding(dim, x, z, 7, oy, 6, 6);
    v.hasGranary = true;
  } else if (need.id === "watch") {
    placeGroundedBuilding(dim, x, z, 5, oy, 4, 4);
    v.watchX = x;
    v.watchY = oy + 1;
    v.watchZ = z;
  } else {
    const style = need.style >= 0 ? need.style : Math.floor(Math.random() * STYLE_COUNT);
    placeGroundedBuilding(dim, x, z, style, oy, 8, 8);
    if (need.id === "extra") {
      if (!Array.isArray(v.extras)) v.extras = [];
      v.extras.push(style);
      if (v.extras.length > 8) v.extras = v.extras.slice(-8);
    }
  }
  try {
    persistVillageNow();
  } catch (_) {
    /* optional */
  }
}

function runVillager(dim, v, e, sup, chests) {
  const role = assignVillagerRole(v, e);
  try {
    e.triggerEvent(role === "farmer" ? "tikimod:job_farmer" : "tikimod:job_civic");
  } catch (_) {
    /* event lands with 1.4.11 entity defs */
  }
  const pathRole =
    role === "farmer"
      ? "farm"
      : role === "builder"
        ? "build"
        : role === "storekeeper" || role === "baker" || role === "mason" || role === "fisher"
          ? "store"
          : "plaza";
  syncVillagerPathGroup(e, pathRole);

  if (role === "farmer") {
    runFarmer(dim, v, e, sup, chests);
    return;
  }
  if (role === "baker") {
    runBaker(dim, v, e, sup, chests);
    return;
  }
  if (role === "mason") {
    runMason(dim, v, e, sup, chests);
    return;
  }
  if (role === "fisher") {
    runFisher(dim, v, e, sup, chests);
    return;
  }
  if (role === "storekeeper") {
    runStorekeeper(dim, v, e, sup, chests);
    tryTownUpgrade(dim, v, sup, chests);
    return;
  }
  if (role !== "builder") {
    setAct(e, ACT.IDLE);
    return;
  }

  // Need-queue — beds vs rosterAlive+2 (POI list, not a village field)
  function nextNeededStyle(village, supplies) {
    let poi = getVillagePOI(village);
    let beds = (poi.beds || []);
    if (beds.length < 24) {
      scanBeds(dim, village);
      poi = getVillagePOI(village);
      beds = poi.beds || [];
    }
    const rosterAlive = Math.max(4, pulseRosterByV.get(vkey(village)) || 0);
    if (beds.length < rosterAlive + 2) return { id: "beds", style: 0 };
    if (village.sx == null) return { id: "store", style: 0 };
    if (village.kx == null) return { id: "kitchen", style: 0 };
    if (village.fx == null) return { id: "farm", style: 0 };
    if (village.mx == null) return { id: "mine", style: 0 };
    if (village.msx == null) return { id: "mason", style: -1 };
    if ((supplies.storeOre || 0) >= 10 && village.hasSmith !== true) {
      return { id: "smith", style: 8 };
    }
    if ((supplies.storeFood || 0) >= 16 && village.hasGranary !== true) {
      return { id: "granary", style: 7 };
    }
    if (village.watchX == null && lastDefenseAt.has(vkey(village))) {
      return { id: "watch", style: 5 };
    }
    if ((village.extras || []).length < 4) {
      return { id: "extra", style: Math.floor(Math.random() * STYLE_COUNT) };
    }
    return null;
  }
  try {
    const board = { x: v.x, z: v.z, task: null };
    const need0 = nextNeededStyle(v, sup);
    board.task = need0 ? need0.id : null;
    writeVillageBoard({ [`${Math.floor(v.x)},${Math.floor(v.z)}`]: board });
  } catch (_) {
    /* optional */
  }

  // Builder spends from storehouse — sometimes place full custom houses
  if ((sup.storeWood || 0) < 2) {
    setAct(e, ACT.IDLE);
    if (chests.sx != null) {
      atOrSteer(e, dim, chests.sx, chests.sy, chests.sz, "wait_store", 6);
    }
    return;
  }
  // Finish in-flight house walk before re-planning (kind slow_build is a field task)
  const buildGoal = getGoal(e);
  if (
    buildGoal &&
    buildGoal.kind === "house" &&
    Date.now() < buildGoal.until &&
    (sup.storeWood || 0) >= 6
  ) {
    if (
      !atOrSteer(
        e,
        dim,
        buildGoal.finalX,
        buildGoal.finalY,
        buildGoal.finalZ,
        "house",
        5
      )
    ) {
      return;
    }
    const bx = Math.floor(buildGoal.finalX);
    const bz = Math.floor(buildGoal.finalZ);
    const need = nextNeededStyle(v, sup);
    if (!need) {
      setAct(e, ACT.IDLE);
      atOrSteer(e, dim, v.x, v.y + 1, v.z, "wander", 8);
      return;
    }
    applyBuilderNeed(dim, v, need, bx, bz);
    sup.storeWood -= 6;
    if ((sup.storeOre || 0) > 0) sup.storeOre -= 1;
    setAct(e, ACT.WORK);
    msgNear(
      dim,
      { x: bx, y: v.y + 1, z: bz },
      "§eBuilders raise a new grove house.§r",
      24
    );
    return;
  }
  const needPlace = nextNeededStyle(v, sup);
  if (!needPlace) {
    setAct(e, ACT.IDLE);
    atOrSteer(e, dim, v.x, v.y + 1, v.z, "wander", 8);
    return;
  }
  if (Math.random() < 0.12 && (sup.storeWood || 0) >= 6) {
    const locked = builderNeedSite(v, needPlace);
    let site = locked
      ? { x: locked.x, z: locked.z, y: snapSiteY(dim, locked.x, locked.z, v.y, locked.w, locked.d) }
      : findClearBuildSite(dim, v, 8, 7);
    if (siteHitsReservedPad(v, site.x, site.z, locked ? locked.w : 8, locked ? locked.d : 8)) {
      const mid = Math.floor((v.size || 40) / 2);
      const ox = Math.floor(v.x) - mid;
      const oz = Math.floor(v.z) - mid;
      site = {
        x: ox + mid + 4,
        z: oz + (v.size || 40) + 1,
        y: snapSiteY(dim, ox + mid + 4, oz + (v.size || 40) + 1, v.y, 8, 8),
      };
    }
    const bx = site.x;
    const bz = site.z;
    if (!atOrSteer(e, dim, bx, site.y + 1, bz, "house", 5)) {
      return;
    }
    applyBuilderNeed(dim, v, needPlace, bx, bz);
    sup.storeWood -= 6;
    if ((sup.storeOre || 0) > 0) sup.storeOre -= 1;
    setAct(e, ACT.WORK);
    msgNear(
      dim,
      { x: bx, y: v.y + 1, z: bz },
      "§eBuilders raise a new grove house.§r",
      24
    );
    return;
  }
  if (Math.random() < 0.55) {
    if ((sup.storeWood || 0) > 0) sup.storeWood -= 1;
    expandVillage(dim, v, e);
    tryTownUpgrade(dim, v, sup, chests);
  } else setAct(e, ACT.IDLE);
}

/** Boss pad lock — micro-nudge home if off pad; no town roaming. */
function runBoss(dim, v, e) {
  const bx = v.bossX != null ? v.bossX : v.x;
  const bz = v.bossZ != null ? v.bossZ : v.z - 4;
  const by = v.bossY != null ? v.bossY : v.y + 1;
  if (!nearEnough(e, bx, bz, 8)) {
    setAct(e, ACT.WORK);
    setGoal(e, bx, by, bz, "pad", 60000);
    microNudge(e, dim, bx, by, bz);
    return;
  }
  setAct(e, ACT.IDLE);
}

function nearestGroveWithin(loc, maxD) {
  let best = null;
  let bestD = maxD * maxD;
  for (const v of listVillages()) {
    if (!v) continue;
    const dx = loc.x - v.x;
    const dz = loc.z - v.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestD) {
      bestD = d2;
      best = v;
    }
  }
  if (!best) return null;
  return { v: best, d2: bestD };
}

function groveStoreLine(v, popByVillage) {
  const sup = getSup(v);
  const people = (popByVillage && popByVillage.get(vkey(v))) || 0;
  return {
    wood: Math.floor(sup.storeWood || 0),
    ore: Math.floor(sup.storeOre || 0),
    food: Math.floor(sup.storeFood || 0),
    people: Math.floor(people || 0),
  };
}

function updateGroveBoard(dim, popByVillage) {
  try {
    if (!dim) return;
    const players = dim.getPlayers();
    if (!players || !players.length) return;
    const rows = [];
    for (const p of players) {
      if (!p || !p.location) continue;
      const near = nearestGroveWithin(p.location, 96);
      if (!near) continue;
      rows.push({ p, v: near.v, d2: near.d2 });
    }
    if (!rows.length) return;
    rows.sort((a, b) => a.d2 - b.d2);
    const sidebar = rows[0];
    const sb = world.scoreboard;
    let obj = sb.getObjective("tikimod_grove");
    if (!obj) obj = sb.addObjective("tikimod_grove", "Grove stores");
    sb.setObjectiveAtDisplaySlot(DisplaySlotId.Sidebar, {
      objective: obj,
      sortOrder: ObjectiveSortOrder.Descending,
    });
    const side = groveStoreLine(sidebar.v, popByVillage);
    const sideKey = vkey(sidebar.v);
    obj.setScore("Wood", side.wood);
    obj.setScore("Ore", side.ore);
    obj.setScore("Food", side.food);
    obj.setScore("People", side.people);
    for (const row of rows) {
      if (vkey(row.v) === sideKey) continue;
      const line = groveStoreLine(row.v, popByVillage);
      try {
        row.p.onScreenDisplay.setActionBar(
          `§eYour grove§r Wood ${line.wood} · Ore ${line.ore} · Food ${line.food} · People ${line.people}`
        );
      } catch (_) {
        /* action bar optional */
      }
    }
  } catch (_) {
    /* skip write */
  }
}

function jobPulse() {
  try {
    loadSuppliesOnce();
    const night = isNight();
    const storm = isStorming();
    const dim = world.getDimension("overworld");
    let entities = [];
    try {
      entities = dim.getEntities({ families: ["tiki"] });
    } catch (_) {
      entities = [];
    }

    const alive = new Set();
    /** @type {Map<string, number>} */
    const popByVillage = new Map();
    /** @type {Map<string, {adults:number,home:number}>} */
    const restByVillage = new Map();
    /** @type {Map<string, {v: object, warriors: object[]}>} */
    const defenseByV = new Map();
    const babyHeartVk = new Set();

    pulseWarriorsByV.clear();
    pulseRosterByV.clear();
    for (const e of entities) {
      try {
        if (!e || !e.isValid) continue;
        alive.add(String(e.id));
        if (isCompanion(e)) continue;
        const v = nearestVillage(e.location, e);
        if (v) {
          const k = vkey(v);
          popByVillage.set(k, (popByVillage.get(k) || 0) + 1);
          pulseRosterByV.set(k, popByVillage.get(k));
          if (e.typeId === TIKI_WARRIOR_ID) {
            if (!pulseWarriorsByV.has(k)) pulseWarriorsByV.set(k, []);
            pulseWarriorsByV.get(k).push(e);
          }
        }
      } catch (_) {
        /* ignore */
      }
    }
    releaseStaleClaims(alive);
    // Assist maps only — jobs, beds, adult seeds, and pending hauls survive unload.
    for (const id of npcGoals.keys()) {
      if (!alive.has(id)) npcGoals.delete(id);
    }
    for (const id of lastPos.keys()) {
      if (!alive.has(id)) lastPos.delete(id);
    }
    for (const id of workClockIn.keys()) {
      if (!alive.has(id)) workClockIn.delete(id);
    }
    for (const id of lastNudge.keys()) {
      if (!alive.has(id)) lastNudge.delete(id);
    }
    for (const id of equippedTools.keys()) {
      if (!alive.has(id)) equippedTools.delete(id);
    }
    for (const id of climbBackoff.keys()) {
      if (!alive.has(id)) climbBackoff.delete(id);
    }
    for (const id of lastClimbProg.keys()) {
      if (!alive.has(id)) lastClimbProg.delete(id);
    }
    for (const id of lastClimbHop.keys()) {
      if (!alive.has(id)) lastClimbHop.delete(id);
    }
    for (const id of lastMineDeliverAt.keys()) {
      if (!alive.has(id)) lastMineDeliverAt.delete(id);
    }
    for (const id of [...leashSlot.keys()]) {
      if (!alive.has(id)) releaseLeash(id);
    }
    for (const id of farmCells.keys()) {
      if (!alive.has(id)) farmCells.delete(id);
    }
    for (const id of lastMineTarget.keys()) {
      if (!alive.has(id)) lastMineTarget.delete(id);
    }
    for (const id of seedsGiven.keys()) {
      if (!alive.has(id)) seedsGiven.delete(id);
    }
    for (const id of lastWalkYaw.keys()) {
      if (!alive.has(id)) lastWalkYaw.delete(id);
    }
    for (const id of lastWave.keys()) {
      if (!alive.has(id)) lastWave.delete(id);
    }
    for (const id of adultJobSeeded.keys()) {
      if (!alive.has(id)) adultJobSeeded.delete(id);
    }
    for (const id of carryPending.keys()) {
      if (!alive.has(id)) carryPending.delete(id);
    }
    for (const id of pathStep.keys()) {
      if (!alive.has(id)) pathStep.delete(id);
    }
    for (const id of scoutTrail.keys()) {
      if (!alive.has(id)) scoutTrail.delete(id);
    }
    for (const id of expandStep.keys()) {
      if (!alive.has(id)) expandStep.delete(id);
    }
    for (const id of [...scoutWaypoints.keys()]) {
      if (!alive.has(id)) scoutWaypoints.delete(id);
    }
    try {
      pruneWorkerPace();
    } catch (_) {
      /* ignore */
    }

    // POI life + path markers: beds, workstations, schedule graph
    try {
      for (const v of listVillages()) {
        const vk = vkey(v);
        if (!(popByVillage.get(vk) > 0)) continue;
        bootstrapVillagePOIs(dim, v);
        ensureVillageWaypoints(dim, v);
        try {
          ensureOfferingAltar(dim, v);
        } catch (_) {
          /* optional */
        }
        try {
          scanVillageGifts(dim, v);
        } catch (_) {
          /* barrels → guest favor */
        }
        try {
          tickMinecartShuttle(dim, v);
        } catch (_) {
          /* optional */
        }
        try {
          const nowB = Date.now();
          if ((lastBoardWrite.get(vk) || 0) + 25000 <= nowB) {
            lastBoardWrite.set(vk, nowB);
            refreshRequestBoard(dim, v, getSup(v));
          }
        } catch (_) {
          /* readable board */
        }
      }
    } catch (_) {
      /* ignore */
    }
    try {
      releaseStalePOIClaims(alive);
    } catch (_) {
      /* ignore */
    }
    try {
      const liveKeys = new Set();
      for (const v of listVillages()) liveKeys.add(vkey(v));
      prunePoiCache(liveKeys);
      try {
        cullPathMarkers(dim, liveKeys);
      } catch (_) {
        /* ignore */
      }
      if (liveKeys.size) {
        for (const m of [
          chestCache,
          lastBoardWrite,
          lastBabyAt,
          lastStormAt,
          lastDefenseAt,
          lastAllClear,
          lastVillageChat,
          lastMarketAt,
          lastQuotaAt,
          lastRequestAt,
          courierStep,
          brushPathStep,
          canopyBridgeStep,
          slowBuildStep,
          lastBellAt,
          nightSkipDone,
          lastFarmAt,
          outpostRoadStep,
          lastSupperDay,
          lastBreakfastDay,
          lastCourierAt,
          lastMasonOreAt,
          masonRingStep,
          lastMasonRepairAt,
          lastMasonPathAt,
          drumSupperNudge,
        ]) {
          for (const k of [...m.keys()]) {
            if (!liveKeys.has(String(k).split(":")[0])) m.delete(k);
          }
        }
      }
    } catch (_) {
      /* ignore */
    }

    for (const e of entities) {
      try {
        if (!e || !e.isValid) continue;
        if (isBaby(e)) {
          try {
            e.setDynamicProperty("tikimod:was_baby", true);
          } catch (_) {
            /* optional */
          }
          const home = nearestVillage(e.location, e);
          if (home) {
            const h = townHalf(home);
            const loc = e.location;
            const cheb = Math.max(Math.abs(loc.x - home.x), Math.abs(loc.z - home.z));
            const hops = [
              { x: home.x, z: home.z },
              { x: home.x + 4, z: home.z + 4 },
              { x: home.x - 6, z: home.z },
            ];
            let hop = hops[Math.floor(world.getAbsoluteTime() / 400) % 3];
            if (cheb > h - 2) hop = hops[0];
            const near = nearEnough(e, hop.x, hop.z, 4);
            atOrSteer(e, dim, hop.x, home.y + 1, hop.z, "play", 4);
            setAct(e, near ? ACT.WAVE : ACT.IDLE);
            setWalking(e, !near);
            const vk = vkey(home);
            if (Math.random() < 0.15 && !babyHeartVk.has(vk)) {
              babyHeartVk.add(vk);
              playFx(dim, loc, null, "minecraft:heart_particle");
            }
          } else {
            setAct(e, ACT.IDLE);
            setWalking(e, false);
          }
          continue;
        }
        try {
          fleeHazard(e, dim);
        } catch (_) {
          /* stay off fire */
        }
        // Hired blades follow the player even far from town (attach radius ~180)
        if (isCompanion(e)) {
          steerCompanion(e, dim, atOrSteer, setAct, ACT);
          continue;
        }
        const v = nearestVillage(e.location, e);
        if (!v) {
          setAct(e, ACT.IDLE);
          setWalking(e, false);
          continue;
        }
        try { ensureTownCirculation(dim, v); } catch (_) { /* circulation optional this pulse */ }
        try { ensureWallRing(dim, v); } catch (_) { /* wall helper is non-throwing; keep pulse alive */ }
        const sup = getSup(v);
        const chests = resolveChests(dim, v);
        const vk = vkey(v);

        let grewUp = false;
        try {
          if (e.getDynamicProperty("tikimod:was_baby")) {
            e.setDynamicProperty("tikimod:was_baby", false);
            grewUp = true;
          }
        } catch (_) {
          grewUp = false;
        }
        seedAdultJob(v, e, grewUp);
        checkStuck(e, dim, v);

        if (e.typeId !== TIKI_BOSS_ID) {
          let shaftMiner = false;
          try {
            shaftMiner = e.typeId === TIKI_MINER_ID && e.location.y < v.y - 8;
          } catch (_) {
            shaftMiner = false;
          }
          if (!restByVillage.has(vk)) restByVillage.set(vk, { adults: 0, home: 0 });
          const rb = restByVillage.get(vk);
          if (!shaftMiner) {
            rb.adults += 1;
            let act = 0;
            try {
              act = e.getProperty("tikimod:act") || 0;
            } catch (_) {
              act = 0;
            }
            let atBed = false;
            try {
              const bed = getBedPOI(v, e);
              atBed = !!(bed && nearEnough(e, bed.x, bed.z, 3.6));
            } catch (_) {
              atBed = false;
            }
            if (act === ACT.SLEEP || atBed) rb.home += 1;
          }
        }

        // Always track combat roster for defense calls (day + night)
        if (
          e.typeId === TIKI_WARRIOR_ID ||
          e.typeId === TIKI_GUARD_ID
        ) {
          if (!defenseByV.has(vk)) {
            defenseByV.set(vk, { v, warriors: [] });
          }
          defenseByV.get(vk).warriors.push(e);
        }

        // Profession hand/chest gear (once per entity)
        if (
          e.typeId === TIKI_MINER_ID ||
          e.typeId === TIKI_GATHERER_ID ||
          e.typeId === TIKI_WARRIOR_ID ||
          e.typeId === TIKI_GUARD_ID
        ) {
          ensureProfessionTools(e);
        }

        // Storm shelter (before schedule so people head to beds in rain)
        if (
          storm &&
          !night &&
          e.typeId !== TIKI_WARRIOR_ID &&
          e.typeId !== TIKI_GUARD_ID &&
          e.typeId !== TIKI_BOSS_ID &&
          e.typeId !== TIKI_MINER_ID &&
          e.typeId !== TIKI_GATHERER_ID
        ) {
          if (Math.random() < 0.55) {
            runNightSleep(dim, v, e);
            if ((lastStormAt.get(vk) || 0) + 60000 < Date.now()) {
              lastStormAt.set(vk, Date.now());
              msgNear(
                dim,
                { x: v.x, y: v.y + 1, z: v.z },
                "§7Canopy storm — the people take shelter.§r",
                28
              );
            }
            continue;
          }
        }

        // Night specialists before general schedule sleep
        if (night) {
          if (e.typeId === TIKI_BOSS_ID) {
            runBoss(dim, v, e);
            setAct(e, ACT.SLEEP);
            continue;
          }
          if (e.typeId === TIKI_SCOUT_ID) {
            if (claimJob(v, "night_scout", e, MAX_NIGHT_SCOUTS)) {
              runNightScoutWatch(dim, v, e);
              continue;
            }
            // fall through to schedule sleep
          }
          if (e.typeId === TIKI_SHAMAN_ID) {
            runShaman(dim, v, e);
            continue;
          }
        }

        // Villager-like schedule + path-graph commute
        try {
          if (e.typeId !== TIKI_BOSS_ID) {
            const gate = applyScheduleAndPath(dim, v, e);
            if (gate === "done") continue;
          }
        } catch (_) {
          /* schedule optional */
        }

        // If schedule allowed continue_job at night (rare), still sleep civilians
        if (night) {
          if (
            e.typeId === TIKI_WARRIOR_ID ||
            e.typeId === TIKI_GUARD_ID
          ) {
            continue; // schedule already patrolling
          }
          if (e.typeId !== TIKI_SCOUT_ID && e.typeId !== TIKI_SHAMAN_ID) {
            runNightSleep(dim, v, e);
            continue;
          }
        }

        // --- Day jobs ---
        switch (e.typeId) {
          case TIKI_HOST_ID:
            runHost(dim, v, e);
            break;
          case TIKI_CHIEF_ID:
            runChief(dim, v, e);
            break;
          case TIKI_WARRIOR_ID:
          case TIKI_GUARD_ID: {
            // already in defenseByV from earlier in this pulse
            if (e.typeId === TIKI_WARRIOR_ID) runWarrior(dim, v, e);
            else runGuard(dim, v, e);
            break;
          }
          case TIKI_VILLAGER_ID:
            runVillager(dim, v, e, sup, chests);
            break;
          case TIKI_GATHERER_ID:
            runGatherer(dim, v, e, sup);
            break;
          case TIKI_MINER_ID:
            digMineTunnel(dim, v, e, sup);
            break;
          case TIKI_SHAMAN_ID:
            runShaman(dim, v, e);
            break;
          case TIKI_SCOUT_ID:
            runScout(dim, v, e);
            break;
          case TIKI_BOSS_ID:
            runBoss(dim, v, e);
            break;
          default:
            setAct(e, ACT.IDLE);
        }

        // Village growth — rare check, cooldown-gated (day only)
        if (Math.random() < 0.04) {
          trySpawnBaby(
            dim,
            v,
            chests,
            popByVillage.get(vk) || 0,
            sup
          );
        }
      } catch (_) {
        /* per-entity */
      }
    }

    if (night) {
      try {
        for (const v of listVillages()) {
          const rb = restByVillage.get(vkey(v));
          if (rb) tryVillageNightSkip(dim, v, rb.adults, rb.home);
        }
      } catch (_) {
        /* ignore */
      }
    }

    // Village-level systems
    for (const { v, warriors } of defenseByV.values()) {
      try {
        tryDefenseCall(dim, v, warriors);
      } catch (_) {
        /* ignore */
      }
    }
    try {
      tryMaskRites(dim);
    } catch (_) {
      /* ignore */
    }
    for (const v of listVillages()) {
      try {
        const sup = getSup(v);
        const villageEnts = [];
        for (const e of entities) {
          try {
            if (!e || !e.isValid) continue;
            const nv = nearestVillage(e.location, e);
            if (nv && vkey(nv) === vkey(v)) villageEnts.push(e);
          } catch (_) {
            /* ignore */
          }
        }
        let mineDepth = 0;
        try {
          const ms = getMineState(
            `${Math.floor(v.x)},${Math.floor(v.z)}`
          );
          mineDepth = ms.shaft || 0;
        } catch (_) {
          mineDepth = 0;
        }
        runVillageRites(
          dim,
          v,
          villageEnts,
          sup,
          popByVillage.get(vkey(v)) || villageEnts.length,
          mineDepth
        );
        if (!night) {
          const chests = resolveChests(dim, v);
          announceRequests(dim, v, sup, chests);
          if (Math.random() < 0.18) buildOutpostRoad(dim, v);
        }
      } catch (_) {
        /* ignore */
      }
    }
    try {
      updateGroveBoard(dim, popByVillage);
    } catch (_) {
      /* skip board */
    }
    saveSupplies(false);
  } catch (err) {
    console.warn("[tikimod] jobs pulse:", err);
  }
  system.runTimeout(jobPulse, Math.max(100, Math.floor(DUSK_POLL_TICKS * 1.0)));
}

/**
 * Fast walk tick (~0.25s): continuous fluid steps toward sticky goals.
 * Job pulse (~10s) assigns work; path markers + this pulse keep them walking.
 */
function movePulse() {
  try {
    const dim = world.getDimension("overworld");
    if (npcGoals.size === 0) {
      try {
        const ents = dim.getEntities({ families: ["tiki"] });
        for (const e of ents || []) {
          if (e && e.isValid && isCompanion(e)) {
            steerCompanion(e, dim, atOrSteer, setAct, ACT);
          }
        }
      } catch (_) {
        /* ignore */
      }
      system.runTimeout(movePulse, 40);
      return;
    }
    let entities = [];
    try {
      entities = dim.getEntities({ families: ["tiki"] });
    } catch (_) {
      entities = [];
    }
    const now = Date.now();
    for (const e of entities) {
      try {
        if (!e || !e.isValid) continue;
        try {
          fleeHazard(e, dim);
        } catch (_) {
          /* stay off fire */
        }
        if (isCompanion(e)) {
          steerCompanion(e, dim, atOrSteer, setAct, ACT);
          continue;
        }
        const id = String(e.id);
        let g = npcGoals.get(id);
        if (!g) {
          setWalking(e, false);
          continue;
        }
        if (now > g.until) {
          npcGoals.delete(id);
          setWalking(e, false);
          continue;
        }

        const finalX = g.finalX != null ? g.finalX : g.x;
        const finalY = g.finalY != null ? g.finalY : g.y;
        const finalZ = g.finalZ != null ? g.finalZ : g.z;
        let locY = 0;
        try {
          locY = e.location.y;
        } catch (_) {
          locY = finalY;
        }
        const dy = Number.isFinite(finalY) ? Math.abs(locY - finalY) : 0;
        const mineKind = String(g.kind || "").startsWith("mine");
        // Surface jobs arrive on XZ. Shaft jobs also need Y (or they stop on the rim).
        const nearFinal =
          nearEnough(e, finalX, finalZ, 5.5) && (!mineKind || dy <= 2.5);

        if (nearFinal) {
          setWalking(e, false);
          tryUncrowd(e, dim);
          continue;
        }

        // Reached intermediate hop but not final → advance hop immediately
        // (avoids freezing ~10s until next job pulse)
        if (nearEnough(e, g.x, g.z, 4.5)) {
          try {
            const v = nearestVillage(e.location, e);
            if (v) {
              const hop = nextPathHop(v, e.location, {
                x: finalX,
                y: finalY,
                z: finalZ,
              });
              setGoal(e, hop.x, hop.y, hop.z, g.kind, GOAL_TTL_MS, {
                x: finalX,
                y: finalY,
                z: finalZ,
              });
            } else {
              setGoal(e, finalX, finalY, finalZ, g.kind, GOAL_TTL_MS, {
                x: finalX,
                y: finalY,
                z: finalZ,
              });
            }
            g = npcGoals.get(id);
          } catch (_) {
            setGoal(e, finalX, finalY, finalZ, g.kind, GOAL_TTL_MS, {
              x: finalX,
              y: finalY,
              z: finalZ,
            });
            g = npcGoals.get(id);
          }
        }

        if (!g) continue;
        setAct(e, ACT.IDLE);
        setWalking(e, true);
        try {
          const loc = e.location;
          const prev = lastPos.get(id);
          const moved = prev
            ? Math.abs(loc.x - prev.x) + Math.abs(loc.z - prev.z)
            : 999;
          if (!prev || moved > 0.45) {
            lastPos.set(id, { x: loc.x, z: loc.z, t: now });
          }
        } catch (_) {
          /* ignore */
        }
        let lx = g.x;
        let ly = g.y;
        let lz = g.z;
        // Do not pin the leash 50 blocks down the shaft — native path cannot
        // reach that. Lead at most 3 Y so follow_mob + fluidWalk climb the column.
        if (mineKind && dy > 3) {
          const signY = finalY > locY ? 1 : -1;
          ly = locY + signY * 3;
          if (nearEnough(e, finalX, finalZ, 4)) {
            lx = finalX;
            lz = finalZ;
          }
        }
        try {
          placeLeashMarker(e, dim, lx, ly, lz);
        } catch (_) {
          /* ignore */
        }
        // Native follow_mob walks the leash. Assist on stall, or shaft climb.
        if (isWalkFrozen(e, 8000) || (mineKind && dy > 2)) {
          fluidWalk(e, dim, lx, ly, lz, isWalkFrozen(e, STUCK_MS));
        }
      } catch (_) {
        /* ignore one entity */
      }
    }
  } catch (err) {
    console.warn("[tikimod] move pulse:", err);
  }
  system.runTimeout(movePulse, WALK_PULSE_TICKS);
}

export function startJobsPulse() {
  if (started) return;
  started = true;
  console.warn(
    "[tikimod] jobs v2.9: gate flow | grove blade hire | Kin of the Canopy armor"
  );
  try {
    world.afterEvents.entityDie.subscribe((ev) => {
      try {
        const e = ev.deadEntity;
        if (!e) return;
        const tid = e.typeId || "";
        if (!TIKI_NPC_IDS.includes(tid) && tid !== TIKI_BOSS_ID) return;
        noteNpcDeath(String(e.id));
      } catch (_) {
        /* ignore */
      }
    });
  } catch (_) {
    /* entityDie optional on older runtimes */
  }
  system.runTimeout(jobPulse, 80);
  system.runTimeout(movePulse, 60);
  try {
    startGroveBondPulse();
  } catch (_) {
    /* optional */
  }
}

/** Export for shrine/board gift reaction (wave nearest helper). */
export function waveNearestHelper(dim, loc) {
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
          setAct(e, ACT.WAVE);
          playFx(dim, e.location, "mob.villager.yes", "minecraft:heart_particle");
          return true;
        }
      } catch (_) {
        /* ignore */
      }
    }
  } catch (_) {
    /* ignore */
  }
  return false;
}
