/**
 * TikiMod Script API entry — freeze v2.9 / pack 1.4.19 (grove blade + living-wood armor)
 * L3 thin bootstrap: import + event wire-up + load log only.
 *
 * Reactions:
 *   R1 grove_awaken         — entitySpawn (traders + boss home)
 *   R2 ceremonial_greeting  — empty-hand gate + ROLE_GREETINGS
 *   R3 curious_gaze         — BP look_at_player / look_at_entity
 *   M1 dusk_return_lite     — night home + day ambient / guard alert
 *   M1 favor_notice         — gift tiers 0–3 (traders)
 *   Item grove_idol         — regen blessing
 *   Item grove_blueprint    — plant grove village + NPCs + giant boss
 *
 * Not an LLM. @minecraft/server 2.9.0 (MC 1.26.40+). Modules ≤14.
 */
import { world, system, EquipmentSlot, WeatherType } from "@minecraft/server";
import {
  FREEZE_VERSION,
  isTikiNpc,
  isTikiEntity,
  TIKI_BOSS_ID,
  TIKI_CHIEF_ID,
  TIKI_HOST_ID,
  TIKI_WARRIOR_ID,
  GROVE_IDOL_ID,
  GROVE_BLUEPRINT_ID,
  GROVE_DRUM_ID,
  INCENSE_CONE_ID,
  CANOPY_FRUIT_ID,
  GROVE_SPEAR_ID,
  VINE_WHIP_ID,
  REED_BLOWGUN_ID,
  GROVE_DART_ID,
  TIKI_SHAMAN_ID,
  IDOL_USE_COOLDOWN_MS,
  DRUM_USE_COOLDOWN_MS,
  FRUIT_USE_COOLDOWN_MS,
  INCENSE_USE_COOLDOWN_MS,
} from "./constants.js";
import { listContentIds } from "./content.js";
import {
  assertFreezeShape,
  onTikiHostSpawn,
  onTikiHostInteract,
  noteShrineOffering,
  noteShrineTorchPlaced,
  startDuskReturnLite,
  onFavorNoticeInteract,
} from "./reactions/index.js";
import {
  tryPlaceVillageFromBlueprint,
  markBuildPad,
  refreshRequestBoard,
  listVillages,
} from "./reactions/grove_village.js";
import { startJobsPulse, onGroveDrumUse, noteWeather } from "./reactions/jobs.js";
import { startWorldgenVillages } from "./reactions/worldgen_villages.js";
import {
  tryPlayerVillageOffer,
  tryChiefDecree,
  tryTotemUpgrade,
  tryGrottoPearlQuest,
  cycleRealmSetting,
  getPlayerFavor,
  tryHireOrDismiss,
  formatFavorLine,
  isCompanion,
} from "./reactions/grove_rites.js";

try {
  assertFreezeShape();
} catch (e) {
  console.warn("[tikimod] assertFreezeShape:", e);
}
try {
  void listContentIds();
} catch (e) {
  console.warn("[tikimod] listContentIds:", e);
}

/** @type {Map<string, number>} */
const lastIdolUse = new Map();
/** @type {Map<string, number>} */
const lastFruitUse = new Map();
/** @type {Map<string, number>} */
const lastDrumUse = new Map();
/** @type {Map<string, number>} */
const lastHitFx = new Map();
/** @type {Map<string, number>} */
const lastIncenseUse = new Map();

try {
  world.afterEvents.entitySpawn.subscribe((event) => {
    try {
      const e = event.entity;
      if (!e || !isTikiEntity(e.typeId)) return;
      onTikiHostSpawn(e);
    } catch (err) {
      console.warn("[tikimod] entitySpawn handler:", err);
    }
  });
} catch (e) {
  console.warn("[tikimod] entitySpawn wire failed:", e);
}

let hireOnBefore = false;
try {
  if (world.beforeEvents && world.beforeEvents.playerInteractWithEntity) {
    world.beforeEvents.playerInteractWithEntity.subscribe((event) => {
      try {
        if (!event.player || !event.target) return;
        const tid = event.target.typeId || "";
        if (tid !== TIKI_WARRIOR_ID) return;
        let sneaking = false;
        try {
          sneaking = !!event.player.isSneaking;
        } catch (_) {
          sneaking = false;
        }
        // Cancel first so the trade UI cannot flash, then run hire.
        if (sneaking || isCompanion(event.target)) {
          event.cancel = true;
        }
        if (sneaking) tryHireOrDismiss(event.player, event.target);
      } catch (_) {
        /* ignore */
      }
    });
    hireOnBefore = true;
  }
} catch (_) {
  hireOnBefore = false;
}

