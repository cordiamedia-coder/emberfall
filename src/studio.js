// EMBERFALL Style Studio: edits the runtime style in localStorage, with pixelfx previews.
import {
  createFrame, clearFrame, createFx, composite, posed, READY, hex,
} from "../vendor/pixelfx/core/index.js";
import {
  DEFAULT_STYLE, PLAYER_PALETTES, HERO_SOURCES,
  loadStyle, saveStyle, clearStyle, normalizeStyle, exportStyleText, buildHeroTint,
} from "./style.js";
import {
  VISUALS, PALETTES, PALETTE_NAMES, ENEMY_VISUALS, visualOptions, getVisual,
} from "./fx-registry.js";
import { UPGRADES } from "./data.js";

const TYPES = ["slime", "bat", "eyeball", "ghost", "skull"];
const SPELL_IDS = ["fire", "frost", "chain", "meteor"];
const SPELL_KEYS = { fire: "1", frost: "2", chain: "3", meteor: "4" };
const EVENT_LABELS = {
  hit: "Impacto normal",
  crit: "Crítico",
  death: "Muerte",
  levelUp: "Subida de nivel",
  dashOut: "Dash: salida",
  dashIn: "Dash: llegada",
  spawn: "Aparición de enemigo",
  playerHit: "Jugador golpeado",
  pickup: "Recoger objeto",
  heal: "Curación / vampirismo",
  deathSpark: "Chispa al morir",
  shrine: "Santuario",
  bossDeath: "Muerte del jefe",
  bossBurst: "Explosión del jefe",
  enemyOrb: "Proyectil enemigo",
  portal: "Portal",
  bossStrike: "Rayo del jefe",
};
const PALETTE_LABELS = {
  ink: "Tinta", a: "Luz", b: "Armadura", c: "Sombra", d: "Sombra 2",
  e: "Núcleo", f: "Núcleo 2", g: "Profundo", j: "Contorno", mark: "Marca",
};
const HERO_POSES = [
  { ...READY, crouch: 3, lean: 1.5, fx: 10, bx: 8, ffx: 8, ffy: -3, fbx: -6, fby: -7 },
  { ...READY, crouch: 2, lean: 1.5, fx: 8, bx: 9, ffx: 2, ffy: -2, fbx: 0, fby: -4 },
  { ...READY, crouch: 3, lean: 1.5, fx: 7, bx: 10, ffx: -6, ffy: -7, fbx: 8, fby: -3 },
  { ...READY, crouch: 2, lean: 1.5, fx: 9, bx: 8, ffx: 0, ffy: -4, fbx: 2, fby: -2 },
];

const clone = (v) => JSON.parse(JSON.stringify(v));
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
const clamp = (v, a, b) => Math.min(b, Math.max(a, Number(v) || 0));
const setPath = (obj, path, value) => {
  const parts = path.split(".");
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = /^\d+$/.test(parts[i]) ? Number(parts[i]) : parts[i];
    cur = cur[key];
  }
  const last = parts[parts.length - 1];
  cur[/^\d+$/.test(last) ? Number(last) : last] = value;
};
const getPath = (obj, path) => path.split(".").reduce((o, k) => o?.[/^\d+$/.test(k) ? Number(k) : k], obj);

let style = loadStyle();
let tab = "player";
let preview = { kind: "bolt" };
let dirty = false;

const $ = (sel) => document.querySelector(sel);
const panel = $("#panel");
const tabs = $("#tabs");
const toastEl = $("#toast");

const panelMessages = [];
function toast(msg, ms = 2200) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => toastEl.classList.remove("show"), ms);
}
function markDirty() {
  dirty = true;
  const d = $("#dirty");
  d.textContent = "SIN GUARDAR";
  d.classList.add("on");
}
function markClean() {
  dirty = false;
  const d = $("#dirty");
  d.textContent = "SIN CAMBIOS";
  d.classList.remove("on");
}

