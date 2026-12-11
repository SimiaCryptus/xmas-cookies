/**
 * Pure headless protocol & state helpers for Xmas Cookies multiplayer
 * (Collaborative Free Bake & Collaborative Multi-Order Fulfillment)
 * and Cookie Tin auto-naming.
 */

import { sculptPush, sculptNudge, eraseAt } from './sculpt.js';
import { deserializeTray } from './serializer.js';
import { createOrderShift, getOrderById } from './orders.js';
import { hashSeed } from './rng.js';
import { STENCILS } from './stencils.js';

export const SEAT_COLORS = Object.freeze([
  '#4fd986', // Holly Mint
  '#ff7a8a', // Cranberry Coral
  '#56b4ff', // Frost Sky
  '#f5c451', // Starlight Gold
  '#c58bff', // Sugar Plum
  '#ff9e57', // Gingerbread Glow
]);

export function getSeatColor(seatIndex) {
  const idx = Math.abs(Number(seatIndex) || 0) % SEAT_COLORS.length;
  return SEAT_COLORS[idx];
}

/**
 * Generate a clean, descriptive Cookie Tin title for Cool & Set auto-saves.
 */
export function buildAutoTinName({
  mode = 'free',
  order = null,
  stars = 0,
  stencilId = 'none',
  letter = 'M',
  tintName = '',
  multiplayer = false,
} = {}) {
  const prefix = multiplayer ? 'Co-op ' : '';
  if (mode === 'orders' && order) {
    const starBadge = stars > 0 ? ` ${'★'.repeat(Math.min(3, stars))}` : '';
    return `${prefix}${order.title}${starBadge}`.slice(0, 40);
  }
  if (stencilId === 'letter') {
    return `${prefix}Monogram "${String(letter || 'M').toUpperCase()}"`.slice(0, 40);
  }
  const st = STENCILS.find((s) => s.id === stencilId);
  if (st && st.id !== 'none') {
    return `${prefix}${st.name}`.slice(0, 40);
  }
  if (tintName) {
    return `${prefix}${tintName} Batch`.slice(0, 40);
  }
  return `${prefix}Holiday Cookies`.slice(0, 40);
}

/**
 * Deterministically apply a collaborative tray event to a CookieTrayModel.
 * Returns { changed: boolean, fxType?: 'cool' }.
 */
export function applyTrayAction(model, type, payload = {}) {
  if (!model || !payload) return { changed: false };

  if (type === 'tray:scoop') {
    const pts = Array.isArray(payload.points) ? payload.points : [];
    if (!pts.length) return { changed: false };
    const radius = Number(payload.radius) || 28;
    const tintId = payload.tintId;
    const baseSeed = Number(payload.seed) || 101;
    let added = 0;

    for (let i = 0; i < pts.length; i++) {
      const pt = pts[i];
      if (!Array.isArray(pt) || pt.length < 2) continue;
      const x = Number(pt[0]);
      const y = Number(pt[1]);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      if (i === 0) {
        const n = model.addFlakeNode(x, y, {
          radius,
          tintId,
          seed: hashSeed(baseSeed, i, 17),
        });
        if (n) added++;
      } else {
        const prev = pts[i - 1];
        const px = Number(prev[0]);
        const py = Number(prev[1]);
        const seg = model.addFlakeSegment(px, py, x, y, {
          radius,
          tintId,
          seed: hashSeed(baseSeed, i, 31),
        });
        added += seg.length;
        if (!seg.length) {
          const n = model.addFlakeNode(x, y, {
            radius,
            tintId,
            seed: hashSeed(baseSeed, i, 53),
          });
          if (n) added++;
        }
      }
    }
    return { changed: added > 0 };
  }

  if (type === 'tray:sculpt') {
    const ops = Array.isArray(payload.ops) ? payload.ops : [];
    if (!ops.length) return { changed: false };
    const mode = payload.mode === 'nudge' ? 'nudge' : 'push';
    const radius = Number(payload.radius) || 54;
    const strength = Number(payload.strength) || (mode === 'nudge' ? 0.72 : 12);
    let moved = 0;
    for (const op of ops) {
      if (!Array.isArray(op) || op.length < 2) continue;
      const x = Number(op[0]);
      const y = Number(op[1]);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      if (mode === 'push') {
        moved += sculptPush(model, x, y, { radius, strength });
      } else {
        const dx = Number(op[2]) || 0;
        const dy = Number(op[3]) || 0;
        moved += sculptNudge(model, x, y, dx, dy, { radius, strength });
      }
    }
    return { changed: moved > 0 };
  }

  if (type === 'tray:candy') {
    const items = Array.isArray(payload.items) ? payload.items : [];
    const candyType = String(payload.type || 'redhot');
    const variant = String(payload.variant || 'mix');
    let added = 0;
    for (const item of items) {
      if (!Array.isArray(item) || item.length < 2) continue;
      const x = Number(item[0]);
      const y = Number(item[1]);
      const seed = Number.isFinite(Number(item[2])) ? Number(item[2]) : undefined;
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      const placed = model.addCandy(candyType, x, y, { variant, seed });
      added += placed.length;
    }
    return { changed: added > 0 };
  }

  if (type === 'tray:icing') {
    const pts = Array.isArray(payload.points) ? payload.points : [];
    if (!pts.length) return { changed: false };
    const first = pts[0];
    if (!Array.isArray(first) || first.length < 2) return { changed: false };
    const stroke = model.startIcingStroke(Number(first[0]), Number(first[1]), {
      color: payload.color || 'red',
      width: Number(payload.width) || 7,
    });
    if (!stroke) return { changed: false };
    for (let i = 1; i < pts.length; i++) {
      const pt = pts[i];
      if (!Array.isArray(pt) || pt.length < 2) continue;
      model.extendIcingStroke(stroke, Number(pt[0]), Number(pt[1]));
    }
    return { changed: true };
  }

  if (type === 'tray:erase') {
    const pts = Array.isArray(payload.points) ? payload.points : [];
    const radius = Number(payload.radius) || 34;
    const target = payload.target || 'all';
    let removed = 0;
    for (const pt of pts) {
      if (!Array.isArray(pt) || pt.length < 2) continue;
      const x = Number(pt[0]);
      const y = Number(pt[1]);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      removed += eraseAt(model, x, y, { radius, target });
    }
    return { changed: removed > 0 };
  }

  if (type === 'tray:clear') {
    model.clear({ recordUndo: false });
    return { changed: true };
  }

  if (type === 'tray:cool') {
    if (!model.isEmpty()) {
      model.setCooled(true);
      return { changed: true, fxType: 'cool' };
    }
    return { changed: false };
  }

  if (type === 'state:snapshot' && payload.tray) {
    deserializeTray(payload.tray, model);
    return { changed: true };
  }

  return { changed: false };
}

