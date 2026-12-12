/**
 * Cozy Holiday Orders challenge mode & gentle star evaluator.
 * Pure headless logic.
 */

import { evaluateStencilCoverage } from './stencils.js';
import { mulberry32, hashSeed } from './rng.js';
import { getDifficultyConfig } from '../difficultyConfig.js';

export const HOLIDAY_ORDERS = [
  {
    id: 'classic-wreath',
    title: 'Classic Cornflake Wreath',
    customer: 'Grandma Clara',
    note: 'A holly-green cornflake wreath topped with at least 3 cinnamon red hots!',
    stencil: 'wreath',
    recommendedTint: 'holly-green',
    requirements: {
      minCoverage: 0.45,
      candies: [{ type: 'redhot', min: 3, label: '3+ Red Hots' }],
    },
  },
  {
    id: 'pine-tree',
    title: 'Decorated Christmas Tree',
    customer: 'Neighborhood Carolers',
    note: "A festive evergreen tree trimmed with M&M's ornaments and holiday sprinkles.",
    stencil: 'tree',
    recommendedTint: 'pine-green',
    requirements: {
      minCoverage: 0.42,
      candies: [
        { type: 'mm', min: 4, label: "4+ M&M's" },
        { type: 'sprinkles', min: 6, label: 'Sprinkles' },
      ],
    },
  },
  {
    id: 'six-wreaths',
    title: 'Cookie Exchange Batch',
    customer: 'School Bake Sale',
    note: 'A half-dozen classic wreaths with plenty of red hot berries to share!',
    stencil: 'wreath-batch',
    recommendedTint: 'holly-green',
    requirements: {
      minCoverage: 0.36,
      candies: [{ type: 'redhot', min: 9, label: '9+ Red Hots' }],
    },
  },
  {
    id: 'candy-cane',
    title: 'Peppermint Candy Cane',
    customer: 'Santa’s Workshop',
    note: 'Shape a sweet candy cane and decorate it with peppermints and red hots.',
    stencil: 'candy-cane',
    recommendedTint: 'berry-red',
    requirements: {
      minCoverage: 0.4,
      candies: [
        { type: 'peppermint', min: 2, label: '2+ Peppermints' },
        { type: 'redhot', min: 3, label: '3+ Red Hots' },
      ],
    },
  },
  {
    id: 'snowman',
    title: 'Marshmallow Snowman',
    customer: 'Frosty Fan Club',
    note: 'Build a snowy cornflake snowman with gumdrop buttons and mini marshmallows.',
    stencil: 'snowman',
    recommendedTint: 'snow-white',
    requirements: {
      minCoverage: 0.42,
      candies: [
        { type: 'gumdrop', min: 3, label: '3+ Gumdrops' },
        { type: 'marshmallow', min: 3, label: '3+ Mini Mallows' },
      ],
    },
  },
  {
    id: 'monogram-star',
    title: 'Golden Holiday Star',
    customer: 'Starlight Bakery',
    note: 'A sparkling holiday star dusted with sugar pearls and piped icing!',
    stencil: 'star',
    recommendedTint: 'golden-honey',
    requirements: {
      minCoverage: 0.4,
      candies: [{ type: 'nonpareils', min: 8, label: 'Sugar Pearls' }],
      requireIcing: true,
    },
  },
];

export function getOrderById(id) {
  return HOLIDAY_ORDERS.find((o) => o.id === id) || HOLIDAY_ORDERS[0];
}

/**
 * Create a deterministic seeded multi-order shift queue for collaborative fulfillment.
 */
export function createOrderShift(seed, count = HOLIDAY_ORDERS.length) {
  const safeCount = Math.max(
    1,
    Math.min(HOLIDAY_ORDERS.length, Number(count) || HOLIDAY_ORDERS.length)
  );
  const pool = HOLIDAY_ORDERS.map((o) => o.id);
  const rng = mulberry32(hashSeed(Number(seed) || 1225, safeCount, 31));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool.slice(0, safeCount).map((orderId, slot) => ({
    slot,
    orderId,
    status: 'pending', // 'pending' | 'completed'
    stars: 0,
    submittedBy: null,
    submittedByName: '',
  }));
}

