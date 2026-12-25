// The back of the board: how its sections are dealt into columns (src/back.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { deal } from '../src/back.js';

test('sections go to the shortest column, the first of equals', () => {
  assert.deepEqual(deal([70, 90, 75, 110, 125, 80], 2), [0, 1, 0, 1, 0, 1]);
  assert.deepEqual(deal([100, 20, 20, 20], 3), [0, 1, 2, 1]);
});

test('every section is placed and the columns stay balanced', () => {
  const heights = [70, 110, 90, 70, 90, 110, 140, 120, 80, 60];
  for (const columns of [2, 3]) {
    const to = deal(heights, columns);
    assert.equal(to.length, heights.length);
    const used = Array(columns).fill(0);
    to.forEach((c, i) => (used[c] += heights[i]));
    // No column is longer than another by more than the tallest section.
    assert.ok(Math.max(...used) - Math.min(...used) <= Math.max(...heights));
  }
});

test('one column takes everything, in order', () => {
  assert.deepEqual(deal([5, 9, 2], 1), [0, 0, 0]);
});
