/**
 * R2 — ceremonial_greeting (+ empty-hand interact gate) · v0.5 role pools
 * + Host grove quests (timber / shrine light / night watch).
 *
 * Interact gate (binding):
 * - Empty main hand → role greeting on GREET_COOLDOWN_MS only (chat line).
 * - Host empty hand also offers / checks / turns in the active grove quest.
 * - Non-empty main hand → skip greet so native trade_with_player can open UI.
 * - NEVER open script form UI here while native trade is primary.
 * favor_notice handles gift holds separately (see favor_notice.js).
 */
import { world, ItemStack, EquipmentSlot } from "@minecraft/server";
import {
  GREET_COOLDOWN_MS,
  GREETINGS,
  ROLE_GREETINGS,
  roleLabel,
  TIKI_HOST_ID,
  CANOPY_FRUIT_ID,
} from "../constants.js";
import { listVillages } from "./grove_village.js";
import { addPlayerFavor } from "./grove_rites.js";

/** @type {Map<string, number>} player name → last greet epoch ms */
const lastGreetAt = new Map();
/** @type {Map<string, number>} player name → last quest chat ms */
const lastQuestAt = new Map();
/** @type {Set<string>} player names who lit / offered at a shrine this session */
const shrineLit = new Set();

const QUEST_PROP = "tikimod:host_quests";
const QUEST_COOLDOWN_MS = 3500;
const WATCH_NEED_SEC = 18;

const QUEST_CYCLE = Object.freeze(["timber", "shrine", "watch"]);

/**
 * @param {import("@minecraft/server").Player} player
 * @returns {boolean}
 */
function isEmptyMainHand(player) {
  try {
    const eq = player.getComponent("minecraft:equippable");
    if (!eq) return true;
    const item = eq.getEquipment(EquipmentSlot.Mainhand);
    return item == null;
  } catch (_) {
    return true;
  }
}

/**
 * Pick a line from the role pool (fallback GREETINGS).
 * @param {string} typeId
 * @returns {string}
 */
