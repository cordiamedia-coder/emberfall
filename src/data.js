// Content: every visual here is a pixelfx effect module (MIT, github.com/patch-gg/pixelfx).
import { PAL } from "../vendor/pixelfx/core/index.js";
import { PALETTES, VISUALS, ENEMY_VISUALS } from "./fx-registry.js";

import * as slime from "../vendor/pixelfx/fx/critters/slime.js";
import * as bat from "../vendor/pixelfx/fx/critters/bat.js";
import * as eyeball from "../vendor/pixelfx/fx/critters/eyeball.js";
import * as ghost from "../vendor/pixelfx/fx/critters/ghost.js";
import * as skull from "../vendor/pixelfx/fx/critters/flying-skull.js";
import * as runeCircle from "../vendor/pixelfx/fx/arcane/rune-circle.js";
import * as brazier from "../vendor/pixelfx/fx/fire/brazier.js";

import * as fireball from "../vendor/pixelfx/fx/fire/fireball.js";
import * as meteor from "../vendor/pixelfx/fx/fire/meteor.js";
import * as smallExplosion from "../vendor/pixelfx/fx/explosions/small-explosion.js";
import * as bigExplosion from "../vendor/pixelfx/fx/explosions/big-explosion.js";
import * as nuke from "../vendor/pixelfx/fx/explosions/nuke.js";
import * as frostNova from "../vendor/pixelfx/fx/ice/frost-nova.js";
import * as lightningStrike from "../vendor/pixelfx/fx/lightning/lightning-strike.js";
import * as magicCircle from "../vendor/pixelfx/fx/arcane/magic-circle-cast.js";
import * as portal from "../vendor/pixelfx/fx/arcane/portal.js";
import * as eclipse from "../vendor/pixelfx/fx/shadow/eclipse.js";
import * as energyDisc from "../vendor/pixelfx/fx/projectiles/energy-disc.js";
import * as hitSpark from "../vendor/pixelfx/fx/impacts/hit-spark.js";
import * as critHit from "../vendor/pixelfx/fx/impacts/crit-hit.js";
import * as poof from "../vendor/pixelfx/fx/spawn/poof.js";
import * as heartPickup from "../vendor/pixelfx/fx/pickups/heart-pickup.js";
import * as xpOrb from "../vendor/pixelfx/fx/pickups/xp-orb.js";
import * as collectBurst from "../vendor/pixelfx/fx/pickups/collect-burst.js";
import * as levelUp from "../vendor/pixelfx/fx/ui/level-up.js";
import * as blinkOut from "../vendor/pixelfx/fx/arcane/blink-out.js";
import * as blinkIn from "../vendor/pixelfx/fx/arcane/blink-in.js";

export const FX = {
  slime, bat, eyeball, ghost, skull, runeCircle, brazier,
  fireball, meteor, smallExplosion, bigExplosion, nuke, frostNova, lightningStrike,
  magicCircle, portal, eclipse, energyDisc, hitSpark, critHit,
  poof, heartPickup, xpOrb, collectBurst, levelUp, blinkOut, blinkIn,
};

// enemy color variants
const SLIME_GREEN = ["#061412", "#0b2f2b", "#12594a", "#1f8f4f", "#47c752", "#a6f06a", "#f0ffd2"];
const SLIME_POISON = PAL.poison;
const SLIME_ICE = PAL.ice;

