/**
 * Tiki POI Life System — villager-like beds, workstations, schedule, path graph.
 *
 * Bedrock has no scriptable village POI API. This module simulates:
 *  - 1 bed claim + 1 workstation claim per adult
 *  - Day schedule (work / meet / wander / home / sleep)
 *  - Path graph hops (POIs + waypoints) so path_markers lead segment-by-segment
 *
 * Consumed by jobs.js (v2.5+). See docs/V25_POI_LIFE.md.
 */
import { world } from "@minecraft/server";

const POI_PROP = "tikimod:village_pois";
const CLAIM_PROP = "tikimod:npc_poi_claims";

/** @typedef {{id:string,type:string,x:number,y:number,z:number,claimedBy?:string|null}} POI */
/** @typedef {{beds:POI[],works:POI[],waypoints:{x:number,y:number,z:number}[],version:number}} VillagePOI */

export const PHASE = Object.freeze({
  SLEEP: "sleep",
  WAKE: "wake",
  WORK: "work",
  MEET: "meet",
  WORK2: "work2",
  WANDER: "wander",
  HOME: "home",
});

/** Role → workstation type */
export const ROLE_WORK = Object.freeze({
  miner: "mine",
  gatherer: "lumber",
  farmer: "farm",
  storekeeper: "store",
  baker: "bake",
  mason: "mason",
  fisher: "fish",
  builder: "build",
  night_scout: "scout",
  scout: "scout",
  warrior: "defend",
  guard: "plaza",
  host: "plaza",
  chief: "plaza",
  shaman: "plaza",
});

/** @type {Map<string, VillagePOI>} */
const villageCache = new Map();
/** LRU of vkeys last bootstrapped — persist ≤4. */
const poiLru = [];
/** @type {Map<string, {bedId?:string,workId?:string,vkey:string,role?:string}>} */
const claims = new Map();
/** Ids released on entityDie — overflow may omit these only, never FIFO live. */
const deadClaimIds = new Set();
let claimsLoaded = false;
let poisLoaded = false;

function vkey(v) {
  return `${Math.floor(v.x)},${Math.floor(v.z)}`;
}

function distXZ(ax, az, bx, bz) {
  const dx = ax - bx;
  const dz = az - bz;
  return Math.sqrt(dx * dx + dz * dz);
}

/**
 * Bedrock day schedule (mirrors villager rhythm, not exact tick tables).
 * @param {number} t timeOfDay 0–23999
 */
export function getSchedulePhase(t) {
  const tod = ((t % 24000) + 24000) % 24000;
  if (tod >= 13000 && tod < 23000) return PHASE.SLEEP;
  if (tod >= 23000 || tod < 1000) return PHASE.WAKE;
  if (tod >= 1000 && tod < 8000) return PHASE.WORK;
  if (tod >= 8000 && tod < 10000) return PHASE.MEET;
  if (tod >= 10000 && tod < 11500) return PHASE.WORK2;
  if (tod >= 11500 && tod < 12000) return PHASE.WANDER;
  if (tod >= 12000 && tod < 13000) return PHASE.HOME;
  return PHASE.WORK;
}

export function isWorkPhase(phase) {
  return phase === PHASE.WORK || phase === PHASE.WORK2 || phase === PHASE.WAKE;
}

export function isSleepPhase(phase) {
  return phase === PHASE.SLEEP || phase === PHASE.HOME;
}

function loadPoisOnce() {
  if (poisLoaded) return;
  poisLoaded = true;
  try {
    const raw = world.getDynamicProperty(POI_PROP);
    if (typeof raw === "string" && raw.length > 2) {
      const obj = JSON.parse(raw);
      for (const [k, val] of Object.entries(obj || {})) {
        villageCache.set(k, normalizeVillagePOI(val));
        touchPoiLru(k);
      }
    }
  } catch (_) {
    /* ignore */
  }
}

function touchPoiLru(k) {
  const i = poiLru.indexOf(k);
  if (i >= 0) poiLru.splice(i, 1);
  poiLru.push(k);
}