// ------------------------------------------------------------------ HTML helpers
function field(label, control, full = false) {
  return `<label class="field"${full ? ' style="grid-column:1/-1"' : ""}>${esc(label)}${control}</label>`;
}
function numField(label, path, value, min, max, step = 1) {
  return field(label, `<input type="number" data-path="${path}" value="${esc(value)}" min="${min}" max="${max}" step="${step}">`);
}
function textField(label, path, value, maxlength = 80) {
  return field(label, `<input type="text" data-path="${path}" value="${esc(value)}" maxlength="${maxlength}">`);
}
function colorField(label, path, value) {
  return field(label, `<input type="color" data-path="${path}" value="${esc(value)}">`);
}
function selectField(label, path, value, items) {
  return field(label, `<select data-path="${path}">${items.map((i) => `<option value="${esc(i.id)}"${i.id === value ? " selected" : ""}>${esc(i.label)}</option>`).join("")}</select>`);
}
function visualField(label, path, value, previewKind, previewId) {
  const groups = visualOptions();
  const opts = groups.map((g) => `<optgroup label="${esc(g.label)}">${g.items.map((i) => `<option value="${esc(i.id)}"${i.id === value ? " selected" : ""}>${esc(i.label)}</option>`).join("")}</optgroup>`).join("");
  return field(label, `<select data-path="${path}" data-preview-kind="${previewKind}" data-preview-id="${previewId}">${opts}</select>`);
}
function paletteField(label, path, value, previewKind, previewId) {
  return field(label, `<select data-path="${path}" data-preview-kind="${previewKind}" data-preview-id="${previewId}">${PALETTE_NAMES.map((n) => `<option value="${n}"${n === value ? " selected" : ""}>${esc(n)}</option>`).join("")}</select>`);
}
function previewButton(kind, id, label = "VER") {
  return `<button class="small" data-action="preview" data-kind="${kind}" data-id="${id}">${label}</button>`;
}
function waveCounts(w) {
  const map = Object.fromEntries((w.entries ?? []).map(([t, n]) => [t, n]));
  return `<div class="counts">${TYPES.map((t) => `<label>${esc(DEFAULT_STYLE.enemies[t].name)}<input type="number" data-wave="${style.waves.indexOf(w)}" data-etype="${t}" value="${map[t] ?? 0}" min="0" max="40" step="1"></label>`).join("")}</div>`;
}

// ------------------------------------------------------------------ sections
function playerSection() {
  const p = style.player;
  const preset = Object.entries(PLAYER_PALETTES).find(([, v]) => Object.keys(HERO_SOURCES).every((k) => v[k]?.toLowerCase() === p.palette[k]?.toLowerCase()));
  const presetOpts = (preset ? "" : `<option value="" selected>Personalizada</option>`) +
    Object.keys(PLAYER_PALETTES).map((n) => `<option value="${esc(n)}"${preset?.[0] === n ? " selected" : ""}>${esc(n)}</option>`).join("");
  return `
    <p class="section-title">IDENTIDAD DEL ESTILO</p>
    <div class="card">
      <div class="grid">
        ${textField("Nombre del estilo", "meta.name", style.meta.name, 24)}
        ${textField("Autor", "meta.author", style.meta.author, 28)}
      </div>
      <p class="hint" style="margin-top:10px">El nombre aparece en la pantalla de título del juego.</p>
    </div>
    <p class="section-title">PERSONAJE</p>
    <div class="card">
      <h3>Estadísticas base</h3>
      <p class="hint">Las mejoras de la partida se aplican encima de estos valores.</p>
      <div class="grid">
        ${textField("Nombre", "player.name", p.name, 24)}
        ${numField("Vida máxima", "player.hp", p.hp, 20, 9999)}
        ${numField("Maná máximo", "player.mana", p.mana, 0, 9999)}
        ${numField("Regeneración MP/s", "player.regen", p.regen, 0, 200, 0.1)}
        ${numField("Velocidad", "player.speed", p.speed, 40, 400, 1)}
        ${numField("Multiplicador daño", "player.damage", p.damage, 0.1, 20, 0.05)}
        ${numField("Prob. crítico %", "player.critPct", Math.round(p.crit * 100), 0, 100, 1)}
        ${numField("Cooldown dash (s)", "player.dashCd", p.dashCd, 0.1, 8, 0.05)}
      </div>
      <p class="note" style="margin-top:8px">El crítico se guarda como 0–1; el campo muestra el porcentaje.</p>
    </div>
    <div class="card">
      <h3>Paleta del personaje</h3>
      <p class="hint">Repinta las diez zonas del rig de pixelfx. El cambio se ve al instante en la vista previa.</p>
      <div class="grid">
        ${field("Paleta predefinida", `<select data-action="player-preset">${presetOpts}</select>`, true)}
      </div>
      <div class="swatches" style="margin-top:10px">
        ${Object.keys(HERO_SOURCES).map((k) => `<label>${esc(PALETTE_LABELS[k] ?? k)}<input type="color" data-path="player.palette.${k}" value="${esc(p.palette[k])}"></label>`).join("")}
      </div>
    </div>
    <div class="card">
      <h3>Rayo arcano (clic / J)</h3>
      <div class="grid">
        ${textField("Nombre", "bolt.name", style.bolt.name, 18)}
        ${numField("Daño", "bolt.damage", style.bolt.damage, 0, 500, 1)}
        ${numField("Velocidad", "bolt.speed", style.bolt.speed, 40, 1600, 5)}
        ${numField("Cooldown (s)", "bolt.cooldown", style.bolt.cooldown, 0.03, 4, 0.01)}
        ${numField("Radio", "bolt.radius", style.bolt.radius, 1, 80, 1)}
        ${numField("Luz", "bolt.light", style.bolt.light, 0, 3, 0.1)}
        ${colorField("Color HUD", "bolt.color", style.bolt.color)}
        ${visualField("Animación", "bolt.visual", style.bolt.visual, "bolt", "bolt")}
        ${paletteField("Paleta", "bolt.palette", style.bolt.palette, "bolt", "bolt")}
      </div>
    </div>`;
}

