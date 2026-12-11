/**
 * Candy & topping catalog and scatter placement helpers.
 * Pure headless logic.
 */

import { MM_COLORS, SPRINKLE_PALETTES, GUMDROP_COLORS } from './palette.js';
import { mulberry32, pick, range } from './rng.js';

export const CANDY_TYPES = [
  {
    id: 'redhot',
    name: 'Red Hots',
    shortName: 'Red Hot',
    mode: 'stamp',
    radius: 7.5,
    minDragStep: 18,
    description: 'Glossy cinnamon red hots — classic 3-berry wreath clusters',
  },
  {
    id: 'mm',
    name: "M&M's",
    shortName: "M&M",
    mode: 'stamp',
    radius: 10.5,
    minDragStep: 24,
    description: 'Festive candy-coated chocolate lentils',
  },
  {
    id: 'sprinkles',
    name: 'Sprinkles',
    shortName: 'Jimmies',
    mode: 'scatter',
    radius: 6,
    minDragStep: 14,
    scatterRadius: 28,
    scatterCount: 5,
    description: 'Holiday jimmies scattered across warm glaze',
  },
  {
    id: 'nonpareils',
    name: 'Sugar Pearls',
    shortName: 'Pearls',
    mode: 'scatter',
    radius: 3.2,
    minDragStep: 12,
    scatterRadius: 26,
    scatterCount: 8,
    description: 'Tiny crunchy snow & gold nonpareils',
  },
  {
    id: 'peppermint',
    name: 'Peppermints',
    shortName: 'Mint',
    mode: 'stamp',
    radius: 13.5,
    minDragStep: 30,
    description: 'Red-and-white pinwheel starlight mints',
  },
  {
    id: 'gumdrop',
    name: 'Gumdrops',
    shortName: 'Gumdrop',
    mode: 'stamp',
    radius: 11.5,
    minDragStep: 26,
    description: 'Sugar-dusted holiday gumdrops',
  },
  {
    id: 'marshmallow',
    name: 'Mini Mallows',
    shortName: 'Mallow',
    mode: 'stamp',
    radius: 10,
    minDragStep: 22,
    description: 'Pillowy unmelted mini marshmallows',
  },
];

export const CANDY_MAP = new Map(CANDY_TYPES.map((c) => [c.id, c]));

export function getCandyDef(id) {
  return CANDY_MAP.get(id) || CANDY_TYPES[0];
}

/**
 * Create one or more candy items for a tap or drag-scatter step.
 * @param {object} opts
 * @param {string} opts.type
 * @param {number} opts.x
 * @param {number} opts.y
 * @param {number} opts.seed
 * @param {string} [opts.variant='mix'] - specific color id or 'mix' / palette name
 * @param {number} [opts.scale=1]
 * @returns {Array<{type: string, x: number, y: number, angle: number, scale: number, variant: string}>}
 */
export function createCandyPlacements({ type, x, y, seed, variant = 'mix', scale = 1 }) {
  const def = getCandyDef(type);
  const rng = mulberry32(seed);
  const s = Math.max(0.65, Math.min(1.6, scale));

  if (def.mode === 'scatter') {
    const count = def.scatterCount || 5;
    const spread = (def.scatterRadius || 26) * s;
    const paletteKey = SPRINKLE_PALETTES[variant] ? variant : 'holiday';
    const colors = SPRINKLE_PALETTES[paletteKey];
    const items = [];
    for (let i = 0; i < count; i++) {
      const dist = Math.sqrt(rng()) * spread;
      const theta = rng() * Math.PI * 2;
      items.push({
        type: def.id,
        x: x + Math.cos(theta) * dist,
        y: y + Math.sin(theta) * dist,
        angle: range(rng, 0, Math.PI * 2),
        scale: s * range(rng, 0.85, 1.18),
        variant: pick(rng, colors),
      });
    }
    return items;
  }

  let resolvedVariant = variant;
  if (def.id === 'mm') {
    if (!variant || variant === 'mix') {
      resolvedVariant = pick(rng, MM_COLORS).id;
    } else if (!MM_COLORS.some((c) => c.id === variant)) {
      resolvedVariant = MM_COLORS[0].id;
    }
  } else if (def.id === 'gumdrop') {
    if (!variant || variant === 'mix') {
      resolvedVariant = pick(rng, GUMDROP_COLORS).id;
    } else if (!GUMDROP_COLORS.some((c) => c.id === variant)) {
      resolvedVariant = GUMDROP_COLORS[0].id;
    }
  } else {
    resolvedVariant = 'default';
  }

  return [
    {
      type: def.id,
      x,
      y,
      angle: range(rng, -Math.PI, Math.PI),
      scale: s * range(rng, 0.94, 1.07),
      variant: resolvedVariant,
    },
  ];
}