function savePois() {
  try {
    const obj = {};
    const keys = poiLru.length
      ? poiLru.slice(-4)
      : [...villageCache.keys()].slice(-4);
    for (const k of keys) {
      const val = villageCache.get(k);
      if (!val) continue;
      obj[k] = {
        beds: Array.isArray(val.beds) ? val.beds.slice(0, 32) : [],
        works: Array.isArray(val.works) ? val.works.slice(0, 24) : [],
        waypoints: Array.isArray(val.waypoints) ? val.waypoints.slice(0, 40) : [],
        version: val.version || 1,
      };
    }
    let encoded = JSON.stringify(obj);
    if (encoded.length > 30000) {
      const ks = Object.keys(obj);
      while (ks.length && encoded.length > 30000) {
        delete obj[ks.shift()];
        encoded = JSON.stringify(obj);
      }
    }
    world.setDynamicProperty(POI_PROP, encoded);
  } catch (_) {
    /* ignore */
  }
}

function loadClaimsOnce() {
  if (claimsLoaded) return;
  claimsLoaded = true;
  try {
    const raw = world.getDynamicProperty(CLAIM_PROP);
    if (typeof raw === "string" && raw.length > 2) {
      const obj = JSON.parse(raw);
      for (const [id, c] of Object.entries(obj || {})) {
        claims.set(id, c);
      }
    }
  } catch (_) {
    /* ignore */
  }
}

function saveClaims() {
  try {
    const obj = {};
    for (const [id, c] of claims.entries()) {
      if (deadClaimIds.has(id)) continue;
      obj[id] = c;
    }
    let encoded = JSON.stringify(obj);
    if (encoded.length > 30000) {
      for (const id of deadClaimIds) {
        if (Object.prototype.hasOwnProperty.call(obj, id)) delete obj[id];
      }
      encoded = JSON.stringify(obj);
    }
    if (encoded.length > 30000) return;
    world.setDynamicProperty(CLAIM_PROP, encoded);
  } catch (_) {
    /* ignore */
  }
}

/** Bump to rebuild persisted spines so keep spokes are not dropped by the 28-cap. */
const PATH_NET_VERSION = 3;

function normalizeVillagePOI(val) {
  return {
    beds: Array.isArray(val?.beds) ? val.beds : [],
    works: Array.isArray(val?.works) ? val.works : [],
    waypoints: Array.isArray(val?.waypoints) ? val.waypoints : [],
    version: val?.version || 1,
  };
}

export function getVillagePOI(v) {
  loadPoisOnce();
  const k = vkey(v);
  if (!villageCache.has(k)) {
    villageCache.set(k, { beds: [], works: [], waypoints: [], version: 1 });
  }
  return villageCache.get(k);
}

function poiId(type, x, y, z) {
  return `${type}:${Math.floor(x)},${Math.floor(y)},${Math.floor(z)}`;
}

/**
 * Register or refresh a POI.
 * @returns {POI}
 */
export function registerPOI(v, type, x, y, z) {
  const data = getVillagePOI(v);
  const id = poiId(type, x, y, z);
  const list = type === "bed" ? data.beds : data.works;
  let existing = list.find((p) => p.id === id);
  if (existing) {
    existing.x = x;
    existing.y = y;
    existing.z = z;
    return existing;
  }
  // Dedup near-same coords for same type
  existing = list.find(
    (p) =>
      p.type === type &&
      Math.abs(p.x - x) < 1.5 &&
      Math.abs(p.z - z) < 1.5 &&
      Math.abs(p.y - y) < 2
  );
  if (existing) return existing;
  const poi = {
    id,
    type,
    x: Math.floor(x) + 0.5,
    y: Math.floor(y),
    z: Math.floor(z) + 0.5,
    claimedBy: null,
  };
  list.push(poi);
  return poi;
}

/** Add path waypoint (dirt path node). */
export function registerWaypoint(v, x, y, z) {
  const data = getVillagePOI(v);
  const fx = Math.floor(x);
  const fy = Math.floor(y);
  const fz = Math.floor(z);
  if (
    data.waypoints.some(
      (w) => Math.abs(w.x - fx) < 3 && Math.abs(w.z - fz) < 3
    )
  ) {
    return;
  }
  data.waypoints.push({ x: fx + 0.5, y: fy, z: fz + 0.5 });
}

