import test from 'node:test';
import assert from 'node:assert/strict';
import { CookieTrayModel } from '../src/core/cookieModel.js';
import { encodeTrayHash, decodeTrayHash, createCookieTin } from '../src/core/serializer.js';

test('URL hash encode/decode round-trips nodes, candies, icing, and cooled state', () => {
  const model = new CookieTrayModel();
  model.batchGloss = 1.15;
  model.addFlakeNode(450, 320, { radius: 30, tintId: 'pine-green', seed: 12345 });
  model.addCandy('redhot', 455, 325);
  model.addCandy('peppermint', 520, 380);
  const stroke = model.startIcingStroke(400, 300, { color: 'gold', width: 8 });
  model.extendIcingStroke(stroke, 440, 310);
  model.setCooled(true);

  const encoded = encodeTrayHash(model);
  assert.ok(encoded.length > 20);

  const restored = decodeTrayHash(`#cookie=${encoded}`);
  assert.ok(restored);
  assert.equal(restored.nodes.length, 1);
  assert.equal(restored.nodes[0].tintId, 'pine-green');
  assert.equal(restored.nodes[0].seed, 12345);
  assert.equal(restored.candies.length, 2);
  assert.equal(restored.icing.length, 1);
  assert.equal(restored.icing[0].color, 'gold');
  assert.equal(restored.cooled, true);
  assert.equal(restored.batchGloss, 1.15);
});

test('decodeTrayHash safely rejects corrupted input', () => {
  assert.equal(decodeTrayHash('not-valid-base64!!!'), null);
  assert.equal(decodeTrayHash(''), null);
});

test('CookieTin saves, lists, and removes trays', () => {
  const tin = createCookieTin();
  const model = new CookieTrayModel();
  model.addFlakeNode(500, 350, { radius: 28 });

  const entry = tin.saveTray('My First Wreath', model, 'data:image/png;base64,abc');
  assert.equal(tin.list().length, 1);
  assert.equal(tin.list()[0].name, 'My First Wreath');

  tin.remove(entry.id);
  assert.equal(tin.list().length, 0);
});
