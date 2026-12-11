import test from 'node:test';
import assert from 'node:assert/strict';
import { CookieTrayModel } from '../src/core/cookieModel.js';
import { sculptPush, sculptNudge, eraseAt } from '../src/core/sculpt.js';

test('sculptPush hollows out a wreath center and shifts nearby candies', () => {
  const model = new CookieTrayModel();
  // Create a dense mound around (500, 350)
  for (let dx = -30; dx <= 30; dx += 15) {
    for (let dy = -30; dy <= 30; dy += 15) {
      model.addFlakeNode(500 + dx, 350 + dy, { radius: 22 });
    }
  }
  model.addCandy('redhot', 512, 350);

  const avgDistBefore =
    model.nodes.reduce((sum, n) => sum + Math.hypot(n.x - 500, n.y - 350), 0) / model.nodes.length;

  const moved = sculptPush(model, 500, 350, { radius: 60, strength: 18 });
  assert.ok(moved > 0);

  const avgDistAfter =
    model.nodes.reduce((sum, n) => sum + Math.hypot(n.x - 500, n.y - 350), 0) / model.nodes.length;
  assert.ok(avgDistAfter > avgDistBefore, 'Nodes should push radially outward');
  assert.ok(model.candies[0].x > 512, 'Nearby candy should ride outward with the dough');
});

test('sculptNudge moves nodes along drag vector and eraseAt removes items cleanly', () => {
  const model = new CookieTrayModel();
  model.addFlakeNode(300, 300, { radius: 24 });
  model.addCandy('mm', 302, 300);

  sculptNudge(model, 300, 300, 20, -10, { radius: 50, strength: 0.8 });
  assert.ok(model.nodes[0].x > 300);
  assert.ok(model.nodes[0].y < 300);

  const removed = eraseAt(model, model.nodes[0].x, model.nodes[0].y, { radius: 30 });
  assert.ok(removed >= 2);
  assert.equal(model.nodes.length, 0);
  assert.equal(model.candies.length, 0);
});