/**
 * Seed POIs from village record (capital/outpost build data).
 */
export function bootstrapVillagePOIs(dim, v) {
  loadPoisOnce();
  touchPoiLru(vkey(v));
  const data = getVillagePOI(v);
  const before = data.beds.length + data.works.length;

  // Plaza (meeting / host)
  registerPOI(v, "plaza", v.x, v.y + 1, v.z);

  // Profession sites from village record
  // "mine" POI = shaft mouth (ladder cell mx+1), not deposit chest (mx)
  if (v.mx != null) {
    const my = v.my != null ? v.my : v.y + 1;
    registerPOI(v, "mine", Math.floor(v.mx) + 1, my, v.mz);
  }
  if (v.gx != null) registerPOI(v, "lumber", v.gx, v.gy != null ? v.gy : v.y + 1, v.gz);
  if (v.sx != null) registerPOI(v, "store", v.sx, v.sy != null ? v.sy : v.y + 1, v.sz);
  if (v.fx != null) registerPOI(v, "farm", v.fx, v.fy != null ? v.fy : v.y + 1, v.fz);
  if (v.lumberX != null) {
    registerPOI(v, "lumber", v.lumberX, v.y + 1, v.lumberZ != null ? v.lumberZ : v.z);
  }
  if (v.minePostX != null) {
    registerPOI(v, "mine", v.minePostX, v.y + 1, v.minePostZ != null ? v.minePostZ : v.z);
  }

  // Kitchen / mason / dock if present on record (capital rec: kx/msx)
  const bakeX = v.kx != null ? v.kx : v.kitchenX;
  const bakeZ = v.kz != null ? v.kz : v.kitchenZ;
  if (bakeX != null) {
    registerPOI(v, "bake", bakeX, v.y + 1, bakeZ);
  }
  const masonX = v.msx != null ? v.msx : v.masonX;
  const masonZ = v.msz != null ? v.msz : v.masonZ;
  if (masonX != null) {
    registerPOI(v, "mason", masonX, v.y + 1, masonZ);
  }
  if (v.dockX != null) {
    registerPOI(v, "fish", v.dockX, v.y + 1, v.dockZ);
  }
  if (v.messX != null && v.messZ != null) {
    registerPOI(v, "mess", v.messX, v.y + 1, v.messZ);
  } else if (v.kind === "capital" && (v.size || 0) >= 81) {
    const h = Math.floor((v.size || 81) / 2);
    registerPOI(v, "mess", v.x - h + 9, v.y + 1, v.z - h + 63);
  }

  // Build site = plaza rim
  registerPOI(v, "build", v.x + 8, v.y + 1, v.z + 8);
  // Scout / defend anchors
  const half = (v.size || 40) / 2 - 2;
  registerPOI(v, "scout", v.x, v.y + 1, v.z - half);
  registerPOI(v, "defend", v.x + half, v.y + 1, v.z);
  registerPOI(v, "defend", v.x - half, v.y + 1, v.z);
  registerPOI(v, "defend", v.x, v.y + 1, v.z + half);

  // Scan beds in village footprint
  scanBeds(dim, v);
  // Path network between major POIs
  const netRebuilt = ensurePathNetwork(v);

  const after = data.beds.length + data.works.length;
  if (data.waypoints && data.waypoints.length > 40) {
    data.waypoints = data.waypoints.slice(0, 40);
  }
  if (after !== before || netRebuilt) {
    savePois();
  }
  return data;
}

/**
 * Scan village footprint for beds.
 * A3-G2 / A4 tick-cost: skip full O(r²) grid when enough beds already known
 * (bootstrap still runs registerPOI seeds every pulse; only the grid is gated).
 * Cap found>40 early return retained as hard bound.
 */