function spellCard(id, i) {
  const s = style.spells[id];
  const special = {
    fire: `${numField("Quemadura", "spells.fire.burn", s.burn, 0, 100, 0.1)}${numField("Velocidad proyectil", "spells.fire.speed", s.speed, 40, 1200, 5)}${numField("Radio explosión", "spells.fire.radius", s.radius, 8, 220, 1)}`,
    frost: `${numField("Radio", "spells.frost.radius", s.radius, 20, 260, 1)}${numField("Congelación (s)", "spells.frost.freeze", s.freeze, 0, 10, 0.1)}`,
    chain: `${numField("Saltos", "spells.chain.jumps", s.jumps, 1, 8, 1)}`,
    meteor: `${numField("Radio", "spells.meteor.radius", s.radius, 20, 260, 1)}${numField("Quemadura", "spells.meteor.burn", s.burn, 0, 100, 0.1)}${numField("Retardo (s)", "spells.meteor.delay", s.delay, 0, 3, 0.02)}`,
  }[id];
  const cast = id === "meteor" ? visualField("Círculo de casteo", "spells.meteor.cast", s.cast ?? "magic-circle", "spell", id) : "";
  return `
    <div class="spell">
      <div class="spell-head">
        <span class="key">${SPELL_KEYS[id]}</span>
        <b>${esc(s.name)}</b>
        ${previewButton("spell", id)}
      </div>
      <div class="grid tight">
        ${textField("Nombre", `spells.${id}.name`, s.name, 18)}
        ${numField("Maná", `spells.${id}.mana`, s.mana, 0, 200, 1)}
        ${numField("Cooldown (s)", `spells.${id}.cd`, s.cd, 0.1, 60, 0.1)}
        ${numField("Daño", `spells.${id}.damage`, s.damage, 0, 2000, 1)}
        ${numField("Luz", `spells.${id}.light`, s.light, 0, 3, 0.1)}
        ${colorField("Color HUD", `spells.${id}.color`, s.color)}
        ${visualField("Animación principal", `spells.${id}.visual`, s.visual, "spell", id)}
        ${paletteField("Paleta", `spells.${id}.palette`, s.palette, "spell", id)}
        ${visualField("Impacto / segundo efecto", `spells.${id}.impact`, s.impact, "spell", id)}
        ${paletteField("Paleta del impacto", `spells.${id}.impactPalette`, s.impactPalette, "spell", id)}
        ${cast}
        ${special}
      </div>
      <label class="field" style="margin-top:8px">Descripción${`<input type="text" data-path="spells.${id}.desc" value="${esc(s.desc)}" maxlength="120">`}</label>
    </div>`;
}

function powersSection() {
  return `
    <p class="section-title">PODERES</p>
    <div class="card">
      <p class="hint">Cada poder combina <b>estadísticas</b> con <b>animaciones de pixelfx</b>. Puedes elegir cualquier efecto del catálogo; los más adecuados están agrupados arriba. Pulsa <b>VER</b> para previsualizar el efecto de un poder.</p>
    </div>
    ${SPELL_IDS.map(spellCard).join("")}`;
}

