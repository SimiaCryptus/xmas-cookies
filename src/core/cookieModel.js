/**
 * Headless Cookie Tray Scene Model with Undo/Redo.
 * Logical tray dimensions: 1000 x 700 (waxed paper spans x: 46..954, y: 46..654).
 */

import { DEFAULT_TINT_ID, DOUGH_TINT_MAP, ICING_COLOR_MAP } from './palette.js';
import { hashSeed } from './rng.js';
import { CANDY_MAP, createCandyPlacements } from './candies.js';

export const TRAY_WIDTH = 1000;
export const TRAY_HEIGHT = 700;
export const PAPER_BOUNDS = Object.freeze({
  left: 46,
  top: 46,
  right: 954,
  bottom: 654,
});

export const MAX_NODES = 1800;
export const MAX_CANDIES = 1200;
export const MAX_ICING_STROKES = 220;
const MAX_HISTORY = 60;

export function clampToPaper(x, y, margin = 10) {
  return {
    x: Math.max(PAPER_BOUNDS.left + margin, Math.min(PAPER_BOUNDS.right - margin, x)),
    y: Math.max(PAPER_BOUNDS.top + margin, Math.min(PAPER_BOUNDS.bottom - margin, y)),
  };
}

export class CookieTrayModel {
  constructor() {
    this.nodes = [];
    this.candies = [];
    this.icing = [];
    this.cooled = false;
    this.batchGloss = 1.0; // 0.6..1.2 influenced by Recipe Prep
    this.nextId = 1;
    this.seedCounter = 101;
    this.undoStack = [];
    this.redoStack = [];
    this.version = 1;
  }

  _bump() {
    this.version += 1;
  }

  snapshot() {
    return {
      nodes: this.nodes.map((n) => ({ ...n })),
      candies: this.candies.map((c) => ({ ...c })),
      icing: this.icing.map((s) => ({
        id: s.id,
        color: s.color,
        width: s.width,
        points: s.points.map((p) => ({ x: p.x, y: p.y })),
      })),
      cooled: this.cooled,
      batchGloss: this.batchGloss,
      nextId: this.nextId,
      seedCounter: this.seedCounter,
    };
  }

  _restore(snap) {
    this.nodes = snap.nodes.map((n) => ({ ...n }));
    this.candies = snap.candies.map((c) => ({ ...c }));
    this.icing = snap.icing.map((s) => ({
      id: s.id,
      color: s.color,
      width: s.width,
      points: s.points.map((p) => ({ x: p.x, y: p.y })),
    }));
    this.cooled = Boolean(snap.cooled);
    this.batchGloss = snap.batchGloss ?? 1.0;
    this.nextId = snap.nextId ?? this.nodes.length + this.candies.length + this.icing.length + 1;
    this.seedCounter = snap.seedCounter ?? 101;
    this._bump();
  }

  /** Call once at the start of a user gesture (stroke, sculpt, candy burst, clear). */
  pushUndo() {
    this.undoStack.push(this.snapshot());
    if (this.undoStack.length > MAX_HISTORY) {
      this.undoStack.shift();
    }
    this.redoStack.length = 0;
  }

  canUndo() {
    return this.undoStack.length > 0;
  }

  canRedo() {
    return this.redoStack.length > 0;
  }

  undo() {
    if (!this.undoStack.length) return false;
    this.redoStack.push(this.snapshot());
    const prev = this.undoStack.pop();
    this._restore(prev);
    return true;
  }

  redo() {
    if (!this.redoStack.length) return false;
    this.undoStack.push(this.snapshot());
    const next = this.redoStack.pop();
    this._restore(next);
    return true;
  }

  /** Add a single cornflake dough cluster node. */
  addFlakeNode(x, y, { radius = 26, tintId = DEFAULT_TINT_ID, seed } = {}) {
    if (this.nodes.length >= MAX_NODES) return null;
    const pt = clampToPaper(x, y, 8);
    const r = Math.max(10, Math.min(64, Number(radius) || 26));
    const safeTint = DOUGH_TINT_MAP.has(tintId) ? tintId : DEFAULT_TINT_ID;
    const nodeSeed =
      seed ?? hashSeed(this.seedCounter++, Math.round(pt.x * 10), Math.round(pt.y * 10));
    const node = {
      id: this.nextId++,
      x: Math.round(pt.x * 10) / 10,
      y: Math.round(pt.y * 10) / 10,
      radius: Math.round(r * 10) / 10,
      tintId: safeTint,
      seed: nodeSeed >>> 0,
    };
    this.nodes.push(node);
    this.cooled = false;
    this._bump();
    return node;
  }

