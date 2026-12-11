/**
 * Compact JSON & base64url #cookie= serialization + Cookie Tin storage.
 * Pure headless logic (uses TextEncoder/btoa/Buffer safely in both Node and browser).
 */

import {
  CookieTrayModel,
  MAX_CANDIES,
  MAX_ICING_STROKES,
  MAX_NODES,
  clampToPaper,
} from './cookieModel.js';
import { DEFAULT_TINT_ID, DOUGH_TINT_MAP, ICING_COLOR_MAP } from './palette.js';
import { CANDY_MAP } from './candies.js';

const TIN_STORAGE_KEY = 'xmas-cookies:tin:v1';
const MAX_TIN_SLOTS = 12;

function toBase64Url(str) {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(str, 'utf8')
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  }
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64) {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(padded, 'base64').toString('utf8');
  }
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

/**
 * Serialize model into compact JSON-friendly payload.
 */
export function serializeTray(model) {
  return {
    v: 1,
    c: model.cooled ? 1 : 0,
    g: Math.round((model.batchGloss ?? 1) * 100) / 100,
    n: model.nodes
      .slice(0, MAX_NODES)
      .map((n) => [Math.round(n.x), Math.round(n.y), Math.round(n.radius), n.tintId, n.seed >>> 0]),
    k: model.candies
      .slice(0, MAX_CANDIES)
      .map((c) => [
        c.type,
        Math.round(c.x),
        Math.round(c.y),
        Math.round(c.angle * 100) / 100,
        Math.round(c.scale * 100) / 100,
        c.variant,
      ]),
    i: model.icing.slice(0, MAX_ICING_STROKES).map((s) => ({
      c: s.color,
      w: Math.round(s.width),
      p: s.points.map((pt) => [Math.round(pt.x), Math.round(pt.y)]),
    })),
  };
}

/**
 * Hydrate a CookieTrayModel from a compact serialized payload (validates & clamps all inputs).
 */
export function deserializeTray(raw, targetModel = new CookieTrayModel()) {
  targetModel.clear({ recordUndo: false });
  if (!raw || typeof raw !== 'object') return targetModel;

  targetModel.batchGloss = Math.max(0.6, Math.min(1.25, Number(raw.g) || 1));

  if (Array.isArray(raw.n)) {
    const limit = Math.min(raw.n.length, MAX_NODES);
    for (let idx = 0; idx < limit; idx++) {
      const item = raw.n[idx];
      if (!Array.isArray(item) || item.length < 4) continue;
      const x = Number(item[0]);
      const y = Number(item[1]);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      const r = Math.max(10, Math.min(64, Number(item[2]) || 26));
      const tintId = DOUGH_TINT_MAP.has(item[3]) ? item[3] : DEFAULT_TINT_ID;
      const seed = Number.isFinite(Number(item[4])) ? Number(item[4]) >>> 0 : (idx + 1) * 7919;
      targetModel.addFlakeNode(x, y, { radius: r, tintId, seed });
    }
  }

  if (Array.isArray(raw.k)) {
    const limit = Math.min(raw.k.length, MAX_CANDIES);
    for (let idx = 0; idx < limit; idx++) {
      const item = raw.k[idx];
      if (!Array.isArray(item) || item.length < 3) continue;
      const type = String(item[0]);
      if (!CANDY_MAP.has(type)) continue;
      const x = Number(item[1]);
      const y = Number(item[2]);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      const clamped = clampToPaper(x, y, 6);
      const angle = Number.isFinite(Number(item[3])) ? Number(item[3]) : 0;
      const scale = Math.max(0.5, Math.min(2, Number(item[4]) || 1));
      const variant = typeof item[5] === 'string' ? item[5].slice(0, 24) : 'default';
      targetModel.candies.push({
        id: targetModel.nextId++,
        type,
        x: Math.round(clamped.x * 10) / 10,
        y: Math.round(clamped.y * 10) / 10,
        angle: Math.round(angle * 100) / 100,
        scale: Math.round(scale * 100) / 100,
        variant,
      });
    }
  }

  if (Array.isArray(raw.i)) {
    const limit = Math.min(raw.i.length, MAX_ICING_STROKES);
    for (let idx = 0; idx < limit; idx++) {
      const item = raw.i[idx];
      if (!item || !Array.isArray(item.p) || item.p.length === 0) continue;
      const color = ICING_COLOR_MAP.has(item.c) ? item.c : 'red';
      const width = Math.max(3, Math.min(18, Number(item.w) || 6));
      const pts = [];
      for (const p of item.p.slice(0, 260)) {
        if (!Array.isArray(p) || p.length < 2) continue;
        const px = Number(p[0]);
        const py = Number(p[1]);
        if (!Number.isFinite(px) || !Number.isFinite(py)) continue;
        const clamped = clampToPaper(px, py, 6);
        pts.push({ x: Math.round(clamped.x * 10) / 10, y: Math.round(clamped.y * 10) / 10 });
      }
      if (pts.length > 0) {
        targetModel.icing.push({ id: targetModel.nextId++, color, width, points: pts });
      }
    }
  }

  targetModel.cooled = Boolean(raw.c);
  targetModel._bump();
  return targetModel;
}

export function encodeTrayHash(model) {
  const payload = serializeTray(model);
  return toBase64Url(JSON.stringify(payload));
}

export function decodeTrayHash(hashStr, targetModel = new CookieTrayModel()) {
  if (!hashStr || typeof hashStr !== 'string') return null;
  try {
    const clean = hashStr.replace(/^#?(cookie=)?/, '');
    if (!clean) return null;
    const json = fromBase64Url(clean);
    const parsed = JSON.parse(json);
    return deserializeTray(parsed, targetModel);
  } catch {
    return null;
  }
}

/**
 * Persistent Cookie Tin gallery (uses localStorage or an injected Map-like store).
 */
export function createCookieTin(storage = null) {
  const store =
    storage ||
    (typeof localStorage !== 'undefined'
      ? localStorage
      : {
          _m: new Map(),
          getItem(k) {
            return this._m.get(k) ?? null;
          },
          setItem(k, v) {
            this._m.set(k, v);
          },
        });

  function list() {
    try {
      const raw = store.getItem(TIN_STORAGE_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }

  function saveAll(entries) {
    try {
      store.setItem(TIN_STORAGE_KEY, JSON.stringify(entries.slice(0, MAX_TIN_SLOTS)));
      return true;
    } catch {
      return false;
    }
  }

  function saveTray(name, model, thumbDataUrl = '') {
    const entries = list();
    const entry = {
      id: `tin-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      name:
        String(name || 'Holiday Cookies')
          .trim()
          .slice(0, 40) || 'Holiday Cookies',
      savedAt: Date.now(),
      thumb: thumbDataUrl,
      data: serializeTray(model),
    };
    entries.unshift(entry);
    saveAll(entries);
    return entry;
  }

  function remove(id) {
    const entries = list().filter((e) => e.id !== id);
    saveAll(entries);
    return entries;
  }

  return { list, saveTray, remove };
}
