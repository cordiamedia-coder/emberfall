// EMBERFALL — an arena survival game built entirely from pixelfx effects.
// Effects: github.com/patch-gg/pixelfx (MIT). Character rig, framebuffer and compositor: pixelfx core.
import {
  createFrame, clearFrame, createFx, composite, painterFor, backdrop, posed, READY,
  PAL, hex, mix, clamp, lerp, dist, TAU,
} from "../vendor/pixelfx/core/index.js";
import { FX, ENEMY_TYPES, WAVES, SPELLS, UPGRADES, applyStyleToContent } from "./data.js";
import { loadStyle, buildHeroTint } from "./style.js";
import { PALETTES, getVisual } from "./fx-registry.js";
import { Sound } from "./audio.js";

// The Style Studio writes this to localStorage; the game reads it once at boot.
const STYLE = loadStyle();
applyStyleToContent(STYLE);
const BOLT = {
  ...STYLE.bolt,
  mod: getVisual(STYLE.bolt.visual).mod,
  palette: PALETTES[STYLE.bolt.palette] ?? PALETTES.arcane,
};
const EVENT = Object.fromEntries(
  Object.entries(STYLE.events).map(([key, e]) => {
    const v = getVisual(e.visual);
    return [key, { ...e, mod: v.mod, visualLabel: v.label, palette: PALETTES[e.palette] ?? PALETTES.fire }];
  }),
);

// ------------------------------------------------------------------ constants
const H = 270, GY = 228;
let W = 480;
// Widen the arena with the display (up to 1.5x) so 21:9 fills the screen without stretching.
function desiredWidth() {
  return clamp(Math.round(H * (innerWidth / innerHeight)), 480, 720);
}
W = desiredWidth();
const INK = hex("#08070f");
const C = {
  ink: INK, deep: hex("#121020"), panel: hex("#171328"), panel2: hex("#0e0c18"),
  edge: hex("#3a3357"), edge2: hex("#5b5180"), text: hex("#f2eeff"), muted: hex("#9a90b8"),
  gold: hex("#ffd166"), ember: hex("#ff8a2a"), red: hex("#ff4a5a"), redD: hex("#8a1f2c"),
  cyan: hex("#7ee8fa"), blue: hex("#5b8cff"), purple: hex("#c8b6ff"), green: hex("#7ee88a"),
  white: hex("#ffffff"), shadow: hex("#000000"),
};
const FONT_MINI = "mini", FONT_BIG = "big";

// The two floor sigils are shrines: stand still on one once per wave.
const SHRINES = [
  { id: "mana", x: Math.round(W * 0.246), label: "MANA", hint: "STAND STILL", color: C.cyan, ...STYLE.shrines.mana },
  { id: "heal", x: Math.round(W * 0.754), label: "HEAL", hint: "STAND STILL", color: C.green, ...STYLE.shrines.heal },
].filter((s) => s.enabled);
function placeShrines() {
  for (const s of SHRINES) s.x = Math.round(W * (s.id === "mana" ? 0.246 : 0.754));
}
placeShrines();

const rand = (a = 1, b = 0) => b + Math.random() * (a - b);
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const shuffle = (arr) => {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

// ------------------------------------------------------------------ canvas
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d", { alpha: false });
canvas.width = W;
canvas.height = H;

let world = createFrame(W, H);
let img = ctx.createImageData(W, H);
const sound = new Sound(STYLE.audio.volume);

// ------------------------------------------------------------------ touch layout
const STICK = { r: 38, range: 46, dead: 0.25, knob: 14 };
const PAUSE_BTN = { x: W / 2, y: 13, r: 9 };
const TOUCH_BUTTONS = [
  { id: "jump", x: 0, y: 115, r: 20, code: "Space", label: "JUMP", color: C.cyan, fx: 0.07 },
  { id: "dash", x: 0, y: 175, r: 16, code: "ShiftLeft", label: "DASH", color: C.purple, fx: 0.07 },
  { id: "fire", x: 0, dx: 84, y: 82, r: 16, spell: true },
  { id: "frost", x: 0, dx: 32, y: 82, r: 16, spell: true },
  { id: "chain", x: 0, dx: 84, y: 134, r: 16, spell: true },
  { id: "meteor", x: 0, dx: 32, y: 134, r: 16, spell: true },
];
function placeTouchControls() {
  for (const b of TOUCH_BUTTONS) b.x = b.fx === undefined ? W - b.dx : Math.round(W * b.fx);
  PAUSE_BTN.x = Math.round(W / 2);
}
placeTouchControls();
const makeStick = () => ({ id: null, active: false, ox: 0, oy: 0, dx: 0, dy: 0 });
const TOUCH = {
  enabled: !!(window.matchMedia && matchMedia("(pointer: coarse)").matches),
  move: makeStick(),
  aim: makeStick(),
  glow: {},
};

let viewScale = 3;
let surfaceReady = false;
const stage = document.getElementById("stage");
function stageSize() {
  const cs = getComputedStyle(stage);
  const w = stage.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
  const h = stage.clientHeight - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0);
  return { w: Math.max(1, w), h: Math.max(1, h) };
}
function resize() {
  const target = desiredWidth();
  if (surfaceReady && target !== W) rebuildSurface(target);
  // Big screens are detected in physical pixels: at 150-250% Windows scaling a 4K panel has a
  // CSS viewport smaller than 3840, but the arena still maps to integer device pixels.
  const dpr = window.devicePixelRatio || 1;
  const physicalW = innerWidth * dpr, physicalH = innerHeight * dpr;
  const big = physicalW >= 3200 || physicalH >= 3200 || innerWidth / innerHeight >= 2.1;
  // Toggle first: the class changes the stage padding (and therefore the available area).
  document.body.classList.toggle("big-screen", big);
  const { w: availW, h: availH } = stageSize();
  const s = Math.min(availW / W, availH / H);
  // Touch, 4K and ultrawide panels fill the viewport; standard desktops keep integer scaling.
  viewScale = TOUCH.enabled || big ? Math.max(0.6, s) : s >= 1 ? Math.floor(s) : Math.max(0.5, s);
  canvas.style.width = `${Math.round(W * viewScale)}px`;
  canvas.style.height = `${Math.round(H * viewScale)}px`;
}
addEventListener("resize", resize);
resize();
addEventListener("orientationchange", resize);

// Moving between monitors or browser zoom can change devicePixelRatio without a window resize.
let dprQuery = null;
function watchDpr() {
  const dpr = window.devicePixelRatio || 1;
  if (dprQuery) {
    if (dprQuery.removeEventListener) dprQuery.removeEventListener("change", onDprChange);
    else dprQuery.removeListener?.(onDprChange);
  }
  dprQuery = matchMedia(`(resolution: ${dpr}dppx)`);
  if (dprQuery.addEventListener) dprQuery.addEventListener("change", onDprChange);
  else dprQuery.addListener?.(onDprChange);
}
function onDprChange() {
  resize();
  watchDpr();
}
watchDpr();

const rotateEl = document.getElementById("rotate");
let shellPlaying = null;
let rotatePaused = false;
const fsBtn = document.getElementById("fs");
if (fsBtn) {
  if (!(document.fullscreenEnabled || document.webkitFullscreenEnabled)) fsBtn.remove();
  else fsBtn.addEventListener("click", () => {
    const doc = document;
    if (doc.fullscreenElement || doc.webkitFullscreenElement) {
      (doc.exitFullscreen || doc.webkitExitFullscreen)?.call(doc);
      return;
    }
    const el = doc.documentElement;
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    try {
      Promise.resolve(req?.call(el))
        .then(() => screen.orientation?.lock?.("landscape"))
        .catch(() => { /* orientation lock is optional */ });
    } catch { /* fullscreen refused: keep playing */ }
  });
}
document.getElementById("rotate-ok")?.addEventListener("click", () => {
  rotateEl?.classList.add("dismissed");
  if (rotatePaused && G.mode === "pause") { rotatePaused = false; G.mode = "play"; }
});
const TOUCH_TIP = "LEFT STICK MOVE · RIGHT STICK AIM / FIRE · <a href=\"studio.html\" style=\"pointer-events:auto;color:#7ee8fa\">STYLE STUDIO</a>";
function enableTouchUI() {
  if (!TOUCH.enabled) {
    TOUCH.enabled = true;
    resize();
  }
  const tip = document.getElementById("tip");
  if (tip && !tip.dataset.touch) {
    tip.dataset.touch = "1";
    tip.innerHTML = TOUCH_TIP;
  }
}
if (TOUCH.enabled) enableTouchUI();

// ------------------------------------------------------------------ background
function makeBackground() {
  const bg = backdrop("sky", W, H);
  const put = (x, y, c) => {
    x |= 0; y |= 0;
    if (x >= 0 && y >= 0 && x < W && y < H) bg[y * W + x] = c;
  };
  const skyAt = (x, y) => bg[clamp(y, 0, H - 1) * W + clamp(x, 0, W - 1)];

  // moon with a soft halo and craters
  const mx = W - 88, my = 49;
  for (let y = -30; y <= 30; y++)
    for (let x = -30; x <= 30; x++) {
      const d = Math.hypot(x, y);
      if (d > 30) continue;
      const base = skyAt(mx + x, my + y);
      if (d > 13) put(mx + x, my + y, mix(base, hex("#b9b0e8"), (1 - (d - 13) / 17) * 0.22));
      else put(mx + x, my + y, d < 11.4 ? hex("#ece6ff") : hex("#c9c0f2"));
    }
  for (const [cx, cy, r] of [[-4, -2, 3], [3, 4, 2], [4, -5, 1.5], [-5, 5, 2]]) {
    for (let y = -3; y <= 3; y++)
      for (let x = -3; x <= 3; x++)
        if (x * x + y * y < r * r && Math.hypot(x, y) < r) put(mx + cx + x, my + cy + y, hex("#cfc7ee"));
  }

  // far hills, near hills
  const far = hex("#1a1730"), near = hex("#221d3a");
  for (let x = 0; x < W; x++) {
    const h1 = 46 + Math.sin(x * 0.017 + 1.2) * 15 + Math.sin(x * 0.041 + 3) * 7;
    for (let y = GY - h1; y < GY; y++) put(x, y, mix(far, hex("#2a2447"), (y - (GY - h1)) / h1 * 0.35));
    const h2 = 28 + Math.sin(x * 0.024 + 4.2) * 10 + Math.sin(x * 0.061 + 1) * 5;
    for (let y = GY - h2; y < GY; y++) put(x, y, mix(near, hex("#332a52"), (y - (GY - h2)) / h2 * 0.3));
  }

  // broken pillars behind the braziers
  for (const cx of [44, W - 44]) {
    const top = GY - 88;
    for (let y = top; y < GY; y++)
      for (let x = cx - 9; x <= cx + 9; x++) {
        const edge = x === cx - 9 || x === cx + 9;
        const seam = (y - top) % 14 === 0;
        const chip = y < top + 5 && ((x + y) & 1) === 0;
        if (chip) continue;
        put(x, y, edge ? hex("#1a1628") : seam ? hex("#2a2440") : mix(hex("#3b3358"), hex("#4c426d"), (x - cx + 9) / 18));
      }
    // cracked capital
    for (let x = cx - 12; x <= cx + 12; x++) put(x, GY - 92 - ((x * 7) % 3), hex("#4b4168"));
  }

  // stone floor
  const ground = backdrop("ground", W, H - GY + 4, 0);
  for (let y = 0; y < H - GY; y++)
    for (let x = 0; x < W; x++) put(x, GY + y, ground[y * W + x]);

  // a few embers baked into the flagstones
  for (let i = 0; i < 18; i++) {
    const x = (i * 79 + 23) % W, y = GY + 6 + ((i * 37) % 34);
    if ((i * 13) % 5 === 0) put(x, y, hex("#3b3050"));
  }
  return bg;
}
let bgBuf = makeBackground();
surfaceReady = true;
function rebuildSurface(newW) {
  W = newW;
  canvas.width = W;
  canvas.height = H;
  world = createFrame(W, H);
  img = ctx.createImageData(W, H);
  bgBuf = makeBackground();
  placeShrines();
  placeTouchControls();
  setupAmbient();
  const p = G.player;
  if (p) p.x = clamp(p.x, 20, W - 20);
  G.mouse.x = clamp(G.mouse.x, 0, W);
  for (const e of G.enemies) e.x = clamp(e.x, -60, W + 60);
}