try {
  world.afterEvents.playerInteractWithEntity.subscribe((event) => {
    try {
      if (!event.target) return;
      // Boss: empty-hand rumble line (no trade UI)
      if (event.target.typeId === TIKI_BOSS_ID) {
        onTikiHostInteract(event.player, event.target);
        return;
      }
      if (!isTikiNpc(event.target.typeId)) return;
      if (event.target.typeId === TIKI_WARRIOR_ID) {
        let sneaking = false;
        try {
          sneaking = !!(event.player && event.player.isSneaking);
        } catch (_) {
          sneaking = false;
        }
        if (sneaking || isCompanion(event.target)) return;
      }
      if (!hireOnBefore && tryHireOrDismiss(event.player, event.target)) return;
      // Chief empty-hand → decree
      if (event.target.typeId === TIKI_CHIEF_ID) {
        if (tryChiefDecree(event.player, event.target)) return;
      }
      // Host + stick → realm settings cycle
      if (event.target.typeId === TIKI_HOST_ID) {
        try {
          const eq = event.player.getComponent("minecraft:equippable");
          const item = eq ? eq.getEquipment(EquipmentSlot.Mainhand) : null;
          if (item && (item.typeId === "minecraft:stick" || item.typeId.includes("stick"))) {
            cycleRealmSetting(event.player);
            return;
          }
          // Empty hand host shows guest favor
          if (!item) {
            event.player.sendMessage(
              `§dGuest of the grove: ${formatFavorLine(event.player.name)}§r §7(gift fruit/idol/mask · sneak-hire a warrior at Kin)§r`
            );
          }
        } catch (_) {
          /* ignore */
        }
      }
      onFavorNoticeInteract(event.player, event.target);
      onTikiHostInteract(event.player, event.target);
    } catch (err) {
      console.warn("[tikimod] interact handler:", err);
    }
  });
} catch (e) {
  console.warn("[tikimod] playerInteract wire failed:", e);
}

function onIdolCompleteUse(player) {
  try {
    if (!player) return;
    const now = Date.now();
    const prev = lastIdolUse.get(player.name) ?? 0;
    if (now - prev < IDOL_USE_COOLDOWN_MS) {
      player.sendMessage("§7The idol is still warm from the last blessing.§r");
      return;
    }
    lastIdolUse.set(player.name, now);
    try {
      player.addEffect("regeneration", 100, {
        amplifier: 0,
        showParticles: true,
      });
    } catch (e) {
      console.warn("[tikimod] idol effect error:", e);
    }
    try {
      const dim = player.dimension;
      const x = player.location.x;
      const y = player.location.y + 1.2;
      const z = player.location.z;
      try {
        dim.spawnParticle("minecraft:totem_particle", { x, y, z });
      } catch (_) {
        dim.spawnParticle("minecraft:villager_happy", { x, y, z });
      }
      dim.spawnParticle("minecraft:basic_flame_particle", { x: x + 0.6, y, z });
      dim.spawnParticle("minecraft:basic_flame_particle", { x: x - 0.6, y, z });
      dim.spawnParticle("minecraft:basic_flame_particle", { x, y, z: z + 0.6 });
      dim.spawnParticle("minecraft:basic_flame_particle", { x, y, z: z - 0.6 });
    } catch (_) {
      /* optional */
    }
    player.sendMessage("§6The grove idol hums — strength returns under the leaves.§r");
    console.warn(`[tikimod] grove_idol use: ${player.name}`);
  } catch (e) {
    console.warn("[tikimod] grove_idol handler error:", e);
  }
}