export const ENEMY_TYPES = {
  slime: {
    name: "Slime", mod: slime, hp: 26, speed: 58, radius: 14, damage: 8, score: 12, fly: false,
    options: { palette: SLIME_GREEN, hop: 24, seed: 1 }, offset: 0,
    variants: [SLIME_GREEN, SLIME_GREEN, SLIME_POISON, SLIME_ICE],
  },
  bat: {
    name: "Bat", mod: bat, hp: 16, speed: 94, radius: 12, damage: 6, score: 14, fly: true,
    options: { seed: 2 }, offset: 0,
  },
  eyeball: {
    name: "Watcher", mod: eyeball, hp: 42, speed: 40, radius: 15, damage: 8, score: 22, fly: true,
    options: { hover: 46, seed: 3 }, offset: 46, shooter: true,
  },
  ghost: {
    name: "Ghost", mod: ghost, hp: 34, speed: 58, radius: 14, damage: 9, score: 18, fly: true,
    options: { hover: 38, seed: 4 }, offset: 38,
  },
  skull: {
    name: "Skull", mod: skull, hp: 52, speed: 72, radius: 15, damage: 13, score: 28, fly: true,
    options: { hover: 44, seed: 5 }, offset: 44, charger: true,
  },
  boss: {
    name: "The Hollow Eye", mod: eyeball, hp: 980, speed: 20, radius: 42, damage: 18, score: 1000, fly: true,
    options: {
      hover: 60, seed: 9,
      palette: ["#1a0a12", "#4a1424", "#8a2a3c", "#c04a54", "#f08a84", "#ffe0d6"],
      flesh: PAL.blood, iris: PAL.arcane,
    },
    offset: 60, boss: true, scale: 2.25,
  },
};

// Wave plan. Each entry is [type, count]. The queue is shuffled when the wave starts.
export const WAVES = [
  {
    name: "ASHES STIR", sub: "something moves in the dark",
    entries: [["slime", 8]], every: 0.55, maxAlive: 8,
  },
  {
    name: "NIGHT WINGS", sub: "the air starts to bite",
    entries: [["slime", 7], ["bat", 6]], every: 0.52, maxAlive: 9,
  },
  {
    name: "THE WATCHERS", sub: "do not meet its gaze",
    entries: [["bat", 5], ["eyeball", 3], ["slime", 6]], every: 0.5, maxAlive: 10,
  },
  {
    name: "HOLLOW CHOIR", sub: "they remember your name",
    entries: [["ghost", 5], ["eyeball", 4], ["bat", 5]], every: 0.5, maxAlive: 10,
  },
  {
    name: "BONE STORM", sub: "the arena grows teeth",
    entries: [["skull", 4], ["ghost", 4], ["bat", 6], ["slime", 5]], every: 0.46, maxAlive: 11,
  },
  {
    name: "THE HOLLOW EYE", sub: "it has been waiting",
    entries: [], every: 0, maxAlive: 0, boss: true,
  },
];

export const SPELLS = [
  {
    id: "fire", key: "1", name: "FIREBALL", mana: 18, cd: 2.6, color: "#ff8a2a", icon: "fire",
    desc: "A cinder that bursts. Burns for 3s.",
  },
  {
    id: "frost", key: "2", name: "FROST NOVA", mana: 28, cd: 6.0, color: "#7ee8fa", icon: "frost",
    desc: "A ring of ice. Freezes everything close.",
  },
  {
    id: "chain", key: "3", name: "CHAIN LIGHTNING", mana: 24, cd: 4.5, color: "#c8b6ff", icon: "bolt",
    desc: "Leaps between nearby enemies.",
  },
  {
    id: "meteor", key: "4", name: "METEOR", mana: 55, cd: 17.0, color: "#ffd166", icon: "meteor",
    desc: "Call a rock down where you aim.",
  },
];