// ------------------------------------------------------------------ pixel helpers
function rectA(f, x, y, w, h, c, a = 1) {
  const x0 = Math.max(0, Math.round(x)), y0 = Math.max(0, Math.round(y));
  const x1 = Math.min(f.w, Math.round(x + w)), y1 = Math.min(f.h, Math.round(y + h));
  const A = (Math.round(clamp(a) * 255) << 24) >>> 0, rgb = c & 0xffffff;
  const col = (A | rgb) >>> 0;
  for (let py = y0; py < y1; py++) {
    const row = py * f.w;
    for (let px = x0; px < x1; px++) f.color[row + px] = col;
  }
}
function panel(f, x, y, w, h, o = {}) {
  const fill = o.fill ?? C.panel, a = o.a ?? 0.86, edge = o.edge ?? C.edge;
  rectA(f, x, y, w, h, fill, a);
  rectA(f, x, y, w, 1, edge, 1);
  rectA(f, x, y + h - 1, w, 1, edge, 1);
  rectA(f, x, y, 1, h, edge, 1);
  rectA(f, x + w - 1, y, 1, h, edge, 1);
  // clipped corners for the pixel-console look
  rectA(f, x, y, 1, 1, INK, 0); rectA(f, x + w - 1, y, 1, 1, INK, 0);
}
function text(f, str, x, y, c, o = {}) {
  painterFor(f).text(String(str), x, y, c, {
    font: o.font ?? FONT_MINI, scale: o.scale ?? 1, align: o.align ?? "left",
    outline: o.outline, shadow: o.shadow, a: o.a ?? 1,
  });
}
function rect(f, x, y, w, h, c) { rectA(f, x, y, w, h, c, 1); }
function diamond(f, x, y, c, r = 2) {
  for (let dy = -r; dy <= r; dy++) {
    const w = r - Math.abs(dy);
    for (let dx = -w; dx <= w; dx++) {
      const px = x + dx, py = y + dy;
      if (px >= 0 && py >= 0 && px < f.w && py < f.h) f.color[py * f.w + px] = c;
    }
  }
}
function wrap(str, cols) {
  const words = String(str).split(" ");
  const lines = [];
  let line = "";
  for (const w of words) {
    if (!line) line = w;
    else if (line.length + 1 + w.length <= cols) line += " " + w;
    else { lines.push(line); line = w; }
  }
  if (line) lines.push(line);
  return lines;
}

// ------------------------------------------------------------------ hero
// Palette remap. The rig stores colors unsigned; hex() returns the same bits signed, so keys are
// normalised with >>> 0 or every lookup misses.
const HERO_TINT = buildHeroTint(STYLE.player.palette);
// ordered alpha threshold: 1 = fully visible, 0 = fully invisible
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
function drawHero(f, x, y, flip, pose, alpha = 1, tint = null) {
  const r = posed(pose);
  // Snap the whole figure to the pixel grid: physics keeps fractional x/y, but a typed-array
  // write at a fractional index is silently dropped, which made the hero vanish while moving.
  const bx = Math.round(x), by = Math.round(y);
  for (let i = 0; i < r.n; i++) {
    const px = flip ? bx - r.xs[i] - 1 : bx + r.xs[i];
    const py = by + r.ys[i];
    if (px < 0 || py < 0 || px >= f.w || py >= f.h) continue;
    if (alpha < 1 && alpha <= BAYER[((py & 3) << 2) | (px & 3)]) continue;
    let c = tint ?? HERO_TINT.get(r.color[i]) ?? r.color[i];
    f.color[py * f.w + px] = c;
  }
}
const POSES = {
  idle: [
    { ...READY, crouch: 3, fy: -21, by: -21 },
    { ...READY, crouch: 4, fy: -20, by: -20, lean: 0.4 },
  ],
  walk: [
    { ...READY, crouch: 3, lean: 1.5, fx: 10, bx: 8, ffx: 8, ffy: -3, fbx: -6, fby: -7 },
    { ...READY, crouch: 2, lean: 1.5, fx: 8, bx: 9, ffx: 2, ffy: -2, fbx: 0, fby: -4 },
    { ...READY, crouch: 3, lean: 1.5, fx: 7, bx: 10, ffx: -6, ffy: -7, fbx: 8, fby: -3 },
    { ...READY, crouch: 2, lean: 1.5, fx: 9, bx: 8, ffx: 0, ffy: -4, fbx: 2, fby: -2 },
  ],
  jump: { ...READY, crouch: -1, lean: 3, fx: -5, fy: -30, bx: 10, by: -28, ffx: 5, ffy: -12, fbx: -5, fby: -9 },
  fall: { ...READY, crouch: 1, lean: 1, fx: -8, fy: -27, bx: 9, by: -25, ffx: 3, ffy: -5, fbx: -4, fby: -4 },
  cast: { turn: 1.0, crouch: 2, lean: 3, fx: 15, fy: -30, bx: -4, by: -22, ffx: 6, fbx: -6 },
  hurt: { turn: 0.8, crouch: 7, lean: -6, fx: -2, fy: -20, bx: 4, by: -16, ffx: -5, fbx: 6 },
  dash: { crouch: 7, lean: 8, fx: 2, fy: -24, bx: -6, by: -22, ffx: 8, fbx: -8 },
};

// ------------------------------------------------------------------ scaled effects
function createScaled(mod, opts, scale) {
  const [w, h] = mod.meta.size, [ox, oy] = mod.meta.origin;
  const local = createFrame(w, h);
  const inst = createFx(mod, { ...opts, x: ox, y: oy });
  return {
    scale, inst, options: inst.options, meta: mod.meta,
    update(dt) { inst.update(dt); },
    stop() { inst.stop(); },
    done() { return inst.done(); },
    draw(f, x, y, flip = false) {
      clearFrame(local);
      inst.draw(local, "back");
      inst.draw(local, "front");
      blitScaled(local, f, x, y, ox, oy, scale, flip);
    },
  };
}
function blitScaled(src, dst, x, y, ox, oy, k, flip) {
  for (let sy = 0; sy < src.h; sy++) {
    const dy0 = Math.round(y + (sy - oy) * k), dy1 = Math.round(y + (sy + 1 - oy) * k);
    for (let sx = 0; sx < src.w; sx++) {
      const si = sy * src.w + sx, c = src.color[si];
      const L = src.light[si];
      if (!c && !L) continue;
      const dx0 = flip ? Math.round(x - (sx + 1 - ox) * k) : Math.round(x + (sx - ox) * k);
      const dx1 = flip ? Math.round(x - (sx - ox) * k) : Math.round(x + (sx + 1 - ox) * k);
      for (let py = dy0; py < dy1; py++) {
        if (py < 0 || py >= dst.h) continue;
        for (let px = dx0; px < dx1; px++) {
          if (px < 0 || px >= dst.w) continue;
          const di = py * dst.w + px;
          if (c) {
            const a = c >>> 24;
            if (a >= 255) dst.color[di] = c;
            else if (a > 0) {
              const d = dst.color[di];
              const ca = a / 255, da = (d >>> 24) / 255;
              const ch = (n) => Math.round(((c >>> n) & 255) * ca + ((d >>> n) & 255) * (1 - ca));
              dst.color[di] = (Math.max(a, d >>> 24) << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0);
            }
          }
          if (L) {
            const d = dst.light[di];
            dst.light[di] = (255 << 24) |
              (Math.min(255, ((d >>> 16) & 255) + ((L >>> 16) & 255)) << 16) |
              (Math.min(255, ((d >>> 8) & 255) + ((L >>> 8) & 255)) << 8) |
              Math.min(255, (d & 255) + (L & 255));
          }
        }
      }
    }
  }
}

// ------------------------------------------------------------------ ambient scene
const AMBIENT = [];
function setupAmbient() {
  AMBIENT.length = 0;
  AMBIENT.push({ inst: createFx(FX.brazier, { x: 26, y: GY + 8, seed: 3 }) });
  AMBIENT.push({ inst: createFx(FX.brazier, { x: W - 26, y: GY + 8, seed: 8 }) });
  const mana = SHRINES.find((s) => s.id === "mana");
  const heal = SHRINES.find((s) => s.id === "heal");
  if (STYLE.shrines.mana.enabled && mana) AMBIENT.push({ inst: createFx(FX.runeCircle, { x: mana.x, y: GY + 1, seed: 2, palette: PAL.arcane, light: 0.6 }) });
  if (STYLE.shrines.heal.enabled && heal) AMBIENT.push({ inst: createFx(FX.runeCircle, { x: heal.x, y: GY + 1, seed: 6, palette: PAL.ice, light: 0.6 }) });
}
setupAmbient();
function updateAmbient(dt) {
  for (const a of AMBIENT) (a.inst ?? a.scaled).update(dt);
}
function drawAmbient(f) {
  for (const a of AMBIENT) {
    if (a.inst) { a.inst.draw(f, "back"); a.inst.draw(f, "front"); }
    else a.scaled.draw(f, a.x, a.y);
  }
}

// ------------------------------------------------------------------ state
const G = {
  mode: "title", time: 0, shake: 0, flash: 0, flashColor: C.white, hitStop: 0,
  player: null, enemies: [], projectiles: [], pickups: [], fx: [], damage: [], warnings: [],
  timers: [], spawnQueue: [], spawnTimer: 0, wave: 0, banner: null, bannerT: 0,
  shrines: {},
  combo: 0, comboT: 0, score: 0, high: 0, kills: 0, boss: null, bossDown: false,
  upgradeChoices: [], upgradeCounts: {}, cardRects: [], hover: -1,
  mouse: { x: W * 0.7, y: GY - 40, down: false, active: false, lastMove: -99 },
  keys: new Set(), pressed: new Set(),
};
try { G.high = +(localStorage.getItem("emberfall.high") || 0) || 0; } catch { G.high = 0; }

function makePlayer() {
  return {
    x: W / 2, y: GY, vx: 0, vy: 0, grounded: true, airJumps: 1, walkPhase: 0, ghostT: 0,
    hp: STYLE.player.hp, maxHp: STYLE.player.hp,
    mana: STYLE.player.mana, maxMana: STYLE.player.mana, regen: STYLE.player.regen,
    speed: STYLE.player.speed, damage: STYLE.player.damage, cdMul: 1,
    bolts: 1, vamp: 0, crit: STYLE.player.crit,
    burn: 1, frostR: 1, frostDur: STYLE.spells.frost.freeze,
    chainJumps: STYLE.spells.chain.jumps,
    dashCd: STYLE.player.dashCd, dashCdT: 0, dashT: 0, dashDir: 1,
    invuln: 0, hurtT: 0, castT: 0, boltCd: 0, facing: 1, pose: POSES.idle[0],
    cds: {}, dead: false, deathT: 0, afterimages: [],
  };
}
function newGame() {
  G.mode = "play"; G.time = 0; G.shake = 0; G.flash = 0; G.hitStop = 0;
  G.player = makePlayer();
  G.enemies = []; G.projectiles = []; G.pickups = []; G.fx = [];
  G.damage = []; G.warnings = []; G.timers = [];
  G.spawnQueue = []; G.spawnTimer = 0; G.wave = 0; G.banner = null;
  G.combo = 0; G.comboT = 0; G.score = 0; G.kills = 0; G.boss = null; G.bossDown = false;
  G.upgradeCounts = {}; G.upgradeChoices = []; G.mouse.down = false; G.mouse.active = false; G.shrines = {};
  G.keys.clear(); G.pressed.clear();
  startWave(1);
  sound.play("start");
}