function onFruitCompleteUse(player) {
  try {
    if (!player) return;
    const now = Date.now();
    const prev = lastFruitUse.get(player.name) ?? 0;
    if (now - prev < FRUIT_USE_COOLDOWN_MS) return;
    lastFruitUse.set(player.name, now);
    try {
      player.dimension.playSound("random.eat", player.location, { volume: 0.8, pitch: 1 });
    } catch (_) {
      /* ignore */
    }
    try {
      try {
        player.dimension.spawnParticle("minecraft:crop_growth_emitter", {
          x: player.location.x,
          y: player.location.y + 1,
          z: player.location.z,
        });
      } catch (_) {
        player.dimension.spawnParticle("minecraft:villager_happy", {
          x: player.location.x,
          y: player.location.y + 1,
          z: player.location.z,
        });
      }
    } catch (_) {
      /* ignore */
    }
    let nearGrove = false;
    try {
      for (const v of listVillages()) {
        const dx = player.location.x - v.x;
        const dz = player.location.z - v.z;
        if (dx * dx + dz * dz < 48 * 48) {
          nearGrove = true;
          break;
        }
      }
    } catch (_) {
      nearGrove = false;
    }
    if (nearGrove) {
      try {
        player.addEffect("regeneration", 40, { amplifier: 0, showParticles: true });
      } catch (_) {
        /* ignore */
      }
    }
  } catch (e) {
    console.warn("[tikimod] canopy_fruit handler error:", e);
  }
}

function onDrumCompleteUse(player) {
  try {
    if (!player) return;
    const now = Date.now();
    const prev = lastDrumUse.get(player.name) ?? 0;
    if (now - prev < DRUM_USE_COOLDOWN_MS) {
      player.sendMessage("§7The drum is still ringing.§r");
      return;
    }
    lastDrumUse.set(player.name, now);
    onGroveDrumUse(player);
  } catch (e) {
    console.warn("[tikimod] grove_drum handler error:", e);
  }
}

function onIncenseCompleteUse(player) {
  try {
    if (!player) return;
    const now = Date.now();
    const prev = lastIncenseUse.get(player.name) ?? 0;
    if (now - prev < INCENSE_USE_COOLDOWN_MS) return;
    lastIncenseUse.set(player.name, now);
    const loc = player.location;
    let near = false;
    try {
      for (const v of listVillages()) {
        const dx = loc.x - v.x;
        const dz = loc.z - v.z;
        if (dx * dx + dz * dz < 32 * 32) {
          near = true;
          break;
        }
      }
    } catch (_) {
      near = false;
    }
    if (!near) {
      player.sendMessage("§7The resin wants grove air.§r");
      return;
    }
    try {
      player.dimension.setWeather(WeatherType.Rain, 6000);
      noteWeather(WeatherType.Rain);
    } catch (_) {
      /* weather rite optional */
    }
    try {
      player.dimension.spawnParticle("minecraft:campfire_smoke_particle", {
        x: loc.x,
        y: loc.y + 1,
        z: loc.z,
      });
      player.dimension.spawnParticle("minecraft:endrod", {
        x: loc.x,
        y: loc.y + 1.2,
        z: loc.z,
      });
    } catch (_) {
      /* unloaded chunk */
    }
    try {
      const shamans = player.dimension.getEntities({
        location: loc,
        maxDistance: 16,
        type: TIKI_SHAMAN_ID,
      });
      const s = shamans && shamans[0];
      if (s && s.isValid) s.setProperty("tikimod:act", 3);
    } catch (_) {
      /* optional */
    }
  } catch (e) {
    console.warn("[tikimod] incense_cone handler error:", e);
  }
}

try {
  if (world.afterEvents.playerPlaceBlock) {
    world.afterEvents.playerPlaceBlock.subscribe((event) => {
      try {
        noteShrineTorchPlaced(event.player, event.block);
      } catch (e) {
        console.warn("[tikimod] playerPlaceBlock:", e);
      }
    });
  }
} catch (e) {
  console.warn("[tikimod] playerPlaceBlock wire failed:", e);
}

try {
  if (world.afterEvents.itemCompleteUse) {
    world.afterEvents.itemCompleteUse.subscribe((event) => {
      try {
        const item = event.itemStack;
        if (!item) return;
        if (item.typeId === GROVE_IDOL_ID) onIdolCompleteUse(event.source);
        else if (item.typeId === CANOPY_FRUIT_ID) onFruitCompleteUse(event.source);
        else if (item.typeId === GROVE_DRUM_ID) onDrumCompleteUse(event.source);
        else if (item.typeId === INCENSE_CONE_ID) onIncenseCompleteUse(event.source);
      } catch (e) {
        console.warn("[tikimod] itemCompleteUse error:", e);
      }
    });
  } else if (world.afterEvents.itemUse) {
    world.afterEvents.itemUse.subscribe((event) => {
      try {
        const item = event.itemStack;
        if (!item || item.typeId !== GROVE_IDOL_ID) return;
        system.runTimeout(() => onIdolCompleteUse(event.source), 25);
      } catch (e) {
        console.warn("[tikimod] itemUse error:", e);
      }
    });
  }
} catch (e) {
  console.warn("[tikimod] idol event wire failed:", e);
}