function pickGreeting(typeId) {
  const pool = ROLE_GREETINGS[typeId] ?? GREETINGS;
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * @param {import("@minecraft/server").Player} player
 * @param {import("@minecraft/server").Entity} entity
 */
export function onTikiHostInteract(player, entity) {
  try {
    // Native trade UI is owned by BP behavior.trade_with_player — no script form.
    if (!isEmptyMainHand(player)) {
      console.warn(
        `[tikimod] interact_gate: ${player.name} non-empty hand → skip greet (native trade path)`
      );
      return;
    }

    const now = Date.now();
    const key = `${player.name}|${entity.typeId}`;
    const prev = lastGreetAt.get(key) ?? 0;
    if (now - prev < GREET_COOLDOWN_MS) return;
    lastGreetAt.set(key, now);

    try {
      entity.setDynamicProperty("tikimod:greeted", true);
    } catch (_) {
      /* optional */
    }

    const line = pickGreeting(entity.typeId);
    player.sendMessage(`§e${roleLabel(entity.typeId)}:§r ${line}`);
    console.warn(
      `[tikimod] ceremonial_greeting: ${player.name} <- ${entity.typeId} "${line}"`
    );

    if (entity.typeId === TIKI_HOST_ID) {
      tryHostQuest(player, entity);
    }
  } catch (e) {
    console.warn("[tikimod] ceremonial_greeting error:", e);
  }
}

function loadQuests() {
  try {
    const raw = world.getDynamicProperty(QUEST_PROP);
    if (typeof raw === "string" && raw.length > 2) {
      const obj = JSON.parse(raw);
      return obj && typeof obj === "object" ? obj : {};
    }
  } catch (_) {
    /* ignore */
  }
  return {};
}

function saveQuests(all) {
  try {
    world.setDynamicProperty(QUEST_PROP, JSON.stringify(all));
  } catch (_) {
    /* ignore */
  }
}

function questBlurb(kind) {
  if (kind === "timber") {
    return "Bring eight jungle logs in your pack, then speak to me empty-handed.";
  }
  if (kind === "shrine") {
    return "After this request, place a new tiki torch at the plaza or grotto, then return.";
  }
  return "Walk the night watch beside a scout after dusk (18 seconds), then return.";
}

function countInvMatch(player, pred) {
  try {
    const inv = player.getComponent("inventory")?.container;
    if (!inv) return 0;
    let n = 0;
    for (let i = 0; i < inv.size; i++) {
      const it = inv.getItem(i);
      if (it && pred(it.typeId || "")) n += it.amount || 1;
    }
    return n;
  } catch (_) {
    return 0;
  }
}

function takeInvMatch(player, pred, need) {
  try {
    const inv = player.getComponent("inventory")?.container;
    if (!inv) return 0;
    let left = need;
    for (let i = 0; i < inv.size && left > 0; i++) {
      const it = inv.getItem(i);
      if (!it || !pred(it.typeId || "")) continue;
      const n = Math.min(it.amount || 1, left);
      left -= n;
      if ((it.amount || 1) <= n) {
        inv.setItem(i, undefined);
      } else {
        it.amount -= n;
        inv.setItem(i, it);
      }
    }
    return need - left;
  } catch (_) {
    return 0;
  }
}

function isJungleLog(id) {
  const s = String(id).toLowerCase();
  return s.includes("jungle_log") || s.includes("jungle_wood");
}

function rewardQuest(player, kind) {
  try {
    addPlayerFavor(player.name, 12);
  } catch (_) {
    /* optional */
  }
  try {
    const inv = player.getComponent("inventory")?.container;
    if (inv) inv.addItem(new ItemStack(CANOPY_FRUIT_ID, 3));
  } catch (_) {
    try {
      player.dimension.spawnItem(
        new ItemStack(CANOPY_FRUIT_ID, 3),
        {
          x: player.location.x,
          y: player.location.y + 0.4,
          z: player.location.z,
        }
      );
    } catch (_2) {
      /* ignore */
    }
  }
  const lines = {
    timber: "§a§lHost:§r §2The grove takes your timber. Sleep easier — the cabins will rise.§r",
    shrine: "§a§lHost:§r §6The shrine flame holds. Spirits walk with us tonight.§r",
    watch: "§a§lHost:§r §7You kept the tree line. The night watch names you friend.§r",
  };
  player.sendMessage(lines[kind] || "§a§lHost:§r §2The grove remembers this.§r");
  player.sendMessage("§dGuest favor +12. Three canopy fruit for the road.§r");
}

function tryHostQuest(player, entity) {
  const now = Date.now();
  if ((lastQuestAt.get(player.name) || 0) + QUEST_COOLDOWN_MS > now) return;
  lastQuestAt.set(player.name, now);

  const all = loadQuests();
  let q = all[player.name];
  if (!q || q.done) {
    const prevIdx = q ? QUEST_CYCLE.indexOf(q.kind) : -1;
    const kind = QUEST_CYCLE[(prevIdx + 1) % QUEST_CYCLE.length];
    q = { kind, done: false, started: now, n: 0, watch: 0 };
    all[player.name] = q;
    saveQuests(all);
    player.sendMessage(`§e§lHost quest:§r §7${questBlurb(kind)}§r`);
    return;
  }

  if (q.kind === "timber") {
    const have = countInvMatch(player, isJungleLog);
    if (have >= 8) {
      takeInvMatch(player, isJungleLog, 8);
      q.done = true;
      all[player.name] = q;
      saveQuests(all);
      rewardQuest(player, "timber");
      return;
    }
    player.sendMessage(
      `§e§lHost:§r §7Timber ${have}/8 in your pack. Jungle logs, then speak again.§r`
    );
    return;
  }

  if (q.kind === "shrine") {
    if (q.torch && q.torch.at >= (q.started || 0)) {
      q.done = true;
      all[player.name] = q;
      saveQuests(all);
      rewardQuest(player, "shrine");
      return;
    }
    player.sendMessage(
      "§e§lHost:§r §7Place a new tiki torch at the plaza or grotto. Torches already there do not count.§r"
    );
    return;
  }

  if (q.kind === "watch") {
    const sec = q.watch || 0;
    if (sec >= WATCH_NEED_SEC) {
      q.done = true;
      all[player.name] = q;
      saveQuests(all);
      rewardQuest(player, "watch");
      return;
    }
    player.sendMessage(
      `§e§lHost:§r §7Night watch ${Math.min(WATCH_NEED_SEC, sec)}/${WATCH_NEED_SEC}s. Stand with a scout after dusk.§r`
    );
  }
}

function shrineSpotNear(player, loc) {
  try {
    const villages = listVillages() || [];
    const v = villages.find((row) => {
      const dx = row.x - player.location.x;
      const dz = row.z - player.location.z;
      return dx * dx + dz * dz < 80 * 80;
    });
    if (!v) return false;
    const spots = [{ x: v.x, y: v.y, z: v.z }];
    if (v.grottoX != null) spots.push({ x: v.grottoX, y: v.grottoY, z: v.grottoZ });
    for (const s of spots) {
      const dx = loc.x - s.x;
      const dy = loc.y - s.y;
      const dz = loc.z - s.z;
      if (dx * dx + dy * dy + dz * dz <= 6 * 6) return true;
    }
  } catch (_) {
    /* ignore */
  }
  return false;
}

/** A torch the player places during the shrine quest. Pre-built grotto flames do not count. */
export function noteShrineTorchPlaced(player, block) {
  try {
    if (!player || !block) return;
    const id = (block.typeId || "") + "";
    if (!id.includes("tiki_torch")) return;
    const loc = block.location;
    if (!loc || !shrineSpotNear(player, loc)) return;
    const all = loadQuests();
    const q = all[player.name];
    if (!q || q.done || q.kind !== "shrine") return;
    q.torch = {
      x: Math.floor(loc.x),
      y: Math.floor(loc.y),
      z: Math.floor(loc.z),
      at: Date.now(),
    };
    all[player.name] = q;
    saveQuests(all);
    player.sendMessage("§6The shrine takes the new flame. Speak to the host.§r");
  } catch (_) {
    /* optional */
  }
}

/** Scout night-watch: real seconds, only while the watch quest is active, saved on the quest. */
export function noteNightWatch(player) {
  if (!player) return;
  try {
    const t = world.getTimeOfDay();
    if (!(t >= 12500 && t < 23000)) return;
  } catch (_) {
    return;
  }
  const all = loadQuests();
  const q = all[player.name];
  if (!q || q.done || q.kind !== "watch") return;
  const now = Date.now();
  const prev = q.watchAt || now;
  const before = q.watch || 0;
  let add = Math.round((now - prev) / 1000);
  if (add < 1) add = 1;
  if (add > 12) add = 12;
  const n = Math.min(WATCH_NEED_SEC, before + add);
  q.watch = n;
  q.watchAt = now;
  all[player.name] = q;
  saveQuests(all);
  if (before < WATCH_NEED_SEC && (n === 1 || (before < 10 && n >= 10) || n >= WATCH_NEED_SEC)) {
    try {
      player.sendMessage(
        `§7Night watch ${n}/${WATCH_NEED_SEC}s — stay with the scout.§r`
      );
    } catch (_) {
      /* ignore */
    }
  }
}

/** Player lit / offered at shrine, board barrel, or grotto. */
export function noteShrineOffering(player, block) {
  if (!player || !block) return false;
  try {
    const id = block.typeId || "";
    const nearShrine =
      id.includes("tiki_torch") ||
      id.includes("tiki_wood") ||
      id.includes("carved_pumpkin") ||
      id.includes("torch") ||
      id.includes("barrel") ||
      id.includes("pumpkin");
    if (!nearShrine) return false;
    shrineLit.add(player.name);
    return true;
  } catch (_) {
    return false;
  }
}