/**
 * Create a collaborative multi-order fulfillment shift state.
 */
export function createMultiOrderShiftState(seed, shiftId = 1, count = 6) {
  const orders = createOrderShift(seed, count);
  return {
    shiftId: Number(shiftId) || 1,
    seed: Number(seed) || 1225,
    orders,
    activeSlot: 0,
    totalStars: 0,
    completedCount: 0,
    shiftComplete: false,
  };
}

export function getActiveShiftOrder(shift) {
  if (!shift || !Array.isArray(shift.orders) || !shift.orders.length) return null;
  const entry = shift.orders[shift.activeSlot] || shift.orders[0];
  return {
    entry,
    order: getOrderById(entry.orderId),
  };
}

export function selectShiftSlot(shift, slot) {
  if (!shift || !Array.isArray(shift.orders)) return false;
  const idx = Number(slot);
  if (!Number.isInteger(idx) || idx < 0 || idx >= shift.orders.length) return false;
  shift.activeSlot = idx;
  return true;
}

/**
 * Mark an order slot fulfilled in a collaborative shift (idempotent).
 */
export function submitShiftOrder(shift, { slot, stars = 2, uid = '', name = 'Baker' } = {}) {
  if (!shift || !Array.isArray(shift.orders)) {
    return { accepted: false, nextSlot: 0, shiftComplete: false, entry: null };
  }
  const idx = Number(slot);
  if (!Number.isInteger(idx) || idx < 0 || idx >= shift.orders.length) {
    return {
      accepted: false,
      nextSlot: shift.activeSlot,
      shiftComplete: shift.shiftComplete,
      entry: null,
    };
  }
  const entry = shift.orders[idx];
  if (entry.status === 'completed') {
    return {
      accepted: false,
      nextSlot: shift.activeSlot,
      shiftComplete: shift.shiftComplete,
      entry,
    };
  }

  const clampedStars = Math.max(1, Math.min(3, Math.round(Number(stars) || 2)));
  entry.status = 'completed';
  entry.stars = clampedStars;
  entry.submittedBy = uid || null;
  entry.submittedByName = String(name || 'Baker');

  shift.completedCount = shift.orders.filter((o) => o.status === 'completed').length;
  shift.totalStars = shift.orders.reduce((acc, o) => acc + (o.stars || 0), 0);

  // Advance to the next pending order (wrapping around from idx + 1)
  let nextSlot = -1;
  for (let offset = 1; offset <= shift.orders.length; offset++) {
    const cand = (idx + offset) % shift.orders.length;
    if (shift.orders[cand].status === 'pending') {
      nextSlot = cand;
      break;
    }
  }

  if (nextSlot === -1) {
    shift.shiftComplete = true;
    nextSlot = idx;
  } else {
    shift.activeSlot = nextSlot;
  }

  return {
    accepted: true,
    nextSlot,
    shiftComplete: shift.shiftComplete,
    entry,
  };
}
