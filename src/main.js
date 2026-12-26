/**
 * Xmas Cookies — Main Studio Controller.
 * Connects headless CookieTrayModel, layered TrayRenderer, Kitchen Prep,
 * Holiday Orders, URL settings, ThemeCAD sync, and procedural Web Audio SFX.
 */

import { CookieTrayModel } from './core/cookieModel.js';
import {
  DOUGH_TINTS,
  DEFAULT_TINT_ID,
  ICING_COLORS,
  MM_COLORS,
  GUMDROP_COLORS,
  getDoughTint,
} from './core/palette.js';
import { CANDY_TYPES, getCandyDef } from './core/candies.js';
import { sculptPush, sculptNudge, eraseAt } from './core/sculpt.js';
import { STENCILS, sanitizeLetter } from './core/stencils.js';
import { HOLIDAY_ORDERS, evaluateOrder } from './core/orders.js';
import { decodeTrayHash, createCookieTin } from './core/serializer.js';
import { hashSeed } from './core/rng.js';
import { buildAutoTinName } from './core/mpProtocol.js';

import { TrayRenderer } from './render/trayRenderer.js';
import { TrayFX } from './render/fx.js';
import { createTrayThumbnail } from './render/exporter.js';
import { KitchenSfxEngine } from './audio/sfxEngine.js';
import { createAudioSync } from './audio/audioSync.js';
import { createThemeSync } from './themeSync.js';
import { createDifficultySync, DEFAULT_DIFFICULTY, normalizeDifficulty } from './difficultySync.js';
import { getDifficultyConfig } from './difficultyConfig.js';
import { createUrlSettings, parsers } from './urlSettings.js';
import { createPrepFlow } from './ui/prepFlow.js';
import { setupModals } from './ui/modals.js';
import { createMultiplayerAdapter } from './multiplayer.js';
import { themes as THEMES } from '../themes.js';

const model = new CookieTrayModel();
const fx = new TrayFX();
const sfx = new KitchenSfxEngine();
const cookieTin = createCookieTin();

// Linkable URL settings (preserves ?theme=, ?mute=, and #cookie=)
const urlSettings = createUrlSettings({
  schema: {
    mode: {
      default: 'free',
      parse: parsers.enumOf(['free', 'orders'], 'free'),
    },
    classic: {
      key: 'classic',
      default: false,
      parse: (raw) => raw === '1' || raw === 'true',
      serialize: (val) => (val ? '1' : null),
    },
    stencil: {
      default: 'wreath',
      parse: parsers.enumOf(
        STENCILS.map((s) => s.id),
        'wreath'
      ),
    },
    letter: {
      default: 'M',
      parse: (raw) => sanitizeLetter(raw),
    },
    tint: {
      default: DEFAULT_TINT_ID,
      parse: parsers.enumOf(
        DOUGH_TINTS.map((t) => t.id),
        DEFAULT_TINT_ID
      ),
    },
    difficulty: {
      default: DEFAULT_DIFFICULTY,
      parse: (raw) => normalizeDifficulty(raw),
    },
  },
});

const initialUrl = urlSettings.read();

// Studio interactive state
const state = {
  mode: initialUrl.mode, // 'free' | 'orders'
  classicMode: Boolean(initialUrl.classic),
  tool: 'scoop', // 'scoop' | 'sculpt' | 'candy' | 'icing' | 'erase'
  brushRadius: 28,
  tintId: initialUrl.classic ? DEFAULT_TINT_ID : initialUrl.tint,
  sculptMode: 'push', // 'push' (hollow wreath) | 'nudge' (drag shape)
  sculptRadius: 54,
  candyType: 'redhot',
  candyVariant: 'mix',
  icingColor: 'red',
  icingWidth: 7,
  eraseRadius: 34,
  eraseTarget: 'all',
  stencil: initialUrl.classic ? 'wreath' : initialUrl.stencil,
  letter: initialUrl.letter,
  orderIndex: 0,
  lastOrderStars: 0,
  difficultyId: DEFAULT_DIFFICULTY,
  difficultyConfig: getDifficultyConfig(DEFAULT_DIFFICULTY),
};

// DOM references
const canvas = document.getElementById('tray-canvas');
const renderer = new TrayRenderer(canvas);
const subControlsEl = document.getElementById('tool-subcontrols');
const stencilSelect = document.getElementById('stencil-select');
const difficultySelect = document.getElementById('difficulty-select');
const letterInput = document.getElementById('letter-input');
const modeFreeBtn = document.getElementById('mode-free-btn');
const modeOrdersBtn = document.getElementById('mode-orders-btn');
const classicBtn = document.getElementById('classic-btn');
const prepBtn = document.getElementById('prep-btn');
const undoBtn = document.getElementById('undo-btn');
const redoBtn = document.getElementById('redo-btn');
const coolBtn = document.getElementById('cool-btn');
const tinBtn = document.getElementById('tin-btn');
const muteBtn = document.getElementById('mute-btn');
const clearBtn = document.getElementById('clear-btn');
const orderCardEl = document.getElementById('order-card');
const orderDeliverBtn = document.getElementById('order-deliver-btn');
const orderTimerEl = document.getElementById('order-timer');
const mpHudEl = document.getElementById('mp-hud');
const mpOrderQueueEl = document.getElementById('mp-order-queue');
const toastEl = document.getElementById('toast');

let lastAutoSavedVersion = -1;
let soloAdvanceTimer = null;
let orderTimerInterval = null;
let orderTimeRemaining = 0;
let difficultyBooted = false;
let mp = null;

function updateTinButtonBadge() {
  const count = cookieTin.list().length;
  tinBtn.textContent = count > 0 ? `🎁 Cookie Tin (${count})` : '🎁 Cookie Tin';
}