function enemiesSection() {
  return `
    <p class="section-title">ENEMIGOS</p>
    <div class="card">
      <p class="hint">Los nombres y colores se usan en el juego; el jefe muestra su nombre en la barra superior. Su vida se multiplica por el ancho de la arena (hasta ×1.5), igual que la dificultad de las oleadas.</p>
      ${["slime", "bat", "eyeball", "ghost", "skull", "boss"].map((type) => {
        const e = style.enemies[type];
        const label = type === "boss" ? "JEFE FINAL" : DEFAULT_STYLE.enemies[type].name.toUpperCase();
        return `<div class="enemy">
          <div class="enemy-name">${esc(label)}<br><span style="color:var(--muted);font-size:9px">${esc(type)}</span></div>
          <div>
            <div class="grid tight">
              ${textField("Nombre", `enemies.${type}.name`, e.name, 24)}
              ${numField("Vida", `enemies.${type}.hp`, e.hp, 1, type === "boss" ? 50000 : 5000, 1)}
              ${numField("Daño", `enemies.${type}.damage`, e.damage, 0, 500, 0.5)}
              ${numField("Velocidad", `enemies.${type}.speed`, e.speed, 0, 400, 1)}
              ${numField("Radio", `enemies.${type}.radius`, e.radius, 4, 120, 1)}
              ${type === "boss"
                ? field("Animación", `<select disabled><option>Eyeball (jefe)</option></select>`)
                : selectField("Animación", `enemies.${type}.visual`, e.visual, Object.entries(ENEMY_VISUALS).map(([id, v]) => ({ id, label: v.label })))}
              ${paletteField("Paleta", `enemies.${type}.palette`, e.palette, "enemy", type)}
            </div>
            <div class="row" style="margin-top:8px">${previewButton("enemy", type, "PREVISUALIZAR")}</div>
          </div>
        </div>`;
      }).join("")}
    </div>`;
}

function wavesSection() {
  const waves = style.waves;
  const last = waves.length - 1;
  return `
    <p class="section-title">OLEADAS</p>
    <div class="card">
      <p class="hint">La última oleada es siempre el jefe. Añade oleadas antes de él; por seguridad no se puede quitar la última. En pantallas anchas el juego multiplica las cantidades, el máximo de vivos y el ritmo por el ancho de la arena (hasta ×1.5) para mantener la densidad.</p>
      <div class="row" style="margin-bottom:10px">
        <button data-action="wave-add">+ AÑADIR OLEADA</button>
        <span class="note">${waves.length} oleadas · el jefe siempre cierra la arena</span>
      </div>
      ${waves.map((w, i) => {
        const boss = i === last;
        return `<div class="wave">
          <div class="wave-head">
            <b>${boss ? "JEFE" : `OLEADA ${i + 1}`}</b>
            ${boss ? previewButton("wave", String(i), "VER JEFE") : `<button class="small danger" data-action="wave-del" data-wave="${i}">BORRAR</button>`}
            ${boss ? `<span class="note">El jefe final</span>` : ""}
          </div>
          <div class="grid tight">
            ${textField("Nombre", `waves.${i}.name`, w.name, 28)}
            ${field("Subtítulo", `<input type="text" data-path="waves.${i}.sub" value="${esc(w.sub)}" maxlength="60" style="grid-column:span 2">`)}
            ${!boss ? numField("Cada (s)", `waves.${i}.every`, w.every, 0.12, 5, 0.01) : ""}
            ${!boss ? numField("Máx. vivos", `waves.${i}.maxAlive`, w.maxAlive, 1, 30, 1) : ""}
          </div>
          ${!boss ? `<div style="margin-top:8px">${waveCounts(w)}</div>` : `<p class="note">Se invoca al jefe final. ${esc(w.sub)}</p>`}
        </div>`;
      }).join("")}
    </div>`;
}

function upgradesSection() {
  return `
    <p class="section-title">MEJORAS</p>
    <div class="card">
      <p class="hint">Ajusta los valores de cada carta, sus acumulaciones máximas y qué cartas entran en el mazo. La descripción se genera con esos valores y es la que verás en la partida.</p>
    </div>
    ${UPGRADES.map((u) => {
      const card = style.upgrades.cards[u.id];
      const text = u.text(card);
      const off = style.upgrades.disabled.includes(u.id);
      return `<div class="upgrade-card${off ? " off" : ""}">
        <div class="upgrade-head">
          <label><input type="checkbox" data-upgrade="${esc(u.id)}"${off ? "" : " checked"}><b>${esc(u.name)}</b></label>
          <span class="note">${esc(u.id)}</span>
        </div>
        <div class="grid tight">
          ${numField("Acumulaciones máx.", `upgrades.cards.${u.id}.max`, card.max, 1, 20, 1)}
          ${u.fields.map((f) => numField(f.label, `upgrades.cards.${u.id}.${f.key}`, card[f.key], f.min, f.max, f.step)).join("")}
        </div>
        <p class="note upgrade-desc" style="margin-top:8px">${esc(text.desc)} · ${esc(text.flavor)}</p>
      </div>`;
    }).join("")}`;
}

