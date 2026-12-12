/**
 * Xmas Cookies — 11-Level Difficulty Calibration Config
 *
 * Calibrates Holiday Orders evaluation, stencil tracing guide visibility,
 * candy & coverage expectations, neatness thresholds, tint matching, and
 * challenge-tier bakery rush timers across US Grades 3–10 (Grade 10 = Normal)
 * plus Hard, Very Hard, and Insane.
 *
 * Grade 10 (Normal) preserves the exact original Xmas Cookies baseline.
 */

import { describeDifficulty, interpolateDifficulty, pickDifficultyTier } from './difficultySync.js';

const CHALLENGE_NEATNESS = {
  'grade-3': 0,
  'grade-10': 0,
  hard: 0.48,
  'very-hard': 0.6,
  insane: 0.7,
};

const ORDER_TIME_LIMITS = {
  'grade-3': null,
  'grade-10': null,
  hard: 120,
  'very-hard': 90,
  insane: 60,
};

const TINT_MATCH_RATIOS = {
  'grade-3': 0,
  'grade-10': 0,
  hard: 0,
  'very-hard': 0.6,
  insane: 0.75,
};

const STENCIL_OPACITY = {
  'grade-3': 1.45,
  'grade-4': 1.38,
  'grade-5': 1.32,
  'grade-6': 1.25,
  'grade-7': 1.18,
  'grade-8': 1.12,
  'grade-9': 1.06,
  'grade-10': 1.0,
  hard: 0.65,
  'very-hard': 0.35,
  insane: 0.15,
};

function round3(n) {
  return Math.round(n * 1000) / 1000;
}

/**
 * Compute calibrated difficulty parameters for any canonical difficulty ID or rank.
 * @param {string|number|object} [levelOrId='grade-10']
 */
export function getDifficultyConfig(levelOrId = 'grade-10') {
  const info = describeDifficulty(levelOrId);
  const id = info.id;

  const coverageMultiplier = round3(interpolateDifficulty(0.6, 1.0, 1.35, id));
  const candyMultiplier = round3(interpolateDifficulty(0.6, 1.0, 1.8, id));
  const threeStarExtraCoverage = round3(interpolateDifficulty(0.1, 0.18, 0.19, id));
  const threeStarNeatness = round3(interpolateDifficulty(0.45, 0.65, 0.8, id));

  const minNeatness = info.rank <= 10 ? 0 : (pickDifficultyTier(CHALLENGE_NEATNESS, id) ?? 0);
  const orderTimeLimitSec =
    info.rank <= 10 ? null : (pickDifficultyTier(ORDER_TIME_LIMITS, id) ?? null);
  const tintMatchRatio = info.rank <= 11 ? 0 : (pickDifficultyTier(TINT_MATCH_RATIOS, id) ?? 0);
  const requireTintMatch = tintMatchRatio > 0;
  const stencilOpacity = pickDifficultyTier(STENCIL_OPACITY, id) ?? 1.0;
  const strictThreeStar = info.rank >= 11;

  return Object.freeze({
    ...info,
    coverageMultiplier,
    candyMultiplier,
    threeStarExtraCoverage,
    threeStarNeatness,
    minNeatness,
    stencilOpacity,
    orderTimeLimitSec,
    requireTintMatch,
    tintMatchRatio,
    strictThreeStar,
  });
}