  /** Interpolate nodes smoothly between two points along a brush drag. */
  addFlakeSegment(x0, y0, x1, y1, opts = {}) {
    const r = Math.max(10, Math.min(64, Number(opts.radius) || 26));
    const step = Math.max(6, r * 0.48);
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    const added = [];
    if (dist < step * 0.5) return added;
    const steps = Math.max(1, Math.floor(dist / step));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const n = this.addFlakeNode(x0 + dx * t, y0 + dy * t, opts);
      if (n) added.push(n);
    }
    return added;
  }

  /** Add candy item(s) at (x, y). */
  addCandy(type, x, y, { variant = 'mix', scale = 1, seed } = {}) {
    if (!CANDY_MAP.has(type)) return [];
    const pt = clampToPaper(x, y, 6);
    const useSeed =
      seed ?? hashSeed(this.seedCounter++, Math.round(pt.x * 10), Math.round(pt.y * 10));
    const placements = createCandyPlacements({
      type,
      x: pt.x,
      y: pt.y,
      seed: useSeed,
      variant,
      scale,
    });
    const added = [];
    for (const item of placements) {
      if (this.candies.length >= MAX_CANDIES) break;
      const clamped = clampToPaper(item.x, item.y, 6);
      const candy = {
        id: this.nextId++,
        type: item.type,
        x: Math.round(clamped.x * 10) / 10,
        y: Math.round(clamped.y * 10) / 10,
        angle: Math.round(item.angle * 100) / 100,
        scale: Math.round(item.scale * 100) / 100,
        variant: item.variant,
      };
      this.candies.push(candy);
      added.push(candy);
    }
    if (added.length) {
      this.cooled = false;
      this._bump();
    }
    return added;
  }

  /** Start a new piped royal icing stroke. */
  startIcingStroke(x, y, { color = 'red', width = 6 } = {}) {
    if (this.icing.length >= MAX_ICING_STROKES) return null;
    const pt = clampToPaper(x, y, 6);
    const safeColor = ICING_COLOR_MAP.has(color) ? color : 'red';
    const stroke = {
      id: this.nextId++,
      color: safeColor,
      width: Math.max(3, Math.min(18, Number(width) || 6)),
      points: [{ x: Math.round(pt.x * 10) / 10, y: Math.round(pt.y * 10) / 10 }],
    };
    this.icing.push(stroke);
    this.cooled = false;
    this._bump();
    return stroke;
  }

  /** Append point to the active icing stroke. */
  extendIcingStroke(stroke, x, y) {
    if (!stroke || stroke.points.length >= 260) return false;
    const pt = clampToPaper(x, y, 6);
    const last = stroke.points[stroke.points.length - 1];
    if (last && Math.hypot(pt.x - last.x, pt.y - last.y) < 3.5) return false;
    stroke.points.push({ x: Math.round(pt.x * 10) / 10, y: Math.round(pt.y * 10) / 10 });
    this._bump();
    return true;
  }

  setCooled(val = true) {
    this.cooled = Boolean(val);
    this._bump();
  }

  clear({ recordUndo = true } = {}) {
    if (recordUndo && !this.isEmpty()) {
      this.pushUndo();
    }
    this.nodes = [];
    this.candies = [];
    this.icing = [];
    this.cooled = false;
    this._bump();
  }

  isEmpty() {
    return this.nodes.length === 0 && this.candies.length === 0 && this.icing.length === 0;
  }

  getStats() {
    const candyCounts = {};
    for (const c of this.candies) {
      candyCounts[c.type] = (candyCounts[c.type] || 0) + 1;
    }
    return {
      nodeCount: this.nodes.length,
      candyCount: this.candies.length,
      icingCount: this.icing.length,
      candyCounts,
      cooled: this.cooled,
    };
  }
}