function autoSaveCurrentTrayToTin({
  mode = state.mode,
  order = null,
  stars = 0,
  multiplayer = false,
} = {}) {
  if (model.isEmpty()) return null;
  const tint = getDoughTint(state.tintId);
  const name = buildAutoTinName({
    mode,
    order,
    stars,
    stencilId: state.stencil,
    letter: state.letter,
    tintName: tint ? tint.name : '',
    multiplayer,
  });
  const thumb = createTrayThumbnail(renderer, model);
  const saved = cookieTin.saveTray(name, model, thumb);
  lastAutoSavedVersion = model.version;
  updateTinButtonBadge();
  return saved;
}

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('visible'), 2600);
}

// Render loop state (declared before createThemeSync / createAudioSync boot callbacks)
const cursor = { visible: false, x: 0, y: 0, radius: 28, tool: 'scoop' };
let rafScheduled = false;
let lastFrameTs = 0;

function requestRender() {
  if (rafScheduled) return;
  rafScheduled = true;
  requestAnimationFrame(frame);
}

// Site-wide Theme & Audio Sync
createThemeSync({
  gameId: 'xmas-cookies',
  themes: THEMES,
  onApply: () => {
    requestRender();
  },
});

function updateMuteButton(muted) {
  muteBtn.textContent = muted ? '🔇' : '🔊';
  muteBtn.title = muted ? 'Unmute kitchen sounds' : 'Mute kitchen sounds';
  muteBtn.setAttribute('aria-pressed', String(Boolean(muted)));
}

const audioSync = createAudioSync({
  onApply: (prefs) => {
    sfx.setPrefs(prefs);
    updateMuteButton(prefs.muted);
  },
});

// Populate stencil select
for (const s of STENCILS) {
  const opt = document.createElement('option');
  opt.value = s.id;
  opt.textContent = s.name;
  stencilSelect.appendChild(opt);
}
stencilSelect.value = state.stencil;
letterInput.value = state.letter;
letterInput.hidden = state.stencil !== 'letter';

function syncUrl() {
  urlSettings.write({
    mode: state.mode,
    classic: state.classicMode,
    stencil: state.stencil,
    letter: state.stencil === 'letter' ? state.letter : 'M',
    tint: state.tintId,
    difficulty: state.difficultyId,
  });
}

