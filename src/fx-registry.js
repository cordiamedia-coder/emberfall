// Curated pixelfx modules the Style Studio can assign to powers, events and previews.
// Vendored modules stay untouched; adding a module here makes it selectable in the studio.
import { PAL } from "../vendor/pixelfx/core/index.js";

import * as fireball from "../vendor/pixelfx/fx/fire/fireball.js";
import * as meteor from "../vendor/pixelfx/fx/fire/meteor.js";
import * as fireRing from "../vendor/pixelfx/fx/fire/fire-ring.js";
import * as iceLance from "../vendor/pixelfx/fx/ice/ice-lance.js";
import * as frostNova from "../vendor/pixelfx/fx/ice/frost-nova.js";
import * as energyDisc from "../vendor/pixelfx/fx/projectiles/energy-disc.js";
import * as magicMissile from "../vendor/pixelfx/fx/projectiles/magic-missile.js";
import * as laserBolt from "../vendor/pixelfx/fx/projectiles/laser-bolt.js";
import * as bulletTracer from "../vendor/pixelfx/fx/projectiles/bullet-tracer.js";
import * as cannonball from "../vendor/pixelfx/fx/projectiles/cannonball.js";
import * as arcaneOrb from "../vendor/pixelfx/fx/arcane/arcane-orb.js";
import * as arcaneMissiles from "../vendor/pixelfx/fx/arcane/arcane-missiles.js";
import * as magicCircle from "../vendor/pixelfx/fx/arcane/magic-circle-cast.js";
import * as portal from "../vendor/pixelfx/fx/arcane/portal.js";
import * as runeCircle from "../vendor/pixelfx/fx/arcane/rune-circle.js";
import * as eclipse from "../vendor/pixelfx/fx/shadow/eclipse.js";
import * as darkExplosion from "../vendor/pixelfx/fx/shadow/dark-explosion.js";
import * as smallExplosion from "../vendor/pixelfx/fx/explosions/small-explosion.js";
import * as bigExplosion from "../vendor/pixelfx/fx/explosions/big-explosion.js";
import * as plasmaExplosion from "../vendor/pixelfx/fx/explosions/plasma-explosion.js";
import * as implosion from "../vendor/pixelfx/fx/explosions/implosion.js";
import * as smokeBomb from "../vendor/pixelfx/fx/explosions/smoke-bomb.js";
import * as nuke from "../vendor/pixelfx/fx/explosions/nuke.js";
import * as lightningStrike from "../vendor/pixelfx/fx/lightning/lightning-strike.js";
import * as chainLightning from "../vendor/pixelfx/fx/lightning/chain-lightning.js";
import * as holyPillar from "../vendor/pixelfx/fx/holy/holy-pillar.js";
import * as sunburst from "../vendor/pixelfx/fx/holy/sunburst.js";
import * as blessing from "../vendor/pixelfx/fx/holy/blessing.js";
import * as heal from "../vendor/pixelfx/fx/holy/heal.js";
import * as hitSpark from "../vendor/pixelfx/fx/impacts/hit-spark.js";
import * as critHit from "../vendor/pixelfx/fx/impacts/crit-hit.js";
import * as poof from "../vendor/pixelfx/fx/spawn/poof.js";
import * as disintegrate from "../vendor/pixelfx/fx/spawn/disintegrate.js";
import * as dissolveBurn from "../vendor/pixelfx/fx/spawn/dissolve-burn.js";
import * as shatterDeath from "../vendor/pixelfx/fx/spawn/shatter-death.js";
import * as soulRise from "../vendor/pixelfx/fx/spawn/soul-rise.js";
import * as levelUp from "../vendor/pixelfx/fx/ui/level-up.js";
import * as collectBurst from "../vendor/pixelfx/fx/pickups/collect-burst.js";
import * as blinkOut from "../vendor/pixelfx/fx/arcane/blink-out.js";
import * as blinkIn from "../vendor/pixelfx/fx/arcane/blink-in.js";

import * as slime from "../vendor/pixelfx/fx/critters/slime.js";
import * as bat from "../vendor/pixelfx/fx/critters/bat.js";
import * as eyeball from "../vendor/pixelfx/fx/critters/eyeball.js";
import * as ghost from "../vendor/pixelfx/fx/critters/ghost.js";
import * as skull from "../vendor/pixelfx/fx/critters/flying-skull.js";
import * as wisp from "../vendor/pixelfx/fx/critters/wisp.js";

// A few named ramps beyond pixelfx's PAL, tuned for the arena.
const EXTRA_PALETTES = {
  slime: ["#061412", "#0b2f2b", "#12594a", "#1f8f4f", "#47c752", "#a6f06a", "#f0ffd2"],
  eyeball: ["#2a1420", "#6a3040", "#b07078", "#dcbcb4", "#f4e9de", "#ffffff"],
  boss: ["#1a0a12", "#4a1424", "#8a2a3c", "#c04a54", "#f08a84", "#ffe0d6"],
};
export const PALETTES = { ...PAL, ...EXTRA_PALETTES };
export const PALETTE_NAMES = Object.keys(PALETTES).sort();