// ------------------------------------------------------------------ effects
function spawnFx(mod, opts, o = {}) {
  const inst = createFx(mod, opts);
  const e = { inst, age: 0, cut: o.cut ?? null, stopped: false, under: !!o.under, follow: !!o.follow };
  G.fx.push(e);
  return inst;
}
function eventFx(key, x, y, extra = {}, o = {}) {
  const e = EVENT[key] ?? EVENT.hit;
  return spawnFx(e.mod, {
    x, y, palette: e.palette, light: e.light, seed: rnd(1, 99), ...extra,
  }, { cut: o.cut ?? 0.8, under: !!o.under, follow: !!o.follow });
}
function updateFx(dt) {
  for (let i = G.fx.length - 1; i >= 0; i--) {
    const e = G.fx[i];
    e.age += dt;
    if (e.follow && G.player && !G.player.dead) {
      e.inst.options.x = G.player.x;
      e.inst.options.y = G.player.y;
    }
    e.inst.update(dt);
    if (e.cut !== null && e.age >= e.cut && !e.stopped) { e.stopped = true; e.inst.stop(); }
    if (e.inst.done()) G.fx.splice(i, 1);
  }
}
function drawFxBack(f) {
  for (const e of G.fx) if (e.under) e.inst.draw(f, "back");
}
function drawFxFront(f) {
  for (const e of G.fx) {
    if (e.under) continue;
    e.inst.draw(f, "back");
    e.inst.draw(f, "front");
  }
}
function shake(n) { G.shake = Math.min(14, Math.max(G.shake, n)); }
function flash(n, c = C.white) { G.flash = Math.max(G.flash, n); G.flashColor = c; }
function after(t, fn) { G.timers.push({ t, fn }); }
function updateTimers(dt) {
  for (let i = G.timers.length - 1; i >= 0; i--) {
    const t = G.timers[i];
    t.t -= dt;
    if (t.t <= 0) { G.timers.splice(i, 1); t.fn(); }
  }
}

// ------------------------------------------------------------------ enemies
function enemyCenter(e) {
  return e.boss ? { x: e.x, y: e.y } : e.def.fly ? { x: e.x, y: e.y } : { x: e.x, y: e.y - 15 };
}
function makeEnemy(type, x, y, opts = {}) {
  const def = ENEMY_TYPES[type];
  const hero = G.player;
  const hpScale = def.boss ? arenaScale() : 1 + (G.wave - 1) * 0.14;
  const e = {
    type, def, x, y,
    vx: 0, vy: 0, hp: Math.round(def.hp * hpScale), maxHp: Math.round(def.hp * hpScale),
    radius: def.radius, damage: def.damage * (1 + (G.wave - 1) * 0.045),
    fly: !!def.fly, boss: !!def.boss, facing: x > (hero?.x ?? W / 2) ? -1 : 1,
    t: rand(0, 2), seed: rnd(1, 99), freeze: 0, stun: 0, hurtT: 0, kx: 0, invuln: 0,
    atkCd: def.boss ? 2.1 : rnd(1.3, 2.6), atkCount: 0, burn: null, burnTick: 0,
    dead: false, age: 0, aura: null,
  };
  const palette = def.variants && !opts.forcePalette ? pick(def.variants) : null;
  const instOpts = { ...def.options, x, y: def.fly ? y + def.offset : GY, seed: e.seed };
  if (palette) instOpts.palette = palette;
  if (def.boss) {
    e.scaled = createScaled(def.mod, instOpts, def.scale);
    e.aura = createFx(FX.eclipse, { x, y: GY - 52, seed: 9, palette: PAL.shadow, light: 0.7 });
    e.invuln = 1.6;
    G.boss = e;
    eventFx("portal", x, GY, { seed: 7 }, { cut: 2.2, under: true });
    shake(8); flash(0.35, C.purple); sound.play("boss");
  } else {
    e.inst = createFx(def.mod, instOpts);
  }
  G.enemies.push(e);
  return e;
}
function spawnAtEdge(type, side) {
  const def = ENEMY_TYPES[type];
  const x = side < 0 ? -22 : W + 22;
  const y = def.fly ? rnd(112, 176) : GY;
  return makeEnemy(type, x, y);
}
function queueWarning() {
  if (!G.spawnQueue.length) return;
  const type = G.spawnQueue.shift();
  G.warnings.push({ type, side: Math.random() < 0.5 ? -1 : 1, t: 0.62 });
}
function updateWarnings(dt) {
  for (let i = G.warnings.length - 1; i >= 0; i--) {
    const w = G.warnings[i];
    w.t -= dt;
    if (w.t <= 0) {
      const e = spawnAtEdge(w.type, w.side);
      eventFx("spawn", e.x, e.def.fly ? e.y + e.def.offset : GY, { seed: rnd(1, 90) }, { cut: 0.9 });
      G.warnings.splice(i, 1);
    }
  }
}
function updateEnemy(e, dt) {
  e.age += dt;
  e.t += dt;
  if (e.hurtT > 0) e.hurtT -= dt;
  if (e.invuln > 0) e.invuln -= dt;
  if (e.burn) {
    e.burn.t -= dt;
    e.burnTick -= dt;
    e.hp -= e.burn.dps * dt;
    if (e.burnTick <= 0) {
      e.burnTick = 0.55;
      addDamage(e.x + rnd(-6, 6), enemyCenter(e).y - 8, Math.round(e.burn.dps * 0.55), C.ember, false);
    }
    if (e.hp <= 0) { killEnemy(e); return; }
    if (e.burn.t <= 0) e.burn = null;
  }

  const p = G.player;
  const c = enemyCenter(e);
  const slow = e.freeze > 0 ? 0.25 : 1;
  if (e.freeze > 0) e.freeze -= dt;
  if (e.stun > 0) { e.stun -= dt; }
  const speed = e.def.speed * slow;

  if (!e.boss) {
    let dir = 0;
    if (p && !p.dead) dir = Math.sign(p.x - e.x) || 1;
    if (e.type === "slime") {
      e.x += dir * speed * dt * (0.45 + 0.55 * Math.max(0, Math.sin(e.t * 3.1 + e.seed)));
      e.y = GY;
    } else if (e.type === "bat") {
      const tx = p ? p.x : W / 2, ty = p ? p.y - 50 : 120;
      const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy) || 1;
      e.x += (dx / d) * speed * dt + Math.sin(e.t * 3) * 18 * dt;
      e.y += (dy / d) * speed * dt + Math.cos(e.t * 4.2) * 16 * dt;
    } else if (e.type === "ghost") {
      if (p) {
        const side = e.x < p.x ? -1 : 1;
        e.x += side * -speed * dt * 0.7;
        e.y += ((p.y - 46) - e.y) * 0.7 * dt;
        e.x += Math.sin(e.t * 1.4) * 16 * dt;
        if (e.age > 4.2 && dist(e.x, e.y, p.x, p.y - 30) > 90) {
          e.age = 0;
          eventFx("spawn", e.x, e.y + e.def.offset, { seed: rnd(1, 9) }, { cut: 0.8 });
          e.x = p.x + (Math.random() < 0.5 ? -90 : 90);
          e.x = clamp(e.x, 20, W - 20);
          eventFx("spawn", e.x, e.y + e.def.offset, { seed: rnd(1, 9) }, { cut: 0.8 });
        }
      }
    } else if (e.type === "eyeball") {
      const want = p ? (p.x < W / 2 ? p.x + 150 : p.x - 150) : W / 2;
      e.x += clamp(want - e.x, -speed * dt, speed * dt);
      e.y += ((128 + Math.sin(e.t * 1.2 + e.seed) * 16) - e.y) * 1.4 * dt;
      e.atkCd -= dt * slow;
      if (p && e.atkCd <= 0 && !p.dead) {
        e.atkCd = 2.5;
        fireEnemyOrb(c.x, c.y, p.x, p.y - 24, 132, e.damage * 0.9, PAL.poison);
      }
    } else if (e.type === "skull") {
      e.atkCd -= dt * slow;
      if (e.atkCd <= 0 && p) {
        e.atkCd = e.age > 1 ? 2.4 : 1.2;
        e.charge = 0.5;
        e.cvx = Math.sign(p.x - e.x) * 250;
        e.cvy = Math.sign((p.y - 32) - e.y) * 120;
        sound.play("whoosh");
      }
      if (e.charge > 0) {
        e.charge -= dt;
        e.x += e.cvx * dt; e.y += e.cvy * dt;
      } else if (p) {
        const tx = p.x + (p.x < W / 2 ? 130 : -130);
        e.x += clamp(tx - e.x, -speed * dt, speed * dt);
        e.y += ((126 + Math.sin(e.t * 1.6) * 20) - e.y) * 1.2 * dt;
      }
    }
    e.x += e.kx * dt;
    e.kx *= Math.max(0, 1 - dt * 7);
    e.x = clamp(e.x, e.boss ? 40 : -60, e.boss ? W - 40 : W + 60);
    if (e.fly) e.y = clamp(e.y, 96, 200);
    if (e.inst) {
      if (e.kx || e.freeze > 0) { /* keep hit reaction visible */ }
      e.inst.update(dt * (e.freeze > 0 ? 0.3 : 1));
      e.inst.options.x = e.x;
      e.inst.options.y = e.fly ? e.y + e.def.offset : GY;
      e.inst.options.flip = (p ? p.x < e.x : true);
    }
  } else {
    // ---- the Hollow Eye
    if (e.aura) e.aura.update(dt * (e.freeze > 0 ? 0.3 : 1));
    const phase2 = e.hp < e.maxHp * 0.5;
    e.y = 122 + Math.sin(e.t * 1.1) * 12;
    const wantX = p ? clamp(p.x + (e.x > p.x ? 110 : -110), W * 0.25, W * 0.75) : W / 2;
    e.x += clamp(wantX - e.x, -e.def.speed * dt * 2, e.def.speed * dt * 2);
    e.scaled.update(dt * (e.freeze > 0 ? 0.25 : 1));
    if (p && !p.dead && !G.bossDown) {
      e.atkCd -= dt;
      if (e.atkCd <= 0) {
        bossAttack(e, phase2);
        e.atkCd = phase2 ? 1.9 : 2.7;
      }
    }
  }
}
function bossAttack(b, phase2) {
  const p = G.player;
  const c = enemyCenter(b);
  b.atkCount++;
  const mode = b.atkCount % 4;
  if (mode === 1) {
    // fan of hexes
    const aim = Math.atan2((p.y - 24) - c.y, p.x - c.x);
    for (let i = -4; i <= 4; i++)
      fireEnemyOrb(c.x, c.y, null, null, 118, b.damage * 0.75, PAL.arcane, aim + i * 0.13);
    sound.play("volley");
  } else if (mode === 2) {
    // call the swarm
    for (const side of [-1, 1]) {
      const sx = clamp(b.x + side * 80, 30, W - 30);
      eventFx("portal", sx, GY, { seed: rnd(1, 9) }, { cut: 1.5 });
      after(0.5, () => { if (!G.bossDown) makeEnemy("bat", sx, rnd(118, 160)); });
    }
    sound.play("summon");
  } else if (mode === 3) {
    // gaze: two telegraphed lightning strikes
    for (const off of [-46, 46]) {
      const tx = clamp(p.x + off, 24, W - 24);
      eventFx("bossStrike", tx, GY, { seed: rnd(1, 99) }, { cut: 2.4 });
      after(0.8, () => {
        if (!G.bossDown && !G.player.dead && dist(G.player.x, G.player.y - 20, tx, GY - 20) < 46) hurtPlayer(19, tx);
      });
    }
    sound.play("thunder");
  } else {
    // radial ring
    const n = phase2 ? 14 : 10;
    for (let i = 0; i < n; i++)
      fireEnemyOrb(c.x, c.y, null, null, 96, b.damage * 0.6, PAL.blood, (i / n) * TAU + b.t);
    sound.play("volley");
  }
  shake(2.5);
}