function formatTimer(sec) {
  const safe = Math.max(0, Math.ceil(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function stopOrderTimer() {
  clearInterval(orderTimerInterval);
  orderTimerInterval = null;
  orderTimeRemaining = 0;
  if (orderTimerEl) {
    orderTimerEl.hidden = true;
    orderTimerEl.classList.remove('warning');
  }
}

function renderOrderTimer() {
  if (!orderTimerEl) return;
  orderTimerEl.hidden = false;
  orderTimerEl.textContent = `⏱ ${formatTimer(orderTimeRemaining)}`;
  orderTimerEl.classList.toggle('warning', orderTimeRemaining <= 15);
}

function startOrderTimer() {
  const limit = state.difficultyConfig.orderTimeLimitSec;
  const mpActive = Boolean(mp && mp.isActive());
  if (state.mode !== 'orders' || mpActive || !limit) {
    stopOrderTimer();
    return;
  }
  clearInterval(orderTimerInterval);
  orderTimeRemaining = limit;
  renderOrderTimer();
  orderTimerInterval = setInterval(() => {
    if (state.mode !== 'orders' || (mp && mp.isActive())) {
      stopOrderTimer();
      return;
    }
    orderTimeRemaining = Math.max(0, orderTimeRemaining - 1);
    renderOrderTimer();
    if (orderTimeRemaining <= 0) {
      stopOrderTimer();
      const order = getCurrentOrder();
      showToast(`Time's up for ${order.title}! Fresh sheet ready — give it another go!`);
      model.clear({ recordUndo: true });
      applyOrderVisuals(order);
      startOrderTimer();
      requestRender();
    }
  }, 1000);
}

function frame(ts) {
  rafScheduled = false;
  const dt = lastFrameTs ? Math.min(0.05, (ts - lastFrameTs) / 1000) : 0.016;
  lastFrameTs = ts;

  const fxActive = fx.update(dt);
  const remoteCursors = mp ? mp.getRemoteCursors() : [];
  renderer.render(model, {
    stencilId: state.stencil,
    letter: state.letter,
    stencilOpacity: state.difficultyConfig.stencilOpacity,
    cursor,
    fx,
    remoteCursors,
  });

  if (fxActive || (mp && mp.hasActiveRemoteCursors())) {
    requestRender();
  } else {
    lastFrameTs = 0;
  }
}

function updateToolbarButtons() {
  const mpActive = Boolean(mp && mp.isActive());
  undoBtn.disabled = mpActive || !model.canUndo();
  redoBtn.disabled = mpActive || !model.canRedo();
  undoBtn.title = mpActive ? 'Undo is disabled in collaborative rooms' : 'Undo (Ctrl+Z)';
  redoBtn.title = mpActive ? 'Redo is disabled in collaborative rooms' : 'Redo (Ctrl+Shift+Z)';

  modeFreeBtn.disabled = mpActive;
  modeOrdersBtn.disabled = mpActive;

  if (state.mode === 'orders') {
    const activeOrd = getCurrentOrder();
    const ev = activeOrd ? evaluateOrder(model, activeOrd, state.difficultyConfig) : null;
    if (ev && ev.completed) {
      coolBtn.textContent = '❄ Cool & Deliver';
      coolBtn.classList.add('btn-success');
    } else {
      coolBtn.textContent = model.cooled ? '❄ Set!' : '❄ Cool & Set';
      coolBtn.classList.toggle('btn-success', model.cooled);
    }
  } else {
    coolBtn.textContent = model.cooled ? '❄ Set & Saved!' : '❄ Cool & Set';
    coolBtn.classList.toggle('btn-success', model.cooled);
  }

  modeFreeBtn.classList.toggle('active', state.mode === 'free');
  modeOrdersBtn.classList.toggle('active', state.mode === 'orders');
  classicBtn.classList.toggle('btn-primary', state.classicMode);
  classicBtn.setAttribute('aria-pressed', String(state.classicMode));
  classicBtn.textContent = state.classicMode ? '🎄 Classic: ON' : '🎄 Classic';

  document.querySelectorAll('[data-tool]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tool === state.tool);
  });
}

// Render contextual sub-controls for the selected tool
function renderSubControls() {
  subControlsEl.innerHTML = '';

  if (state.tool === 'scoop') {
    // Size buttons
    const sizeGroup = document.createElement('div');
    sizeGroup.className = 'sub-group';
    const sizes = [
      { label: 'S', r: 18, title: 'Fine detail (letters & twigs)' },
      { label: 'M', r: 28, title: 'Classic tablespoon scoop' },
      { label: 'L', r: 40, title: 'Chunky wreath blob' },
    ];
    for (const sz of sizes) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip-btn' + (state.brushRadius === sz.r ? ' active' : '');
      b.textContent = sz.label;
      b.title = sz.title;
      b.addEventListener('click', () => {
        state.brushRadius = sz.r;
        cursor.radius = sz.r;
        renderSubControls();
        requestRender();
      });
      sizeGroup.appendChild(b);
    }
    subControlsEl.appendChild(sizeGroup);

    // Food coloring tint swatches
    const swatchGroup = document.createElement('div');
    swatchGroup.className = 'sub-group swatch-group';
    for (const tint of DOUGH_TINTS) {
      const sw = document.createElement('button');
      sw.type = 'button';
      sw.className = 'swatch-btn' + (state.tintId === tint.id ? ' active' : '');
      sw.style.background = tint.swatch;
      sw.title = tint.name;
      sw.setAttribute('aria-label', tint.name);
      sw.addEventListener('click', () => {
        state.tintId = tint.id;
        syncUrl();
        renderSubControls();
      });
      swatchGroup.appendChild(sw);
    }
    subControlsEl.appendChild(swatchGroup);
  } else if (state.tool === 'sculpt') {
    const modeGroup = document.createElement('div');
    modeGroup.className = 'sub-group';
    const modes = [
      { id: 'push', label: 'Poke / Hollow Wreath' },
      { id: 'nudge', label: 'Nudge / Pull Shape' },
    ];
    for (const m of modes) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip-btn' + (state.sculptMode === m.id ? ' active' : '');
      b.textContent = m.label;
      b.addEventListener('click', () => {
        state.sculptMode = m.id;
        renderSubControls();
      });
      modeGroup.appendChild(b);
    }
    subControlsEl.appendChild(modeGroup);

    const sliderWrap = document.createElement('label');
    sliderWrap.className = 'sub-slider';
    sliderWrap.textContent = 'Size ';
    const input = document.createElement('input');
    input.type = 'range';
    input.min = '28';
    input.max = '90';
    input.value = String(state.sculptRadius);
    input.addEventListener('input', () => {
      state.sculptRadius = Number(input.value);
      cursor.radius = state.sculptRadius;
      requestRender();
    });
    sliderWrap.appendChild(input);
    subControlsEl.appendChild(sliderWrap);
  } else if (state.tool === 'candy') {
    const candyGroup = document.createElement('div');
    candyGroup.className = 'sub-group candy-group';
    for (const c of CANDY_TYPES) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip-btn' + (state.candyType === c.id ? ' active' : '');
      b.textContent = c.shortName;
      b.title = c.description;
      b.addEventListener('click', () => {
        state.candyType = c.id;
        state.candyVariant = c.id === 'sprinkles' || c.id === 'nonpareils' ? 'holiday' : 'mix';
        renderSubControls();
      });
      candyGroup.appendChild(b);
    }
    subControlsEl.appendChild(candyGroup);

    // Optional variant picker for M&Ms, Gumdrops, Sprinkles, Nonpareils
    if (state.candyType === 'mm' || state.candyType === 'gumdrop') {
      const varGroup = document.createElement('div');
      varGroup.className = 'sub-group swatch-group';
      const mixBtn = document.createElement('button');
      mixBtn.type = 'button';
      mixBtn.className = 'chip-btn' + (state.candyVariant === 'mix' ? ' active' : '');
      mixBtn.textContent = 'Mix';
      mixBtn.addEventListener('click', () => {
        state.candyVariant = 'mix';
        renderSubControls();
      });
      varGroup.appendChild(mixBtn);

      const palette = state.candyType === 'mm' ? MM_COLORS : GUMDROP_COLORS;
      for (const col of palette) {
        const sw = document.createElement('button');
        sw.type = 'button';
        sw.className = 'swatch-btn' + (state.candyVariant === col.id ? ' active' : '');
        sw.style.background = col.hex;
        sw.title = col.id;
        sw.addEventListener('click', () => {
          state.candyVariant = col.id;
          renderSubControls();
        });
        varGroup.appendChild(sw);
      }
      subControlsEl.appendChild(varGroup);
    } else if (state.candyType === 'sprinkles' || state.candyType === 'nonpareils') {
      const palGroup = document.createElement('div');
      palGroup.className = 'sub-group';
      for (const key of ['holiday', 'rainbow', 'snow']) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip-btn' + (state.candyVariant === key ? ' active' : '');
        b.textContent = key[0].toUpperCase() + key.slice(1);
        b.addEventListener('click', () => {
          state.candyVariant = key;
          renderSubControls();
        });
        palGroup.appendChild(b);
      }
      subControlsEl.appendChild(palGroup);
    }
  } else if (state.tool === 'icing') {
    const colGroup = document.createElement('div');
    colGroup.className = 'sub-group swatch-group';
    for (const ic of ICING_COLORS) {
      const sw = document.createElement('button');
      sw.type = 'button';
      sw.className = 'swatch-btn' + (state.icingColor === ic.id ? ' active' : '');
      sw.style.background = ic.hex;
      sw.title = ic.name;
      sw.addEventListener('click', () => {
        state.icingColor = ic.id;
        renderSubControls();
      });
      colGroup.appendChild(sw);
    }
    subControlsEl.appendChild(colGroup);

    const widthGroup = document.createElement('div');
    widthGroup.className = 'sub-group';
    for (const w of [
      { label: 'Fine', v: 4 },
      { label: 'Ribbon', v: 7 },
      { label: 'Bold', v: 12 },
    ]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip-btn' + (state.icingWidth === w.v ? ' active' : '');
      b.textContent = w.label;
      b.addEventListener('click', () => {
        state.icingWidth = w.v;
        renderSubControls();
      });
      widthGroup.appendChild(b);
    }
    subControlsEl.appendChild(widthGroup);
  } else if (state.tool === 'erase') {
    const targetGroup = document.createElement('div');
    targetGroup.className = 'sub-group';
    for (const t of [
      { id: 'all', label: 'Scrape All' },
      { id: 'candies', label: 'Candies Only' },
      { id: 'icing', label: 'Icing Only' },
    ]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip-btn' + (state.eraseTarget === t.id ? ' active' : '');
      b.textContent = t.label;
      b.addEventListener('click', () => {
        state.eraseTarget = t.id;
        renderSubControls();
      });
      targetGroup.appendChild(b);
    }
    subControlsEl.appendChild(targetGroup);
  }
}

