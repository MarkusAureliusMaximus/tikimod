/**
 * Grove forestry — cut whole trees, spirit-climb (no leftover scaffold),
 * replant saplings (Tiki people of the forest).
 *
 * Research conclusion (Bedrock Script API):
 * - True "climb with ladder then remove ladder" is possible but fragile and
 *   can leave debris if the pulse dies mid-climb.
 * - Industry pattern for addon tree-fell is TreeCapitator-style connected
 *   log clear via setblock from the stump (no canopy teleport — that left
 *   gatherers in mid-air). Leaves only drop if no live neighbor log remains.
 * - Replant matching sapling on dirt/grass/podzol at the stump.
 * - Co-op: wood count returned so jobs can feed miner timber supplies.
 */
import { ItemStack } from "@minecraft/server";

const LOG_TO_SAPLING = Object.freeze({
  "minecraft:oak_log": "minecraft:oak_sapling",
  "minecraft:birch_log": "minecraft:birch_sapling",
  "minecraft:spruce_log": "minecraft:spruce_sapling",
  "minecraft:jungle_log": "minecraft:jungle_sapling",
  "minecraft:acacia_log": "minecraft:acacia_sapling",
  "minecraft:dark_oak_log": "minecraft:dark_oak_sapling",
  "minecraft:mangrove_log": "minecraft:mangrove_propagule",
  "minecraft:cherry_log": "minecraft:cherry_sapling",
  "minecraft:pale_oak_log": "minecraft:pale_oak_sapling",
  "minecraft:oak_wood": "minecraft:oak_sapling",
  "minecraft:jungle_wood": "minecraft:jungle_sapling",
  "minecraft:stripped_jungle_log": "minecraft:jungle_sapling",
});

const LOG_SET = new Set(Object.keys(LOG_TO_SAPLING));
const LEAF_SUB = ["leaves", "leaf", "azalea", "mangrove_leaves", "vine"];

function cmd(dim, c) {
  try {
    dim.runCommand(c);
    return true;
  } catch (_) {
    return false;
  }
}