function hurtEnemy(e, dmg, o = {}) {
  if (e.dead || e.invuln > 0) return 0;
  let crit = o.crit;
  if (crit === undefined) crit = Math.random() < G.player.crit;
  const amount = Math.max(1, Math.round(dmg * (crit ? 2 : 1)));
  e.hp -= amount;
  e.hurtT = 0.07;
  if (o.knock) e.kx += o.knock;
  if (o.burn) e.burn = { dps: o.burn, t: 3 };
  if (o.freeze) e.freeze = Math.max(e.freeze, o.freeze);
  G.combo++; G.comboT = 2.6;
  G.hitStop = Math.max(G.hitStop, e.boss ? 0.025 : 0.035);
  shake(e.boss ? 2 : 1.4);
  addDamage(e.x + rnd(-4, 4), enemyCenter(e).y - 12, amount, crit ? C.gold : C.white, crit);
  const cc = enemyCenter(e);
  eventFx(crit ? "crit" : "hit", cc.x + rnd(-4, 4), cc.y, {
    seed: rnd(1, 99), flip: Math.random() < 0.5,
  }, { cut: 0.55 });
  sound.play(crit ? "crit" : "hit");
  if (e.hp <= 0) killEnemy(e);
  return amount;
}
function killEnemy(e) {
  if (e.dead) return;
  e.dead = true;
  const i = G.enemies.indexOf(e);
  if (i >= 0) G.enemies.splice(i, 1);
  const cc = enemyCenter(e);
  G.kills++;
  const mult = 1 + Math.min(20, G.combo) * 0.08;
  G.score += Math.round(e.def.score * mult);
  const p = G.player;
  if (p?.vamp) {
    p.hp = Math.min(p.maxHp, p.hp + p.vamp);
    eventFx("heal", p.x, p.y, { seed: rnd(1, 9) }, { cut: 0.8 });
  }
  if (e.boss) {
    bossDefeated(e);
    return;
  }
  eventFx("death", e.x, e.def.fly ? e.y + e.def.offset : GY, { seed: rnd(1, 99) }, { cut: 1.0 });
  eventFx("deathSpark", cc.x, cc.y, { seed: rnd(1, 99) }, { cut: 0.2, under: true });
  if (Math.random() < 0.12) dropPickup(e.x, "heart");
  else if (Math.random() < 0.12) dropPickup(e.x, "mana");
  sound.play("kill");
}
function bossDefeated(b) {
  G.bossDown = true;
  const cc = enemyCenter(b);
  eventFx("bossDeath", b.x, GY, { seed: 5 }, { cut: 6.5 });
  eventFx("bossBurst", cc.x, GY, { seed: 4 }, { cut: 2.6 });
  eventFx("crit", cc.x, cc.y, { seed: 4 }, { cut: 1 });
  shake(14); flash(0.85, C.white); sound.play("bossdown");
  G.score += 1000;
  for (let i = G.enemies.length - 1; i >= 0; i--) {
    const e = G.enemies[i];
    eventFx("death", e.x, e.def.fly ? e.y + e.def.offset : GY, { seed: rnd(1, 99) }, { cut: 0.9 });
    G.enemies.splice(i, 1);
  }
  G.timers.length = 0;
  after(2.6, () => {
    G.mode = "victory";
    G.combo = 0;
    saveHigh();
    sound.play("victory");
  });
}

// ------------------------------------------------------------------ projectiles
function makeProjectile(o) {
  const inst = createFx(o.mod, {
    x: o.x, y: o.y, palette: o.palette, seed: rnd(1, 99),
    flip: o.vx < 0, angle: Math.atan2(o.vy, o.vx) + (o.vx < 0 ? Math.PI : 0),
    light: o.light ?? 1, ...(o.fxOpts ?? {}),
  });
  const pr = {
    ...o, inst, t: 0, dead: false,
    r: o.r ?? 8,
    angle: Math.atan2(o.vy, o.vx),
  };
  G.projectiles.push(pr);
  return pr;
}
function fireBolt(aim) {
  const p = G.player;
  const n = p.bolts;
  for (let i = 0; i < n; i++) {
    const a = aim.angle + (i - (n - 1) / 2) * 0.075;
    const ox = p.x + Math.cos(a) * 14, oy = p.y - 27 + Math.sin(a) * 14;
    makeProjectile({
      x: ox, y: oy, vx: Math.cos(a) * BOLT.speed, vy: Math.sin(a) * BOLT.speed,
      mod: BOLT.mod, palette: BOLT.palette, r: BOLT.radius, damage: BOLT.damage * p.damage,
      type: "bolt", life: 1.5, light: BOLT.light,
      fxOpts: STYLE.bolt.visual === "energy-disc" ? { size: 7, teeth: 8 } : {},
    });
  }
  p.boltCd = BOLT.cooldown; p.castT = 0.08;
  sound.play("bolt");
}
function castFireball(aim, s) {
  const p = G.player;
  const ox = p.x + aim.dx * 16, oy = p.y - 27 + aim.dy * 16;
  makeProjectile({
    x: ox, y: oy, vx: aim.dx * s.speed, vy: aim.dy * s.speed,
    mod: s.visualMod, palette: s.palette, r: 12, damage: s.damage * p.damage,
    type: "fire", life: 3, burn: s.burn * p.burn, light: s.light,
    impactMod: s.impactMod, impactPalette: s.impactPalette, area: s.radius,
  });
  sound.play("fire");
  p.castT = 0.18;
}
function castFrost(s) {
  const p = G.player;
  spawnFx(s.visualMod, { x: p.x, y: GY, palette: s.palette, seed: rnd(1, 99), light: s.light }, { cut: 2.6 });
  const reach = s.radius * p.frostR;
  for (const e of [...G.enemies]) {
    const cc = enemyCenter(e);
    if (dist(cc.x, cc.y, p.x, p.y - 20) < reach + e.radius) {
      hurtEnemy(e, s.damage * p.damage, { freeze: p.frostDur, palette: s.impactPalette, knock: Math.sign(e.x - p.x) * 60 });
    }
  }
  shake(4); sound.play("frost"); p.castT = 0.3;
}
function castChain(aim, s) {
  const p = G.player;
  const pool = G.enemies.filter((e) => !e.dead);
  if (!pool.length) return;
  let first = pool.reduce((best, e) => {
    const d = dist(e.x, e.y, aim.x, aim.y);
    return d < best.d ? { e, d } : best;
  }, { e: pool[0], d: 1e9 }).e;
  const targets = [first];
  while (targets.length < p.chainJumps) {
    const last = targets[targets.length - 1];
    let nxt = null, nd = 150;
    for (const e of pool) {
      if (targets.includes(e)) continue;
      const d = dist(e.x, e.y, last.x, last.y);
      if (d < nd) { nd = d; nxt = e; }
    }
    if (!nxt) break;
    targets.push(nxt);
  }
  targets.forEach((e, i) => {
    after(i * 0.11, () => {
      if (e.dead || G.mode === "gameover") return;
      const cc = enemyCenter(e);
      spawnFx(s.visualMod, { x: clamp(e.x, 20, W - 20), y: GY, palette: s.palette, seed: rnd(1, 99), light: s.light }, { cut: 2.0 });
      spawnFx(s.impactMod, { x: cc.x, y: cc.y, seed: rnd(1, 9), palette: s.impactPalette, light: 0.8 }, { cut: 0.35, under: true });
      hurtEnemy(e, s.damage * p.damage, { palette: s.impactPalette, knock: Math.sign(e.x - p.x) * 40 });
    });
  });
  p.castT = 0.25;
  shake(3); sound.play("chain");
}
function castMeteor(aim, s) {
  const p = G.player;
  const x = clamp(aim.x, 28, W - 28), y = GY;
  spawnFx(s.castMod, { x, y, seed: rnd(1, 99), palette: s.palette, light: 0.8 }, { cut: 2.2, under: true });
  spawnFx(s.visualMod, { x, y, seed: rnd(1, 99), palette: s.palette, light: s.light }, { cut: 4.5 });
  after(s.delay, () => {
    spawnFx(s.impactMod, { x: clamp(x, 40, W - 40), y, seed: rnd(1, 99), palette: s.impactPalette, light: s.light }, { cut: 2.4 });
    shake(10); flash(0.35, C.ember); sound.play("meteor");
    for (const e of [...G.enemies]) {
      if (e.dead) continue;
      const cc = enemyCenter(e);
      if (dist(cc.x, cc.y, x, y - 20) < s.radius + e.radius) {
        hurtEnemy(e, s.damage * p.damage, { burn: s.burn * p.burn, palette: s.impactPalette, knock: Math.sign(e.x - x) * 140 });
      }
    }
  });
  p.castT = 0.45;
  sound.play("cast");
}
function fireEnemyOrb(x, y, tx, ty, speed, damage, palette, forcedAngle) {
  const a = forcedAngle ?? Math.atan2(ty - y, tx - x);
  makeProjectile({
    x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
    mod: EVENT.enemyOrb.mod, palette: palette ?? EVENT.enemyOrb.palette,
    light: EVENT.enemyOrb.light, r: 8, damage, type: "orb", hostile: true,
    life: 5, fxOpts: STYLE.events.enemyOrb.visual === "energy-disc" ? { size: 6, teeth: 7, speed: 140 } : {},
  });
  sound.play("enemyshot");
}
function updateShrines(dt) {
  const p = G.player;
  if (!p || p.dead) return;
  for (const s of SHRINES) {
    const st = G.shrines[s.id];
    if (!st) continue;
    const inside = p.grounded && Math.abs(p.x - s.x) < 22;
    if (st.used || !inside) {
      st.stand = Math.max(0, st.stand - dt * 2.5);
      continue;
    }
    st.stand += dt;
    if (st.stand < s.time) continue;
    st.used = true; st.stand = 0;
    eventFx("shrine", s.x, GY, { seed: rnd(1, 99) }, { cut: 0.9, under: true });
    if (s.id === "mana") {
      p.mana = Math.min(p.maxMana, p.mana + s.amount);
      addDamage(s.x, GY - 62, s.amount, C.cyan, true, "+");
    } else {
      p.hp = Math.min(p.maxHp, p.hp + s.amount);
      addDamage(s.x, GY - 62, s.amount, C.green, true, "+");
    }
    shake(1.5);
    sound.play("pickup");
  }
}
function updateProjectiles(dt) {
  const p = G.player;
  for (let i = G.projectiles.length - 1; i >= 0; i--) {
    const pr = G.projectiles[i];
    pr.t += dt;
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    const a = Math.atan2(pr.vy, pr.vx);
    pr.inst.options.x = pr.x;
    pr.inst.options.y = pr.y;
    pr.inst.options.flip = Math.cos(a) < 0;
    pr.inst.options.angle = Math.cos(a) < 0 ? a + Math.PI : a;
    pr.inst.update(dt);
    let hit = false;
    if (pr.hostile) {
      if (p && !p.dead && p.invuln <= 0 && dist(pr.x, pr.y, p.x, p.y - 20) < pr.r + 11) {
        hurtPlayer(pr.damage, pr.x);
        hit = true;
      }
    } else {
      for (const e of G.enemies) {
        if (e.dead) continue;
        const cc = enemyCenter(e);
        if (dist(pr.x, pr.y, cc.x, cc.y) < pr.r + e.radius) {
          if (pr.type === "fire") {
            spawnFx(pr.impactMod ?? FX.smallExplosion, { x: pr.x, y: Math.min(GY, pr.y + 20), seed: rnd(1, 99), palette: pr.impactPalette ?? PAL.fire }, { cut: 1.2 });
            shake(3);
            for (const e2 of [...G.enemies]) {
              if (e2.dead) continue;
              const c2 = enemyCenter(e2);
              if (dist(c2.x, c2.y, pr.x, pr.y) < (pr.area ?? 44) + e2.radius) {
                hurtEnemy(e2, e2 === e ? pr.damage : pr.damage * 0.5, { burn: pr.burn, palette: pr.impactPalette ?? PAL.fire, knock: Math.sign(e2.x - pr.x) * 70 });
              }
            }
            sound.play("explode");
          } else {
            hurtEnemy(e, pr.damage, { palette: pr.palette ?? PAL.arcane, knock: Math.sign(pr.vx) * 26 });
          }
          hit = true;
          break;
        }
      }
    }
    if (hit || pr.t > pr.life || pr.x < -80 || pr.x > W + 80 || pr.y < -80 || pr.y > H + 40) {
      pr.dead = true;
      G.projectiles.splice(i, 1);
    }
  }
}

