import test from 'node:test';
import assert from 'node:assert/strict';
import { CookieTrayModel } from '../src/core/cookieModel.js';
import { HOLIDAY_ORDERS, evaluateOrder } from '../src/core/orders.js';
import { getStencilShapes } from '../src/core/stencils.js';

test('Classic Wreath order evaluates empty tray at 0 stars and filled wreath + 3 red hots at 3 stars', () => {
  const order = HOLIDAY_ORDERS[0]; // classic-wreath
  const model = new CookieTrayModel();

  const emptyRes = evaluateOrder(model, order);
  assert.equal(emptyRes.stars, 0);
  assert.equal(emptyRes.completed, false);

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
});

test('Letter stencil supports A-Z and falls back cleanly', () => {
  const shapes = getStencilShapes('letter', 'S');
  assert.ok(shapes.length > 0);
  assert.equal(shapes[0].kind, 'polyline');
  const fallback = getStencilShapes('letter', '!');
  assert.ok(fallback.length > 0);
});