function set(dim, x, y, z, block) {
  const id = block.startsWith("tikimod:")
    ? block
    : block.replace("minecraft:", "");
  return cmd(
    dim,
    `setblock ${Math.floor(x)} ${Math.floor(y)} ${Math.floor(z)} ${id}`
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

function isLog(id) {
  if (!id) return false;
  if (id.includes("pumpkin_stem") || id.includes("melon_stem")) return false;
  if (LOG_SET.has(id)) return true;
  return (
    (id.includes("_log") || id.includes("_wood") || id.includes("stem")) &&
    !id.includes("stripped_bamboo")
  );
}

/**
 * Planted orchard 9×7 (or rec orchardOx/Oz). findNearbyTree must skip even if hypot ≥ minR.
 * @param {object|null} v village record
 */
export function inOrchardAABB(v, x, z) {
  if (!v) return false;
  const w = v.orchardW || 9;
  const d = v.orchardD || 7;
  if (v.orchardOx != null && v.orchardOz != null) {
    return x >= v.orchardOx && x < v.orchardOx + w && z >= v.orchardOz && z < v.orchardOz + d;
  }
  if (v.orchardX == null || v.orchardZ == null) return false;
  const ox = Math.floor(v.orchardX) - 4;
  const oz = Math.floor(v.orchardZ) - 3;
  return x >= ox && x < ox + w && z >= oz && z < oz + d;
}

function isLeaf(id) {
  return LEAF_SUB.some((s) => id.includes(s));
}

function saplingFor(logId) {
  if (LOG_TO_SAPLING[logId]) return LOG_TO_SAPLING[logId];
  if (logId.includes("jungle")) return "minecraft:jungle_sapling";
  if (logId.includes("spruce")) return "minecraft:spruce_sapling";
  if (logId.includes("birch")) return "minecraft:birch_sapling";
  if (logId.includes("acacia")) return "minecraft:acacia_sapling";
  if (logId.includes("dark_oak")) return "minecraft:dark_oak_sapling";
  if (logId.includes("cherry")) return "minecraft:cherry_sapling";
  if (logId.includes("mangrove")) return "minecraft:mangrove_propagule";
  if (logId.includes("pale_oak")) return "minecraft:pale_oak_sapling";
  return "minecraft:oak_sapling";
}

/**
 * Find a tree base near village within radius.
 * Prefers living trees outside the built plaza (r ≥ 6).
 * @returns {{x:number,y:number,z:number,logId:string}|null}
 */
/**
 * Living forest only — outside town fabric.
 * Skips wall posts, short decorative logs, and anything next to walls/paths.
 */
function isTownFabricId(id) {
  if (!id) return false;
  return (
    id.includes("fence") ||
    id.includes("plank") ||
    id.includes("door") ||
    id.includes("gate") ||
    id.includes("tikimod:tiki_wood") ||
    id.includes("cobblestone") ||
    id.includes("stone_brick") ||
    id.includes("mossy") ||
    id.includes("wall") ||
    id.includes("chest") ||
    id.includes("barrel") ||
    id.includes("bed") ||
    id.includes("ladder")
  );
}

function inOtherGrove(x, z, avoid) {
  if (!avoid || !avoid.length) return false;
  for (const v of avoid) {
    if (!v) continue;
    const h = ((v.size || 40) / 2) + 2;
    if (Math.abs(x - v.x) <= h && Math.abs(z - v.z) <= h) return true;
  }
  return false;
}

export function findNearbyTree(dim, cx, cy, cz, radius = 64, minR = 28, avoid = null, v = null, lastSkip = null) {
  let deferred = null;
  const y0 = Math.floor(cy);
  // Outside town wall ring INCLUDING corner towers (half√2). Callers pass
  // forestGatherMinR so we never treat wall logs as trees.
  const startR = Math.max(36, minR | 0);
  for (let r = startR; r <= radius; r += 3) {
    for (let a = 0; a < 24; a++) {
      const ang = (a / 24) * Math.PI * 2;
      const x = Math.floor(cx + Math.cos(ang) * r);
      const z = Math.floor(cz + Math.sin(ang) * r);
      for (let dy = -3; dy <= 5; dy++) {
        const y = y0 + dy;
        const id = getId(dim, x, y, z);
        if (!isLog(id)) continue;
        // skip custom tiki wood (built, not forest)
        if (id.includes("tikimod:")) continue;
        if (inOrchardAABB(v, x, z)) continue;
        if (inOtherGrove(x, z, avoid)) continue;
        let by = y;
        while (isLog(getId(dim, x, by - 1, z)) && by > y - 16) by--;
        const below = getId(dim, x, by - 1, z);
        if (
          below.includes("dirt") ||
          below.includes("grass") ||
          below.includes("podzol") ||
          below.includes("mud") ||
          below.includes("moss") ||
          below.includes("rooted")
        ) {
          let top = by;
          while (isLog(getId(dim, x, top + 1, z)) && top < by + 28) top++;
          // real trees only (height ≥ 4) — not fence posts / beams
          if (top - by < 3) continue;
          // refuse wall-like columns (long log lines / town fabric neighbors)
          let nearTown = false;
          let logNeighbors = 0;
          for (const [dx, dz] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
            [2, 0],
            [-2, 0],
            [0, 2],
            [0, -2],
            [1, 1],
            [-1, 1],
            [1, -1],
            [-1, -1],
          ]) {
            const n = getId(dim, x + dx, by, z + dz);
            if (isTownFabricId(n)) {
              nearTown = true;
              break;
            }
            if (isLog(n)) logNeighbors++;
          }
          // Wall rings are long log lines; living jungle trees are 1×1 or 2×2
          if (logNeighbors >= 5) nearTown = true;
          if (nearTown) continue;
          // canopy leaves above = natural tree
          let hasLeaf = false;
          for (let ly = top; ly <= top + 3 && !hasLeaf; ly++) {
            for (let lx = -2; lx <= 2 && !hasLeaf; lx++) {
              for (let lz = -2; lz <= 2; lz++) {
                if (isLeaf(getId(dim, x + lx, ly, z + lz))) {
                  hasLeaf = true;
                  break;
                }
              }
            }
          }
          if (!hasLeaf) continue;
          if (inOrchardAABB(v, x, z)) continue;
          const cand = { x, y: by, z, logId: getId(dim, x, by, z) };
          if (
            lastSkip &&
            Math.abs((lastSkip.x || 0) - x) < 2 &&
            Math.abs((lastSkip.z || 0) - z) < 2
          ) {
            if (!deferred) deferred = cand;
            continue;
          }
          return cand;
        }
      }
    }
  }
  return deferred;
}

function logTownish(dim, x, y, z) {
  for (const [ox, oz] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    if (isTownFabricId(getId(dim, x + ox, y, z + oz))) return true;
  }
  return false;
}

/**
 * Connected trunk (column + 2×2 jungle). Stays away from wall/house logs.
 */
function collectTrunk(dim, x, y, z) {
  const ox = Math.floor(x);
  const oy = Math.floor(y);
  const oz = Math.floor(z);
  const out = [];
  const seen = new Set();
  const q = [[ox, oy, oz]];
  const dirs = [
    [0, 1, 0],
    [0, -1, 0],
    [1, 0, 0],
    [-1, 0, 0],
    [0, 0, 1],
    [0, 0, -1],
    [1, 0, 1],
    [1, 0, -1],
    [-1, 0, 1],
    [-1, 0, -1],
  ];
  while (q.length && out.length < 80) {
    const [cx, cy, cz] = q.pop();
    const k = `${cx},${cy},${cz}`;
    if (seen.has(k)) continue;
    seen.add(k);
    // 2×2 jungle only — do not walk into a neighboring tree
    if (Math.abs(cx - ox) > 2 || Math.abs(cz - oz) > 2) continue;
    if (cy < oy - 1 || cy > oy + 32) continue;
    const id = getId(dim, cx, cy, cz);
    if (!isLog(id) || id.includes("tikimod:")) continue;
    if (logTownish(dim, cx, cy, cz)) continue; // town_fabric_protect
    out.push({ x: cx, y: cy, z: cz, id });
    for (const [dx, dy, dz] of dirs) {
      q.push([cx + dx, cy + dy, cz + dz]);
    }
  }
  return out;
}

function hasLiveLogNear(dim, x, y, z, felled) {
  for (let dy = -4; dy <= 4; dy++) {
    for (let dx = -4; dx <= 4; dx++) {
      for (let dz = -4; dz <= 4; dz++) {
        if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) > 6) continue;
        const k = `${x + dx},${y + dy},${z + dz}`;
        if (felled.has(k)) continue;
        const id = getId(dim, x + dx, y + dy, z + dz);
        if (isLog(id) && !id.includes("tikimod:")) return true;
      }
    }
  }
  return false;
}