// ------------------------------------------------------------------ player
function nearestEnemy(x, y, maxD = Infinity) {
  let best = null, bd = maxD;
  for (const e of G.enemies) {
    if (e.dead) continue;
    const c = enemyCenter(e);
    const d = dist(x, y, c.x, c.y);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}
function aimInfo() {
  const p = G.player;
  const ox = p.x, oy = p.y - 27;
  let tx, ty;
  if (G.mouse.active) { tx = G.mouse.x; ty = G.mouse.y; }
  else {
    const e = nearestEnemy(p.x, p.y - 30, 360);
    if (e) { const c = enemyCenter(e); tx = c.x; ty = c.y; }
    else { tx = p.x + p.facing * 90; ty = p.y - 36; }
  }
  const dx = tx - ox, dy = ty - oy, d = Math.hypot(dx, dy) || 1;
  return { x: tx, y: ty, dx: dx / d, dy: dy / d, angle: Math.atan2(dy, dx) };
}
function updatePlayer(dt) {
  const p = G.player;
  p.invuln = Math.max(0, p.invuln - dt);
  p.hurtT = Math.max(0, p.hurtT - dt);
  p.castT = Math.max(0, p.castT - dt);
  p.boltCd = Math.max(0, p.boltCd - dt);
  p.dashCdT = Math.max(0, p.dashCdT - dt);
  p.mana = Math.min(p.maxMana, p.mana + p.regen * dt);
  for (const s of SPELLS) p.cds[s.id] = Math.max(0, (p.cds[s.id] ?? 0) - dt);

  const aim = aimInfo();
  p.aim = aim;
  if (G.mouse.active) p.facing = aim.dx < 0 ? -1 : 1;
  else if (Math.abs(p.vx) > 4) p.facing = p.vx < 0 ? -1 : 1;
  const touchDir = TOUCH.move.active && Math.abs(TOUCH.move.dx) > 0.3 ? Math.sign(TOUCH.move.dx) : 0;

  // jump / dash
  if (G.pressed.has("Space")) {
    if (p.grounded) {
      p.vy = -338; p.grounded = false; p.airJumps = 1; sound.play("jump");
      eventFx("spawn", p.x, GY, { seed: rnd(1, 9) }, { cut: 0.4, under: true });
    } else if (p.airJumps > 0) {
      p.vy = -300; p.airJumps--; sound.play("jump");
      eventFx("dashIn", p.x, p.y, { seed: rnd(1, 9) }, { cut: 0.35 });
    }
  }
  if ((G.pressed.has("ShiftLeft") || G.pressed.has("ShiftRight")) && p.dashCdT <= 0) {
    const dir = (G.keys.has("KeyA") || G.keys.has("ArrowLeft")) ? -1 : (G.keys.has("KeyD") || G.keys.has("ArrowRight")) ? 1 : touchDir || p.facing;
    p.dashT = 0.16; p.dashDir = dir; p.dashCdT = p.dashCd; p.invuln = Math.max(p.invuln, 0.28); p.ghostT = 0;
    eventFx("dashOut", p.x, p.y, { seed: rnd(1, 9) }, { cut: 0.3 });
    p.afterimages.push({ x: p.x, y: p.y, pose: p.pose, age: 0 });
    sound.play("dash");
  }
  if (p.dashT > 0) {
    p.dashT -= dt;
    p.vx = p.dashDir * 440;
    p.vy = 0;
    p.ghostT -= dt;
    if (p.ghostT <= 0) {
      p.afterimages.push({ x: p.x, y: p.y, pose: p.pose, age: 0 });
      p.ghostT = 0.036;
    }
    if (p.dashT <= 0) {
      eventFx("dashIn", p.x, p.y, { seed: rnd(1, 9) }, { cut: 0.3 });
      p.invuln = Math.max(p.invuln, 0.16);
    }
  } else {
    const left = G.keys.has("KeyA") || G.keys.has("ArrowLeft");
    const right = G.keys.has("KeyD") || G.keys.has("ArrowRight");
    const ax = clamp((right ? 1 : 0) - (left ? 1 : 0) + touchDir, -1, 1);
    p.vx = ax * p.speed;
    if (ax) p.walkPhase += dt * 9;
  }
  p.x += p.vx * dt;
  p.x = clamp(p.x, 20, W - 20);
  if (!p.grounded) {
    p.vy += 1050 * dt;
    p.y += p.vy * dt;
    if (p.y >= GY) {
      p.y = GY; p.vy = 0; p.grounded = true; p.airJumps = 1;
      eventFx("spawn", p.x, GY, { seed: rnd(1, 9) }, { cut: 0.35, under: true });
    }
  } else p.y = GY;

  for (let i = p.afterimages.length - 1; i >= 0; i--) {
    const a = p.afterimages[i];
    a.age += dt;
    if (a.age > 0.2) p.afterimages.splice(i, 1);
  }

  // pose
  if (p.hurtT > 0.16) p.pose = POSES.hurt;
  else if (p.dashT > 0) p.pose = POSES.dash;
  else if (!p.grounded) p.pose = p.vy < 0 ? POSES.jump : POSES.fall;
  else if (p.castT > 0) p.pose = POSES.cast;
  else if (Math.abs(p.vx) > 8) p.pose = POSES.walk[Math.floor(p.walkPhase) % 4];
  else p.pose = POSES.idle[Math.floor(G.time * 2.4) % 2];

  // primary fire
  if ((G.mouse.down || G.keys.has("KeyJ")) && p.boltCd <= 0) fireBolt(aim);
  // spells
  const spellKeys = { Digit1: "fire", Digit2: "frost", Digit3: "chain", Digit4: "meteor" };
  for (const [code, id] of Object.entries(spellKeys)) {
    if (!G.pressed.has(code)) continue;
    castSpell(id, aim);
  }
}
function castSpell(id, aim) {
  const p = G.player;
  const s = SPELLS.find((x) => x.id === id);
  if (!s) return;
  if ((p.cds[id] ?? 0) > 0) { sound.play("tick"); return; }
  if (p.mana < s.mana) { sound.play("nomana"); flash(0.06, C.blue); return; }
  p.cds[id] = s.cd * p.cdMul;
  p.mana -= s.mana;
  if (id === "fire") castFireball(aim, s);
  else if (id === "frost") castFrost(s);
  else if (id === "chain") castChain(aim, s);
  else castMeteor(aim, s);
}
function hurtPlayer(dmg, sourceX) {
  const p = G.player;
  if (!p || p.dead || p.invuln > 0 || G.mode !== "play") return;
  p.hp -= Math.round(dmg);
  p.invuln = 1.05;
  p.hurtT = 0.3;
  p.vx = (p.x < sourceX ? -1 : 1) * 110;
  p.vy = -150; p.grounded = false;
  G.combo = 0;
  flash(0.22, C.red);
  shake(5);
  sound.play("hurt");
  eventFx("playerHit", p.x, p.y - 24, { seed: rnd(1, 9) }, { cut: 0.5 });
  if (p.hp <= 0) {
    p.hp = 0; p.dead = true; G.mode = "dying"; p.deathT = 0;
    eventFx("death", p.x, p.y, { seed: 7 }, { cut: 1.1, under: true });
    eventFx("crit", p.x, p.y - 22, { seed: 4 }, { cut: 1.0 });
    shake(9); flash(0.4, C.red);
    sound.play("death");
    after(2.1, () => {
      G.mode = "gameover";
      saveHigh();
      sound.play("gameover");
    });
  }
}
function saveHigh() {
  if (G.score > G.high) {
    G.high = G.score;
    try { localStorage.setItem("emberfall.high", String(G.high)); } catch { /* private mode */ }
  }
}

// ------------------------------------------------------------------ pickups
function dropPickup(x, type) {
  const inst = createFx(type === "heart" ? FX.heartPickup : FX.xpOrb, {
    x, y: GY, seed: rnd(1, 99),
    palette: type === "heart" ? PAL.blood : PAL.water,
    light: 0.8,
  });
  G.pickups.push({ x, y: GY, vy: -130, grounded: false, type, inst, age: 0, life: 14 });
}
function updatePickups(dt) {
  for (let i = G.pickups.length - 1; i >= 0; i--) {
    const k = G.pickups[i];
    k.age += dt;
    if (!k.grounded) {
      k.vy += 500 * dt;
      k.y += k.vy * dt;
      if (k.y >= GY) { k.y = GY; k.grounded = true; }
    }
    k.inst.update(dt);
    k.inst.options.x = k.x;
    k.inst.options.y = k.y;
    const p = G.player;
    if (p && !p.dead && dist(k.x, k.y - 12, p.x, p.y - 20) < 26) {
      if (k.type === "heart") {
        p.hp = Math.min(p.maxHp, p.hp + 14);
        addDamage(p.x, p.y - 52, 14, C.green, false, "+");
      } else {
        p.mana = Math.min(p.maxMana, p.mana + 24);
        addDamage(p.x, p.y - 52, 24, C.cyan, false, "+");
      }
      eventFx("pickup", p.x, p.y, { seed: rnd(1, 99) }, { cut: 0.9 });
      sound.play("pickup");
      G.pickups.splice(i, 1);
      continue;
    }
    if (k.age > k.life) G.pickups.splice(i, 1);
  }
}

// ------------------------------------------------------------------ numbers
function addDamage(x, y, n, c, big, prefix = "") {
  G.damage.push({ x, y, vy: -34, life: big ? 0.9 : 0.65, max: big ? 0.9 : 0.65, text: prefix + Math.abs(Math.round(n)), c, big });
}
function updateDamage(dt) {
  for (let i = G.damage.length - 1; i >= 0; i--) {
    const d = G.damage[i];
    d.life -= dt; d.y += d.vy * dt; d.vy *= 1 - dt * 3;
    if (d.life <= 0) G.damage.splice(i, 1);
  }
}

// ------------------------------------------------------------------ waves
// Enemy density and spawn cadence follow the arena width so 21:9 stays as demanding as 16:9.
const arenaScale = () => W / 480;
function startWave(n) {
  G.wave = n;
  const cfg = WAVES[n - 1];
  const ws = arenaScale();
  G.spawnQueue = [];
  for (const [type, count] of cfg.entries) {
    const total = Math.max(1, Math.round(count * ws));
    for (let i = 0; i < total; i++) G.spawnQueue.push(type);
  }
  shuffle(G.spawnQueue);
  G.spawnTimer = cfg.boss ? 999 : 0.9 / ws;
  G.banner = { text: `WAVE ${n}`, sub: cfg.name, t: 2.4, max: 2.4 };
  G.warnings = [];
  for (const s of SHRINES) G.shrines[s.id] = { used: false, stand: 0 };
  G.waveCleared = false;
  G.player.invuln = Math.max(G.player.invuln, 1.2);
  sound.play("wave");
  if (cfg.boss) {
    after(1.1, () => {
      if (G.mode !== "play") return;
      makeEnemy("boss", W - 110, 122);
      G.banner = { text: (ENEMY_TYPES.boss?.name ?? "The Hollow Eye").toUpperCase(), sub: cfg.sub, t: 2.1, max: 2.1 };
    });
  }
}
function updateWave(dt) {
  const cfg = WAVES[G.wave - 1];
  if (!cfg || cfg.boss) return;
  const ws = arenaScale();
  const maxAlive = Math.max(1, Math.round(cfg.maxAlive * ws));
  if (G.spawnQueue.length && G.enemies.length < maxAlive) {
    G.spawnTimer -= dt;
    if (G.spawnTimer <= 0) {
      queueWarning();
      G.spawnTimer = (cfg.every / ws) * rnd(0.75, 1.25);
    }
  }
  if (!G.waveCleared && !G.spawnQueue.length && !G.warnings.length && !G.enemies.length) {
    G.waveCleared = true;
    G.score += 100 + G.wave * 40;
    after(1.0, () => openUpgrade());
  }
}
function openUpgrade() {
  if (G.mode !== "play") return;
  const choices = rollUpgrades();
  // Every card may be maxed or disabled (the Studio can set low stack limits): never show an
  // empty choice screen, just continue to the next wave.
  if (!choices.length) { startWave(G.wave + 1); return; }
  G.mode = "upgrade";
  G.upgradeChoices = choices;
  G.hover = -1;
  G.upgradeRects = [];
  sound.play("upgrade");
}
function rollUpgrades() {
  const pool = [];
  for (const u of UPGRADES) {
    const have = G.upgradeCounts[u.id] ?? 0;
    if (have < (u.max ?? 1)) pool.push(u);
  }
  shuffle(pool);
  return pool.slice(0, 3);
}
function chooseUpgrade(i) {
  const u = G.upgradeChoices[i];
  if (!u || G.mode !== "upgrade") return;
  G.upgradeCounts[u.id] = (G.upgradeCounts[u.id] ?? 0) + 1;
  u.apply(G.player, u.params);
  eventFx("levelUp", G.player.x, G.player.y, { text: "LEVEL UP!" }, { cut: 1.8, follow: true });
  sound.play("chosen");
  G.mode = "play";
  G.banner = null;
  G.player.invuln = Math.max(G.player.invuln, 2.2);
  const next = G.wave + 1;
  after(1.9, () => { if (G.mode === "play") startWave(next); });
}

// ------------------------------------------------------------------ update
function updatePlay(dt) {
  updatePlayer(dt);
  for (const e of [...G.enemies]) {
    updateEnemy(e, dt);
    if (e.dead) continue;
    const c = enemyCenter(e);
    const p = G.player;
    if (p && !p.dead && p.invuln <= 0 && dist(c.x, c.y, p.x, p.y - 20) < e.radius + 12) {
      hurtPlayer(e.damage, e.x);
    }
  }
  updateProjectiles(dt);
  updateWarnings(dt);
  updatePickups(dt);
  updateShrines(dt);
  updateWave(dt);
  updateTimers(dt);
  if (G.comboT > 0) {
    G.comboT -= dt;
    if (G.comboT <= 0) G.combo = 0;
  }
}
function update(dt) {
  const raw = Math.min(dt, 0.05);
  G.time += raw;
  for (const k in TOUCH.glow) {
    TOUCH.glow[k] -= raw;
    if (TOUCH.glow[k] <= 0) delete TOUCH.glow[k];
  }
  G.shake *= Math.exp(-raw * 7);
  G.flash *= Math.exp(-raw * 8);
  if (G.banner) {
    G.banner.t -= raw;
    if (G.banner.t <= 0) G.banner = null;
  }
  if (G.mode === "pause") { G.pressed.clear(); return; }

  if (G.mode === "play" || G.mode === "dying") {
    let wdt = raw;
    if (G.hitStop > 0) { G.hitStop -= raw; wdt *= 0.12; }
    updateAmbient(raw);
    updateFx(wdt);
    updateDamage(wdt);
    if (G.mode === "play") updatePlay(wdt);
    else {
      const p = G.player;
      p.deathT += raw;
      updateTimers(raw);
      for (const e of G.enemies) updateEnemy(e, wdt);
      updateProjectiles(wdt);
      updateWarnings(wdt);
      updatePickups(wdt);
    }
  } else if (G.mode === "title") {
    updateAmbient(raw);
    updateFx(raw);
    updateDamage(raw);
  } else if (G.mode === "upgrade") {
    updateAmbient(raw);
    updateFx(raw);
    updateDamage(raw);
  } else if (G.mode === "gameover" || G.mode === "victory") {
    updateAmbient(raw);
    updateFx(raw);
    updateDamage(raw);
    updateTimers(raw);
  }
  G.pressed.clear();
}

// ------------------------------------------------------------------ draw: world
function drawShadow(f, x, y, rw, a = 0.65) {
  const p = painterFor(f);
  p.place(0, 0);
  p.ellipse(x, y, rw, Math.max(2, rw * 0.3), INK, a);
}
function drawPlayer(f) {
  const p = G.player;
  if (!p) return;
  if (p.dead && p.deathT > 1.1) return;
  const bob = p.grounded && Math.abs(p.vx) > 8 ? 0 : 0;
  for (const a of p.afterimages) {
    drawHero(f, a.x, a.y - bob, p.facing < 0, a.pose, 0.42, hex("#5fd8ff"));
  }
  drawShadow(f, p.x, p.y, 13, 0.6);
  // The body stays solid: i-frames are shown by a shield ring, never by fading him out.
  const alpha = p.dead ? Math.max(0, 1 - p.deathT / 1.1) : 1;
  drawHero(f, p.x, p.y - bob, p.facing < 0, p.pose, alpha);
  if (!p.dead && p.invuln > 0) {
    const pl = painterFor(f);
    pl.place(0, 0);
    pl.ellipse(p.x, p.y, 15, 4, C.cyan, 0.35 + 0.22 * Math.sin(G.time * 14));
  }
}
function drawEnemies(f) {
  for (const e of G.enemies) {
    if (e.dead) continue;
    drawShadow(f, e.boss ? e.x : e.x, GY, e.boss ? 42 : e.radius * 0.85, e.boss ? 0.8 : 0.55);
    if (e.boss) {
      if (e.aura) {
        e.aura.options.x = e.x; e.aura.options.y = GY - 42;
        e.aura.draw(f, "back"); e.aura.draw(f, "front");
      }
      e.scaled.draw(f, e.x, e.y + e.def.offset * e.def.scale);
    } else {
      e.inst.draw(f, "front");
    }
    if (!e.boss && e.hp < e.maxHp) {
      const w = 20, x = Math.round(e.x - w / 2), y = Math.round((e.fly ? e.y : e.y - 34) - 10);
      rectA(f, x, y, w, 3, C.ink, 0.7);
      rectA(f, x, y, Math.max(1, Math.round(w * e.hp / e.maxHp)), 2, C.red, 1);
    }
  }
}
function drawEnemyBack(f) {
  for (const e of G.enemies) {
    if (e.dead) continue;
    if (!e.boss) e.inst.draw(f, "back");
  }
}
function drawPickups(f) {
  for (const k of G.pickups) {
    drawShadow(f, k.x, GY, 8, 0.4);
    k.inst.draw(f, "back"); k.inst.draw(f, "front");
  }
}
function drawProjectiles(f) {
  for (const pr of G.projectiles) {
    pr.inst.draw(f, "back"); pr.inst.draw(f, "front");
  }
}
function drawWarnings(f) {
  for (const w of G.warnings) {
    const x = w.side < 0 ? 10 : W - 10, y = 150 + Math.sin(G.time * 20) * 3;
    const c = Math.floor(w.t * 18) % 2 ? C.red : C.gold;
    text(f, "!", x, y - 16, c, { font: FONT_BIG, scale: 2, align: "center", outline: INK });
    diamond(f, x, y, c, 3);
    rectA(f, x - 12, y - 2, 24, 2, c, 0.7);
  }
}
function drawShrines(f) {
  if (G.mode !== "play" && G.mode !== "dying") return;
  for (const s of SHRINES) {
    const st = G.shrines[s.id];
    if (!st) continue;
    const x = s.x, y = GY - 64;
    const c = st.used ? C.muted : s.color;
    text(f, st.used ? "EMPTY" : s.label, x, y, c, { font: FONT_MINI, align: "center", outline: INK });
    if (!st.used) {
      text(f, s.hint, x, y + 8, C.muted, { font: FONT_MINI, align: "center", outline: INK });
      if (st.stand > 0.02) {
        const w = 30;
        rectA(f, x - w / 2, y + 16, w, 3, C.ink, 0.8);
        rectA(f, x - w / 2, y + 16, Math.max(1, Math.round(w * Math.min(1, st.stand / s.time))), 1, s.color, 1);
      }
    }
  }
}
function drawDamage(f) {
  for (const d of G.damage) {
    const a = clamp(d.life / (d.max * 0.5));
    text(f, d.text, Math.round(d.x), Math.round(d.y), d.c, {
      font: FONT_MINI, scale: d.big ? 2 : 1, align: "center", outline: INK, a,
    });
  }
}
function drawWorld() {
  clearFrame(world);
  drawAmbient(world);
  drawFxBack(world);
  drawEnemyBack(world);
  drawWarnings(world);
  const idleFrame = ((Math.floor(G.time * 2.4) % 2) + 2) % 2;
  if (G.mode === "title") {
    const hx = Math.round(W * 0.192);
    drawShadow(world, hx, GY, 13, 0.6);
    drawHero(world, hx, GY, false, POSES.idle[idleFrame], 1);
    titleSlime.options.x = Math.round(W * 0.85);
    titleSlime.draw(world, "back");
    titleSlime.draw(world, "front");
  } else {
    drawEnemies(world);
    drawPlayer(world);
    drawPickups(world);
    drawProjectiles(world);
  }
  drawFxFront(world);
  drawDamage(world);
  drawShrines(world);
}

// ------------------------------------------------------------------ draw: UI
function bar(f, x, y, w, h, v, max, c, c2) {
  rect(f, x, y, w, h, C.ink);
  rect(f, x + 1, y + 1, w - 2, h - 2, mix(C.ink, c, 0.18));
  const n = Math.round((w - 2) * clamp(v / max));
  if (n > 0) {
    rect(f, x + 1, y + 1, n, h - 2, c);
    rect(f, x + 1, y + 1, n, 1, c2);
  }
}
const ICONS = {
  fire: { rows: ["..o..", ".ooo.", ".ohh.", "ohhho", "o.h.o"], pal: { o: C.ember, h: C.gold } },
  frost: { rows: ["..c..", ".c.c.", "ccccc", ".c.c.", "..c.."], pal: { c: C.cyan } },
  bolt: { rows: ["...c.", "..cc.", "..c..", ".cc..", ".c..."], pal: { c: C.purple } },
  meteor: { rows: [".oo..", "ohho.", "ohhho", ".ooo.", "..o.."], pal: { o: C.ember, h: C.gold } },
};
function drawIcon(f, kind, x, y, s = 1) {
  const ic = ICONS[kind];
  if (!ic) return;
  ic.rows.forEach((row, ry) => [...row].forEach((ch, rx) => {
    const c = ic.pal[ch];
    if (c) rectA(f, x + rx * s, y + ry * s, s, s, c, 1);
  }));
}
function drawHUD(f) {
  const p = G.player;
  if (!p) return;
  // vitals
  panel(f, 6, 6, 168, 42, { a: 0.78 });
  text(f, "HP", 12, 10, C.muted);
  bar(f, 12, 17, 154, 9, p.hp, p.maxHp, C.red, hex("#ff9a9e"));
  text(f, `${Math.ceil(p.hp)}/${p.maxHp}`, 162, 19, C.white, { align: "right", outline: INK });
  text(f, "MP", 12, 29, C.muted);
  bar(f, 12, 36, 122, 6, p.mana, p.maxMana, C.blue, C.cyan);

  // score / wave
  panel(f, W - 124, 6, 118, 50, { a: 0.78 });
  text(f, `SCORE ${G.score}`, W - 116, 10, C.text);
  text(f, `WAVE ${G.wave}/${WAVES.length}`, W - 116, 20, C.gold);
  text(f, `BEST ${G.high}`, W - 116, 30, C.muted);
  const foes = G.enemies.length + G.spawnQueue.length + G.warnings.length;
  text(f, `FOES ${foes}`, W - 116, 40, foes ? C.text : C.green);

  // boss bar
  const b = G.boss;
  if (b && !b.dead && G.bossDown === false) {
    const bw = 220, bx = W / 2 - bw / 2, by = 54;
    text(f, (ENEMY_TYPES.boss?.name ?? "The Hollow Eye").toUpperCase(), W / 2, by - 8, C.purple, { align: "center", outline: INK });
    rect(f, bx, by, bw, 7, C.ink);
    rect(f, bx + 1, by + 1, Math.max(0, Math.round((bw - 2) * clamp(b.hp / b.maxHp))), 5, C.red);
    rect(f, bx + 1, by + 1, Math.max(0, Math.round((bw - 2) * clamp(b.hp / b.maxHp))), 2, hex("#ff9a9e"));
  }

  if (G.combo > 1) {
    const a = clamp(G.comboT / 1.2);
    text(f, `x${G.combo} COMBO`, W / 2, 70, C.gold, { align: "center", outline: INK, scale: 1, a });
  }

  // spell bar (touch has its own buttons above the aim stick)
  if (!TOUCH.enabled) {
    const sw = 36, gap = 7, total = SPELLS.length * sw + (SPELLS.length - 1) * gap;
    const sx = Math.round(W / 2 - total / 2), sy = H - 36;
    SPELLS.forEach((s, i) => {
      const x = sx + i * (sw + gap);
      const cd = G.player.cds[s.id] ?? 0;
      const ready = cd <= 0 && G.player.mana >= s.mana;
      panel(f, x, sy, sw, 28, { a: 0.88, edge: ready ? hex(s.color) : C.edge });
      drawIcon(f, s.icon, x + 7, sy + 5);
      text(f, s.key, x + 3, sy + 2, C.muted);
      text(f, `${s.mana}`, x + sw - 4, sy + 21, ready ? C.cyan : C.muted, { align: "right" });
      if (cd > 0) {
        const frac = clamp(cd / (s.cd * G.player.cdMul));
        rectA(f, x + 1, sy + 1, sw - 2, Math.ceil((28 - 2) * frac), C.ink, 0.72);
        text(f, cd.toFixed(1), x + sw / 2, sy + 10, C.white, { align: "center" });
      }
    });
  }

  if (sound.muted) text(f, "MUTED", W - 8, H - 8, C.muted, { align: "right", outline: INK });

  // target marker when aiming is automatic
  if (!G.mouse.active && !G.player.dead) {
    const t = nearestEnemy(G.player.x, G.player.y - 30, 360);
    if (t) {
      const cc = enemyCenter(t), x = Math.round(cc.x), y = Math.round(cc.y), r = t.radius + 7;
      const c = C.cyan;
      rectA(f, x - r, y - r, 4, 1, c, 0.85); rectA(f, x + r - 3, y - r, 4, 1, c, 0.85);
      rectA(f, x - r, y + r, 4, 1, c, 0.85); rectA(f, x + r - 3, y + r, 4, 1, c, 0.85);
      rectA(f, x - r, y - r, 1, 4, c, 0.85); rectA(f, x - r, y + r - 3, 1, 4, c, 0.85);
      rectA(f, x + r, y - r, 1, 4, c, 0.85); rectA(f, x + r, y + r - 3, 1, 4, c, 0.85);
    }
  }
  // crosshair
  if (G.mouse.active && !G.player.dead) {
    const mx = Math.round(G.mouse.x), my = Math.round(G.mouse.y);
    const locked = G.enemies.some((e) => {
      const c = enemyCenter(e);
      return dist(mx, my, c.x, c.y) < 22;
    });
    const c = locked ? C.red : C.cyan;
    rectA(f, mx - 6, my, 4, 1, c, 0.9); rectA(f, mx + 3, my, 4, 1, c, 0.9);
    rectA(f, mx, my - 6, 1, 4, c, 0.9); rectA(f, mx, my + 3, 1, 4, c, 0.9);
    rectA(f, mx, my, 1, 1, C.white, 1);
  }
}

// ------------------------------------------------------------------ overlays
function drawBanner(f) {
  if (!G.banner) return;
  const t = G.banner.t / G.banner.max;
  const a = t > 0.8 ? (1 - t) / 0.2 : t < 0.25 ? t / 0.25 : 1;
  const y = 88 + (1 - Math.min(1, (1 - t) * 4)) * -10;
  text(f, G.banner.text, W / 2, y, C.gold, { font: FONT_BIG, scale: 3, align: "center", outline: INK, shadow: C.deep, a });
  text(f, G.banner.sub, W / 2, y + 26, C.muted, { align: "center", outline: INK, a });
}
function drawTitle(f) {
  // skyline flourish
  const cx = W / 2;
  text(f, "EMBERFALL", cx, 64, C.gold, { font: FONT_BIG, scale: 4, align: "center", outline: INK, shadow: hex("#3a1a12") });
  text(f, "A PIXELFX ARENA", cx, 104, C.cyan, { align: "center", outline: INK });
  text(f, `STYLE · ${STYLE.meta.name.toUpperCase()}`, cx, 116, C.purple, { align: "center", outline: INK });
  rectA(f, cx - 92, 96, 184, 1, C.edge2, 0.8);
  diamond(f, cx - 98, 96, C.gold, 2); diamond(f, cx + 98, 96, C.gold, 2);

  panel(f, 74, 130, W - 148, 54, { a: 0.72 });
  const help = TOUCH.enabled
    ? ["LEFT STICK MOVE · RIGHT STICK AIM", "STICKS APPEAR WHERE YOU TOUCH", "JUMP / DASH LEFT · SPELLS RIGHT", "II PAUSE"]
    : ["WASD / ARROWS  MOVE     SPACE  JUMP", "SHIFT  DASH     LMB / J  ARCANE BOLT", "1 FIREBALL   2 FROST NOVA   3 CHAIN   4 METEOR", "ESC PAUSE     M MUTE"];
  help.forEach((ln, i) => text(f, ln, cx, 140 + i * 10, i < 2 ? C.text : C.muted, { align: "center" }));

  const blink = Math.sin(G.time * 4) > -0.25;
  if (blink) text(f, TOUCH.enabled ? "TAP TO DESCEND" : "PRESS ENTER TO DESCEND", cx, 190, C.gold, { font: FONT_BIG, scale: 2, align: "center", outline: INK });
  text(f, `BEST ${G.high}`, cx, 212, C.muted, { align: "center", outline: INK });
  text(f, "F2 STYLE STUDIO", 8, H - 8, C.cyan, { outline: INK });
  text(f, "VISUALS: PIXELFX (MIT)", W - 8, H - 8, hex("#5d5478"), { align: "right" });
}
function drawUpgrade(f) {
  dimLight(f, 0.12);
  rectA(f, 0, 0, W, H, INK, 0.82);
  text(f, "CHOOSE A BOON", W / 2, 28, C.gold, { font: FONT_BIG, scale: 2, align: "center", outline: INK });
  text(f, `WAVE ${G.wave} CLEARED`, W / 2, 50, C.muted, { align: "center" });

  const w = 132, gap = 12, x0 = Math.round(W / 2 - (w * 3 + gap * 2) / 2), y = 72, h = 138;
  G.updateRects = [];
  G.upgradeChoices.forEach((u, i) => {
    const x = x0 + i * (w + gap);
    const hov = G.hover === i;
    panel(f, x, y, w, h, { a: 0.94, edge: hov ? C.gold : C.edge2 });
    if (hov) rectA(f, x + 1, y + 1, w - 2, h - 2, hex("#2a2140"), 0.6);
    text(f, String(i + 1), x + 6, y + 6, hov ? C.gold : C.muted);
    // little sigil
    diamond(f, x + w / 2, y + 28, hov ? C.gold : C.purple, 4);
    diamond(f, x + w / 2, y + 28, INK, 2);
    const lines = wrap(u.name, 16);
    lines.forEach((ln, j) => text(f, ln, x + w / 2, y + 40 + j * 8, hov ? C.white : C.text, { align: "center" }));
    const dy0 = y + 40 + lines.length * 8 + 8;
    text(f, u.desc, x + w / 2, dy0, C.cyan, { align: "center" });
    text(f, u.flavor, x + w / 2, dy0 + 10, C.muted, { align: "center" });
    text(f, `PICK ${i + 1}`, x + w / 2, y + h - 16, hov ? C.gold : C.muted, { align: "center" });
    const cnt = G.upgradeCounts[u.id] ?? 0;
    if (cnt > 0) text(f, `${cnt}`, x + w - 8, y + 6, C.muted, { align: "right" });
    G.updateRects.push({ x, y, w, h, i });
  });
  text(f, "PRESS 1 / 2 / 3 OR CLICK", W / 2, 228, C.muted, { align: "center" });
}
function drawPause(f) {
  dimLight(f, 0.12);
  rectA(f, 0, 0, W, H, INK, 0.8);
  const x = W / 2 - 145, y = 52, w = 290, h = 168;
  panel(f, x, y, w, h, { a: 0.96 });
  text(f, "PAUSED", W / 2, y + 18, C.gold, { font: FONT_BIG, scale: 3, align: "center", outline: INK });
  const lines = [
    "WASD / ARROWS .... MOVE",
    "SPACE ............ JUMP / DOUBLE JUMP",
    "SHIFT ............ DASH (INVINCIBLE)",
    "LMB / J .......... ARCANE BOLT",
    "1 2 3 4 .......... CAST SPELLS",
    "ESC / P / II ..... RESUME",
    "M ................ MUTE",
    "F2 ............... STYLE STUDIO",
  ];
  lines.forEach((ln, i) => text(f, ln, x + 26, y + 54 + i * 11, C.text));
  text(f, "THE HOLLOW EYE WAITS.", W / 2, y + h - 18, C.purple, { align: "center" });
}
function drawGameOver(f) {
  dimLight(f, 0.12);
  rectA(f, 0, 0, W, H, hex("#12060c"), 0.86);
  text(f, "YOU FELL", W / 2, 74, C.red, { font: FONT_BIG, scale: 4, align: "center", outline: INK, shadow: hex("#3a0a12") });
  text(f, `SCORE ${G.score}`, W / 2, 126, C.text, { font: FONT_BIG, scale: 2, align: "center", outline: INK });
  text(f, `BEST ${G.high}`, W / 2, 148, C.muted, { align: "center" });
  text(f, `FOES FELLED ${G.kills}   ·   WAVE ${G.wave}`, W / 2, 164, C.muted, { align: "center" });
  if (Math.sin(G.time * 4) > -0.3) text(f, "ENTER TO RISE AGAIN", W / 2, 200, C.gold, { font: FONT_BIG, scale: 2, align: "center", outline: INK });
  text(f, "ESC  TITLE", W / 2, 226, C.muted, { align: "center" });
}
function drawVictory(f) {
  dimLight(f, 0.18);
  rectA(f, 0, 0, W, H, hex("#0e0a06"), 0.8);
  text(f, "THE EYE IS CLOSED", W / 2, 62, C.gold, { font: FONT_BIG, scale: 3, align: "center", outline: INK, shadow: hex("#3a2406") });
  text(f, "EMBERFALL IS OVER — FOR NOW", W / 2, 106, C.cyan, { align: "center", outline: INK });
  text(f, `SCORE ${G.score}`, W / 2, 136, C.text, { font: FONT_BIG, scale: 2, align: "center", outline: INK });
  text(f, `BEST ${G.high}`, W / 2, 158, C.muted, { align: "center" });
  text(f, `FOES FELLED ${G.kills}`, W / 2, 172, C.muted, { align: "center" });
  if (Math.sin(G.time * 4) > -0.3) text(f, "ENTER TO PLAY AGAIN", W / 2, 204, C.gold, { font: FONT_BIG, scale: 2, align: "center", outline: INK });
}
// Tint the composed frame without punching holes in it. The frame's color buffer already holds every
// sprite and effect; pixels it never wrote fall back to the static backdrop.
function tintFrame(f, color, amount, edge = false, pattern = true) {
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (pattern && ((x + y) & 1) !== 0) continue;
      if (edge && !(x < 14 || x > W - 15 || y < 10 || y > H - 11)) continue;
      const i = y * W + x;
      const cur = f.color[i], ca = (cur >>> 24) / 255;
      let base;
      if (ca >= 1) base = cur;
      else if (ca <= 0) base = bgBuf[i] | 0xff000000;
      else base = mix(bgBuf[i] | 0xff000000, cur, ca);
      const out = mix(base, color, amount);
      f.color[i] = (255 << 24) | (out & 0xffffff);
    }
}
function dimLight(f, k) {
  const L = f.light;
  for (let i = 0; i < L.length; i++) {
    const l = L[i];
    if (!l) continue;
    const r = Math.round((l & 255) * k), g = Math.round(((l >>> 8) & 255) * k), b = Math.round(((l >>> 16) & 255) * k);
    L[i] = (255 << 24) | (b << 16) | (g << 8) | r;
  }
}
function drawVignette(f) {
  if (G.flash > 0.01) tintFrame(f, G.flashColor, clamp(G.flash) * 0.8, false, false);
  const p = G.player;
  if (p && p.hp < 30 && p.hp > 0 && G.mode === "play") {
    tintFrame(f, C.red, 0.22 + 0.12 * Math.sin(G.time * 6), true);
  }
}