// Graphical icons & colors for Holiday Order progress bars
function getCheckGraphic(ch) {
  if (ch.kind === 'shape') {
    return {
      color: '#4fd986',
      svg: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.5" fill="none" stroke="#4fd986" stroke-width="4" stroke-dasharray="3 2"/></svg>',
    };
  }
  if (ch.kind === 'icing') {
    return {
      color: '#ff8da1',
      svg: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 13 Q7 4 10 10 T17 7" fill="none" stroke="#ff8da1" stroke-width="3" stroke-linecap="round"/></svg>',
    };
  }
  if (ch.kind === 'neatness') {
    return {
      color: '#6ec6ff',
      svg: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="4" y="4" width="12" height="12" rx="3" fill="none" stroke="#6ec6ff" stroke-width="2.5"/><path d="M7 10.5 L9.2 12.6 L13.5 7.8" fill="none" stroke="#6ec6ff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    };
  }
  if (ch.kind === 'tint') {
    return {
      color: '#f2c138',
      svg: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3 C10 3 5 9.5 5 12.8 A5 5 0 0 0 15 12.8 C15 9.5 10 3 10 3 Z" fill="#f2c138"/></svg>',
    };
  }
  switch (ch.candyType) {
    case 'redhot':
      return {
        color: '#e63946',
        svg: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="6.5" fill="#e63946"/><circle cx="8" cy="8" r="2" fill="rgba(255,255,255,0.65)"/></svg>',
      };
    case 'mm':
      return {
        color: '#3b9eff',
        svg: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="7" cy="11" r="4.5" fill="#e63946"/><circle cx="13" cy="9" r="4.5" fill="#3b9eff"/><circle cx="10" cy="13.5" r="4" fill="#f4c430"/></svg>',
      };
    case 'sprinkles':
      return {
        color: '#f5a623',
        svg: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="5" width="7" height="2.6" rx="1.3" transform="rotate(-25 6 6)" fill="#e63946"/><rect x="10" y="7" width="7" height="2.6" rx="1.3" transform="rotate(30 13 8)" fill="#4fd986"/><rect x="5" y="13" width="7" height="2.6" rx="1.3" transform="rotate(15 8 14)" fill="#f4c430"/></svg>',
      };
    case 'peppermint':
      return {
        color: '#ff5c77',
        svg: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7" fill="#fff5f5" stroke="#e63946" stroke-width="2"/><path d="M10 3 A7 7 0 0 1 17 10 M10 17 A7 7 0 0 1 3 10" fill="none" stroke="#e63946" stroke-width="2.5"/></svg>',
      };
    case 'gumdrop':
      return {
        color: '#b47cff',
        svg: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 15 Q4 5 10 5 Q16 5 16 15 Z" fill="#b47cff"/><circle cx="8.5" cy="9" r="1.4" fill="rgba(255,255,255,0.6)"/></svg>',
      };
    case 'marshmallow':
      return {
        color: '#dce8f5',
        svg: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="4" y="5" width="12" height="10" rx="4" fill="#f7f9fc" stroke="#b9c7d9" stroke-width="1.5"/></svg>',
      };
    case 'nonpareils':
      return {
        color: '#f2c138',
        svg: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="6" cy="7" r="2.2" fill="#f2c138"/><circle cx="13" cy="6" r="2.2" fill="#eef6ff"/><circle cx="10" cy="12" r="2.4" fill="#f2c138"/><circle cx="6" cy="14" r="2" fill="#eef6ff"/><circle cx="14" cy="14" r="2" fill="#f2c138"/></svg>',
      };
    default:
      return {
        color: '#4fd986',
        svg: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="6" fill="#4fd986"/></svg>',
      };
  }
}

function getCurrentOrder() {
  if (mp && mp.isActive() && mp.getMode() === 'multi_orders') {
    const mpOrd = mp.getActiveOrder();
    if (mpOrd) return mpOrd;
  }
  return HOLIDAY_ORDERS[state.orderIndex % HOLIDAY_ORDERS.length];
}

// Holiday Orders UI
function updateOrderCard() {
  if (state.mode !== 'orders') {
    orderCardEl.hidden = true;
    return;
  }
  orderCardEl.hidden = false;
  const order = getCurrentOrder();
  const evalRes = evaluateOrder(model, order, state.difficultyConfig);

  orderCardEl.classList.toggle('ready', evalRes.completed);
  orderCardEl.querySelector('#order-title').textContent = order.title;
  orderCardEl.querySelector('#order-customer').textContent = `For ${order.customer}`;
  orderCardEl.querySelector('#order-note').textContent = order.note;
  orderCardEl.querySelector('#order-stars').textContent =
    '★'.repeat(evalRes.stars) + '☆'.repeat(3 - evalRes.stars);
  orderCardEl.querySelector('#order-feedback').textContent = evalRes.completed
    ? `${evalRes.message} Click ❄ Cool & Set to deliver!`
    : evalRes.message;

  // Overall graphical star-milestone meter
  const meterFill = orderCardEl.querySelector('#order-meter-fill');
  if (meterFill) {
    meterFill.style.width = `${Math.round((evalRes.overallProgress || 0) * 100)}%`;
  }
  orderCardEl.querySelectorAll('.order-milestone').forEach((m) => {
    const starNum = Number(m.dataset.star || 1);
    m.classList.toggle('reached', evalRes.stars >= starNum);
  });

  // Graphical per-goal progress bars
  const listEl = orderCardEl.querySelector('#order-checks');
  listEl.innerHTML = '';
  for (const ch of evalRes.checks) {
    const li = document.createElement('li');
    li.className = 'order-check-item' + (ch.passed ? ' passed' : '');
    const graphic = getCheckGraphic(ch);
    const pct = Math.round((ch.progress ?? (ch.passed ? 1 : 0)) * 100);
    const countText =
      ch.kind === 'shape' || ch.kind === 'neatness' || ch.kind === 'tint'
        ? `${ch.current}% / ${ch.target}%`
        : ch.kind === 'icing'
          ? ch.passed
            ? 'Done ✓'
            : '0 / 1'
          : `${ch.current} / ${ch.target}`;

    // Show discrete pip segments for small countable candy targets (2..10)
    const showPips = ch.kind === 'candy' && ch.target >= 2 && ch.target <= 10;
    const pipsHtml = showPips
      ? `<div class="order-bar-pips">${'<span class="order-bar-pip"></span>'.repeat(ch.target)}</div>`
      : '';

    li.innerHTML = `
      <div class="order-check-head">
        <span class="order-check-label">
          <span class="order-check-icon">${graphic.svg}</span>
          <span>${ch.title || ch.label}</span>
        </span>
        <span class="order-check-count">${ch.passed ? '✓ ' : ''}${countText}</span>
      </div>
      <div class="order-bar-track" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
        <div class="order-bar-fill" style="width:${pct}%;--bar-color:${graphic.color}"></div>
        ${pipsHtml}
      </div>
    `;
    listEl.appendChild(li);
  }

  if (orderDeliverBtn) {
    orderDeliverBtn.hidden = !evalRes.completed;
  }

  if (evalRes.stars >= 2 && state.lastOrderStars < 2) {
    sfx.playChime();
    fx.celebrate(500, 350);
    requestRender();
  }
  state.lastOrderStars = evalRes.stars;
}

function applyOrderVisuals(order) {
  if (!order) return;
  state.lastOrderStars = 0;
  state.stencil = order.stencil;
  state.tintId = order.recommendedTint;
  stencilSelect.value = state.stencil;
  letterInput.hidden = state.stencil !== 'letter';
  renderSubControls();
  updateOrderCard();
  updateToolbarButtons();
}

function loadOrder(idx) {
  clearTimeout(soloAdvanceTimer);
  soloAdvanceTimer = null;
  state.orderIndex =
    ((idx % HOLIDAY_ORDERS.length) + HOLIDAY_ORDERS.length) % HOLIDAY_ORDERS.length;
  const order = HOLIDAY_ORDERS[state.orderIndex];
  model.clear({ recordUndo: true });
  applyOrderVisuals(order);
  startOrderTimer();
  syncUrl();
  requestRender();
}

orderCardEl.querySelector('#order-next-btn').addEventListener('click', () => {
  if (mp && mp.isActive() && mp.getMode() === 'multi_orders') {
    mp.selectNextPendingOrder();
    return;
  }
  loadOrder(state.orderIndex + 1);
});

if (orderDeliverBtn) {
  orderDeliverBtn.addEventListener('click', () => {
    coolBtn.click();
  });
}

// Pointer interaction on the baking tray canvas
let isPointerDown = false;
let lastPt = null;
let lastCandyPt = null;
let activeIcingStroke = null;

function getActiveCursorRadius() {
  if (state.tool === 'scoop') return state.brushRadius;
  if (state.tool === 'sculpt') return state.sculptRadius;
  if (state.tool === 'erase') return state.eraseRadius;
  if (state.tool === 'candy') {
    const def = getCandyDef(state.candyType);
    return def.mode === 'scatter' ? def.scatterRadius : def.radius + 3;
  }
  return state.icingWidth + 4;
}

canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 && e.pointerType === 'mouse') return;
  sfx.unlock();
  isPointerDown = true;
  canvas.setPointerCapture(e.pointerId);

  const pt = renderer.clientToTray(e.clientX, e.clientY);
  lastPt = pt;
  lastCandyPt = pt;
  cursor.visible = true;
  cursor.x = pt.x;
  cursor.y = pt.y;
  cursor.tool = state.tool;
  cursor.radius = getActiveCursorRadius();

  if (!mp || !mp.isActive()) {
    model.pushUndo();
  }

  if (state.tool === 'scoop') {
    const seed = hashSeed(model.seedCounter++, Math.round(pt.x * 10), Math.round(pt.y * 10));
    model.addFlakeNode(pt.x, pt.y, { radius: state.brushRadius, tintId: state.tintId, seed });
    if (mp) mp.queueScoop(pt.x, pt.y, { radius: state.brushRadius, tintId: state.tintId, seed });
    sfx.playCrunch();
  } else if (state.tool === 'sculpt') {
    if (state.sculptMode === 'push') {
      sculptPush(model, pt.x, pt.y, { radius: state.sculptRadius, strength: 15 });
      if (mp)
        mp.queueSculpt('push', pt.x, pt.y, 0, 0, { radius: state.sculptRadius, strength: 15 });
      sfx.playSculpt();
    }
  } else if (state.tool === 'candy') {
    const def = getCandyDef(state.candyType);
    const seed = hashSeed(model.seedCounter++, Math.round(pt.x * 10), Math.round(pt.y * 10));
    model.addCandy(state.candyType, pt.x, pt.y, { variant: state.candyVariant, seed });
    if (mp) mp.queueCandy(state.candyType, state.candyVariant, pt.x, pt.y, seed);
    if (def.mode === 'scatter') sfx.playSprinkle();
    else sfx.playCandyPlink();
  } else if (state.tool === 'icing') {
    activeIcingStroke = model.startIcingStroke(pt.x, pt.y, {
      color: state.icingColor,
      width: state.icingWidth,
    });
    sfx.playSculpt();
  } else if (state.tool === 'erase') {
    eraseAt(model, pt.x, pt.y, { radius: state.eraseRadius, target: state.eraseTarget });
    if (mp) mp.queueErase(state.eraseTarget, state.eraseRadius, pt.x, pt.y);
  }

  updateToolbarButtons();
  updateOrderCard();
  requestRender();
});

