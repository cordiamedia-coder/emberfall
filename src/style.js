// Runtime style: everything the Style Studio edits. The game reads this at boot.
import { hex } from "../vendor/pixelfx/core/index.js";
import { PALETTES, VISUALS, ENEMY_VISUALS } from "./fx-registry.js";
import {
  SPELLS as BASE_SPELLS, WAVES as BASE_WAVES, ENEMY_TYPES as BASE_ENEMIES, UPGRADES,
} from "./data.js";

export const STYLE_KEY = "emberfall.style.v1";
export const STYLE_VERSION = 1;

// Rig source colors -> the 10 slots a style can repaint.
export const HERO_SOURCES = {
  ink: "#0e0c14",
  a: "#e4e6ec", b: "#b6b9c3", c: "#868995", d: "#5c5e6a",
  e: "#6e707c", f: "#4b4d58", g: "#34353f", j: "#2a2b33",
  mark: "#f53cd1",
};

const FROST_PALETTE = {
  ink: "#08070f", a: "#e8f2ff", b: "#aac6e8", c: "#7496bd", d: "#4b6a8f",
  e: "#5b7ca4", f: "#3d5878", g: "#2a3e56", j: "#1b2838", mark: "#ffd166",
};

export const PLAYER_PALETTES = {
  Frost: FROST_PALETTE,
  Ember: {
    ink: "#100806", a: "#fff1e2", b: "#f0bf9c", c: "#c9885e", d: "#8c5236",
    e: "#a8653d", f: "#6e3d28", g: "#44251a", j: "#2a1510", mark: "#ffd166",
  },
  Verdant: {
    ink: "#06100b", a: "#eaffef", b: "#b8e8c4", c: "#78bd8c", d: "#438a5c",
    e: "#5aa874", f: "#357050", g: "#24503a", j: "#152f24", mark: "#ffe08a",
  },
  Void: {
    ink: "#07050d", a: "#f4eaff", b: "#c8b6ff", c: "#9078d8", d: "#5d4a9c",
    e: "#7460b8", f: "#4b3c82", g: "#30265c", j: "#1b1536", mark: "#7ee8fa",
  },
  Crimson: {
    ink: "#0d0507", a: "#fff0f0", b: "#f0b8bc", c: "#cc7a84", d: "#94444f",
    e: "#b05660", f: "#7a303b", g: "#521c28", j: "#301017", mark: "#ffd166",
  },
  Ivory: {
    ink: "#08070b", a: "#fffdf4", b: "#ece4cc", c: "#c8b88f", d: "#96835e",
    e: "#b09a6e", f: "#7c6948", g: "#554630", j: "#32291c", mark: "#ff8a2a",
  },
};

const clone = (v) => JSON.parse(JSON.stringify(v));
const D = (v) => clone(v);
const spell = (id) => BASE_SPELLS.find((s) => s.id === id);
const baseEnemy = (id) => BASE_ENEMIES[id];

function defaultSpells() {
  return {
    fire: {
      ...D(spell("fire")), damage: 34, burn: 10, speed: 330, radius: 44, light: 1.35,
      visual: "fireball", impact: "small-explosion", palette: "fire", impactPalette: "fire",
    },
    frost: {
      ...D(spell("frost")), damage: 20, radius: 108, freeze: 1.8, light: 1.2,
      visual: "frost-nova", impact: "hit-spark", palette: "ice", impactPalette: "ice",
    },
    chain: {
      ...D(spell("chain")), damage: 26, jumps: 2, light: 1.0,
      visual: "lightning-strike", impact: "energy-disc", palette: "volt", impactPalette: "arcane",
    },
    meteor: {
      ...D(spell("meteor")), damage: 110, radius: 96, burn: 14, delay: 0.62, light: 1.5,
      visual: "meteor", cast: "magic-circle", impact: "big-explosion",
      palette: "fire", impactPalette: "fire",
    },
  };
}

function defaultCards() {
  const cards = {};
  for (const u of UPGRADES) cards[u.id] = { max: u.max, ...D(u.params) };
  return cards;
}