/**
 * Chop the whole tree from the stump — no canopy teleport.
 * Connected logs (incl. 2×2 jungle), then leaves that would float
 * (no remaining log within decay range). Neighbor trees keep their canopy.
 *
 * @param {import("@minecraft/server").Dimension} dim
 * @param {import("@minecraft/server").Entity} gatherer
 * @param {{x:number,y:number,z:number,logId:string}} tree
 * @param {(e: import("@minecraft/server").Entity, n: number) => void} setAct
 * @param {number} ACT_WORK
 * @param {number} ACT_CARRY
 * @returns {{wood:number, sapling:string, logId:string}}
 */
export function fellTreeImmediate(
  dim,
  gatherer,
  tree,
  setAct,
  ACT_WORK,
  ACT_CARRY
) {
  const { x, y, z, logId } = tree;
  setAct(gatherer, ACT_WORK);

  const trunk = collectTrunk(dim, x, y, z);
  if (!trunk.length) {
    // degenerate: at least the probed column
    let top = y;
    while (isLog(getId(dim, x, top + 1, z)) && top < y + 32) top++;
    for (let ty = top; ty >= y; ty--) {
      const id = getId(dim, x, ty, z);
      if (isLog(id) && !id.includes("tikimod:")) {
        trunk.push({ x, y: ty, z, id });
      }
    }
  }

  const felled = new Set(trunk.map((t) => `${t.x},${t.y},${t.z}`));
  trunk.sort((a, b) => b.y - a.y);

  let wood = 0;
  for (const t of trunk) {
    set(dim, t.x, t.y, t.z, "air");
    wood += 1;
  }

  // Leaves attached to THIS trunk that would float; leave neighbor canopies
  for (const t of trunk) {
    for (let dy = -1; dy <= 5; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        for (let dz = -4; dz <= 4; dz++) {
          if (dx * dx + dz * dz > 20) continue;
          const lx = t.x + dx;
          const ly = t.y + dy;
          const lz = t.z + dz;
          const id = getId(dim, lx, ly, lz);
          if (!isLeaf(id)) continue;
          if (hasLiveLogNear(dim, lx, ly, lz, felled)) continue;
          set(dim, lx, ly, lz, "air");
        }
      }
    }
  }

  setAct(gatherer, ACT_CARRY);

  // L12: addItem on gatherer inventory (size-8 types). Warrior/chief have none.
  try {
    const inv = gatherer.getComponent("inventory")?.container;
    if (inv && wood > 0) {
      const id = logId && logId.includes(":") ? logId : "minecraft:jungle_log";
      inv.addItem(new ItemStack(id, Math.min(wood, 8)));
    }
  } catch (_) {
    /* no inventory */
  }

  const sap = saplingFor(logId);
  plantSapling(dim, x, y, z, sap);

  // Extra grove care: plant 1–2 neighbors if soil open (reforest)
  if (wood >= 6 && Math.random() < 0.55) {
    for (const [dx, dz] of [
      [2, 0],
      [-2, 0],
      [0, 2],
      [0, -2],
      [3, 1],
      [-2, 2],
    ]) {
      const soil = getId(dim, x + dx, y - 1, z + dz);
      const air = getId(dim, x + dx, y, z + dz);
      if (
        air === "minecraft:air" &&
        (soil.includes("dirt") ||
          soil.includes("grass") ||
          soil.includes("podzol") ||
          soil.includes("mud"))
      ) {
        set(dim, x + dx, y, z + dz, sap);
        break;
      }
    }
  }

  return { wood, sapling: sap, logId };
}

