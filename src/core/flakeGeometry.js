/**
 * Deterministic procedural crinkled cornflake geometry generator.
 * Pure headless math — outputs normalized polygon vertices & crease lines.
 */

import { mulberry32, range } from './rng.js';

/**
 * Generate the individual cornflakes belonging to a single FlakeNode.
 * @param {{ x: number, y: number, radius: number, seed: number }} node
 * @returns {Array<{
 *   cx: number, cy: number, angle: number,
 *   points: Array<{x: number, y: number}>,
 *   crease: [{x: number, y: number}, {x: number, y: number}],
 *   shade: number,
 *   warmMix: number,
 *   gloss: number
 * }>}
 */
export function generateNodeFlakes(node) {
  const rng = mulberry32(node.seed);
  const r = Math.max(8, node.radius);
  const count = Math.max(6, Math.min(18, Math.round(r * 0.42)));
  const flakes = [];

  for (let i = 0; i < count; i++) {
    // Distribute flakes organically across the cluster disc, denser near center
    const dist = Math.sqrt(rng()) * r * 0.78;
    const theta = rng() * Math.PI * 2;
    const cx = node.x + Math.cos(theta) * dist;
    const cy = node.y + Math.sin(theta) * dist;

    // Cornflakes are slightly elongated, crinkled irregular ovals
    const flakeRx = range(rng, r * 0.24, r * 0.46);
    const flakeRy = flakeRx * range(rng, 0.56, 0.88);
    const angle = rng() * Math.PI * 2;
    const verts = 7 + (Math.floor(rng() * 3) % 3); // 7..9 vertices
    const points = [];

    for (let v = 0; v < verts; v++) {
      const a = (v / verts) * Math.PI * 2 + range(rng, -0.18, 0.18);
      // Crinkled wavy rim
      const crinkle = range(rng, 0.72, 1.18);
      const lx = Math.cos(a) * flakeRx * crinkle;
      const ly = Math.sin(a) * flakeRy * crinkle;
      points.push({ x: lx, y: ly });
    }

    // Subtle fold crease across the flake
    const cLen = flakeRx * range(rng, 0.45, 0.72);
    const cOff = range(rng, -flakeRy * 0.2, flakeRy * 0.2);
    const crease = [
      { x: -cLen, y: cOff },
      { x: cLen, y: -cOff * 0.5 },
    ];

    flakes.push({
      cx,
      cy,
      angle,
      points,
      crease,
      shade: range(rng, -0.18, 0.22),
      warmMix: rng() < 0.28 ? range(rng, 0.18, 0.45) : 0,
      gloss: range(rng, 0.25, 0.85),
    });
  }

  return flakes;
}