function worldSection() {
  return `
    <p class="section-title">SANTUARIOS Y EFECTOS</p>
    <div class="card">
      <h3>Santuarios</h3>
      <p class="hint">Se recargan al empezar cada oleada. El jugador debe quedarse quieto encima.</p>
      <div class="grid">
        ${["mana", "heal"].map((id) => {
          const s = style.shrines[id];
          return `${field(`Activar ${id.toUpperCase()}`, `<input type="checkbox" data-path="shrines.${id}.enabled"${s.enabled ? " checked" : ""}>`)}
            ${numField("Cantidad", `shrines.${id}.amount`, s.amount, 0, 500, 1)}
            ${numField("Tiempo quieto (s)", `shrines.${id}.time`, s.time, 0.1, 5, 0.05)}`;
        }).join("")}
      </div>
    </div>
    <div class="card">
      <h3>Animaciones de eventos</h3>
      <p class="hint">Elige qué efecto y paleta se usa al golpear, morir, subir de nivel, hacer dash, etc.</p>
      ${Object.keys(style.events).map((id) => {
        const e = style.events[id];
        return `<div class="event-row">
          <div class="name">${esc(EVENT_LABELS[id] ?? id)}</div>
          ${visualField("Efecto", `events.${id}.visual`, e.visual, "event", id)}
          ${paletteField("Paleta", `events.${id}.palette`, e.palette, "event", id)}
          ${numField("Luz", `events.${id}.light`, e.light, 0, 3, 0.1)}
          ${previewButton("event", id, "VER")}
        </div>`;
      }).join("")}
    </div>
    <div class="card">
      <h3>Audio</h3>
      <div class="grid">
        ${field("Volumen general", `<input type="range" data-path="audio.volume" value="${style.audio.volume}" min="0" max="1" step="0.01"><span class="note">${Math.round(style.audio.volume * 100)}%</span>`)}
      </div>
    </div>
  `;
}

function advancedSection() {
  return `
    <p class="section-title">AVANZADO</p>
    <div class="card">
      <div class="row" style="margin-bottom:10px">
        <button data-action="random">ALEATORIO VISUAL</button>
        <button data-action="copy-link">COPIAR LINK</button>
        <button data-action="reset" class="danger">VOLVER AL ESTILO BASE</button>
        <button data-action="apply-json">APLICAR JSON</button>
      </div>
      <label class="field">Estilo completo (JSON)<textarea id="json" spellcheck="false">${esc(exportStyleText(style))}</textarea></label>
      <p class="note" style="margin-top:8px">El JSON importado se valida y se limita a valores seguros. Exporta desde aquí para compartir un estilo.</p>
    </div>`;
}

function renderTabs() {
  const items = [
    ["player", "PERSONAJE"],
    ["powers", "PODERES"],
    ["enemies", "ENEMIGOS"],
    ["waves", "OLEADAS"],
    ["upgrades", "MEJORAS"],
    ["world", "MUNDO / FX"],
    ["advanced", "AVANZADO"],
  ];
  tabs.innerHTML = items.map(([id, label]) => `<button data-tab="${id}" class="${tab === id ? "active" : ""}">${label}</button>`).join("");
}
function renderPanel() {
  panel.innerHTML = tab === "player" ? playerSection()
    : tab === "powers" ? powersSection()
    : tab === "enemies" ? enemiesSection()
    : tab === "waves" ? wavesSection()
    : tab === "upgrades" ? upgradesSection()
    : tab === "world" ? worldSection()
    : advancedSection();
}
function render() {
  renderTabs();
  renderPanel();
  updateHeroMeta();
  refreshPreview();
}

// ------------------------------------------------------------------ preview
const heroCanvas = $("#heroPreview");
const heroCtx = heroCanvas.getContext("2d", { alpha: false });
const fxCanvas = $("#fxPreview");
const fxCtx = fxCanvas.getContext("2d", { alpha: false });
const heroFrame = createFrame(heroCanvas.width, heroCanvas.height);
const heroImg = heroCtx.createImageData(heroCanvas.width, heroCanvas.height);
const fxFrame = createFrame(fxCanvas.width, fxCanvas.height);
const fxImg = fxCtx.createImageData(fxCanvas.width, fxCanvas.height);
let previewFx = null;
let previewKey = "";
let previewMetaText = "";

