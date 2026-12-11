/**
 * Parametric under-paper tracing stencils & coverage evaluators.
 * Pure headless geometry in logical 1000 x 700 tray coordinates.
 */

export const STENCILS = [
  { id: 'none', name: 'Blank Tray', description: 'Pure freehand waxed paper' },
  { id: 'wreath', name: 'Classic Wreath', description: 'One big festive holiday wreath' },
  {
    id: 'wreath-batch',
    name: '6-Wreath Batch',
    description: 'Half-dozen classic cornflake wreaths',
  },
  { id: 'tree', name: 'Christmas Tree', description: 'Layered pine tree with trunk' },
  { id: 'star', name: 'Holiday Star', description: 'Five-pointed baking star' },
  { id: 'candy-cane', name: 'Candy Cane', description: 'Curved peppermint cane' },
  { id: 'snowman', name: 'Snowman', description: 'Three stacked snowballs' },
  { id: 'heart', name: 'Festive Heart', description: 'Sweet holiday heart' },
  { id: 'bell', name: 'Jingle Bell', description: 'Classic holiday bell' },
  { id: 'letter', name: 'Monogram Letter', description: 'Trace any A–Z letter cookie' },
];

export const STENCIL_MAP = new Map(STENCILS.map((s) => [s.id, s]));

// Simple vector stroke definitions for A-Z letters in normalized [0..1] x [0..1] box
const LETTER_STROKES = {
  A: [
    [
      [0.15, 0.92],
      [0.5, 0.08],
      [0.85, 0.92],
    ],
    [
      [0.28, 0.62],
      [0.72, 0.62],
    ],
  ],
  B: [
    [
      [0.22, 0.08],
      [0.22, 0.92],
    ],
    [
      [0.22, 0.08],
      [0.68, 0.08],
      [0.78, 0.24],
      [0.66, 0.48],
      [0.22, 0.48],
    ],
    [
      [0.22, 0.48],
      [0.72, 0.48],
      [0.82, 0.72],
      [0.68, 0.92],
      [0.22, 0.92],
    ],
  ],
  C: [
    [
      [0.8, 0.2],
      [0.6, 0.08],
      [0.34, 0.14],
      [0.2, 0.36],
      [0.2, 0.64],
      [0.34, 0.86],
      [0.6, 0.92],
      [0.8, 0.8],
    ],
  ],
  D: [
    [
      [0.22, 0.08],
      [0.22, 0.92],
    ],
    [
      [0.22, 0.08],
      [0.6, 0.1],
      [0.8, 0.3],
      [0.8, 0.7],
      [0.6, 0.9],
      [0.22, 0.92],
    ],
  ],
  E: [
    [
      [0.78, 0.08],
      [0.24, 0.08],
      [0.24, 0.92],
      [0.78, 0.92],
    ],
    [
      [0.24, 0.5],
      [0.68, 0.5],
    ],
  ],
  F: [
    [
      [0.78, 0.08],
      [0.24, 0.08],
      [0.24, 0.92],
    ],
    [
      [0.24, 0.5],
      [0.68, 0.5],
    ],
  ],
  G: [
    [
      [0.8, 0.2],
      [0.58, 0.08],
      [0.32, 0.14],
      [0.2, 0.38],
      [0.2, 0.64],
      [0.34, 0.86],
      [0.6, 0.92],
      [0.8, 0.8],
      [0.8, 0.54],
      [0.54, 0.54],
    ],
  ],
  H: [
    [
      [0.22, 0.08],
      [0.22, 0.92],
    ],
    [
      [0.78, 0.08],
      [0.78, 0.92],
    ],
    [
      [0.22, 0.5],
      [0.78, 0.5],
    ],
  ],
  I: [
    [
      [0.3, 0.08],
      [0.7, 0.08],
    ],
    [
      [0.5, 0.08],
      [0.5, 0.92],
    ],
    [
      [0.3, 0.92],
      [0.7, 0.92],
    ],
  ],
  J: [
    [
      [0.32, 0.08],
      [0.76, 0.08],
    ],
    [
      [0.64, 0.08],
      [0.64, 0.72],
      [0.5, 0.92],
      [0.28, 0.86],
      [0.2, 0.7],
    ],
  ],
  K: [
    [
      [0.24, 0.08],
      [0.24, 0.92],
    ],
    [
      [0.78, 0.08],
      [0.24, 0.52],
      [0.8, 0.92],
    ],
  ],
  L: [
    [
      [0.24, 0.08],
      [0.24, 0.92],
      [0.8, 0.92],
    ],
  ],
  M: [
    [
      [0.16, 0.92],
      [0.16, 0.08],
      [0.5, 0.54],
      [0.84, 0.08],
      [0.84, 0.92],
    ],
  ],
  N: [
    [
      [0.22, 0.92],
      [0.22, 0.08],
      [0.78, 0.92],
      [0.78, 0.08],
    ],
  ],
  O: [
    [
      [0.5, 0.08],
      [0.76, 0.18],
      [0.84, 0.5],
      [0.76, 0.82],
      [0.5, 0.92],
      [0.24, 0.82],
      [0.16, 0.5],
      [0.24, 0.18],
      [0.5, 0.08],
    ],
  ],
  P: [
    [
      [0.24, 0.92],
      [0.24, 0.08],
      [0.68, 0.08],
      [0.8, 0.26],
      [0.68, 0.48],
      [0.24, 0.48],
    ],
  ],
  Q: [
    [
      [0.5, 0.08],
      [0.76, 0.18],
      [0.84, 0.5],
      [0.76, 0.82],
      [0.5, 0.92],
      [0.24, 0.82],
      [0.16, 0.5],
      [0.24, 0.18],
      [0.5, 0.08],
    ],
    [
      [0.58, 0.68],
      [0.86, 0.94],
    ],
  ],
  R: [
    [
      [0.24, 0.92],
      [0.24, 0.08],
      [0.68, 0.08],
      [0.8, 0.26],
      [0.68, 0.48],
      [0.24, 0.48],
    ],
    [
      [0.52, 0.48],
      [0.82, 0.92],
    ],
  ],
  S: [
    [
      [0.78, 0.2],
      [0.58, 0.08],
      [0.3, 0.14],
      [0.22, 0.3],
      [0.36, 0.46],
      [0.68, 0.54],
      [0.8, 0.72],
      [0.68, 0.88],
      [0.42, 0.92],
      [0.2, 0.8],
    ],
  ],
  T: [
    [
      [0.16, 0.08],
      [0.84, 0.08],
    ],
    [
      [0.5, 0.08],
      [0.5, 0.92],
    ],
  ],
  U: [
    [
      [0.22, 0.08],
      [0.22, 0.68],
      [0.36, 0.88],
      [0.64, 0.88],
      [0.78, 0.68],
      [0.78, 0.08],
    ],
  ],
  V: [
    [
      [0.18, 0.08],
      [0.5, 0.92],
      [0.82, 0.08],
    ],
  ],
  W: [
    [
      [0.12, 0.08],
      [0.28, 0.92],
      [0.5, 0.44],
      [0.72, 0.92],
      [0.88, 0.08],
    ],
  ],
  X: [
    [
      [0.2, 0.08],
      [0.8, 0.92],
    ],
    [
      [0.8, 0.08],
      [0.2, 0.92],
    ],
  ],
  Y: [
    [
      [0.18, 0.08],
      [0.5, 0.48],
      [0.82, 0.08],
    ],
    [
      [0.5, 0.48],
      [0.5, 0.92],
    ],
  ],
  Z: [
    [
      [0.2, 0.08],
      [0.8, 0.08],
      [0.2, 0.92],
      [0.8, 0.92],
    ],
  ],
};

