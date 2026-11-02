import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  daysBetween,
  ordinal,
  canTear,
  readState,
  contentFor,
  dateKey,
  parseDay,
  extrasFor,
} from '../src/model.js';
test('calendar day arithmetic crosses DST, leap day and year end', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(addDays('2026-02-28', 1), '2026-03-01');
  assert.equal(daysBetween('2026-03-28', '2026-03-30'), 2);
  assert.equal(ordinal('2028-12-31'), 366);
});
test('today tears once, tomorrow resists, practice can advance', () => {
  assert.equal(canTear('2026-11-02', '2026-11-02'), true);
  assert.equal(canTear('2026-11-03', '2026-11-02'), false);
  assert.equal(canTear('2026-11-01', '2026-11-02'), true);
  assert.equal(canTear('2026-11-02', '2026-11-02', true), true);
});
test('corrupt and future progress recover safely', () => {
  assert.equal(readState('oops', '2026-11-02').day, '2026-11-02');
  assert.equal(readState('{"version":1,"day":"2026-02-31"}', '2026-11-02').day, '2026-11-02');
  assert.equal(readState('{"version":1,"day":"2027-01-01"}', '2026-11-02').day, '2026-11-02');
});
test('all preview entries have both question and answer and numbered verse', () => {
  for (const l of ['en', 'ta'])
    for (let i = 0; i < 366; i++) {
      const c = contentFor(addDays('2028-01-01', i), l);
      assert.ok(c.answer && c.riddle && c.kural[l].length === 2);
      assert.ok([391, 423].includes(c.kural.number));
    }
});

test('next sheet carries previous answer across year boundary', () => {
  for (const l of ['en', 'ta'])
    for (const k of ['2026-11-02', '2026-12-31'])
      assert.equal(extrasFor(addDays(k, 1), l).previousAnswer, contentFor(k, l).answer);
});
test('one day ahead persists after tear and restart', () =>
  assert.equal(
    readState(JSON.stringify({ version: 1, day: '2026-11-03' }), '2026-11-02').day,
    '2026-11-03',
  ));