/** Modules selectable for a spell, event or projectile. `tags` power the studio filters. */
export const VISUALS = {
  fireball: { label: "Fireball", mod: fireball, tags: ["projectile", "fire"] },
  meteor: { label: "Meteor", mod: meteor, tags: ["projectile", "impact", "fire"] },
  "fire-ring": { label: "Fire ring", mod: fireRing, tags: ["impact", "fire"] },
  "ice-lance": { label: "Ice lance", mod: iceLance, tags: ["projectile", "ice"] },
  "frost-nova": { label: "Frost nova", mod: frostNova, tags: ["impact", "ice"] },
  "energy-disc": { label: "Energy disc", mod: energyDisc, tags: ["projectile", "arcade"] },
  "magic-missile": { label: "Magic missile", mod: magicMissile, tags: ["projectile", "arcane"] },
  "laser-bolt": { label: "Laser bolt", mod: laserBolt, tags: ["projectile", "sci-fi"] },
  "bullet-tracer": { label: "Bullet tracer", mod: bulletTracer, tags: ["projectile", "sci-fi"] },
  cannonball: { label: "Cannonball", mod: cannonball, tags: ["projectile", "impact"] },
  "arcane-orb": { label: "Arcane orb", mod: arcaneOrb, tags: ["projectile", "arcane"] },
  "arcane-missiles": { label: "Arcane missiles", mod: arcaneMissiles, tags: ["projectile", "arcane"] },
  "magic-circle": { label: "Magic circle", mod: magicCircle, tags: ["cast", "arcane"] },
  portal: { label: "Portal", mod: portal, tags: ["cast", "arcane"] },
  "rune-circle": { label: "Rune circle", mod: runeCircle, tags: ["cast", "arcane"] },
  eclipse: { label: "Eclipse", mod: eclipse, tags: ["cast", "shadow"] },
  "dark-explosion": { label: "Dark explosion", mod: darkExplosion, tags: ["impact", "shadow"] },
  "small-explosion": { label: "Small explosion", mod: smallExplosion, tags: ["impact", "fire"] },
  "big-explosion": { label: "Big explosion", mod: bigExplosion, tags: ["impact", "fire"] },
  "plasma-explosion": { label: "Plasma explosion", mod: plasmaExplosion, tags: ["impact", "sci-fi"] },
  implosion: { label: "Implosion", mod: implosion, tags: ["impact", "arcane"] },
  "smoke-bomb": { label: "Smoke bomb", mod: smokeBomb, tags: ["impact", "smoke"] },
  nuke: { label: "Nuke", mod: nuke, tags: ["impact", "big"] },
  "lightning-strike": { label: "Lightning strike", mod: lightningStrike, tags: ["impact", "lightning"] },
  "chain-lightning": { label: "Chain lightning", mod: chainLightning, tags: ["impact", "lightning"] },
  "holy-pillar": { label: "Holy pillar", mod: holyPillar, tags: ["impact", "holy"] },
  sunburst: { label: "Sunburst", mod: sunburst, tags: ["impact", "holy"] },
  blessing: { label: "Blessing", mod: blessing, tags: ["cast", "holy"] },
  heal: { label: "Heal", mod: heal, tags: ["cast", "holy"] },
  "hit-spark": { label: "Hit spark", mod: hitSpark, tags: ["impact", "hit"] },
  "crit-hit": { label: "Critical hit", mod: critHit, tags: ["impact", "hit"] },
  poof: { label: "Poof", mod: poof, tags: ["spawn", "death"] },
  disintegrate: { label: "Disintegrate", mod: disintegrate, tags: ["death"] },
  "dissolve-burn": { label: "Dissolve burn", mod: dissolveBurn, tags: ["death"] },
  "shatter-death": { label: "Shatter", mod: shatterDeath, tags: ["death"] },
  "soul-rise": { label: "Soul rise", mod: soulRise, tags: ["death"] },
  "level-up": { label: "Level up", mod: levelUp, tags: ["ui", "levelup"] },
  "collect-burst": { label: "Collect burst", mod: collectBurst, tags: ["pickup"] },
  "blink-out": { label: "Blink out", mod: blinkOut, tags: ["dash"] },
  "blink-in": { label: "Blink in", mod: blinkIn, tags: ["dash"] },
};

/** Enemy art, used by the studio preview. Gameplay uses the same critter modules. */
export const ENEMY_VISUALS = {
  slime: { label: "Slime", mod: slime },
  bat: { label: "Bat", mod: bat },
  eyeball: { label: "Eyeball", mod: eyeball },
  ghost: { label: "Ghost", mod: ghost },
  skull: { label: "Skull", mod: skull },
  wisp: { label: "Wisp", mod: wisp },
};

export function getVisual(id) {
  return VISUALS[id] ?? VISUALS["hit-spark"];
}
export function getPalette(name) {
  return PALETTES[name] ?? PALETTES.fire;
}
export function visualsWithTag(tag) {
  return Object.entries(VISUALS)
    .filter(([, v]) => !tag || v.tags.includes(tag))
    .map(([id, v]) => ({ id, ...v }));
}
/** Group options for a <select>, by first matching tag. */
export function visualOptions(select = null) {
  const groups = [
    ["projectile", "Proyectiles"],
    ["impact", "Impactos"],
    ["cast", "Casteos"],
    ["death", "Muerte"],
    ["spawn", "Aparición"],
    ["pickup", "Recogida"],
    ["dash", "Dash"],
    ["ui", "UI"],
    ["levelup", "Nivel"],
  ];
  const seen = new Set();
  const out = [];
  for (const [tag, label] of groups) {
    const items = [];
    for (const [id, v] of Object.entries(VISUALS)) {
      if (!v.tags.includes(tag) || seen.has(id)) continue;
      seen.add(id);
      items.push({ id, label: v.label });
    }
    if (items.length) out.push({ label, items });
  }
  if (!select) {
    const rest = Object.entries(VISUALS)
      .filter(([id]) => !seen.has(id))
      .map(([id, v]) => ({ id, label: v.label }));
    if (rest.length) out.push({ label: "Otros", items: rest });
  }
  return out;
}
