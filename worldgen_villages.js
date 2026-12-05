/**
 * World exploration villages — capitals prefer jungle biomes;
 * outposts can appear anywhere with biome flavor tables.
 *
 * Not vanilla chunk structure files: scripted discovery while exploring
 * (Bedrock-safe). Blueprint still places capitals manually.
 *
 * Spacing + realm setting worldgenOutposts gate.
 *
 * Grounding: never use player Y (flying/creative). Towns always snap to
 * terrain surface via findBuildSurfaceY / place*Town snapToGround.
 */
import { system, world } from "@minecraft/server";
import { DUSK_POLL_TICKS } from "../constants.js";
import {
  listVillages,
  placeOutpostTown,
  placeCapitalTown,
  spawnTownRoster,
  readBiomeId,
  isJungleBiomeId,
  biomeTableFor,
  CAPITAL_SIZE,
  OUTPOST_SIZE,
  MAX_VILLAGES,
  findBuildSurfaceY,
  resolveTownGroundY,
} from "./grove_village.js";
import { getRealmSettings } from "./grove_rites.js";

let started = false;
const CHECK_EVERY = DUSK_POLL_TICKS * 3; // ~30s

/**
 * Stay inside Bedrock's max simulation distance (12 chunks = 192 blocks).
 * Farther samples never load, so getBlock cannot see ground.
 */
const CAPITAL_MIN_DIST = 256;
const CAPITAL_CHANCE = 0.09;
const CAPITAL_AHEAD = [112, 168];

/** Outposts more common, any biome. */
const OUTPOST_MIN_DIST = 160;
const OUTPOST_CHANCE = 0.2;
const OUTPOST_AHEAD = [80, 128];

const PENDING_MAX = 4;
const PENDING_MS = 6 * 60 * 1000;
/** @type {{x:number,z:number,kind:string,footprint:number,since:number,table:object|null}[]} */
const pendingDiscoveries = [];

function dist2(ax, az, bx, bz) {
  const dx = ax - bx;
  const dz = az - bz;
  return dx * dx + dz * dz;
}

function minDistToAny(villages, x, z) {
  let best = 1e15;
  for (const v of villages) {
    const d = dist2(x, z, v.x, v.z);
    if (d < best) best = d;
  }
  return best;
}

/**
 * Sample XZ ahead of player facing — Y is intentionally NOT player height.
 * Returns horizontal target only; callers must resolve ground Y.
 */
function sampleAheadXZ(player, minD, maxD) {
  const pl = player.location;
  let yawDeg = 0;
  try {
    const rot = player.getRotation();
    if (rot && typeof rot.y === "number") yawDeg = rot.y;
  } catch (_) {
    yawDeg = 0;
  }
  const yaw = yawDeg * (Math.PI / 180);
  const dist = minD + Math.floor(Math.random() * (maxD - minD + 1));
  const tx = pl.x - Math.sin(yaw) * dist;
  const tz = pl.z + Math.cos(yaw) * dist;
  return { x: tx, z: tz };
}

/**
 * Full spawn candidate: XZ ahead + solid ground Y (not flyer altitude).
 * @returns {{x:number,y:number,z:number}|null}
 */
function sampleGroundSpot(dim, player, minD, maxD, footprint) {
  const xz = sampleAheadXZ(player, minD, maxD);
  const gy = resolveTownGroundY(dim, xz.x, 0, xz.z, footprint);
  if (gy == null) return null;
  // Extra guard: never place at/above player flight band without solid under pad
  const check = findBuildSurfaceY(dim, xz.x, xz.z, footprint);
  if (!check || check.samples < 3) return null;
  return { x: xz.x, y: gy, z: xz.z };
}

/** Capitals are never evicted, so a full list of capitals cannot take another town. */
function ledgerBlocksNewTown(villages) {
  if (!villages || villages.length < MAX_VILLAGES) return false;
  return !villages.some((v) => v && v.kind !== "capital");
}

function rememberPending(entry) {
  for (const p of pendingDiscoveries) {
    const dx = p.x - entry.x;
    const dz = p.z - entry.z;
    if (dx * dx + dz * dz < 48 * 48 && p.kind === entry.kind) return;
  }
  if (pendingDiscoveries.length >= PENDING_MAX) pendingDiscoveries.shift();
  pendingDiscoveries.push(entry);
}