canvas.addEventListener('pointermove', (e) => {
  const pt = renderer.clientToTray(e.clientX, e.clientY);
  cursor.visible = true;
  cursor.x = pt.x;
  cursor.y = pt.y;
  cursor.tool = state.tool;
  cursor.radius = getActiveCursorRadius();

  if (mp && mp.isActive()) {
    mp.sendCursor(pt.x, pt.y, state.tool, cursor.radius);
  }

  if (!isPointerDown || !lastPt) {
    requestRender();
    return;
  }

  if (state.tool === 'scoop') {
    const added = model.addFlakeSegment(lastPt.x, lastPt.y, pt.x, pt.y, {
      radius: state.brushRadius,
      tintId: state.tintId,
    });
    if (added.length) {
      if (mp) mp.queueScoop(pt.x, pt.y, { radius: state.brushRadius, tintId: state.tintId });
      lastPt = pt;
      sfx.playCrunch();
    }
  } else if (state.tool === 'sculpt') {
    if (state.sculptMode === 'push') {
      if (Math.hypot(pt.x - lastPt.x, pt.y - lastPt.y) >= 4) {
        sculptPush(model, pt.x, pt.y, { radius: state.sculptRadius, strength: 11 });
        if (mp) {
          mp.queueSculpt('push', pt.x, pt.y, 0, 0, { radius: state.sculptRadius, strength: 11 });
        }
        lastPt = pt;
        sfx.playSculpt();
      }
    } else {
      const dx = pt.x - lastPt.x;
      const dy = pt.y - lastPt.y;
      if (Math.hypot(dx, dy) >= 2) {
        sculptNudge(model, pt.x, pt.y, dx, dy, { radius: state.sculptRadius, strength: 0.72 });
        if (mp) {
          mp.queueSculpt('nudge', pt.x, pt.y, dx, dy, {
            radius: state.sculptRadius,
            strength: 0.72,
          });
        }
        lastPt = pt;
        sfx.playSculpt();
      }
    }
  } else if (state.tool === 'candy') {
    const def = getCandyDef(state.candyType);
    if (lastCandyPt && Math.hypot(pt.x - lastCandyPt.x, pt.y - lastCandyPt.y) >= def.minDragStep) {
      const seed = hashSeed(model.seedCounter++, Math.round(pt.x * 10), Math.round(pt.y * 10));
      model.addCandy(state.candyType, pt.x, pt.y, { variant: state.candyVariant, seed });
      if (mp) mp.queueCandy(state.candyType, state.candyVariant, pt.x, pt.y, seed);
      lastCandyPt = pt;
      if (def.mode === 'scatter') sfx.playSprinkle();
      else sfx.playCandyPlink();
    }
  } else if (state.tool === 'icing' && activeIcingStroke) {
    model.extendIcingStroke(activeIcingStroke, pt.x, pt.y);
  } else if (state.tool === 'erase') {
    eraseAt(model, pt.x, pt.y, { radius: state.eraseRadius, target: state.eraseTarget });
    if (mp) mp.queueErase(state.eraseTarget, state.eraseRadius, pt.x, pt.y);
  }

  updateOrderCard();
  updateToolbarButtons();
  requestRender();
});

