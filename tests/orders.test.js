import test from 'node:test';
import assert from 'node:assert/strict';
import { CookieTrayModel } from '../src/core/cookieModel.js';
import { HOLIDAY_ORDERS, evaluateOrder, createOrderShift } from '../src/core/orders.js';
import { getStencilShapes } from '../src/core/stencils.js';

test('Classic Wreath order evaluates empty tray at 0 stars and filled wreath + 3 red hots at 3 stars', () => {
  const order = HOLIDAY_ORDERS[0]; // classic-wreath
  const model = new CookieTrayModel();

  const emptyRes = evaluateOrder(model, order);
  assert.equal(emptyRes.stars, 0);
  assert.equal(emptyRes.completed, false);
  assert.equal(emptyRes.overallProgress, 0);
  assert.equal(emptyRes.checks[0].kind, 'shape');
  assert.equal(emptyRes.checks[0].progress, 0);
  assert.equal(emptyRes.checks[1].kind, 'candy');
  assert.equal(emptyRes.checks[1].candyType, 'redhot');
  assert.equal(emptyRes.checks[1].current, 0);
  assert.equal(emptyRes.checks[1].target, 3);

  // Paint around the wreath ring (cx: 500, cy: 350, r: ~155)
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    model.addFlakeNode(500 + Math.cos(a) * 155, 350 + Math.sin(a) * 155, { radius: 42 });
  }
  model.addCandy('redhot', 500, 195);
  model.addCandy('redhot', 515, 200);
  model.addCandy('redhot', 485, 200);

  const filledRes = evaluateOrder(model, order);
  assert.ok(filledRes.coverage >= 0.7, `Expected >=0.7 coverage, got ${filledRes.coverage}`);
  assert.equal(filledRes.stars, 3);
  assert.equal(filledRes.completed, true);
  assert.equal(filledRes.overallProgress, 1);
  assert.equal(filledRes.checks[0].progress, 1);
  assert.equal(filledRes.checks[1].progress, 1);
  assert.equal(filledRes.checks[1].current, 3);
});

test('createOrderShift produces deterministic seeded queues', () => {
  const shiftA = createOrderShift(20261225, 6);
  const shiftB = createOrderShift(20261225, 6);
  assert.equal(shiftA.length, 6);
  assert.deepEqual(
    shiftA.map((s) => s.orderId),
    shiftB.map((s) => s.orderId)
  );
  assert.equal(new Set(shiftA.map((s) => s.orderId)).size, 6);
});

test('Letter stencil supports A-Z and falls back cleanly', () => {
  const shapes = getStencilShapes('letter', 'S');
  assert.ok(shapes.length > 0);
  assert.equal(shapes[0].kind, 'polyline');
  const fallback = getStencilShapes('letter', '!');
  assert.ok(fallback.length > 0);
});