// ------------------------------------------------------------------ touch overlay
function drawTouch(f) {
  if (!TOUCH.enabled) return;
  if (G.mode !== "play" && G.mode !== "dying" && G.mode !== "pause") return;
  const pl = painterFor(f);
  pl.place(0, 0);

  const paused = G.mode === "pause";
  pl.ellipse(PAUSE_BTN.x, PAUSE_BTN.y, PAUSE_BTN.r + 3, PAUSE_BTN.r + 3, C.panel, 0.65);
  text(f, paused ? ">" : "II", PAUSE_BTN.x, PAUSE_BTN.y - 3, paused ? C.gold : C.muted, { align: "center", outline: INK });
  if (paused) return;

  const drawStick = (s, hx, hy, label, color) => {
    if (!s.active) {
      // Compact hint: the real base appears under the finger when the stick starts.
      const r = 24;
      pl.ellipse(hx, hy, r, r, C.panel, 0.2);
      pl.ellipse(hx, hy, r - 5, r - 5, C.edge, 0.16);
      text(f, label, hx, hy - 3, C.muted, { align: "center", outline: INK, a: 0.75 });
      return;
    }
    const x = s.ox, y = s.oy;
    pl.ellipse(x, y, STICK.r, STICK.r, C.panel, 0.34);
    pl.ellipse(x, y, STICK.r - 7, STICK.r - 7, C.edge, 0.24);
    const kx = x + s.dx * STICK.r * 0.82;
    const ky = y + s.dy * STICK.r * 0.82;
    pl.ellipse(kx, ky, STICK.knob, STICK.knob, color, 0.62);
    pl.ellipse(kx, ky, STICK.knob - 5, STICK.knob - 5, C.ink, 0.55);
  };
  drawStick(TOUCH.move, Math.round(W * 0.16), H - 50, "MOVE", C.cyan);
  drawStick(TOUCH.aim, Math.round(W * 0.84), H - 50, "AIM", C.gold);

  // jump, dash and the four spells
  for (const b of TOUCH_BUTTONS) {
    const spell = b.spell ? SPELLS.find((s) => s.id === b.id) : null;
    const cd = spell ? (G.player?.cds[spell.id] ?? 0) : 0;
    const ready = !spell || (cd <= 0 && G.player && G.player.mana >= spell.mana);
    const glow = TOUCH.glow[b.id] ?? 0;
    pl.ellipse(b.x, b.y, b.r, b.r, C.panel, 0.55);
    pl.ellipse(b.x, b.y, b.r - 2, b.r - 2, ready ? (spell ? hex(spell.color) : b.color) : C.edge, glow > 0 ? 0.6 : 0.24);
    if (spell) {
      drawIcon(f, spell.icon, b.x - 5, b.y - 5, 2);
      if (cd > 0) text(f, cd.toFixed(1), b.x, b.y - 4, C.white, { align: "center", outline: INK });
      else text(f, spell.key, b.x + b.r - 7, b.y - b.r + 4, C.muted, { align: "center" });
    } else {
      text(f, b.label, b.x, b.y - 4, b.color, { align: "center", outline: INK });
    }
  }
}