// The upgrade deck. Each card declares its editable fields (Studio), default values, stack limit
// and a text/apply pair that read those values. The game overwrites `desc`/`flavor` at boot.
export const UPGRADES = [
  {
    id: "hp", name: "EMBER HEART", max: 5, params: { amount: 25 },
    fields: [{ key: "amount", label: "Vida máxima", min: 1, max: 500, step: 1 }],
    text(v) { return { desc: `+${v.amount} MAX HP`, flavor: "AND FULLY HEAL" }; },
    apply(p, v) { p.maxHp += v.amount; p.hp = p.maxHp; },
  },
  {
    id: "mana", name: "DEEP WELL", max: 5, params: { amount: 30, regen: 2 },
    fields: [
      { key: "amount", label: "Maná máximo", min: 1, max: 500, step: 1 },
      { key: "regen", label: "Regeneración MP/s", min: 0, max: 50, step: 0.1 },
    ],
    text(v) { return { desc: `+${v.amount} MAX MANA`, flavor: `+${v.regen} MANA REGEN` }; },
    apply(p, v) { p.maxMana += v.amount; p.regen += v.regen; p.mana = p.maxMana; },
  },
  {
    id: "dmg", name: "SHARPENED HEX", max: 5, params: { percent: 20 },
    fields: [{ key: "percent", label: "Daño (%)", min: 1, max: 100, step: 1 }],
    text(v) { return { desc: `+${v.percent}% DAMAGE`, flavor: "ALL SPELLS AND BOLTS" }; },
    apply(p, v) { p.damage *= 1 + v.percent / 100; },
  },
  {
    id: "cd", name: "QUICKENED BLOOD", max: 5, params: { percent: 12 },
    fields: [{ key: "percent", label: "Cooldowns (%)", min: 1, max: 50, step: 1 }],
    text(v) { return { desc: `-${v.percent}% COOLDOWNS`, flavor: "SPELLS RECOVER FASTER" }; },
    apply(p, v) { p.cdMul *= 1 - v.percent / 100; },
  },
  {
    id: "speed", name: "WIND STEP", max: 4, params: { percent: 14 },
    fields: [{ key: "percent", label: "Velocidad (%)", min: 1, max: 100, step: 1 }],
    text(v) { return { desc: `+${v.percent}% MOVE SPEED`, flavor: "LIGHT ON YOUR FEET" }; },
    apply(p, v) { p.speed *= 1 + v.percent / 100; },
  },
  {
    id: "bolt", name: "TWIN BOLTS", max: 2, params: { count: 1 },
    fields: [{ key: "count", label: "Proyectiles extra", min: 1, max: 5, step: 1 }],
    text(v) { return { desc: `+${v.count} ARCANE BOLT${v.count > 1 ? "S" : ""}`, flavor: "PER CAST" }; },
    apply(p, v) { p.bolts += v.count; },
  },
  {
    id: "vamp", name: "SANGUINE SIGIL", max: 3, params: { amount: 2 },
    fields: [{ key: "amount", label: "Vida por muerte", min: 1, max: 50, step: 1 }],
    text(v) { return { desc: `HEAL ${v.amount} HP PER KILL`, flavor: "THE ARENA FEEDS YOU" }; },
    apply(p, v) { p.vamp += v.amount; },
  },
  {
    id: "burn", name: "PYROMANCY", max: 3, params: { percent: 80 },
    fields: [{ key: "percent", label: "Quemadura (%)", min: 1, max: 500, step: 1 }],
    text(v) { return { desc: "FIREBALLS BURN HARDER", flavor: `+${v.percent}% BURN DAMAGE` }; },
    apply(p, v) { p.burn *= 1 + v.percent / 100; },
  },
  {
    id: "frost", name: "DEEP FREEZE", max: 3, params: { radius: 30, freeze: 1 },
    fields: [
      { key: "radius", label: "Tamaño de la nova (%)", min: 1, max: 200, step: 1 },
      { key: "freeze", label: "Congelación extra (s)", min: 0, max: 10, step: 0.1 },
    ],
    text(v) { return { desc: `FROST NOVA +${v.radius}% SIZE`, flavor: `+${v.freeze}S FREEZE` }; },
    apply(p, v) { p.frostR *= 1 + v.radius / 100; p.frostDur += v.freeze; },
  },
  {
    id: "chain", name: "CONDUIT", max: 3, params: { jumps: 1, percent: 15 },
    fields: [
      { key: "jumps", label: "Saltos extra", min: 1, max: 5, step: 1 },
      { key: "percent", label: "Daño (%)", min: 1, max: 100, step: 1 },
    ],
    text(v) { return { desc: `CHAIN LIGHTNING +${v.jumps} JUMP${v.jumps > 1 ? "S" : ""}`, flavor: `AND +${v.percent}% DAMAGE` }; },
    apply(p, v) { p.chainJumps += v.jumps; p.damage *= 1 + v.percent / 100; },
  },
  {
    id: "dash", name: "PHANTOM STEP", max: 2, params: { percent: 30 },
    fields: [{ key: "percent", label: "Cooldown del dash (%)", min: 1, max: 90, step: 1 }],
    text(v) { return { desc: `DASH COOLDOWN -${v.percent}%`, flavor: "LEAVE THE HIT BEHIND" }; },
    apply(p, v) { p.dashCd *= 1 - v.percent / 100; },
  },
  {
    id: "crit", name: "FATAL FOCUS", max: 4, params: { percent: 10 },
    fields: [{ key: "percent", label: "Crítico extra (%)", min: 1, max: 100, step: 1 }],
    text(v) { return { desc: `+${v.percent}% CRIT CHANCE`, flavor: "CRITS DEAL DOUBLE" }; },
    apply(p, v) { p.crit += v.percent / 100; },
  },
];