function heroPaletteMap() {
  return buildHeroTint(style.player.palette);
}
function drawHeroPreview(t) {
  const w = heroFrame.w, h = heroFrame.h;
  clearFrame(heroFrame);
  for (let y = 194; y < h; y++)
    for (let x = 0; x < w; x++)
      heroFrame.color[y * w + x] = y < 198 ? hex("#241d38") : hex("#161124");
  const pose = HERO_POSES[Math.floor((t * 5.5) % 4)];
  const r = posed(pose);
  const tint = heroPaletteMap();
  const S = 4, ox = Math.round(w / 2), oy = 196;
  for (let i = 0; i < r.n; i++) {
    const c = tint.get(r.color[i]) ?? r.color[i];
    const x0 = ox + Math.round(r.xs[i]) * S;
    const y0 = oy + Math.round(r.ys[i]) * S;
    for (let dy = 0; dy < S; dy++) {
      const y = y0 + dy;
      if (y < 0 || y >= h) continue;
      for (let dx = 0; dx < S; dx++) {
        const x = x0 + dx;
        if (x >= 0 && x < w) heroFrame.color[y * w + x] = c;
      }
    }
  }
  composite(heroFrame, heroImg.data, hex("#0b0812"));
  heroCtx.putImageData(heroImg, 0, 0);
}
function updateHeroMeta() {
  $("#heroMeta").innerHTML = `<b>${esc(style.meta.name)}</b> · ${esc(style.player.name)}<br>HP ${style.player.hp} · MP ${style.player.mana} · daño ×${style.player.damage} · crítico ${Math.round(style.player.crit * 100)}%`;
}
function previewSpec() {
  if (preview.kind === "bolt") {
    return { key: `bolt:${style.bolt.visual}:${style.bolt.palette}`, visual: style.bolt.visual, palette: style.bolt.palette, label: style.bolt.name };
  }
  if (preview.kind === "spell") {
    const s = style.spells[preview.id] ?? style.spells.fire;
    return { key: `spell:${preview.id}:${s.visual}:${s.palette}`, visual: s.visual, palette: s.palette, label: s.name };
  }
  if (preview.kind === "event") {
    const e = style.events[preview.id] ?? style.events.hit;
    return { key: `event:${preview.id}:${e.visual}:${e.palette}`, visual: e.visual, palette: e.palette, label: `${EVENT_LABELS[preview.id] ?? preview.id} · ${getVisual(e.visual).label}` };
  }
  if (preview.kind === "enemy") {
    const type = preview.id;
    const e = style.enemies[type] ?? style.enemies.slime;
    const visualId = type === "boss" ? "eyeball" : (e.visual in ENEMY_VISUALS ? e.visual : "slime");
    const vis = ENEMY_VISUALS[visualId];
    return { key: `enemy:${type}:${visualId}:${e.palette}`, visual: visualId, palette: e.palette, label: `${e.name} · ${vis.label}`, enemy: vis };
  }
  if (preview.kind === "wave") {
    return { key: `wave:${preview.id}:${style.enemies.boss.palette}`, visual: "eyeball", palette: style.enemies.boss.palette, label: `JEFE · ${style.enemies.boss.name}`, enemy: ENEMY_VISUALS.eyeball };
  }
  return { key: "bolt:energy-disc:arcane", visual: "energy-disc", palette: "arcane", label: "Arcane bolt" };
}
function refreshPreview() {
  const spec = previewSpec();
  previewMetaText = spec.label;
  $("#fxMeta").innerHTML = `<b>${esc(spec.label)}</b><br>efecto ${esc(spec.visual)} · paleta ${esc(spec.palette)}`;
  if (previewKey === spec.key) return;
  previewKey = spec.key;
  const v = spec.enemy ?? VISUALS[spec.visual] ?? getVisual("hit-spark");
  previewFx = {
    inst: createFx(v.mod, {
      x: 160, y: 174, palette: PALETTES[spec.palette] ?? PALETTES.fire, seed: 7, light: 1,
    }),
    age: 0,
  };
}
function drawFxPreview(dt) {
  const w = fxFrame.w, h = fxFrame.h;
  clearFrame(fxFrame);
  for (let y = 164; y < h; y++)
    for (let x = 0; x < w; x++)
      fxFrame.color[y * w + x] = y < 168 ? hex("#1c1730") : hex("#100d1c");
  if (previewFx) {
    previewFx.age += dt;
    previewFx.inst.update(dt);
    previewFx.inst.draw(fxFrame, "back");
    previewFx.inst.draw(fxFrame, "front");
    if (previewFx.inst.done() && previewFx.age > 0.45) {
      const spec = previewSpec();
      const v = spec.enemy ?? VISUALS[spec.visual] ?? getVisual("hit-spark");
      previewFx = {
        inst: createFx(v.mod, { x: 160, y: 174, palette: PALETTES[spec.palette] ?? PALETTES.fire, seed: 7 + Math.random() * 20, light: 1 }),
        age: 0,
      };
    }
  }
  composite(fxFrame, fxImg.data, hex("#0b0812"));
  fxCtx.putImageData(fxImg, 0, 0);
}
let lastFrame = performance.now();
function previewLoop(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  drawHeroPreview(now / 1000);
  drawFxPreview(dt);
  requestAnimationFrame(previewLoop);
}
requestAnimationFrame(previewLoop);

