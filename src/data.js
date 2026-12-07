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

// The upgrade deck. `max` limits stacks; every card applies to the player object.
export const UPGRADES = [
  {
    id: "hp", name: "EMBER HEART", desc: "+25 MAX HP", flavor: "AND FULLY HEAL", max: 5,
    apply(p) { p.maxHp += 25; p.hp = p.maxHp; },
  },
  {
    id: "mana", name: "DEEP WELL", desc: "+30 MAX MANA", flavor: "+2 MANA REGEN", max: 5,
    apply(p) { p.maxMana += 30; p.regen += 2; p.mana = p.maxMana; },
  },
  {
    id: "dmg", name: "SHARPENED HEX", desc: "+20% DAMAGE", flavor: "ALL SPELLS AND BOLTS", max: 5,
    apply(p) { p.damage *= 1.2; },
  },
  {
    id: "cd", name: "QUICKENED BLOOD", desc: "-12% COOLDOWNS", flavor: "SPELLS RECOVER FASTER", max: 5,
    apply(p) { p.cdMul *= 0.88; },
  },
  {
    id: "speed", name: "WIND STEP", desc: "+14% MOVE SPEED", flavor: "LIGHT ON YOUR FEET", max: 4,
    apply(p) { p.speed *= 1.14; },
  },
  {
    id: "bolt", name: "TWIN BOLTS", desc: "+1 ARCANE BOLT", flavor: "PER CAST", max: 2,
    apply(p) { p.bolts += 1; },
  },
  {
    id: "vamp", name: "SANGUINE SIGIL", desc: "HEAL 2 HP PER KILL", flavor: "THE ARENA FEEDS YOU", max: 3,
    apply(p) { p.vamp += 2; },
  },
  {
    id: "burn", name: "PYROMANCY", desc: "FIREBALLS BURN HARDER", flavor: "+80% BURN DAMAGE", max: 3,
    apply(p) { p.burn *= 1.8; },
  },
  {
    id: "frost", name: "DEEP FREEZE", desc: "FROST NOVA +30% SIZE", flavor: "+1S FREEZE", max: 3,
    apply(p) { p.frostR *= 1.3; p.frostDur += 1; },
  },
  {
    id: "chain", name: "CONDUIT", desc: "CHAIN LIGHTNING +1 JUMP", flavor: "AND +15% DAMAGE", max: 3,
    apply(p) { p.chainJumps += 1; p.damage *= 1.15; },
  },
  {
    id: "dash", name: "PHANTOM STEP", desc: "DASH COOLDOWN -30%", flavor: "LEAVE THE HIT BEHIND", max: 2,
    apply(p) { p.dashCd *= 0.7; },
  },
  {
    id: "crit", name: "FATAL FOCUS", desc: "+10% CRIT CHANCE", flavor: "CRITS DEAL DOUBLE", max: 4,
    apply(p) { p.crit += 0.1; },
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
  const kept = UPGRADES.filter((u) => !off.has(u.id));
  UPGRADES.splice(0, UPGRADES.length, ...kept);
}