export function scanBeds(dim, v) {
  const data = getVillagePOI(v);
  // Early-out: village already has a healthy bed set — avoid ~10s full re-scan
  if (data.beds && data.beds.length >= 24) return;

  const size = v.size || 40;
  const r = Math.floor(size / 2) + 6;
  const y0 = Math.floor(v.y);
  let found = data.beds ? data.beds.length : 0;
  // Coarser XZ step when partially populated (still finds beds; cheaper pulse)
  const step = found >= 8 ? 2 : 1;
  for (let x = Math.floor(v.x - r); x <= v.x + r; x += step) {
    for (let z = Math.floor(v.z - r); z <= v.z + r; z += step) {
      // Lookout deck bed sits at oy+6; stilt is oy+4. dy<=4 missed the lookout.
      for (let dy = 0; dy <= 6; dy++) {
        try {
          const b = dim.getBlock({ x, y: y0 + dy, z });
          if (b && b.typeId && b.typeId.includes("bed")) {
            registerPOI(v, "bed", x, y0 + dy, z);
            found++;
            if (found > 56) return;
          }
        } catch (_) {
          /* ignore */
        }
      }
    }
  }
}

/**
 * Coarse path network: waypoints along straight segments between key POIs.
 */
function gateAnchors(v) {
  const h = Math.floor((v.size || 40) / 2);
  const y = (v.y || 64) + 1;
  return [
    { x: v.x + h, y, z: v.z },
    { x: v.x - h, y, z: v.z },
    { x: v.x, y, z: v.z - h },
    { x: v.x, y, z: v.z + h },
  ];
}

function ensurePathNetwork(v) {
  const data = getVillagePOI(v);
  let rebuilt = false;
  if ((data.version || 1) < PATH_NET_VERSION) {
    data.waypoints = [];
    data.version = PATH_NET_VERSION;
    rebuilt = true;
  }
  // Always pin the four gates so hops leave through openings, not walls
  for (const g of gateAnchors(v)) {
    registerWaypoint(v, g.x, g.y, g.z);
  }
  if (v.mx != null) {
    const my = v.my != null ? v.my : v.y + 1;
    registerWaypoint(v, Math.floor(v.mx) + 1, my, Math.floor(v.mz) + 1);
  }
  const plaza = { x: v.x, y: v.y + 1, z: v.z };
  // Work/gate spine stays under 24 so slice(0,28) cannot drop bed spokes
  if (data.waypoints.length < 24) {
    const nodes = [
      plaza,
      ...data.works.map((p) => ({ x: p.x, y: p.y, z: p.z })),
      ...gateAnchors(v),
    ];
    // Connect plaza to each work along axis-aligned path (matches capital dirt_path layout)
    for (let i = 1; i < nodes.length; i++) {
      if (data.waypoints.length >= 24) break;
      addSegmentWaypoints(v, plaza, nodes[i], 8, 24);
    }
    // Cross-link farm–store–mine if present
    const farm = data.works.find((p) => p.type === "farm");
    const store = data.works.find((p) => p.type === "store");
    const mine = data.works.find((p) => p.type === "mine");
    if (farm && store) addSegmentWaypoints(v, farm, store, 8, 24);
    if (store && mine) addSegmentWaypoints(v, store, mine, 10, 24);
    if (farm && mine) addSegmentWaypoints(v, farm, mine, 10, 24);
    // Gate-to-mine and gate-to-farm so workers don't cut the wall
    const east = gateAnchors(v)[0];
    const west = gateAnchors(v)[1];
    if (mine) addSegmentWaypoints(v, east, mine, 6, 24);
    if (farm) addSegmentWaypoints(v, west, farm, 6, 24);
  }
  // After work/gate spine: spokes toward bed clusters (waypoints, not door-aisle blocks)
  addBedClusterWaypoints(v, plaza);
  return rebuilt;
}