try {
  if (world.afterEvents.entityHitEntity) {
    world.afterEvents.entityHitEntity.subscribe((event) => {
      try {
        const damager = event.damagingEntity;
        if (!damager || !damager.typeId || !String(damager.typeId).includes("player")) return;
        const eq = damager.getComponent("minecraft:equippable");
        const item = eq ? eq.getEquipment(EquipmentSlot.Mainhand) : null;
        const tid = item && item.typeId;
        if (tid !== GROVE_SPEAR_ID && tid !== VINE_WHIP_ID) return;
        const now = Date.now();
        const key = damager.name || String(damager.id);
        if ((lastHitFx.get(key) || 0) + 400 > now) return;
        lastHitFx.set(key, now);
        const hit = event.hitEntity;
        const loc = hit && hit.location ? hit.location : damager.location;
        try {
          damager.dimension.spawnParticle(
            tid === VINE_WHIP_ID
              ? "minecraft:evocation_fang_particle"
              : "minecraft:critical_hit_emitter",
            {
              x: loc.x,
              y: loc.y + 1,
              z: loc.z,
            }
          );
        } catch (_) {
          /* ignore */
        }
        try {
          damager.dimension.playSound(
            tid === VINE_WHIP_ID ? "dig.vines" : "random.bowhit",
            loc,
            { volume: 0.45, pitch: tid === VINE_WHIP_ID ? 1.15 : 1 }
          );
        } catch (_) {
          /* ignore */
        }
      } catch (e) {
        console.warn("[tikimod] entityHitEntity error:", e);
      }
    });
  }
} catch (e) {
  console.warn("[tikimod] hit fx wire failed:", e);
}

try {
  if (world.afterEvents.itemReleaseUse) {
    world.afterEvents.itemReleaseUse.subscribe((event) => {
      try {
        const item = event.itemStack;
        if (!item || item.typeId !== REED_BLOWGUN_ID) return;
        const src = event.source;
        if (!src || !src.dimension) return;
        const loc =
          src.getHeadLocation && typeof src.getHeadLocation === "function"
            ? src.getHeadLocation()
            : src.location;
        try {
          src.dimension.playSound("random.bow", loc, { volume: 0.4, pitch: 1 });
        } catch (_) {
          /* ignore */
        }
        try {
          src.dimension.spawnParticle("minecraft:critical_hit_emitter", {
            x: loc.x,
            y: loc.y,
            z: loc.z,
          });
        } catch (_) {
          /* ignore */
        }
      } catch (e) {
        console.warn("[tikimod] itemReleaseUse error:", e);
      }
    });
  }
} catch (e) {
  console.warn("[tikimod] itemReleaseUse wire failed:", e);
}

try {
  if (world.afterEvents.projectileHitEntity) {
    world.afterEvents.projectileHitEntity.subscribe((event) => {
      try {
        const proj = event.projectile;
        const tid = proj && proj.typeId;
        if (tid !== GROVE_DART_ID) return;
        let hit = null;
        try {
          const info = event.getEntityHit && event.getEntityHit();
          hit = info && info.entity;
        } catch (_) {
          hit = null;
        }
        if (hit && isTikiEntity(hit.typeId)) return;
        const loc = event.location || (hit && hit.location);
        if (!loc) return;
        try {
          event.dimension.spawnParticle("minecraft:critical_hit_emitter", {
            x: loc.x,
            y: loc.y + 0.5,
            z: loc.z,
          });
        } catch (_) {
          /* ignore */
        }
      } catch (e) {
        console.warn("[tikimod] projectileHitEntity error:", e);
      }
    });
  }
} catch (e) {
  console.warn("[tikimod] projectileHitEntity wire failed:", e);
}

// --- Grove blueprint: use on block OR use item near feet → place village ---
function handleBlueprintUse(player, blockLoc) {
  try {
    if (!player || !blockLoc) return;
    tryPlaceVillageFromBlueprint(player, blockLoc);
  } catch (e) {
    console.warn("[tikimod] blueprint handler:", e);
  }
}