function finishDiscovery(dim, player, kind, x, y, z, table) {
  const pl = player.location;
  if (kind === "capital") {
    if (!isJungleBiomeId(readBiomeId(dim, x, y, z))) return false;
    const built = placeCapitalTown(dim, x, y, z, true);
    if (!(built.ok && built.rec)) return false;
    built.rec.biome = "jungle";
    player.sendMessage("§6§lYou discover a Tiki Capital deep in the jungle!§r");
    system.runTimeout(() => {
      spawnTownRoster(dim, built.rec);
    }, 40);
    console.warn(
      `[tikimod] worldgen CAPITAL groundY=${built.rec.y} at ${built.rec.x},${built.rec.z} (playerY=${pl.y.toFixed(0)}) size=${CAPITAL_SIZE}`
    );
    return true;
  }
  const flavor = table || biomeTableFor(readBiomeId(dim, x, y, z));
  const built = placeOutpostTown(dim, x, y, z, flavor, true);
  if (!(built.ok && built.rec)) return false;
  const label = (flavor && flavor.label) || built.rec.spec;
  player.sendMessage(
    `§2§lYou discover a ${label} Grove Outpost (${built.rec.spec})!§r`
  );
  system.runTimeout(() => {
    spawnTownRoster(dim, built.rec);
  }, 30);
  console.warn(
    `[tikimod] worldgen outpost ${built.rec.spec} groundY=${built.rec.y} at ${built.rec.x},${built.rec.z} (playerY=${pl.y.toFixed(0)})`
  );
  return true;
}

function retryPending(dim, player) {
  const villages = listVillages();
  if (ledgerBlocksNewTown(villages)) return false;
  const now = Date.now();
  for (let i = pendingDiscoveries.length - 1; i >= 0; i--) {
    const p = pendingDiscoveries[i];
    const dx = player.location.x - p.x;
    const dz = player.location.z - p.z;
    if (now - p.since > PENDING_MS || dx * dx + dz * dz > 400 * 400) {
      pendingDiscoveries.splice(i, 1);
      continue;
    }
    const minD = p.kind === "capital" ? CAPITAL_MIN_DIST : OUTPOST_MIN_DIST;
    if (minDistToAny(villages, p.x, p.z) < minD * minD) {
      pendingDiscoveries.splice(i, 1);
      continue;
    }
    const gy = resolveTownGroundY(dim, p.x, 0, p.z, p.footprint);
    if (gy == null) continue;
    pendingDiscoveries.splice(i, 1);
    if (finishDiscovery(dim, player, p.kind, p.x, gy, p.z, p.table)) return true;
  }
  return false;
}

function trySample(dim, player, villages, kind, ahead, minDist, footprint, tableFor) {
  const xz = sampleAheadXZ(player, ahead[0], ahead[1]);
  if (minDistToAny(villages, xz.x, xz.z) < minDist * minDist) return false;
  const gy = resolveTownGroundY(dim, xz.x, 0, xz.z, footprint);
  if (gy == null) {
    rememberPending({
      x: xz.x,
      z: xz.z,
      kind,
      footprint,
      since: Date.now(),
      table: null,
    });
    return false;
  }
  const table = tableFor ? tableFor(dim, xz.x, gy, xz.z) : null;
  if (kind === "capital" && !isJungleBiomeId(readBiomeId(dim, xz.x, gy, xz.z))) {
    return false;
  }
  return finishDiscovery(dim, player, kind, xz.x, gy, xz.z, table);
}

function explorePulse() {
  try {
    try {
      if (!getRealmSettings().worldgenOutposts) {
        system.runTimeout(explorePulse, CHECK_EVERY);
        return;
      }
    } catch (_) {
      /* continue */
    }

    for (const player of world.getAllPlayers()) {
      try {
        if (player.dimension.id !== "minecraft:overworld") continue;
        const dim = player.dimension;
        if (retryPending(dim, player)) continue;
        const villages = listVillages();
        if (ledgerBlocksNewTown(villages)) continue;

        if (Math.random() < CAPITAL_CHANCE) {
          if (
            trySample(
              dim,
              player,
              villages,
              "capital",
              CAPITAL_AHEAD,
              CAPITAL_MIN_DIST,
              CAPITAL_SIZE,
              null
            )
          ) {
            continue;
          }
        }

        if (Math.random() > OUTPOST_CHANCE) continue;
        trySample(
          dim,
          player,
          villages,
          "outpost",
          OUTPOST_AHEAD,
          OUTPOST_MIN_DIST,
          OUTPOST_SIZE,
          (d, x, y, z) => biomeTableFor(readBiomeId(d, x, y, z))
        );
      } catch (e) {
        console.warn("[tikimod] explore player err:", e);
      }
    }
  } catch (e) {
    console.warn("[tikimod] worldgen pulse:", e);
  }
  system.runTimeout(explorePulse, CHECK_EVERY);
}

export function startWorldgenVillages() {
  if (started) return;
  started = true;
  console.warn(
    "[tikimod] worldgen: jungle CAPITALS + biome OUTPOSTS armed (ground-snap surface Y)"
  );
  system.runTimeout(explorePulse, CHECK_EVERY);
}