/** Hut-scale clusters → plaza hops; pin centroid so cabin/keep stay within maxEdge 14. */
function addBedClusterWaypoints(v, plaza) {
  const data = getVillagePOI(v);
  const beds = data.beds;
  if (!beds || !beds.length) return;
  if (data.waypoints.length >= 28) return;
  const HUT = 8; // same-building bunks; 14 merged cabin into porch/longhouse
  const taken = new Array(beds.length).fill(false);
  const clusters = [];
  for (let i = 0; i < beds.length; i++) {
    if (taken[i]) continue;
    let sx = beds[i].x;
    let sz = beds[i].z;
    let sy = beds[i].y || plaza.y;
    let n = 1;
    taken[i] = true;
    for (let j = i + 1; j < beds.length; j++) {
      if (taken[j]) continue;
      if (distXZ(beds[i].x, beds[i].z, beds[j].x, beds[j].z) <= HUT) {
        sx += beds[j].x;
        sz += beds[j].z;
        n++;
        taken[j] = true;
      }
    }
    clusters.push({ x: sx / n, y: sy, z: sz / n });
  }
  clusters.sort(
    (a, b) =>
      distXZ(plaza.x, plaza.z, b.x, b.z) - distXZ(plaza.x, plaza.z, a.x, a.z)
  );
  let added = 0;
  for (const c of clusters) {
    if (added >= 4) break;
    if (data.waypoints.length >= 28) return;
    if (distXZ(plaza.x, plaza.z, c.x, c.z) < 8) continue;
    addSegmentWaypoints(v, plaza, c, 8, 28);
    registerWaypoint(v, c.x, c.y, c.z);
    added++;
  }
}

function addSegmentWaypoints(v, a, b, step, cap) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const dist = Math.sqrt(dx * dx + dz * dz);
  if (dist < 4) return;
  const n = Math.max(1, Math.floor(dist / step));
  const data = cap != null ? getVillagePOI(v) : null;
  for (let i = 1; i < n; i++) {
    if (data && data.waypoints.length >= cap) return;
    const t = i / n;
    registerWaypoint(v, a.x + dx * t, a.y || v.y + 1, a.z + dz * t);
  }
}

/**
 * Map entity type / job role string to workstation type.
 */
export function resolveWorkType(typeId, jobRole) {
  if (jobRole && ROLE_WORK[jobRole]) return ROLE_WORK[jobRole];
  if (typeId && typeId.includes("miner")) return "mine";
  if (typeId && typeId.includes("gatherer")) return "lumber";
  if (typeId && typeId.includes("scout")) return "scout";
  if (typeId && typeId.includes("warrior")) return "defend";
  if (typeId && typeId.includes("host")) return "plaza";
  if (typeId && typeId.includes("chief")) return "plaza";
  if (typeId && typeId.includes("shaman")) return "plaza";
  if (typeId && typeId.includes("guard")) return "plaza";
  if (typeId && typeId.includes("boss")) return "plaza";
  return "plaza";
}

/**
 * Claim free bed + workstation for entity (like villager linking).
 * @param {string} [jobRole] farmer|builder|miner|...
 */
export function claimPOIsForEntity(v, e, jobRole) {
  loadClaimsOnce();
  loadPoisOnce();
  const eid = String(e.id);
  const vk = vkey(v);
  const data = getVillagePOI(v);
  let dirty = false;
  let c = claims.get(eid);
  if (!c) {
    c = { vkey: vk, role: jobRole || "" };
    claims.set(eid, c);
    dirty = true;
  }
  if (c.vkey !== vk) {
    c.vkey = vk;
    dirty = true;
  }
  if (jobRole && c.role !== jobRole) {
    c.role = jobRole;
    dirty = true;
  }

  // Bed claim: farthest-from-plaza free bed (keep_e / cabin). Sticky x-then-z
  // claims migrate if an unclaimed bed is farther than the current one.
  let free = null;
  let bestD = -1;
  for (const b of data.beds) {
    if (b.claimedBy && b.claimedBy !== eid) continue;
    const d = distXZ(b.x, b.z, v.x, v.z);
    if (!free || d > bestD) {
      free = b;
      bestD = d;
    }
  }
  const held = c.bedId ? data.beds.find((b) => b.id === c.bedId) : null;
  if (!held) {
    if (free) {
      free.claimedBy = eid;
      c.bedId = free.id;
      dirty = true;
    }
  } else {
    if (held.claimedBy !== eid) {
      held.claimedBy = eid;
      dirty = true;
    }
    if (free && free.id !== held.id) {
      const hd = distXZ(held.x, held.z, v.x, v.z);
      if (bestD > hd + 1) {
        held.claimedBy = null;
        free.claimedBy = eid;
        c.bedId = free.id;
        dirty = true;
      }
    }
  }

  // Workstation claim
  const wtype = resolveWorkType(e.typeId, c.role || jobRole);
  if (!c.workId) {
    let free = data.works.find(
      (w) => w.type === wtype && (!w.claimedBy || w.claimedBy === eid)
    );
    // Multi-miner: same mine POI can be shared (capacity)
    if (!free && (wtype === "mine" || wtype === "lumber" || wtype === "defend" || wtype === "plaza")) {
      free = data.works.find((w) => w.type === wtype);
    }
    if (free) {
      if (wtype !== "mine" && wtype !== "lumber" && wtype !== "defend" && wtype !== "plaza") {
        if (free.claimedBy !== eid) {
          free.claimedBy = eid;
          dirty = true;
        }
      }
      c.workId = free.id;
      dirty = true;
    }
  }

  if (dirty) {
    saveClaims();
    savePois();
  }
  return c;
}

