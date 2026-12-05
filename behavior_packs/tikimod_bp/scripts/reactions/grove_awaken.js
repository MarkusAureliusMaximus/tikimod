/**
 * R1 — grove_awaken (+ home-on-spawn for dusk_return_lite) · v0.5 role labels
 * Sets home_set + home_pos at spawn; optional favor init 0.
 */
import { world } from "@minecraft/server";
import { SPAWN_NOTIFY_RANGE, roleLabel } from "../constants.js";

/**
 * @param {import("@minecraft/server").Entity} entity
 */
export function onTikiHostSpawn(entity) {
  try {
    try {
      entity.setDynamicProperty("tikimod:greeted", false);
    } catch (_) {
      /* dynamic property registration optional */
    }

    // home for dusk_return_lite + BP home restriction
    try {
      entity.setDynamicProperty("tikimod:home_set", true);
      const loc = entity.location;
      entity.setDynamicProperty(
        "tikimod:home_pos",
        `${loc.x.toFixed(2)},${loc.y.toFixed(2)},${loc.z.toFixed(2)}`
      );
    } catch (_) {
      /* optional */
    }

    try {
      entity.setDynamicProperty("tikimod:favor", 0);
    } catch (_) {
      /* optional favor prop */
    }

    const loc = entity.location;
    const typeId = entity.typeId || "unknown";
    const label = roleLabel(typeId);
    console.warn(
      `[tikimod] grove_awaken: ${typeId} spawned id=${entity.id} at ${loc.x.toFixed(1)},${loc.y.toFixed(1)},${loc.z.toFixed(1)} home_set=lite dusk_return_lite ready`
    );

    // Soft line to nearby players (≤16); skip silently if none
    for (const player of world.getAllPlayers()) {
      try {
        if (player.dimension.id !== entity.dimension.id) continue;
        const dx = player.location.x - loc.x;
        const dy = player.location.y - loc.y;
        const dz = player.location.z - loc.z;
        if (dx * dx + dy * dy + dz * dz > SPAWN_NOTIFY_RANGE * SPAWN_NOTIFY_RANGE) continue;
        player.sendMessage(`§eA ${label} joins the grove.§r`);
      } catch (_) {
        /* ignore per-player failures */
      }
    }
  } catch (e) {
    console.warn("[tikimod] grove_awaken error:", e);
  }
}
