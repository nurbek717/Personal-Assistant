import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateMoodUpdate } from './mood-rules.js';

test('iliq xabar quvonchni qoidaga ko‘ra oshiradi va sabab yozadi', () => {
  const initial = { joy: 60, energy: 70, worry: 20 };
  const result = calculateMoodUpdate(initial, 'Rahmat, juda yaxshi!', 0, 12);

  assert.deepEqual(result.state, { joy: 68, energy: 70, worry: 20 });
  assert.equal(result.changes[0]?.reason, 'Iliq yoki ijobiy xabar');
  assert.deepEqual(initial, { joy: 60, energy: 70, worry: 20 });
});

test('yaqin imtihon xavotirni oshiradi, ammo muvaffaqiyatli imtihon oshirmaydi', () => {
  const initial = { joy: 60, energy: 70, worry: 20 };

  assert.equal(calculateMoodUpdate(initial, 'Ertaga imtihonim bor', 0, 12).state.worry, 32);
  assert.equal(calculateMoodUpdate(initial, 'Ertaga imtihon, juda xavotirdaman', 0, 12).state.worry, 32);
  assert.equal(calculateMoodUpdate(initial, 'Imtihonimni yaxshi topshirdim', 0, 12).state.worry, 20);
});

test('kayfiyat har soatda baseline tomon 10 foiz yaqinlashadi', () => {
  const result = calculateMoodUpdate(
    { joy: 80, energy: 90, worry: 40 },
    'Oddiy xabar',
    1,
    12,
  );

  assert.deepEqual(result.state, { joy: 78, energy: 88, worry: 38 });
  assert.equal(result.changes.length, 3);
});

test('kayfiyat 0–100 chegarasidan chiqmaydi', () => {
  const result = calculateMoodUpdate(
    { joy: 98, energy: 100, worry: 100 },
    'Rahmat, xursandman va xavotirdaman',
    0,
    23,
  );

  for (const value of Object.values(result.state)) {
    assert.ok(value >= 0 && value <= 100);
  }
});