export const DEFAULT_STYLE = {
  version: STYLE_VERSION,
  meta: { name: "Emberfall", author: "" },
  player: {
    name: "The Emberbound",
    hp: 100, mana: 100, regen: 8, speed: 136,
    damage: 1, crit: 0.12, dashCd: 0.9,
    palette: D(FROST_PALETTE),
  },
  bolt: {
    name: "ARCANE BOLT", damage: 9, speed: 440, cooldown: 0.2, radius: 9, light: 1,
    visual: "energy-disc", palette: "arcane", color: "#c8b6ff",
  },
  spells: defaultSpells(),
  enemies: {
    slime: { ...pickStats(baseEnemy("slime")), palette: "slime", visual: "slime" },
    bat: { ...pickStats(baseEnemy("bat")), palette: "blood", visual: "bat" },
    eyeball: { ...pickStats(baseEnemy("eyeball")), palette: "eyeball", visual: "eyeball" },
    ghost: { ...pickStats(baseEnemy("ghost")), palette: "ice", visual: "ghost" },
    skull: { ...pickStats(baseEnemy("skull")), palette: "fire", visual: "skull" },
    boss: { ...pickStats(baseEnemy("boss")), name: baseEnemy("boss").name, palette: "boss", visual: "eyeball" },
  },
  waves: D(BASE_WAVES),
  shrines: {
    mana: { enabled: true, amount: 50, time: 0.55 },
    heal: { enabled: true, amount: 30, time: 0.7 },
  },
  events: {
    hit: { visual: "hit-spark", palette: "fire", light: 1 },
    crit: { visual: "crit-hit", palette: "fire", light: 1.15 },
    death: { visual: "poof", palette: "arcane", light: 0.9 },
    levelUp: { visual: "level-up", palette: "holy", light: 1.1 },
    dashOut: { visual: "blink-out", palette: "arcane", light: 1 },
    dashIn: { visual: "blink-in", palette: "arcane", light: 1 },
    spawn: { visual: "poof", palette: "shadow", light: 0.8 },
    playerHit: { visual: "hit-spark", palette: "blood", light: 1 },
    pickup: { visual: "collect-burst", palette: "fire", light: 1 },
    heal: { visual: "collect-burst", palette: "heal", light: 1 },
    deathSpark: { visual: "energy-disc", palette: "arcane", light: 0.7 },
    shrine: { visual: "collect-burst", palette: "water", light: 1 },
    bossDeath: { visual: "nuke", palette: "fire", light: 1.5 },
    bossBurst: { visual: "big-explosion", palette: "fire", light: 1.3 },
    enemyOrb: { visual: "energy-disc", palette: "poison", light: 0.9 },
    portal: { visual: "portal", palette: "arcane", light: 1 },
    bossStrike: { visual: "lightning-strike", palette: "volt", light: 1.2 },
  },
  upgrades: { disabled: [], cards: defaultCards() },
  audio: { volume: 0.34 },
};

function pickStats(def) {
  return { hp: def.hp, speed: def.speed, damage: def.damage, radius: def.radius, name: def.name };
}