function formatScaledCandyTitle(label, target) {
  if (typeof label !== 'string') return `${target}+ Candies`;
  if (/^\d+\+/.test(label)) {
    return label.replace(/^\d+\+/, `${target}+`);
  }
  return label;
}

/**
 * Gently evaluate a tray against an order. Always encouraging!
 * Accepts an optional difficulty ID or config from getDifficultyConfig().
 */
export function evaluateOrder(model, order, difficultyOrConfig = 'grade-10') {
  const cfg =
    difficultyOrConfig &&
    typeof difficultyOrConfig === 'object' &&
    typeof difficultyOrConfig.coverageMultiplier === 'number'
      ? difficultyOrConfig
      : getDifficultyConfig(difficultyOrConfig);

  const { coverage, neatness } = evaluateStencilCoverage(model, order.stencil);
  const stats = model.getStats();
  const req = order.requirements || {};
  const baseMinCov = req.minCoverage ?? 0.4;
  const minCov =
    cfg.coverageMultiplier === 1
      ? baseMinCov
      : Math.min(0.82, Math.max(0.15, baseMinCov * cfg.coverageMultiplier));

  const checks = [];
  const shapePassed = coverage >= minCov;
  const covPct = Math.round(coverage * 100);
  const targetCovPct = Math.round(minCov * 100);
  const shapeProgress = minCov > 0 ? Math.min(1, coverage / minCov) : 1;
  checks.push({
    id: 'shape',
    kind: 'shape',
    title: 'Cookie Shape',
    label: `Shape (${covPct}%)`,
    current: covPct,
    target: targetCovPct,
    unit: '%',
    progress: shapeProgress,
    passed: shapePassed,
  });

  let candyChecksPassed = 0;
  const candyReqs = req.candies || [];
  for (const cr of candyReqs) {
    const targetCount =
      cfg.candyMultiplier === 1 ? cr.min : Math.max(1, Math.round(cr.min * cfg.candyMultiplier));
    const have = stats.candyCounts[cr.type] || 0;
    const passed = have >= targetCount;
    if (passed) candyChecksPassed++;
    const title = targetCount === cr.min ? cr.label : formatScaledCandyTitle(cr.label, targetCount);
    checks.push({
      id: `candy:${cr.type}`,
      kind: 'candy',
      candyType: cr.type,
      title,
      label: `${title} (${have}/${targetCount})`,
      current: have,
      target: targetCount,
      unit: '',
      progress: targetCount > 0 ? Math.min(1, have / targetCount) : 1,
      passed,
    });
  }

  let icingPassed = true;
  if (req.requireIcing) {
    icingPassed = stats.icingCount > 0;
    checks.push({
      id: 'icing',
      kind: 'icing',
      title: 'Piped Icing Trim',
      label: 'Piped Icing Trim',
      current: Math.min(1, stats.icingCount),
      target: 1,
      unit: '',
      progress: icingPassed ? 1 : 0,
      passed: icingPassed,
    });
  }

  let neatnessPassed = true;
  if (cfg.minNeatness > 0) {
    const neatPct = Math.round(neatness * 100);
    const targetNeatPct = Math.round(cfg.minNeatness * 100);
    neatnessPassed = stats.nodeCount > 0 && neatness >= cfg.minNeatness;
    checks.push({
      id: 'neatness',
      kind: 'neatness',
      title: 'Neat Edges',
      label: `Neat Edges (${neatPct}%)`,
      current: neatPct,
      target: targetNeatPct,
      unit: '%',
      progress: cfg.minNeatness > 0 ? Math.min(1, neatness / cfg.minNeatness) : 1,
      passed: neatnessPassed,
    });
  }

  let tintPassed = true;
  if (cfg.requireTintMatch && order.recommendedTint) {
    let matchingNodes = 0;
    for (let i = 0; i < model.nodes.length; i++) {
      if (model.nodes[i].tintId === order.recommendedTint) matchingNodes++;
    }
    const tintRatio = model.nodes.length > 0 ? matchingNodes / model.nodes.length : 0;
    const tintPct = Math.round(tintRatio * 100);
    const targetTintPct = Math.round(cfg.tintMatchRatio * 100);
    tintPassed = model.nodes.length > 0 && tintRatio >= cfg.tintMatchRatio;
    checks.push({
      id: 'tint',
      kind: 'tint',
      title: 'Recipe Color',
      label: `Recipe Color (${tintPct}%)`,
      current: tintPct,
      target: targetTintPct,
      unit: '%',
      progress: cfg.tintMatchRatio > 0 ? Math.min(1, tintRatio / cfg.tintMatchRatio) : 1,
      passed: tintPassed,
    });
  }

  const allCandiesPassed = candyChecksPassed === candyReqs.length && icingPassed;
  const allExtraChecksPassed = neatnessPassed && tintPassed;
  const allGoalsPassed = shapePassed && allCandiesPassed && allExtraChecksPassed;
  const threeStarCovTarget = Math.min(0.92, minCov + cfg.threeStarExtraCoverage);

  let stars = 0;
  if (stats.nodeCount > 0) {
    const meetsThreeStar = cfg.strictThreeStar
      ? allGoalsPassed && coverage >= threeStarCovTarget && neatness >= cfg.threeStarNeatness
      : allGoalsPassed && (coverage >= threeStarCovTarget || neatness >= cfg.threeStarNeatness);
    if (meetsThreeStar) {
      stars = 3;
    } else if (allGoalsPassed) {
      stars = 2;
    } else if (shapePassed || (allCandiesPassed && coverage >= minCov * 0.5)) {
      stars = 1;
    }
  }

  // Smooth 0..1 readiness meter aligned with star milestones:
  // 0..0.67 tracks completion of all checklist goals (2★ ready),
  // 0.67..1.0 tracks the extra polish needed for 3★ perfection.
  const avgGoalProgress =
    checks.length > 0 ? checks.reduce((acc, c) => acc + c.progress, 0) / checks.length : 0;
  let overallProgress = avgGoalProgress * 0.67;
  if (stars >= 3) {
    overallProgress = 1;
  } else if (allGoalsPassed) {
    const extraSpan = Math.max(0.01, threeStarCovTarget - minCov);
    const extraCov = Math.min(1, Math.max(0, (coverage - minCov) / extraSpan));
    const extraNeat = Math.min(1, Math.max(0, neatness / Math.max(0.01, cfg.threeStarNeatness)));
    const polish = cfg.strictThreeStar
      ? Math.min(extraCov, extraNeat)
      : Math.max(extraCov, extraNeat);
    overallProgress = 0.67 + polish * 0.33;
  }

  let message = 'Scoop some cornflakes onto the waxed paper to get started!';
  if (stars === 3) {
    message = `Bakery perfection! ${order.customer} is thrilled with your festive creation.`;
  } else if (stars === 2) {
    message = `Delicious work! Fill in a few more edges for a sparkling 3-star finish.`;
  } else if (stars === 1) {
    message = `Looking tasty! Add the remaining toppings or shape to complete the order.`;
  } else if (stats.nodeCount > 0) {
    message = `Great start — keep shaping along the guide and sprinkle on the requested candies!`;
  }

  return {
    stars,
    coverage,
    neatness,
    checks,
    overallProgress: Math.max(0, Math.min(1, overallProgress)),
    completed: stars >= 2,
    message,
    difficultyId: cfg.id,
  };
}
