/**
 * "Lightly Greased Fingers" sculpting & spatula erasing tools.
 * Pure headless spatial manipulation of CookieTrayModel.
 */

import { clampToPaper } from './cookieModel.js';

/**
 * Push / hollow dough radially outward from (cx, cy).
 * Great for poking a classic wreath hole into a tablespoon mound of cornflakes.
 */
export function sculptPush(model, cx, cy, { radius = 56, strength = 14 } = {}) {
  const r = Math.max(16, radius);
  const rSq = r * r;
  let moved = 0;

  for (const node of model.nodes) {
    const dx = node.x - cx;
    const dy = node.y - cy;
    const dSq = dx * dx + dy * dy;
    if (dSq >= rSq) continue;

    const d = Math.sqrt(dSq);
    const falloff = 1 - d / r;
    const push = strength * falloff * falloff;
    let ux, uy;
    if (d < 0.001) {
      // Deterministic radial angle from node seed when cursor is dead center
      const a = ((node.seed % 360) * Math.PI) / 180;
      ux = Math.cos(a);
      uy = Math.sin(a);
    } else {
      ux = dx / d;
      uy = dy / d;
    }
    const next = clampToPaper(node.x + ux * push, node.y + uy * push, 8);
    node.x = Math.round(next.x * 10) / 10;
    node.y = Math.round(next.y * 10) / 10;
    moved++;
  }

  // Candies nestled in the dough gently ride along
  for (const candy of model.candies) {
    const dx = candy.x - cx;
    const dy = candy.y - cy;
    const dSq = dx * dx + dy * dy;
    if (dSq >= rSq) continue;
    const d = Math.sqrt(dSq) || 1;
    const falloff = 1 - d / r;
    const push = strength * 0.72 * falloff * falloff;
    const next = clampToPaper(candy.x + (dx / d) * push, candy.y + (dy / d) * push, 6);
    candy.x = Math.round(next.x * 10) / 10;
    candy.y = Math.round(next.y * 10) / 10;
  }

  if (moved > 0) {
    model.cooled = false;
    model._bump();
  }
  return moved;
}

/**
 * Pinch / nudge dough gently along a drag direction (dx, dy) or inward toward (cx, cy).
 * Great for pulling out pine tree branches or tidying wreath rims.
 */
export function sculptNudge(model, cx, cy, moveX, moveY, { radius = 52, strength = 0.65 } = {}) {
  const r = Math.max(16, radius);
  const rSq = r * r;
  let moved = 0;

  for (const node of model.nodes) {
    const dx = node.x - cx;
    const dy = node.y - cy;
    const dSq = dx * dx + dy * dy;
    if (dSq >= rSq) continue;
    const d = Math.sqrt(dSq);
    const falloff = 1 - d / r;
    const factor = strength * falloff;
    const next = clampToPaper(node.x + moveX * factor, node.y + moveY * factor, 8);
    node.x = Math.round(next.x * 10) / 10;
    node.y = Math.round(next.y * 10) / 10;
    moved++;
  }

  for (const candy of model.candies) {
    const dx = candy.x - cx;
    const dy = candy.y - cy;
    const dSq = dx * dx + dy * dy;
    if (dSq >= rSq) continue;
    const d = Math.sqrt(dSq);
    const falloff = 1 - d / r;
    const factor = strength * 0.85 * falloff;
    const next = clampToPaper(candy.x + moveX * factor, candy.y + moveY * factor, 6);
    candy.x = Math.round(next.x * 10) / 10;
    candy.y = Math.round(next.y * 10) / 10;
  }

  if (moved > 0) {
    model.cooled = false;
    model._bump();
  }
  return moved;
}

/**
 * Spatula erase: removes cornflake nodes, candies, and icing points within radius.
 */
export function eraseAt(model, cx, cy, { radius = 34, target = 'all' } = {}) {
  const r = Math.max(10, radius);
  const rSq = r * r;
  let removed = 0;

  if (target === 'all' || target === 'candies') {
    const prevLen = model.candies.length;
    model.candies = model.candies.filter((c) => {
      const dx = c.x - cx;
      const dy = c.y - cy;
      return dx * dx + dy * dy > rSq;
    });
    removed += prevLen - model.candies.length;
  }

  if (target === 'all' || target === 'dough') {
    const prevLen = model.nodes.length;
    model.nodes = model.nodes.filter((n) => {
      const dx = n.x - cx;
      const dy = n.y - cy;
      const hitR = r + n.radius * 0.35;
      return dx * dx + dy * dy > hitR * hitR;
    });
    removed += prevLen - model.nodes.length;
  }

  if (target === 'all' || target === 'icing') {
    const prevCount = model.icing.length;
    model.icing = model.icing.filter((stroke) => {
      return !stroke.points.some((p) => {
        const dx = p.x - cx;
        const dy = p.y - cy;
        return dx * dx + dy * dy <= rSq;
      });
    });
    removed += prevCount - model.icing.length;
  }

  if (removed > 0) {
    model.cooled = false;
    model._bump();
  }
  return removed;
}