// ------------------------------------------------------------------ events
function setPreview(kind, id) {
  preview = { kind, id };
  refreshPreview();
}
function updateBasics(el) {
  if (el.dataset.previewKind) setPreview(el.dataset.previewKind, el.dataset.previewId);
}
function setPlayerPreset(name) {
  const p = PLAYER_PALETTES[name];
  if (!p) return;
  style.player.palette = clone(p);
  markDirty();
  renderPanel();
  refreshPreview();
}
function addWave() {
  if (style.waves.length >= 12) return toast("Máximo 12 oleadas");
  const boss = style.waves.pop();
  style.waves.push({
    name: "NUEVA OLEADA", sub: "define sus enemigos",
    entries: [["slime", 6]], every: 0.5, maxAlive: 8, boss: false,
  });
  style.waves.push(boss);
  markDirty();
  renderPanel();
}
function deleteWave(i) {
  if (style.waves.length <= 2) return toast("Debe quedar al menos una oleada normal");
  style.waves.splice(i, 1);
  markDirty();
  renderPanel();
}
function updateWaveCount(el) {
  const wi = Number(el.dataset.wave), type = el.dataset.etype;
  const w = style.waves[wi];
  if (!w || w.boss) return;
  const n = clamp(el.value, 0, 40);
  w.entries = (w.entries ?? []).filter(([t]) => t !== type);
  if (n > 0) w.entries.push([type, n]);
  markDirty();
}
function applyJson() {
  try {
    const next = normalizeStyle(JSON.parse($("#json").value));
    style = next;
    dirty = true;
    markDirty();
    render();
    toast("JSON aplicado");
  } catch (e) {
    toast("JSON inválido: " + e.message, 4000);
  }
}
function exportJson() {
  const text = exportStyleText(style);
  const blob = new Blob([text], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "emberfall-style.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast("Estilo exportado");
}
function importJson(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      style = normalizeStyle(JSON.parse(reader.result));
      dirty = true;
      markDirty();
      render();
      toast("Estilo importado");
    } catch (e) {
      toast("No se pudo importar: " + e.message, 4000);
    }
  };
  reader.readAsText(file);
}
function save(play) {
  style = saveStyle(style);
  markClean();
  render();
  toast("Estilo guardado");
  if (play) {
    // The hash works even when file:// localStorage is isolated. Keep window.open inside the
    // click gesture: mobile browsers block it when delayed by a timer.
    const url = "emberfall.html#style=" + encodeURIComponent(exportStyleText(style));
    const win = window.open(url, "_blank");
    if (!win) window.location.href = url;
  }
}
function reset() {
  if (!confirm("¿Volver al estilo base? Se perderán los cambios no exportados.")) return;
  style = normalizeStyle(DEFAULT_STYLE);
  clearStyle();
  markClean();
  render();
  toast("Estilo base restaurado");
}
function randomVisual() {
  const palettes = PALETTE_NAMES.filter((n) => !["ink", "white", "black"].includes(n));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const preset = pick(Object.keys(PLAYER_PALETTES));
  style.player.palette = clone(PLAYER_PALETTES[preset]);
  for (const id of SPELL_IDS) {
    style.spells[id].palette = pick(palettes);
    style.spells[id].impactPalette = pick(palettes);
    style.spells[id].visual = pick(Object.keys(VISUALS));
    style.spells[id].impact = pick(Object.keys(VISUALS));
  }
  for (const id of Object.keys(style.events)) style.events[id].palette = pick(palettes);
  for (const type of ["slime", "bat", "eyeball", "ghost", "skull", "boss"]) style.enemies[type].palette = pick(palettes);
  style = normalizeStyle(style);
  markDirty();
  render();
  toast("Paletas y animaciones aleatorias");
}