export function getClaim(e) {
  loadClaimsOnce();
  return claims.get(String(e.id)) || null;
}

export function getBedPOI(v, e) {
  const c = getClaim(e);
  if (!c || !c.bedId) return null;
  const data = getVillagePOI(v);
  return data.beds.find((b) => b.id === c.bedId) || null;
}

export function getWorkPOI(v, e) {
  const c = getClaim(e);
  if (!c || !c.workId) {
    // Fallback: any work of role type
    const data = getVillagePOI(v);
    const wtype = resolveWorkType(e.typeId, c?.role);
    return data.works.find((w) => w.type === wtype) || null;
  }
  const data = getVillagePOI(v);
  return data.works.find((w) => w.id === c.workId) || null;
}

/**
 * Path graph nodes for a village.
 * @returns {{id:string,x:number,y:number,z:number}[]}
 */
function graphNodes(v) {
  const data = getVillagePOI(v);
  const nodes = [];
  for (const b of data.beds) {
    nodes.push({ id: b.id, x: b.x, y: b.y, z: b.z });
  }
  for (const w of data.works) {
    nodes.push({ id: w.id, x: w.x, y: w.y, z: w.z });
  }
  data.waypoints.forEach((w, i) => {
    nodes.push({ id: `wp:${i}`, x: w.x, y: w.y, z: w.z });
  });
  // Always include entity may not be in graph — caller adds from-pos
  return nodes;
}

/**
 * Next hop toward target using path graph (greedy + limited A*).
 * Returns intermediate waypoint or final target.
 * @returns {{x:number,y:number,z:number,final:boolean}}
 */
