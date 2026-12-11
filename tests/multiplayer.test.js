import test from 'node:test';
import assert from 'node:assert/strict';
import { CookieTrayModel } from '../src/core/cookieModel.js';
import { serializeTray } from '../src/core/serializer.js';
import {
  applyTrayAction,
  buildAutoTinName,
  createMultiOrderShiftState,
  getActiveShiftOrder,
  getSeatColor,
  selectShiftSlot,
  submitShiftOrder,
} from '../src/core/mpProtocol.js';
import { HOLIDAY_ORDERS } from '../src/core/orders.js';

test('applyTrayAction deterministically replays collaborative scoop, sculpt, candy, icing, cool, erase, and clear', () => {
  const m1 = new CookieTrayModel();
  const m2 = new CookieTrayModel();

  const scoopPayload = {
    points: [
      [300, 300],
      [360, 300],
    ],
    radius: 30,
    tintId: 'holly-green',
    seed: 4242,
  };
  assert.equal(applyTrayAction(m1, 'tray:scoop', scoopPayload).changed, true);
  assert.equal(applyTrayAction(m2, 'tray:scoop', scoopPayload).changed, true);
  assert.equal(m1.nodes.length, m2.nodes.length);
  assert.ok(m1.nodes.length >= 2);
  assert.equal(m1.nodes[0].seed, m2.nodes[0].seed);

  const sculptRes = applyTrayAction(m1, 'tray:sculpt', {
    mode: 'push',
    ops: [[300, 300, 0, 0]],
    radius: 50,
    strength: 12,
  });
  assert.equal(sculptRes.changed, true);

  const candyRes = applyTrayAction(m1, 'tray:candy', {
    type: 'redhot',
    variant: 'mix',
    items: [
      [320, 300, 9001],
      [340, 300, 9002],
    ],
  });
  assert.equal(candyRes.changed, true);
  assert.equal(m1.candies.length, 2);

  const icingRes = applyTrayAction(m1, 'tray:icing', {
    color: 'red',
    width: 7,
    points: [
      [300, 320],
      [330, 330],
      [360, 320],
    ],
  });
  assert.equal(icingRes.changed, true);
  assert.equal(m1.icing.length, 1);

  const coolRes = applyTrayAction(m1, 'tray:cool', {});
  assert.equal(coolRes.changed, true);
  assert.equal(coolRes.fxType, 'cool');
  assert.equal(m1.cooled, true);

  // Snapshot sync into fresh model
  const snapModel = new CookieTrayModel();
  const snapRes = applyTrayAction(snapModel, 'state:snapshot', { tray: serializeTray(m1) });
  assert.equal(snapRes.changed, true);
  assert.equal(snapModel.nodes.length, m1.nodes.length);
  assert.equal(snapModel.candies.length, m1.candies.length);
  assert.equal(snapModel.cooled, true);

  // Erase & clear
  const eraseRes = applyTrayAction(m1, 'tray:erase', {
    target: 'candies',
    radius: 40,
    points: [[330, 300]],
  });
  assert.equal(eraseRes.changed, true);
  assert.equal(m1.candies.length, 0);

  applyTrayAction(m1, 'tray:clear', {});
  assert.equal(m1.isEmpty(), true);
});

test('Multi-order collaborative shift tracks submissions, prevents duplicates, and completes shift', () => {
  const shift = createMultiOrderShiftState(777, 1, 3);
  assert.equal(shift.orders.length, 3);
  assert.equal(shift.activeSlot, 0);
  assert.equal(shift.shiftComplete, false);

  const first = getActiveShiftOrder(shift);
  assert.ok(first && first.order);

  // Submit slot 0
  const r0 = submitShiftOrder(shift, { slot: 0, stars: 3, uid: 'u_1', name: 'Alice' });
  assert.equal(r0.accepted, true);
  assert.equal(r0.nextSlot, 1);
  assert.equal(shift.activeSlot, 1);
  assert.equal(shift.completedCount, 1);
  assert.equal(shift.totalStars, 3);

  // Duplicate submission of slot 0 is rejected (idempotent)
  const dup = submitShiftOrder(shift, { slot: 0, stars: 2, uid: 'u_2', name: 'Bob' });
  assert.equal(dup.accepted, false);
  assert.equal(shift.totalStars, 3);

  // Switch to slot 2 and submit
  assert.equal(selectShiftSlot(shift, 2), true);
  const r2 = submitShiftOrder(shift, { slot: 2, stars: 2, uid: 'u_2', name: 'Bob' });
  assert.equal(r2.accepted, true);
  assert.equal(shift.activeSlot, 1); // wraps to remaining pending slot 1
  assert.equal(shift.shiftComplete, false);

  // Submit final slot 1
  const r1 = submitShiftOrder(shift, { slot: 1, stars: 3, uid: 'u_1', name: 'Alice' });
  assert.equal(r1.accepted, true);
  assert.equal(r1.shiftComplete, true);
  assert.equal(shift.completedCount, 3);
  assert.equal(shift.totalStars, 8);
});

test('buildAutoTinName and getSeatColor produce clean labels and colors', () => {
  assert.equal(
    buildAutoTinName({ mode: 'orders', order: HOLIDAY_ORDERS[0], stars: 3 }),
    'Classic Cornflake Wreath ★★★'
  );
  assert.equal(
    buildAutoTinName({ mode: 'free', stencilId: 'letter', letter: 'j', multiplayer: true }),
    'Co-op Monogram "J"'
  );
  assert.equal(
    buildAutoTinName({ mode: 'free', stencilId: 'none', tintName: 'Holly Green' }),
    'Holly Green Batch'
  );
  assert.match(getSeatColor(0), /^#[0-9a-f]{6}$/i);
  assert.match(getSeatColor(9), /^#[0-9a-f]{6}$/i);
});