function plantSapling(dim, x, y, z, sap) {
  const soil = getId(dim, x, y - 1, z);
  if (
    soil.includes("dirt") ||
    soil.includes("grass") ||
    soil.includes("podzol") ||
    soil.includes("mud") ||
    soil.includes("moss") ||
    soil.includes("rooted") ||
    soil === "minecraft:air"
  ) {
    if (soil === "minecraft:air") set(dim, x, y - 1, z, "dirt");
    set(dim, x, y, z, sap);
    return true;
  }
  for (const [dx, dz] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const s2 = getId(dim, x + dx, y - 1, z + dz);
    const a2 = getId(dim, x + dx, y, z + dz);
    if (
      a2 === "minecraft:air" &&
      (s2.includes("dirt") ||
        s2.includes("grass") ||
        s2.includes("podzol") ||
        s2.includes("mud"))
    ) {
      set(dim, x + dx, y, z + dz, sap);
      return true;
    }
  }
  return false;
}

/**
 * Deposit wood into chest helper.
 * @returns {number} amount deposited
 */
export function depositWood(dim, chest, woodCount, putInChest, logId) {
  if (!chest || woodCount <= 0) return 0;
  const n = Math.min(woodCount, 16);
  const preferred =
    logId && isLog(logId) ? logId : "minecraft:jungle_log";
  if (putInChest(dim, chest.x, chest.y, chest.z, preferred, n)) {
    return n;
  }
  if (putInChest(dim, chest.x, chest.y, chest.z, "minecraft:jungle_log", n)) {
    return n;
  }
  if (putInChest(dim, chest.x, chest.y, chest.z, "minecraft:oak_log", n)) {
    return n;
  }
  return 0;
}

void ItemStack;