function endPointer() {
  if (mp && mp.isActive()) {
    if (activeIcingStroke) {
      mp.sendIcingStroke(activeIcingStroke);
    }
    mp.flushStroke();
  }
  isPointerDown = false;
  lastPt = null;
  lastCandyPt = null;
  activeIcingStroke = null;
  updateToolbarButtons();
}

canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('pointerleave', () => {
  cursor.visible = false;
  requestRender();
});

// Wire toolbar & header controls
document.querySelectorAll('[data-tool]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.tool = btn.dataset.tool;
    cursor.tool = state.tool;
    cursor.radius = getActiveCursorRadius();
    updateToolbarButtons();
    renderSubControls();
    requestRender();
  });
});

stencilSelect.addEventListener('change', () => {
  state.stencil = stencilSelect.value;
  letterInput.hidden = state.stencil !== 'letter';
  if (mp && mp.isActive()) mp.sendStencil(state.stencil, state.letter);
  syncUrl();
  requestRender();
});

letterInput.addEventListener('input', () => {
  state.letter = sanitizeLetter(letterInput.value);
  letterInput.value = state.letter;
  if (mp && mp.isActive()) mp.sendStencil(state.stencil, state.letter);
  syncUrl();
  requestRender();
});

modeFreeBtn.addEventListener('click', () => {
  if (mp && mp.isActive()) return;
  clearTimeout(soloAdvanceTimer);
  soloAdvanceTimer = null;
  stopOrderTimer();
  state.mode = 'free';
  updateToolbarButtons();
  updateOrderCard();
  syncUrl();
});

modeOrdersBtn.addEventListener('click', () => {
  if (mp && mp.isActive()) return;
  state.mode = 'orders';
  loadOrder(state.orderIndex);
});

classicBtn.addEventListener('click', () => {
  state.classicMode = !state.classicMode;
  if (state.classicMode) {
    state.tintId = DEFAULT_TINT_ID;
    state.candyType = 'redhot';
    state.stencil = 'wreath';
    stencilSelect.value = 'wreath';
    letterInput.hidden = true;
    showToast('Classic Mode: Traditional Holly Green wreaths & Cinnamon Red Hots!');
  } else {
    showToast('Full Candy Pantry & Colors unlocked!');
  }
  updateToolbarButtons();
  renderSubControls();
  syncUrl();
  requestRender();
});

undoBtn.addEventListener('click', () => {
  if (model.undo()) {
    updateToolbarButtons();
    updateOrderCard();
    requestRender();
  }
});

