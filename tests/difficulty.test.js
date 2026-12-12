import test from 'node:test';
import assert from 'node:assert/strict';
import { DIFFICULTY_LEVELS, normalizeDifficulty } from '../src/difficultySync.js';
import { getDifficultyConfig } from '../src/difficultyConfig.js';
import { CookieTrayModel } from '../src/core/cookieModel.js';
import { HOLIDAY_ORDERS, evaluateOrder } from '../src/core/orders.js';

test('getDifficultyConfig returns valid, monotonic parameters across all 11 canonical levels', () => {
  assert.equal(DIFFICULTY_LEVELS.length, 11);
  const configs = DIFFICULTY_LEVELS.map((lvl) => getDifficultyConfig(lvl.id));

  for (let i = 0; i < configs.length; i++) {
    const c = configs[i];
    assert.equal(c.id, DIFFICULTY_LEVELS[i].id);
    assert.ok(Number.isFinite(c.coverageMultiplier) && c.coverageMultiplier > 0);
    assert.ok(Number.isFinite(c.candyMultiplier) && c.candyMultiplier > 0);
    assert.ok(Number.isFinite(c.threeStarExtraCoverage) && c.threeStarExtraCoverage > 0);
    assert.ok(
      Number.isFinite(c.threeStarNeatness) && c.threeStarNeatness > 0 && c.threeStarNeatness <= 1
    );
    assert.ok(Number.isFinite(c.minNeatness) && c.minNeatness >= 0 && c.minNeatness < 1);
    assert.ok(Number.isFinite(c.stencilOpacity) && c.stencilOpacity > 0);
    assert.ok(c.orderTimeLimitSec === null || c.orderTimeLimitSec >= 60);

    if (i > 0) {
      const prev = configs[i - 1];
      assert.ok(
        c.coverageMultiplier >= prev.coverageMultiplier,
        `coverageMultiplier not monotonic at ${c.id}`
      );
      assert.ok(
        c.candyMultiplier >= prev.candyMultiplier,
        `candyMultiplier not monotonic at ${c.id}`
      );
      assert.ok(
        c.threeStarExtraCoverage >= prev.threeStarExtraCoverage,
        `threeStarExtraCoverage not monotonic at ${c.id}`
      );
      assert.ok(
        c.threeStarNeatness >= prev.threeStarNeatness,
        `threeStarNeatness not monotonic at ${c.id}`
      );
      assert.ok(c.minNeatness >= prev.minNeatness, `minNeatness not monotonic at ${c.id}`);
      assert.ok(
        c.stencilOpacity <= prev.stencilOpacity,
        `stencilOpacity should decrease monotonically at ${c.id}`
      );
      if (prev.orderTimeLimitSec !== null && c.orderTimeLimitSec !== null) {
        assert.ok(
          c.orderTimeLimitSec <= prev.orderTimeLimitSec,
          `orderTimeLimitSec should decrease monotonically at ${c.id}`
        );
      }
    }
  }
});

test('grade-10 preserves the exact original Normal baseline', () => {
  const normal = getDifficultyConfig('grade-10');
  assert.equal(normal.id, 'grade-10');
  assert.equal(normal.coverageMultiplier, 1);
  assert.equal(normal.candyMultiplier, 1);
  assert.equal(normal.threeStarExtraCoverage, 0.18);
  assert.equal(normal.threeStarNeatness, 0.65);
  assert.equal(normal.minNeatness, 0);
  assert.equal(normal.stencilOpacity, 1);
  assert.equal(normal.orderTimeLimitSec, null);
  assert.equal(normal.requireTintMatch, false);
  assert.equal(normal.strictThreeStar, false);
  assert.equal(normalizeDifficulty('normal'), 'grade-10');
});

test('evaluateOrder scales requirements from grade-3 (gentler) through insane (fair & solvable)', () => {
  const order = HOLIDAY_ORDERS[0]; // classic-wreath
  const emptyModel = new CookieTrayModel();

  const g3Empty = evaluateOrder(emptyModel, order, 'grade-3');
  const g10Empty = evaluateOrder(emptyModel, order, 'grade-10');
  const insaneEmpty = evaluateOrder(emptyModel, order, 'insane');

  // Shape target increases monotonically
  assert.ok(g3Empty.checks[0].target < g10Empty.checks[0].target);
  assert.ok(g10Empty.checks[0].target < insaneEmpty.checks[0].target);
  assert.ok(insaneEmpty.checks[0].target <= 82);

  // Candy target scales gently for grade-3 and up for insane
  assert.ok(g3Empty.checks[1].target <= g10Empty.checks[1].target);
  assert.ok(insaneEmpty.checks[1].target > g10Empty.checks[1].target);

  // Insane adds Neat Edges and Recipe Color checks
  assert.ok(insaneEmpty.checks.some((c) => c.kind === 'neatness'));
  assert.ok(insaneEmpty.checks.some((c) => c.kind === 'tint'));

  // Insane Classic Wreath is cleanly solvable to 3 stars with a thorough holly-green wreath + candies
  const model = new CookieTrayModel();
  for (const ringR of [136, 178]) {
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      model.addFlakeNode(500 + Math.cos(a) * ringR, 350 + Math.sin(a) * ringR, {
        radius: 28,
        tintId: order.recommendedTint,
      });
    }
  }
  const neededRedHots = insaneEmpty.checks.find((c) => c.candyType === 'redhot').target;
  for (let i = 0; i < neededRedHots; i++) {
    model.addCandy('redhot', 500 + (i - 2) * 14, 195);
  }
  const insaneFilled = evaluateOrder(model, order, 'insane');
  assert.equal(insaneFilled.completed, true);
  assert.equal(insaneFilled.stars, 3);
});