// ------------------------------------------------------------------ style overlay
// Mutates the base content in place so the rest of the game keeps using the same bindings.
export function applyStyleToContent(style) {
  const pal = (name, fallback = "arcane") => PALETTES[name] ?? PALETTES[fallback] ?? PALETTES.fire;

  for (const s of SPELLS) {
    const c = style.spells[s.id];
    if (!c) continue;
    s.name = c.name;
    s.desc = c.desc;
    s.mana = c.mana;
    s.cd = c.cd;
    s.color = c.color;
    s.damage = c.damage;
    s.light = c.light;
    s.visual = c.visual;
    s.impact = c.impact;
    s.visualId = c.visual;
    s.impactId = c.impact;
    s.paletteName = c.palette;
    s.impactPaletteName = c.impactPalette;
    s.visualMod = VISUALS[c.visual]?.mod ?? VISUALS["hit-spark"].mod;
    s.impactMod = VISUALS[c.impact]?.mod ?? VISUALS["hit-spark"].mod;
    s.palette = pal(c.palette);
    s.impactPalette = pal(c.impactPalette);
    if (s.id === "fire") { s.burn = c.burn; s.speed = c.speed; s.radius = c.radius; }
    if (s.id === "frost") { s.radius = c.radius; s.freeze = c.freeze; }
    if (s.id === "chain") { s.jumps = c.jumps; }
    if (s.id === "meteor") {
      s.radius = c.radius; s.burn = c.burn; s.delay = c.delay;
      s.cast = c.cast;
      s.castId = c.cast;
      s.castMod = VISUALS[c.cast]?.mod ?? VISUALS["magic-circle"].mod;
    }
  }

  for (const [type, def] of Object.entries(ENEMY_TYPES)) {
    const c = style.enemies[type];
    if (!c) continue;
    def.name = c.name;
    def.hp = c.hp;
    def.speed = c.speed;
    def.damage = c.damage;
    def.radius = c.radius;
    const ramp = pal(c.palette);
    def.options = { ...def.options, palette: ramp };
    if (type === "slime") def.variants = [ramp];
    if (type === "boss") def.mod = ENEMY_VISUALS.eyeball.mod;
    else if (ENEMY_VISUALS[c.visual]) def.mod = ENEMY_VISUALS[c.visual].mod;
  }

  WAVES.splice(0, WAVES.length, ...style.waves.map((w) => ({
    ...w,
    entries: w.entries.map(([type, count]) => [type, count]),
  })));

  const off = new Set(style.upgrades?.disabled ?? []);
  const cards = style.upgrades?.cards ?? {};
  const kept = UPGRADES.filter((u) => !off.has(u.id));
  for (const u of kept) {
    const card = cards[u.id];
    const params = { ...u.params };
    if (card) {
      u.max = card.max;
      for (const f of u.fields) params[f.key] = card[f.key];
    }
    u.params = params;
    const t = u.text(params);
    u.desc = t.desc;
    u.flavor = t.flavor;
  }
  UPGRADES.splice(0, UPGRADES.length, ...kept);
}
