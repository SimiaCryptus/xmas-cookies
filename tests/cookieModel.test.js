import test from 'node:test';
import assert from 'node:assert/strict';
import { CookieTrayModel, PAPER_BOUNDS } from '../src/core/cookieModel.js';
import { generateNodeFlakes } from '../src/core/flakeGeometry.js';

test('CookieTrayModel adds flake nodes, candies, icing, and supports undo/redo', () => {
  const model = new CookieTrayModel();
  assert.equal(model.isEmpty(), true);

  model.pushUndo();
  const n1 = model.addFlakeNode(500, 350, { radius: 28, tintId: 'holly-green' });
  assert.ok(n1);
  assert.equal(model.nodes.length, 1);

  model.pushUndo();
  const seg = model.addFlakeSegment(500, 350, 620, 350, { radius: 24, tintId: 'berry-red' });
  assert.ok(seg.length >= 4);

  model.pushUndo();
  const reds = model.addCandy('redhot', 510, 355);
  assert.equal(reds.length, 1);
  assert.equal(reds[0].type, 'redhot');

  model.pushUndo();
  const sprinkles = model.addCandy('sprinkles', 520, 360, { variant: 'holiday' });
  assert.ok(sprinkles.length >= 4);

  model.pushUndo();
  const stroke = model.startIcingStroke(480, 340, { color: 'red', width: 7 });
  model.extendIcingStroke(stroke, 520, 340);
  model.extendIcingStroke(stroke, 540, 360);
  assert.equal(model.icing.length, 1);
  assert.equal(model.icing[0].points.length, 3);

  // Undo icing
  assert.equal(model.undo(), true);
  assert.equal(model.icing.length, 0);

  // Redo icing
  assert.equal(model.redo(), true);
  assert.equal(model.icing.length, 1);
});

test('CookieTrayModel clamps coordinates inside waxed paper bounds', () => {
  const model = new CookieTrayModel();
  const n = model.addFlakeNode(-500, 9999, { radius: 30 });
  assert.ok(n.x >= PAPER_BOUNDS.left);
  assert.ok(n.y <= PAPER_BOUNDS.bottom);
});

test('generateNodeFlakes is deterministic for the same seed', () => {
  const node = { x: 400, y: 300, radius: 28, seed: 424242 };
  const a = generateNodeFlakes(node);
  const b = generateNodeFlakes(node);
  assert.deepEqual(a, b);
  assert.ok(a.length >= 6);
  assert.ok(a[0].points.length >= 7);
});