redoBtn.addEventListener('click', () => {
  if (model.redo()) {
    updateToolbarButtons();
    updateOrderCard();
    requestRender();
  }
});

coolBtn.addEventListener('click', () => {
  sfx.unlock();
  if (model.isEmpty()) {
    showToast('Scoop some cornflakes onto the waxed paper first!');
    return;
  }

  const mpActive = Boolean(mp && mp.isActive());

  // Holiday Orders mode: cool & auto-submit when ready
  if (state.mode === 'orders') {
    const order = getCurrentOrder();
    const evalRes = evaluateOrder(model, order, state.difficultyConfig);

    if (evalRes.completed) {
      if (mpActive && mp.getMode() === 'multi_orders') {
        const sent = mp.submitActiveOrder(evalRes.stars);
        if (!sent) {
          showToast('This order has already been delivered!');
        }
        return;
      }

      // Solo Holiday Order auto-submit
      stopOrderTimer();
      model.setCooled(true);
      fx.startCooling(model.nodes);
      fx.celebrate(500, 350);
      sfx.playChime();
      const saved = autoSaveCurrentTrayToTin({
        mode: 'orders',
        order,
        stars: evalRes.stars,
        multiplayer: false,
      });
      updateToolbarButtons();
      requestRender();
      const starStr = '★'.repeat(evalRes.stars);
      showToast(
        `Delivered to ${order.customer}! ${starStr}${saved ? ' Saved to Cookie Tin' : ''} — next order coming up…`
      );
      clearTimeout(soloAdvanceTimer);
      soloAdvanceTimer = setTimeout(() => {
        if (state.mode === 'orders' && !(mp && mp.isActive())) {
          loadOrder(state.orderIndex + 1);
        }
      }, 1300);
      return;
    }

    // Order not yet complete — still cool & set, and guide the player
    model.setCooled(true);
    fx.startCooling(model.nodes);
    sfx.playChime();
    if (mpActive) mp.sendCool();
    updateToolbarButtons();
    requestRender();
    const remaining = evalRes.checks
      .filter((c) => !c.passed)
      .map((c) => c.title || c.label)
      .join(', ');
    showToast(
      `Cooled & set! Finish ${remaining || 'the checklist'} to deliver to ${order.customer}.`
    );
    return;
  }

  // Free Bake mode: cool & auto-add to Cookie Tin
  const alreadySaved = model.cooled && lastAutoSavedVersion === model.version;
  if (!model.cooled) {
    model.setCooled(true);
  }
  fx.startCooling(model.nodes);
  sfx.playChime();
  if (mpActive) mp.sendCool();

  if (!alreadySaved) {
    const saved = autoSaveCurrentTrayToTin({ mode: 'free', multiplayer: mpActive });
    showToast(
      saved
        ? `Cooled & set! Saved "${saved.name}" to your Cookie Tin.`
        : 'Cooled & set (15 min fast-forward)! Ready for your Cookie Tin or Share.'
    );
  } else {
    showToast('Cooled & set! Already saved in your Cookie Tin.');
  }
  updateToolbarButtons();
  requestRender();
});

clearBtn.addEventListener('click', () => {
  if (model.isEmpty()) return;
  const mpActive = Boolean(mp && mp.isActive());
  model.clear({ recordUndo: !mpActive });
  if (mpActive) mp.sendClear();
  updateToolbarButtons();
  updateOrderCard();
  requestRender();
  showToast('Fresh sheet of waxed paper ready!');
});

muteBtn.addEventListener('click', () => {
  sfx.unlock();
  audioSync.toggleMute();
});

// Kitchen Prep flow & Modals
const prepFlow = createPrepFlow({
  modalEl: document.getElementById('prep-modal'),
  sfx,
  onFinish: ({ tintId, batchGloss }) => {
    state.tintId = tintId;
    state.tool = 'scoop';
    model.batchGloss = batchGloss;
    syncUrl();
    updateToolbarButtons();
    renderSubControls();
    showToast('Warm coated cornflakes ready! Scoop onto the waxed paper.');
    requestRender();
  },
});

prepBtn.addEventListener('click', () => {
  sfx.unlock();
  prepFlow.open(state.tintId);
});

const modals = setupModals({
  model,
  renderer,
  cookieTin,
  sfx,
  onTrayLoaded: () => {
    updateToolbarButtons();
    updateOrderCard();
    requestRender();
  },
  onTinChanged: updateTinButtonBadge,
  showToast,
});

// Multiplayer adapter (zero network calls unless ?room= is in URL or player opens Multiplayer UI)
mp = createMultiplayerAdapter({
  model,
  state,
  fx,
  sfx,
  hudEl: mpHudEl,
  orderQueueEl: mpOrderQueueEl,
  onSyncUi: () => {
    updateToolbarButtons();
    updateOrderCard();
  },
  onStencilChange: (stencil, letter) => {
    state.stencil = stencil;
    state.letter = sanitizeLetter(letter);
    stencilSelect.value = state.stencil;
    letterInput.value = state.letter;
    letterInput.hidden = state.stencil !== 'letter';
    requestRender();
  },
  onApplyOrder: (order) => {
    applyOrderVisuals(order);
  },
  onAutoSaveTin: (opts) => {
    autoSaveCurrentTrayToTin(opts);
  },
  showToast,
  requestRender,
});

document.getElementById('recipe-btn').addEventListener('click', modals.openRecipe);
document.getElementById('tin-btn').addEventListener('click', modals.openTin);
document.getElementById('share-btn').addEventListener('click', modals.openShare);

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (
    e.target.tagName === 'INPUT' ||
    e.target.tagName === 'SELECT' ||
    e.target.tagName === 'TEXTAREA'
  ) {
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    if (e.shiftKey) redoBtn.click();
    else undoBtn.click();
    return;
  }
  const toolMap = { 1: 'scoop', 2: 'sculpt', 3: 'candy', 4: 'icing', 5: 'erase' };
  if (toolMap[e.key]) {
    state.tool = toolMap[e.key];
    updateToolbarButtons();
    renderSubControls();
    requestRender();
  } else if (e.key === '[') {
    state.brushRadius = Math.max(14, state.brushRadius - 4);
    requestRender();
  } else if (e.key === ']') {
    state.brushRadius = Math.min(48, state.brushRadius + 4);
    requestRender();
  } else if (e.key.toLowerCase() === 'c') {
    coolBtn.click();
  } else if (e.key === 'Escape') {
    modals.closeAll();
    prepFlow.close();
  }
});