// ------------------------------------------------------------------ render
function syncShell() {
  const playing = G.mode === "play" || G.mode === "dying" || G.mode === "upgrade";
  if (playing !== shellPlaying) {
    shellPlaying = playing;
    document.body.classList.toggle("playing", playing);
  }
  if (!TOUCH.enabled || !rotateEl) return;
  const blocked = innerHeight > innerWidth && !rotateEl.classList.contains("dismissed");
  if (blocked && G.mode === "play") {
    G.mode = "pause";
    resetTouch();
    rotatePaused = true;
  } else if (!blocked && rotatePaused) {
    rotatePaused = false;
    if (G.mode === "pause") G.mode = "play";
  }
}
function render() {
  syncShell();
  drawWorld();
  if (G.mode === "title") drawTitle(world);
  if (G.mode === "play" || G.mode === "dying" || G.mode === "upgrade" || G.mode === "pause") {
    drawHUD(world);
    drawBanner(world);
  }
  if (G.mode === "upgrade") drawUpgrade(world);
  if (G.mode === "pause") drawPause(world);
  if (G.mode === "gameover") drawGameOver(world);
  if (G.mode === "victory") drawVictory(world);
  if (TOUCH.enabled) drawTouch(world);
  drawVignette(world);

  canvas.style.cursor = (G.mode === "play" && G.mouse.active && !G.player?.dead) ? "none" : "default";
  composite(world, img.data, bgBuf);

  // screen shake moves the finished picture (integer CSS px, so it stays crisp)
  if (G.shake > 0.2 && G.mode !== "pause") {
    const sx = Math.round(Math.sin(G.time * 51) * G.shake) * viewScale;
    const sy = Math.round(Math.cos(G.time * 43) * G.shake * 0.7) * viewScale;
    canvas.style.transform = `translate(${sx}px, ${sy}px)`;
  } else canvas.style.transform = "translate(0px, 0px)";

  ctx.putImageData(img, 0, 0);
}