export function sanitizeLetter(ch) {
  const up = String(ch || 'M')
    .trim()
    .toUpperCase()
    .charAt(0);
  return LETTER_STROKES[up] ? up : 'M';
}

/**
 * Return drawable guide primitives for a stencil in 1000 x 700 tray coordinates.
 * Primitives:
 *   { kind: 'ring', cx, cy, outerR, innerR }
 *   { kind: 'polygon', points: [[x,y], ...] }
 *   { kind: 'circle', cx, cy, r }
 *   { kind: 'polyline', points: [[x,y], ...], width }
 */
export function getStencilShapes(stencilId, letter = 'M') {
  switch (stencilId) {
    case 'wreath':
      return [{ kind: 'ring', cx: 500, cy: 350, outerR: 215, innerR: 98 }];

    case 'wreath-batch': {
      const xs = [265, 500, 735];
      const ys = [225, 475];
      const rings = [];
      for (const y of ys) {
        for (const x of xs) {
          rings.push({ kind: 'ring', cx: x, cy: y, outerR: 94, innerR: 38 });
        }
      }
      return rings;
    }

    case 'tree':
      return [
        {
          kind: 'polygon',
          points: [
            [500, 100],
            [625, 255],
            [560, 255],
            [675, 395],
            [595, 395],
            [725, 535],
            [275, 535],
            [405, 395],
            [325, 395],
            [440, 255],
            [375, 255],
          ],
        },
        {
          kind: 'polygon',
          points: [
            [460, 535],
            [540, 535],
            [540, 610],
            [460, 610],
          ],
        },
      ];

    case 'star': {
      const pts = [];
      const cx = 500;
      const cy = 360;
      const outer = 230;
      const inner = 96;
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 === 0 ? outer : inner;
        pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
      }
      return [{ kind: 'polygon', points: pts }];
    }

    case 'candy-cane': {
      const pts = [];
      // Curved hook from left up and over to right, then straight stem down
      for (let i = 0; i <= 14; i++) {
        const a = Math.PI + (i / 14) * Math.PI;
        pts.push([465 + Math.cos(a) * 95, 225 + Math.sin(a) * 95]);
      }
      pts.push([560, 595]);
      return [{ kind: 'polyline', points: pts, width: 74 }];
    }

    case 'snowman':
      return [
        { kind: 'circle', cx: 500, cy: 190, r: 68 },
        { kind: 'circle', cx: 500, cy: 330, r: 94 },
        { kind: 'circle', cx: 500, cy: 495, r: 122 },
      ];

    case 'heart': {
      const pts = [];
      for (let i = 0; i < 40; i++) {
        const t = (i / 40) * Math.PI * 2;
        const x = 16 * Math.pow(Math.sin(t), 3);
        const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        pts.push([500 + x * 14.2, 340 + y * 14.2]);
      }
      return [{ kind: 'polygon', points: pts }];
    }

    case 'bell':
      return [
        {
          kind: 'polygon',
          points: [
            [500, 125],
            [570, 155],
            [620, 240],
            [650, 385],
            [700, 485],
            [300, 485],
            [350, 385],
            [380, 240],
            [430, 155],
          ],
        },
        { kind: 'circle', cx: 500, cy: 525, r: 44 },
      ];

    case 'letter': {
      const ch = sanitizeLetter(letter);
      const strokes = LETTER_STROKES[ch] || LETTER_STROKES.M;
      const boxLeft = 320;
      const boxTop = 125;
      const boxW = 360;
      const boxH = 450;
      return strokes.map((stroke) => ({
        kind: 'polyline',
        points: stroke.map(([nx, ny]) => [boxLeft + nx * boxW, boxTop + ny * boxH]),
        width: 68,
      }));
    }

    default:
      return [];
  }
}