// Resize observer for crisp high-DPI canvas
const ro = new ResizeObserver(() => {
  renderer.resize();
  requestRender();
});
ro.observe(canvas);

// Load shared #cookie= hash if present
if (window.location.hash && window.location.hash.includes('cookie=')) {
  const loaded = decodeTrayHash(window.location.hash, model);
  if (loaded && !loaded.isEmpty()) {
    showToast('Loaded shared cookie tray!');
  }
}

// Site-wide Difficulty Sync (Grades 3–10 [Normal], Hard, Very Hard, Insane)
const difficultySync = createDifficultySync({
  onApply: (info, { source }) => {
    const prevLimit = state.difficultyConfig.orderTimeLimitSec;
    state.difficultyId = info.id;
    state.difficultyConfig = getDifficultyConfig(info.id);
    if (difficultySelect && difficultySelect.options.length > 0) {
      difficultySelect.value = info.id;
    }
    if (!difficultyBooted) return;
    syncUrl();
    updateToolbarButtons();
    updateOrderCard();
    if (state.mode === 'orders' && !(mp && mp.isActive())) {
      const nextLimit = state.difficultyConfig.orderTimeLimitSec;
      if (!nextLimit) {
        stopOrderTimer();
      } else if (!prevLimit || orderTimeRemaining > nextLimit) {
        startOrderTimer();
      }
    }
    requestRender();
    if (source === 'bar' || source === 'storage') {
      showToast(`Difficulty: ${info.label}`);
    }
  },
});

if (difficultySelect) {
  difficultySync.populateSelect(difficultySelect);
  difficultySelect.addEventListener('change', () => {
    difficultySync.set(difficultySelect.value);
  });
}
difficultyBooted = true;

// Initial UI setup
updateToolbarButtons();
updateTinButtonBadge();
renderSubControls();
updateOrderCard();
if (state.mode === 'orders') {
  startOrderTimer();
}
updateMuteButton(audioSync.isMuted());
requestRender();

// Standardized read-only playtest observation adapter (visible state only; no cheating)
window.__cognotikPlaytest = Object.freeze({
  version: 1,
  gameId: 'xmas-cookies',
  getConfig() {
    const diffId = state.difficultyId || difficultySync.get();
    const cfg = state.difficultyConfig || getDifficultyConfig(diffId);
    const params = new URLSearchParams();
    if (diffId && diffId !== DEFAULT_DIFFICULTY) params.set('difficulty', diffId);
    if (state.mode !== 'free') params.set('mode', state.mode);
    const seed = new URLSearchParams(window.location.search).get('seed');
    if (seed) params.set('seed', seed);
    const qs = params.toString();
    return {
      difficultyId: diffId,
      levelOrMode: state.mode === 'orders' ? `order-${state.orderIndex + 1}` : state.mode,
      seed: seed || undefined,
      params: {
        coverageMultiplier: cfg.coverageMultiplier,
        candyMultiplier: cfg.candyMultiplier,
        minNeatness: cfg.minNeatness,
        orderTimeLimitSec: cfg.orderTimeLimitSec,
        requireTintMatch: cfg.requireTintMatch,
        stencilOpacity: cfg.stencilOpacity,
      },
      shareUrl: qs ? `../../index.html?${qs}` : '../../index.html',
    };
  },
  getPhase() {
    if (state.mode === 'orders') {
      if (state.lastOrderStars > 0) return 'won';
      if (state.difficultyConfig.orderTimeLimitSec && orderTimeRemaining <= 0) return 'lost';
    }
    return 'playing';
  },
  getMetrics() {
    const order = HOLIDAY_ORDERS[state.orderIndex % HOLIDAY_ORDERS.length];
    const evalRes =
      state.mode === 'orders' && order ? evaluateOrder(model, order, state.difficultyConfig) : null;
    const coverage = evalRes ? (evalRes.coverage ?? 0) : model.isEmpty() ? 0 : 0.5;
    const stars = Math.max(state.lastOrderStars || 0, evalRes ? (evalRes.stars ?? 0) : 0);
    const doughCount = model.blobs ? model.blobs.length : 0;
    const candyCount = model.candies ? model.candies.length : 0;
    const score = stars * 100 + Math.round(coverage * 100) + candyCount * 5;
    return {
      score,
      elapsedMs: Math.round(performance.now()),
      lives: 1,
      moves: doughCount + candyCount,
      progress: Math.max(0, Math.min(1, coverage)),
      mistakes: evalRes && !evalRes.passed ? 1 : 0,
      custom: {
        stars,
        coverage: Math.round(coverage * 1000) / 1000,
        neatness: evalRes ? Math.round((evalRes.neatness ?? 0) * 1000) / 1000 : 0,
        doughCount,
        candyCount,
        orderId: order ? order.id : null,
      },
    };
  },
  getVisibleState() {
    const rect = canvas.getBoundingClientRect();
    const order = HOLIDAY_ORDERS[state.orderIndex % HOLIDAY_ORDERS.length];
    return {
      trayWidth: 1000,
      trayHeight: 700,
      canvasRect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
      mode: state.mode,
      tool: state.tool,
      tintId: state.tintId,
      stencil: state.stencil,
      order: order
        ? {
            id: order.id,
            stencil: order.stencil,
            recommendedTint: order.recommendedTint,
            candies: order.requirements?.candies || [],
            requireIcing: Boolean(order.requirements?.requireIcing),
          }
        : null,
      orderTimeRemaining,
      lastOrderStars: state.lastOrderStars,
    };
  },
});