export function nextPathHop(v, from, target) {
  if (!target) return { x: from.x, y: from.y, z: from.z, final: true };
  const tdist = distXZ(from.x, from.z, target.x, target.z);
  if (tdist < 6) {
    return { x: target.x, y: target.y, z: target.z, final: true };
  }

  const nodes = graphNodes(v);
  // Insert virtual start
  const start = { id: "start", x: from.x, y: from.y, z: from.z };
  const goal = { id: "goal", x: target.x, y: target.y, z: target.z };
  const all = [start, ...nodes, goal];

  // A* on complete graph with edge if dist <= maxEdge
  const maxEdge = 14;
  const dist = (a, b) => distXZ(a.x, a.z, b.x, b.z);

  /** @type {Map<string, number>} */
  const gScore = new Map();
  /** @type {Map<string, string>} */
  const came = new Map();
  /** @type {Map<string, {id:string,x:number,y:number,z:number}>} */
  const byId = new Map(all.map((n) => [n.id, n]));

  gScore.set("start", 0);
  /** @type {{id:string,f:number}[]} */
  const open = [{ id: "start", f: dist(start, goal) }];
  const closed = new Set();

  while (open.length > 0) {
    open.sort((a, b) => a.f - b.f);
    const cur = open.shift();
    if (!cur) break;
    if (cur.id === "goal") {
      // Reconstruct first hop after start
      const path = ["goal"];
      let c = "goal";
      while (came.has(c)) {
        c = came.get(c);
        path.push(c);
      }
      path.reverse();
      // path[0]=start, path[1]=first hop
      if (path.length >= 2) {
        const hop = byId.get(path[1]);
        if (hop) {
          return {
            x: hop.x,
            y: hop.y,
            z: hop.z,
            final: path[1] === "goal" || path.length <= 2,
          };
        }
      }
      break;
    }
    if (closed.has(cur.id)) continue;
    closed.add(cur.id);
    const cn = byId.get(cur.id);
    if (!cn) continue;
    for (const nb of all) {
      if (nb.id === cur.id) continue;
      const d = dist(cn, nb);
      if (d > maxEdge && nb.id !== "goal" && cur.id !== "start") continue;
      // Allow longer edges from start / to goal
      if (d > maxEdge * 2) continue;
      const tentative = (gScore.get(cur.id) || 1e9) + d;
      if (tentative < (gScore.get(nb.id) || 1e9)) {
        came.set(nb.id, cur.id);
        gScore.set(nb.id, tentative);
        open.push({ id: nb.id, f: tentative + dist(nb, goal) });
      }
    }
  }

  // Fallback: greedy nearest waypoint toward goal
  let best = null;
  let bestScore = 1e12;
  for (const n of nodes) {
    const toN = distXZ(from.x, from.z, n.x, n.z);
    const nToG = distXZ(n.x, n.z, target.x, target.z);
    if (toN < 2) continue;
    if (nToG >= tdist - 1) continue; // must get closer
    const score = toN * 0.35 + nToG;
    if (score < bestScore) {
      bestScore = score;
      best = n;
    }
  }
  if (best) {
    return { x: best.x, y: best.y, z: best.z, final: false };
  }
  return { x: target.x, y: target.y, z: target.z, final: true };
}

/**
 * Resolve schedule goal for an NPC this tick.
 * @returns {{x:number,y:number,z:number,kind:string,phase:string,doJob:boolean}|null}
 */
export function resolveScheduleGoal(dim, v, e, jobRole) {
  try {
    bootstrapVillagePOIs(dim, v);
    claimPOIsForEntity(v, e, jobRole);

    let t = 6000;
    try {
      t = world.getTimeOfDay();
    } catch (_) {
      /* ignore */
    }
    const phase = getSchedulePhase(t);
    const bed = getBedPOI(v, e);
    const work = getWorkPOI(v, e);
    const plaza = getVillagePOI(v).works.find((w) => w.type === "plaza") || {
      x: v.x,
      y: v.y + 1,
      z: v.z,
    };

    // Warriors: night patrol instead of full sleep
    const isWarrior =
      e.typeId &&
      (e.typeId.includes("warrior") || e.typeId.includes("guard"));

    if (phase === PHASE.SLEEP) {
      if (isWarrior && e.typeId.includes("warrior")) {
        const def =
          getVillagePOI(v).works.find((w) => w.type === "defend") || plaza;
        return {
          x: def.x,
          y: def.y,
          z: def.z,
          kind: "defend",
          phase,
          doJob: false,
        };
      }
      if (bed) {
        return { x: bed.x, y: bed.y, z: bed.z, kind: "bed", phase, doJob: false };
      }
      return {
        x: plaza.x,
        y: plaza.y,
        z: plaza.z,
        kind: "plaza",
        phase,
        doJob: false,
      };
    }

    if (phase === PHASE.HOME) {
      if (bed) {
        return { x: bed.x, y: bed.y, z: bed.z, kind: "bed", phase, doJob: false };
      }
      return {
        x: plaza.x,
        y: plaza.y,
        z: plaza.z,
        kind: "plaza",
        phase,
        doJob: false,
      };
    }

    const industry =
      !!(e.typeId &&
        (e.typeId.includes("miner") || e.typeId.includes("gatherer")));

    if (phase === PHASE.MEET) {
      if (!industry) {
        return {
          x: plaza.x,
          y: plaza.y,
          z: plaza.z,
          kind: "plaza",
          phase,
          doJob: false,
        };
      }
      // Miners / gatherers fall through to their workstation
    }

    if (phase === PHASE.WANDER) {
      if (!industry) {
        const ang = Math.random() * Math.PI * 2;
        const r = 4 + Math.random() * 10;
        return {
          x: plaza.x + Math.cos(ang) * r,
          y: plaza.y,
          z: plaza.z + Math.sin(ang) * r,
          kind: "plaza",
          phase,
          doJob: false,
        };
      }
    }

    // WAKE / WORK / WORK2 (and industry during meet/wander) → workstation then job
    if (work) {
      return {
        x: work.x,
        y: work.y,
        z: work.z,
        kind: work.type === "mine" ? "mine_work" : work.type,
        phase,
        doJob: phase === PHASE.WORK || phase === PHASE.WORK2 || industry,
      };
    }
    return {
      x: plaza.x,
      y: plaza.y,
      z: plaza.z,
      kind: "plaza",
      phase,
      doJob: isWorkPhase(phase) || industry,
    };
  } catch (err) {
    console.warn("[tikimod] resolveScheduleGoal:", err);
    return null;
  }
}