function pointInPoly(px, py, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0],
      yi = pts[i][1];
    const xj = pts[j][0],
      yj = pts[j][1];
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distToSegmentSq(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 1e-6) return (px - ax) ** 2 + (py - ay) ** 2;
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  return (px - cx) ** 2 + (py - cy) ** 2;
}

export function isPointInStencil(x, y, shapes) {
  for (const s of shapes) {
    if (s.kind === 'ring') {
      const d = Math.hypot(x - s.cx, y - s.cy);
      if (d <= s.outerR && d >= s.innerR) return true;
    } else if (s.kind === 'circle') {
      if (Math.hypot(x - s.cx, y - s.cy) <= s.r) return true;
    } else if (s.kind === 'polygon') {
      if (pointInPoly(x, y, s.points)) return true;
    } else if (s.kind === 'polyline') {
      const halfSq = (s.width * 0.5) ** 2;
      for (let i = 0; i < s.points.length - 1; i++) {
        const [ax, ay] = s.points[i];
        const [bx, by] = s.points[i + 1];
        if (distToSegmentSq(x, y, ax, ay, bx, by) <= halfSq) return true;
      }
    }
  }
  return false;
}

/**
 * Evaluate how well a tray's cornflake dough covers a stencil (0..1 coverage, 0..1 neatness).
 */
export function evaluateStencilCoverage(model, stencilId, letter = 'M') {
  const shapes = getStencilShapes(stencilId, letter);
  if (!shapes.length) {
    return {
      coverage: model.nodes.length > 0 ? 1 : 0,
      neatness: 1,
      insideSamples: 0,
      coveredSamples: 0,
    };
  }

  let insideSamples = 0;
  let coveredSamples = 0;
  let outsideDoughSamples = 0;
  let totalDoughSamples = 0;

  // Coarse deterministic grid over waxed paper (every 20 logical px)
  for (let y = 70; y <= 630; y += 20) {
    for (let x = 70; x <= 930; x += 20) {
      const inStencil = isPointInStencil(x, y, shapes);
      let hasDough = false;
      for (let i = 0; i < model.nodes.length; i++) {
        const n = model.nodes[i];
        const dx = x - n.x;
        const dy = y - n.y;
        const r = n.radius * 1.15;
        if (dx * dx + dy * dy <= r * r) {
          hasDough = true;
          break;
        }
      }
      if (inStencil) {
        insideSamples++;
        if (hasDough) coveredSamples++;
      }
      if (hasDough) {
        totalDoughSamples++;
        if (!inStencil) outsideDoughSamples++;
      }
    }
  }

  const coverage = insideSamples > 0 ? coveredSamples / insideSamples : 0;
  const neatness = totalDoughSamples > 0 ? 1 - outsideDoughSamples / totalDoughSamples : 0;
  return { coverage, neatness, insideSamples, coveredSamples };
}