function updateUpgradeText(el) {
  const id = el.dataset.path.split(".")[2];
  const u = UPGRADES.find((x) => x.id === id);
  const card = style.upgrades.cards[id];
  const out = el.closest(".upgrade-card")?.querySelector(".upgrade-desc");
  if (!u || !card || !out) return;
  const t = u.text(card);
  out.textContent = `${t.desc} · ${t.flavor}`;
}

// ------------------------------------------------------------------ input
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-action]");
  if (!b) return;
  const a = b.dataset.action;
  if (a === "save") save(false);
  if (a === "save-play") save(true);
  if (a === "export") exportJson();
  if (a === "copy-link") {
    const url = new URL("emberfall.html#style=" + encodeURIComponent(exportStyleText(style)), location.href).href;
    if (!navigator.clipboard?.writeText) return toast("El navegador no permite copiar; usa EXPORTAR");
    navigator.clipboard.writeText(url).then(() => toast("Enlace con tu estilo copiado"), () => toast("No se pudo copiar el enlace"));
  }
  if (a === "import") $("#importFile").click();
  if (a === "reset") reset();
  if (a === "random") randomVisual();
  if (a === "apply-json") applyJson();
  if (a === "wave-add") addWave();
  if (a === "wave-del") deleteWave(Number(b.dataset.wave));
  if (a === "preview") setPreview(b.dataset.kind, b.dataset.id);
});
tabs.addEventListener("click", (e) => {
  const b = e.target.closest("[data-tab]");
  if (!b) return;
  tab = b.dataset.tab;
  if (tab === "powers") setPreview("spell", "fire");
  else if (tab === "enemies") setPreview("enemy", "slime");
  else if (tab === "waves") setPreview("wave", "0");
  else if (tab === "world") setPreview("event", "hit");
  else if (tab === "player") setPreview("bolt");
  render();
});
$("#importFile").addEventListener("change", (e) => {
  const file = e.target.files?.[0];
  if (file) importJson(file);
  e.target.value = "";
});
panel.addEventListener("input", (e) => {
  const el = e.target;
  if (el.dataset.path) {
    let v;
    if (el.type === "checkbox") v = el.checked;
    else if (el.type === "number" || el.type === "range") v = Number(el.value);
    else v = el.value;
    if (el.dataset.path === "player.critPct") {
      style.player.crit = clamp(v, 0, 100) / 100;
    } else {
      setPath(style, el.dataset.path, v);
    }
    markDirty();
    updateBasics(el);
    refreshPreview();
    if (el.dataset.path.startsWith("upgrades.cards.")) updateUpgradeText(el);
    if (el.dataset.path === "audio.volume") {
      const pct = Math.round(Number(el.value) * 100);
      const note = el.parentElement?.querySelector(".note");
      if (note) note.textContent = pct + "%";
    }
    return;
  }
  if (el.dataset.wave !== undefined) {
    updateWaveCount(el);
    return;
  }
  if (el.dataset.upgrade) {
    const id = el.dataset.upgrade;
    if (el.checked) style.upgrades.disabled = style.upgrades.disabled.filter((x) => x !== id);
    else if (!style.upgrades.disabled.includes(id)) style.upgrades.disabled.push(id);
    if (style.upgrades.disabled.length >= UPGRADES.length) {
      el.checked = true;
      style.upgrades.disabled = style.upgrades.disabled.filter((x) => x !== id);
      toast("Debe quedar al menos una mejora activa");
    }
    markDirty();
    el.closest(".upgrade-card")?.classList.toggle("off", !el.checked);
    return;
  }
});
panel.addEventListener("change", (e) => {
  const el = e.target;
  if (el.dataset.action === "player-preset") {
    setPlayerPreset(el.value);
    return;
  }
  if (el.dataset.previewKind) {
    setPreview(el.dataset.previewKind, el.dataset.previewId);
  }
});

addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
    e.preventDefault();
    save(false);
  }
});

render();