/**
 * Path-aware goal: schedule target + next hop on graph.
 * @returns {{x:number,y:number,z:number,kind:string,phase:string,doJob:boolean,hop:object,finalGoal:object}|null}
 */
export function resolvePathAwareGoal(dim, v, e, jobRole) {
  const goal = resolveScheduleGoal(dim, v, e, jobRole);
  if (!goal) return null;
  const hop = nextPathHop(v, e.location, goal);
  return {
    x: hop.x,
    y: hop.y,
    z: hop.z,
    kind: goal.kind,
    phase: goal.phase,
    doJob: goal.doJob,
    hop,
    finalGoal: { x: goal.x, y: goal.y, z: goal.z },
  };
}

/**
 * Unloaded chunks are not deaths — never drop bed/work claims just because
 * the NPC is missing from this pulse's getEntities list.
 * @param {Set<string>} [_aliveIds]
 */
export function releaseStalePOIClaims(_aliveIds) {
  void _aliveIds;
}

/** Free bed/work when an NPC actually dies (entityDie), not on chunk unload. */
export function releaseDeadPOIClaim(id) {
  if (!id) return;
  loadClaimsOnce();
  loadPoisOnce();
  const eid = String(id);
  deadClaimIds.add(eid);
  claims.delete(eid);
  if (deadClaimIds.size > 256) {
    const extra = [...deadClaimIds];
    for (let i = 0; i < extra.length - 128; i++) deadClaimIds.delete(extra[i]);
  }
  for (const data of villageCache.values()) {
    for (const b of data.beds) {
      if (b.claimedBy === eid) b.claimedBy = null;
    }
    for (const w of data.works) {
      if (w.claimedBy === eid) w.claimedBy = null;
    }
  }
  saveClaims();
  savePois();
}

/** Drop POI/claim rows for groves no longer in the village list. */
export function prunePoiCache(liveKeys) {
  if (!liveKeys || !liveKeys.size) return;
  loadClaimsOnce();
  loadPoisOnce();
  let dirty = false;
  for (const k of [...villageCache.keys()]) {
    if (!liveKeys.has(k)) {
      villageCache.delete(k);
      dirty = true;
    }
  }
  for (const [id, c] of [...claims.entries()]) {
    if (c && c.vkey && !liveKeys.has(c.vkey)) {
      claims.delete(id);
      dirty = true;
    }
  }
  if (dirty) {
    saveClaims();
    savePois();
  }
}

/** Debug snapshot for one village. */
export function debugPOISummary(v) {
  const data = getVillagePOI(v);
  return {
    beds: data.beds.length,
    works: data.works.map((w) => w.type),
    waypoints: data.waypoints.length,
    claims: [...claims.entries()].filter(([, c]) => c.vkey === vkey(v)).length,
  };
}
