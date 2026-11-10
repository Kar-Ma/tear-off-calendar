// The sheet layout (src/layout.js): its geometry, and the fit check that every piece of text
// the sheet can show fits its block with the real fonts (tools/layout/fit.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LAYOUT, BLOCK_OF_FIELD, sizeFor } from '../src/layout.js';
import { SHEET_W, SHEET_H } from '../src/sheet.js';
import { SLOTS } from '../src/packs.js';
import { fitCases, LANGS } from '../tools/layout/cases.js';
import { fitDigest } from '../tools/layout/digest.js';

const STROKE = 1.5; // half the 3-unit line width
const texts = LAYOUT.filter(el => el.block);
const boxes = LAYOUT.filter(el => el.type === 'box');

// The area a text element can ink, from its anchor, width and design size. Ascenders reach
// about 0.8 of the size above the baseline and descenders 0.25 below; the date face is
// digits and dashes, which sit on the baseline.
function area(el, lang) {
  const size = Math.max(sizeFor(el, lang), el.labelSize ?? 0);
  const left = el.align === 'center' ? el.x - el.w / 2 : el.x;
  const descent = el.font === 'date' ? 0 : 0.25 * size;
  if (el.centre)
    return {
      left,
      right: left + el.w,
      top: el.centre.top,
      bottom: el.centre.top + el.centre.height,
    };
  const lines = el.type === 'wrap' ? el.max - 1 : 0;
  return {
    left,
    right: left + el.w,
    top: Math.min(el.y, el.labelY ?? el.y) - 0.8 * size,
    bottom: el.y + lines * (el.lineHeight ?? 0) + descent,
  };
}

// Every stroked segment: box edges and rules.
const segments = LAYOUT.flatMap(el =>
  el.type === 'box'
    ? [
        [el.x, el.y, el.x + el.w, el.y],
        [el.x, el.y + el.h, el.x + el.w, el.y + el.h],
        [el.x, el.y, el.x, el.y + el.h],
        [el.x + el.w, el.y, el.x + el.w, el.y + el.h],
      ]
    : el.type === 'rule'
      ? [[el.x1, el.y1, el.x2, el.y2]]
      : [],
);

const crosses = (a, [x1, y1, x2, y2]) =>
  Math.min(x1, x2) - STROKE < a.right &&
  Math.max(x1, x2) + STROKE > a.left &&
  Math.min(y1, y2) - STROKE < a.bottom &&
  Math.max(y1, y2) + STROKE > a.top;

test('every block has a unique name and every pack field has a block', () => {
  const names = texts.map(el => el.block);
  assert.equal(new Set(names).size, names.length);
  for (const [slot, spec] of Object.entries(SLOTS))
    for (const field of Object.keys(spec.fields))
      assert.ok(BLOCK_OF_FIELD[field], `${slot}.${field} has no block on the sheet`);
});

test('boxes stay on the sheet and do not overlap', () => {
  for (const b of boxes) {
    assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= SHEET_W && b.y + b.h <= SHEET_H);
  }
  for (const [i, a] of boxes.entries())
    for (const b of boxes.slice(i + 1)) {
      const overlap = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
      assert.ok(!overlap, `boxes at ${a.x},${a.y} and ${b.x},${b.y} overlap`);
    }
});

test('no text runs over a ruled line or another block, in any language', () => {
  for (const lang of LANGS) {
    const areas = texts.map(el => ({ el, a: area(el, lang) }));
    for (const { el, a } of areas) {
      assert.ok(a.left >= 0 && a.right <= SHEET_W && a.top >= 0 && a.bottom <= SHEET_H);
      for (const s of segments)
        assert.ok(!crosses(a, s), `${el.block} (${lang}) crosses the line ${s.join(',')}`);
    }
    for (const [i, { el, a }] of areas.entries())
      for (const { el: other, a: b } of areas.slice(i + 1)) {
        const overlap =
          a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        assert.ok(!overlap, `${el.block} and ${other.block} overlap (${lang})`);
      }
  }
});

test('every text the sheet can show fits its block (content/fit-report.json is current)', () => {
  const report = JSON.parse(fs.readFileSync('content/fit-report.json', 'utf8'));
  const cases = fitCases();
  assert.equal(
    report.digest,
    fitDigest(cases),
    'Content, labels or the layout changed since the fit check ran: run `npm run fit` (macOS).',
  );
  assert.equal(report.cases, cases.length);
  assert.deepEqual(
    report.failures.map(f => `${f.block} (${f.lang}) ${f.from}: ${f.size}/${f.base}`),
    [],
  );
});