try {
  // Prefer clicking a block with the blueprint
  if (world.afterEvents.itemUseOn) {
    world.afterEvents.itemUseOn.subscribe((event) => {
      try {
        const item = event.itemStack;
        if (!item || item.typeId !== GROVE_BLUEPRINT_ID) return;
        const block = event.block;
        if (!block) return;
        handleBlueprintUse(event.source, {
          x: block.location.x,
          y: block.location.y,
          z: block.location.z,
        });
      } catch (e) {
        console.warn("[tikimod] itemUseOn error:", e);
      }
    });
  }
  // Also: right-click interact with block while holding blueprint / offerings
  if (world.afterEvents.playerInteractWithBlock) {
    world.afterEvents.playerInteractWithBlock.subscribe((event) => {
      try {
        const block = event.block;
        if (!block) return;
        // Mine shrine / request board / totem / grotto quests
        noteShrineOffering(event.player, block);
        if (tryPlayerVillageOffer(event.player, block)) return;
        if (tryTotemUpgrade(event.player, block)) return;
        if (tryGrottoPearlQuest(event.player, block)) return;
        const eq = event.player.getComponent("minecraft:equippable");
        const item = eq ? eq.getEquipment(EquipmentSlot.Mainhand) : undefined;
        const tid = (block.typeId || "") + "";
        let sneaking = false;
        try {
          sneaking = !!event.player.isSneaking;
        } catch (_) {
          sneaking = false;
        }
        if (
          sneaking &&
          item &&
          (item.typeId === "minecraft:stick" ||
            item.typeId.includes("stick") ||
            item.typeId.includes("grove_spear")) &&
          (tid.includes("dirt") ||
            tid.includes("grass") ||
            tid.includes("path") ||
            tid.includes("podzol"))
        ) {
          markBuildPad(event.player, {
            x: block.location.x,
            y: block.location.y,
            z: block.location.z,
          });
          return;
        }
        if (tid.includes("barrel") || tid.includes("sign")) {
          try {
            const loc = block.location;
            for (const v of listVillages()) {
              const dx = (v.boardX != null ? v.boardX : v.x) - loc.x;
              const dz = (v.boardZ != null ? v.boardZ : v.z) - loc.z;
              if (dx * dx + dz * dz < 16) {
                refreshRequestBoard(event.player.dimension, v);
                event.player.sendMessage(
                  "§eBoard updated.§r §7STORES = village stock. NEED = shortages. Barrel sample = ASK.§r"
                );
                break;
              }
            }
          } catch (_) {
            /* ignore */
          }
        }
        if (!item || item.typeId !== GROVE_BLUEPRINT_ID) return;
        handleBlueprintUse(event.player, {
          x: block.location.x,
          y: block.location.y,
          z: block.location.z,
        });
      } catch (e) {
        console.warn("[tikimod] interact block error:", e);
      }
    });
  }
  // Fallback: use item in air → build under player's feet
  if (world.afterEvents.itemUse) {
    world.afterEvents.itemUse.subscribe((event) => {
      try {
        const item = event.itemStack;
        if (!item || item.typeId !== GROVE_BLUEPRINT_ID) return;
        const p = event.source;
        if (!p) return;
        handleBlueprintUse(p, {
          x: p.location.x,
          y: p.location.y - 1,
          z: p.location.z,
        });
      } catch (e) {
        console.warn("[tikimod] itemUse blueprint error:", e);
      }
    });
  }
} catch (e) {
  console.warn("[tikimod] blueprint event wire failed:", e);
}

// Defer heavy pulses until world is up (safer on mcpelauncher pack enable)
function armPulses() {
  try {
    startDuskReturnLite();
  } catch (e) {
    console.warn("[tikimod] dusk pulse arm failed:", e);
  }
  try {
    startJobsPulse();
  } catch (e) {
    console.warn("[tikimod] jobs pulse arm failed:", e);
  }
  try {
    startWorldgenVillages();
  } catch (e) {
    console.warn("[tikimod] worldgen arm failed:", e);
  }
}

// Always schedule once (worldLoad may already have fired when scripts enable)
try {
  system.runTimeout(armPulses, 40);
} catch (e) {
  console.warn("[tikimod] pulse schedule failed:", e);
}

console.warn(
  `[tikimod] main.js loaded — freeze ${FREEZE_VERSION}: grove_awaken | ceremonial_greeting(role) | curious_gaze(BP) | dusk_return_lite+role_ai | favor_notice | idol_use | grove_village | tiki_boss | advanced_ai | multi-dir-mine+rails | forestry-fell+replant | per-class-AI+coop+anims+build+breed+worldgen`
);