// ------------------------------------------------------------------ helpers
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
function merge(base, input) {
  if (!isObj(base)) return input === undefined ? base : input;
  if (!isObj(input)) return D(base);
  const out = {};
  for (const k of new Set([...Object.keys(base), ...Object.keys(input)])) {
    out[k] = k in input ? (isObj(base[k]) ? merge(base[k], input[k]) : input[k]) : D(base[k]);
  }
  return out;
}
const num = (v, def, min, max) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
};
const int = (v, def, min, max) => Math.round(num(v, def, min, max));
const str = (v, def, max = 80) => String(v ?? def).slice(0, max);
const color = (v, def) => (/^#[0-9a-f]{6}$/i.test(String(v)) ? String(v).toLowerCase() : def);
const oneOf = (v, table, def) => (v in table ? v : def);
const visual = (v, def = "hit-spark") => (v in VISUALS ? v : def);
const palette = (v, def = "fire") => (v in PALETTES ? v : def);

const TYPES = ["slime", "bat", "eyeball", "ghost", "skull"];
const SPELL_IDS = ["fire", "frost", "chain", "meteor"];
const EVENT_KEYS = Object.keys(DEFAULT_STYLE.events);

function normPalette(pal) {
  const out = { ...D(FROST_PALETTE) };
  for (const k of Object.keys(HERO_SOURCES)) out[k] = color(pal?.[k], FROST_PALETTE[k]);
  return out;
}

function normWaves(input) {
  let waves = Array.isArray(input) ? input : [];
  waves = waves.slice(0, 12).map((w, i) => {
    const src = BASE_WAVES[Math.min(i, BASE_WAVES.length - 1)];
    const boss = !!w?.boss;
    const entries = [];
    if (!boss) {
      for (const type of TYPES) {
        const count = int(w?.entriesMap?.[type], 0, 0, 40);
        if (count > 0) entries.push([type, count]);
      }
      if (!entries.length && Array.isArray(w?.entries)) {
        for (const e of w.entries) {
          if (Array.isArray(e) && TYPES.includes(e[0]) && int(e[1], 0, 0, 40) > 0) {
            entries.push([e[0], int(e[1], 0, 0, 40)]);
          }
        }
      }
      if (!entries.length) {
        for (const [type, count] of src.entries) entries.push([type, count]);
      }
    }
    return {
      name: str(w?.name ?? src.name, src.name, 28).toUpperCase(),
      sub: str(w?.sub ?? src.sub, src.sub, 60).toLowerCase(),
      entries,
      every: boss ? 0 : num(w?.every, src.every, 0.12, 5),
      maxAlive: boss ? 0 : int(w?.maxAlive, src.maxAlive, 1, 30),
      boss,
    };
  });
  if (!waves.length) waves = D(BASE_WAVES.slice(0, 1));
  const lastIndex = waves.length - 1;
  const hadBoss = !!waves[lastIndex].boss;
  for (let i = 0; i < waves.length; i++) waves[i].boss = false;
  if (hadBoss) {
    const last = waves[lastIndex];
    last.boss = true;
    last.entries = [];
    last.every = 0;
    last.maxAlive = 0;
  } else {
    waves.push(D(BASE_WAVES[BASE_WAVES.length - 1]));
  }
  // A middle boss flag from an imported JSON becomes a normal wave again.
  for (let i = 0; i < waves.length - 1; i++) {
    if (!waves[i].entries.length) waves[i] = D(BASE_WAVES[Math.min(i, BASE_WAVES.length - 2)]);
  }
  return waves;
}

export function normalizeStyle(input) {
  const merged = merge(DEFAULT_STYLE, input ?? {});
  merged.version = STYLE_VERSION;
  merged.meta = {
    name: str(merged.meta?.name, "Emberfall", 24) || "Emberfall",
    author: str(merged.meta?.author, "", 28),
  };
  const p = merged.player;
  p.name = str(p.name, "The Emberbound", 24) || "The Emberbound";
  p.hp = int(p.hp, 100, 20, 9999);
  p.mana = int(p.mana, 100, 0, 9999);
  p.regen = num(p.regen, 8, 0, 200);
  p.speed = num(p.speed, 136, 40, 400);
  p.damage = num(p.damage, 1, 0.1, 20);
  p.crit = num(p.crit, 0.12, 0, 1);
  p.dashCd = num(p.dashCd, 0.9, 0.1, 8);
  p.palette = normPalette(p.palette);

  const b = merged.bolt;
  b.name = str(b.name, "ARCANE BOLT", 18).toUpperCase();
  b.damage = num(b.damage, 9, 0, 500);
  b.speed = num(b.speed, 440, 40, 1600);
  b.cooldown = num(b.cooldown, 0.2, 0.03, 4);
  b.radius = num(b.radius, 9, 1, 80);
  b.light = num(b.light, 1, 0, 3);
  b.visual = visual(b.visual, "energy-disc");
  b.palette = palette(b.palette, "arcane");
  b.color = color(b.color, "#c8b6ff");

  for (const id of SPELL_IDS) {
    const s = merged.spells[id];
    const d = DEFAULT_STYLE.spells[id];
    s.name = str(s.name, d.name, 18).toUpperCase();
    s.desc = str(s.desc, d.desc, 120);
    s.mana = num(s.mana, d.mana, 0, 200);
    s.cd = num(s.cd, d.cd, 0.1, 60);
    s.damage = num(s.damage, d.damage, 0, 2000);
    s.light = num(s.light, d.light, 0, 3);
    s.color = color(s.color, d.color);
    s.visual = visual(s.visual, d.visual);
    s.impact = visual(s.impact, d.impact);
    s.palette = palette(s.palette, d.palette);
    s.impactPalette = palette(s.impactPalette, d.impactPalette);
    if (id === "fire") {
      s.burn = num(s.burn, 10, 0, 100);
      s.speed = num(s.speed, 330, 40, 1200);
      s.radius = num(s.radius, 44, 8, 220);
    }
    if (id === "frost") {
      s.radius = num(s.radius, 108, 20, 260);
      s.freeze = num(s.freeze, 1.8, 0, 10);
    }
    if (id === "chain") {
      s.jumps = int(s.jumps, 2, 1, 8);
    }
    if (id === "meteor") {
      s.radius = num(s.radius, 96, 20, 260);
      s.burn = num(s.burn, 14, 0, 100);
      s.delay = num(s.delay, 0.62, 0, 3);
      s.cast = visual(s.cast, "magic-circle");
    }
  }

  for (const type of ["slime", "bat", "eyeball", "ghost", "skull", "boss"]) {
    const e = merged.enemies[type];
    const d = DEFAULT_STYLE.enemies[type];
    e.name = str(e.name ?? d.name, d.name, 24);
    e.hp = int(e.hp, d.hp, 1, type === "boss" ? 50000 : 5000);
    e.speed = num(e.speed, d.speed, 0, 400);
    e.damage = num(e.damage, d.damage, 0, 500);
    e.radius = num(e.radius, d.radius, 4, 120);
    e.palette = palette(e.palette, d.palette);
    e.visual = type === "boss" ? "eyeball" : (e.visual in ENEMY_VISUALS ? e.visual : d.visual);
  }
  merged.waves = normWaves(merged.waves);

  for (const id of ["mana", "heal"]) {
    const s = merged.shrines[id];
    const d = DEFAULT_STYLE.shrines[id];
    s.enabled = s.enabled !== false;
    s.amount = num(s.amount, d.amount, 0, 500);
    s.time = num(s.time, d.time, 0.1, 5);
  }

  for (const key of EVENT_KEYS) {
    const e = merged.events[key];
    const d = DEFAULT_STYLE.events[key];
    e.visual = visual(e.visual, d.visual);
    e.palette = palette(e.palette, d.palette);
    e.light = num(e.light, d.light, 0, 3);
  }

  merged.upgrades = merged.upgrades ?? {};
  const inCards = isObj(merged.upgrades.cards) ? merged.upgrades.cards : {};
  const cards = {};
  for (const u of UPGRADES) {
    const src = isObj(inCards[u.id]) ? inCards[u.id] : {};
    const card = { max: int(src.max, u.max, 1, 20) };
    for (const f of u.fields) card[f.key] = num(src[f.key], u.params[f.key], f.min, f.max);
    cards[u.id] = card;
  }
  merged.upgrades.cards = cards;
  const validUpgrades = new Set(UPGRADES.map((u) => u.id));
  merged.upgrades.disabled = Array.isArray(merged.upgrades.disabled)
    ? [...new Set(merged.upgrades.disabled.filter((id) => validUpgrades.has(id)))]
    : [];
  if (UPGRADES.length && merged.upgrades.disabled.length >= UPGRADES.length) {
    merged.upgrades.disabled = merged.upgrades.disabled.slice(0, UPGRADES.length - 1);
  }
  merged.audio.volume = num(merged.audio?.volume, 0.34, 0, 1);
  return merged;
}

// ------------------------------------------------------------------ persistence
export function styleFromHash() {
  try {
    const m = location.hash.match(/[#&]style=([^&]+)/);
    if (!m) return null;
    return JSON.parse(decodeURIComponent(m[1]));
  } catch {
    return null;
  }
}
export function loadStyle() {
  const fromHash = styleFromHash();
  if (fromHash) return normalizeStyle(fromHash);
  try {
    const raw = localStorage.getItem(STYLE_KEY);
    if (raw) return normalizeStyle(JSON.parse(raw));
  } catch {
    /* storage may be unavailable (private mode, file://) */
  }
  return normalizeStyle(DEFAULT_STYLE);
}
export function saveStyle(style) {
  const normalized = normalizeStyle(style);
  try {
    localStorage.setItem(STYLE_KEY, JSON.stringify(normalized));
  } catch {
    /* ignore */
  }
  return normalized;
}
export function clearStyle() {
  try {
    localStorage.removeItem(STYLE_KEY);
  } catch {
    /* ignore */
  }
  return normalizeStyle(DEFAULT_STYLE);
}
export function exportStyleText(style) {
  return JSON.stringify(normalizeStyle(style), null, 2);
}

// Source rig colors are unsigned in posed().color; keys must be unsigned too.
export function buildHeroTint(playerPalette) {
  const pal = normPalette(playerPalette);
  const out = new Map();
  for (const [slot, source] of Object.entries(HERO_SOURCES)) {
    out.set(hex(source) >>> 0, hex(pal[slot] ?? FROST_PALETTE[slot]) >>> 0);
  }
  return out;
}