// ------------------------------------------------------------------ input
function toGame(e) {
  const r = canvas.getBoundingClientRect();
  return { x: clamp(((e.clientX - r.left) / r.width) * W, 0, W), y: clamp(((e.clientY - r.top) / r.height) * H, 0, H) };
}
function hitTouch(g, c, pad = 8) {
  return dist(g.x, g.y, c.x, c.y) <= c.r + pad;
}
function updateStick(s, g) {
  const dx = clamp((g.x - s.ox) / STICK.range, -1, 1);
  const dy = clamp((g.y - s.oy) / STICK.range, -1, 1);
  s.dx = dx;
  s.dy = dy;
  if (s !== TOUCH.aim) return;
  const p = G.player;
  if (!p || p.dead) { G.mouse.down = false; return; }
  const mag = Math.hypot(dx, dy);
  if (mag > STICK.dead) {
    const a = Math.atan2(dy, dx);
    G.mouse.x = p.x + Math.cos(a) * 150;
    G.mouse.y = p.y - 27 + Math.sin(a) * 150;
    G.mouse.active = true;
    G.mouse.down = true;
    G.mouse.lastMove = G.time;
  } else {
    G.mouse.down = false;
  }
}
function startStick(s, e, g) {
  s.id = e.pointerId;
  s.active = true;
  s.ox = g.x;
  s.oy = g.y;
  s.dx = 0;
  s.dy = 0;
  if (s === TOUCH.aim) G.mouse.down = false;
  try { canvas.setPointerCapture(e.pointerId); } catch { /* capture is optional */ }
  updateStick(s, g);
}
function resetStick(s) {
  s.id = null;
  s.active = false;
  s.dx = 0;
  s.dy = 0;
}
function resetTouch() {
  resetStick(TOUCH.move);
  resetStick(TOUCH.aim);
  G.mouse.down = false;
  G.mouse.active = false;
}
function touchDown(e, g) {
  if (G.mode === "title") { sound.play("click"); newGame(); return; }
  if (G.mode === "gameover" || G.mode === "victory") { sound.play("click"); newGame(); return; }
  if (G.mode === "upgrade") {
    for (const r of G.updateRects ?? []) if (g.x >= r.x && g.x < r.x + r.w && g.y >= r.y && g.y < r.y + r.h) { chooseUpgrade(r.i); return; }
    return;
  }
  if (G.mode === "pause") {
    if (hitTouch(g, PAUSE_BTN, 10)) { G.mode = "play"; sound.play("click"); }
    return;
  }
  if (G.mode !== "play") return;
  if (hitTouch(g, PAUSE_BTN, 10)) {
    G.mode = "pause";
    resetTouch();
    sound.play("click");
    return;
  }
  for (const b of TOUCH_BUTTONS) {
    if (!hitTouch(g, b)) continue;
    TOUCH.glow[b.id] = 0.12;
    if (b.code) { G.pressed.add(b.code); return; }
    castSpell(b.id, aimInfo());
    return;
  }
  // Floating sticks: the lower half of each side starts a stick wherever the finger lands.
  if (g.y > H * 0.30) {
    if (g.x < W / 2) {
      if (!TOUCH.move.id) startStick(TOUCH.move, e, g);
    } else if (!TOUCH.aim.id) {
      startStick(TOUCH.aim, e, g);
    }
  }
}
function touchMove(e, g) {
  if (TOUCH.move.id === e.pointerId) { updateStick(TOUCH.move, g); return; }
  if (TOUCH.aim.id === e.pointerId) updateStick(TOUCH.aim, g);
}
function endTouch(e) {
  if (TOUCH.move.id === e.pointerId) resetStick(TOUCH.move);
  if (TOUCH.aim.id === e.pointerId) {
    resetStick(TOUCH.aim);
    G.mouse.down = false;
    G.mouse.active = false;
  }
}
canvas.addEventListener("pointermove", (e) => {
  const g = toGame(e);
  if (e.pointerType === "touch") { touchMove(e, g); return; }
  G.mouse.x = g.x; G.mouse.y = g.y;
  G.mouse.active = true;
  G.mouse.lastMove = G.time;
  if (G.mode === "upgrade") {
    G.hover = -1;
    for (const r of G.updateRects ?? []) if (g.x >= r.x && g.x < r.x + r.w && g.y >= r.y && g.y < r.y + r.h) G.hover = r.i;
  }
});
canvas.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  if (e.pointerType === "touch") {
    enableTouchUI();
    sound.init();
    touchDown(e, toGame(e));
    return;
  }
  sound.init();
  const g = toGame(e);
  G.mouse.x = g.x; G.mouse.y = g.y; G.mouse.active = true; G.mouse.lastMove = G.time;
  if (G.mode === "title") { sound.play("click"); newGame(); return; }
  if (G.mode === "gameover" || G.mode === "victory") { sound.play("click"); newGame(); return; }
  if (G.mode === "upgrade") {
    for (const r of G.updateRects ?? []) if (g.x >= r.x && g.x < r.x + r.w && g.y >= r.y && g.y < r.y + r.h) { chooseUpgrade(r.i); return; }
    return;
  }
  if (G.mode === "play") G.mouse.down = true;
});
addEventListener("pointerup", (e) => {
  if (e.pointerType === "touch") endTouch(e);
  else G.mouse.down = false;
});
addEventListener("pointercancel", (e) => {
  if (e.pointerType === "touch") endTouch(e);
  else G.mouse.down = false;
});
canvas.addEventListener("contextmenu", (e) => e.preventDefault());

addEventListener("keydown", (e) => {
  const code = e.code;
  if (["Space", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Tab"].includes(code)) e.preventDefault();
  sound.init();
  if (!e.repeat) G.pressed.add(code);
  G.keys.add(code);
  if (code === "KeyM" && !e.repeat) {
    sound.toggleMute();
    flash(0.05, C.white);
  }
  if (code === "F2" && !e.repeat) {
    e.preventDefault();
    const url = "studio.html#style=" + encodeURIComponent(JSON.stringify(STYLE));
    window.open(url, "_blank");
    return;
  }
  if (G.mode === "title" && (code === "Enter" || code === "NumpadEnter")) { newGame(); return; }
  if ((G.mode === "gameover" || G.mode === "victory")) {
    if (code === "Enter" || code === "NumpadEnter" || code === "Space") { newGame(); return; }
    if (code === "Escape") { G.mode = "title"; return; }
  }
  if (G.mode === "upgrade") {
    if (code === "Digit1") chooseUpgrade(0);
    if (code === "Digit2") chooseUpgrade(1);
    if (code === "Digit3") chooseUpgrade(2);
    return;
  }
  if (G.mode === "play" && (code === "Escape" || code === "KeyP") && !e.repeat) { G.mode = "pause"; resetTouch(); return; }
  if (G.mode === "pause" && (code === "Escape" || code === "KeyP") && !e.repeat) { G.mode = "play"; return; }
});
addEventListener("keyup", (e) => { G.keys.delete(e.code); });
addEventListener("blur", () => {
  G.keys.clear(); resetTouch();
  if (G.mode === "play") G.mode = "pause";
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) resetTouch();
});

// ------------------------------------------------------------------ title decorative slime
const titleSlime = createFx(FX.slime, { x: Math.round(W * 0.85), y: GY, seed: 4 });

// ------------------------------------------------------------------ loop
let last = performance.now();
let dprSeen = window.devicePixelRatio || 1;
let dprCheck = 0;
function frame(now) {
  // Schedule first: an exception in update/render must not stop the loop for good.
  requestAnimationFrame(frame);
  // Some browsers change DPR (zoom, moving monitors) without firing resize or resolution MQ.
  if ((++dprCheck & 31) === 0 && (window.devicePixelRatio || 1) !== dprSeen) {
    dprSeen = window.devicePixelRatio || 1;
    resize();
    watchDpr();
  }
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  if (G.mode === "title") titleSlime.update(dt);
  update(dt);
  render();
}
requestAnimationFrame(frame);


