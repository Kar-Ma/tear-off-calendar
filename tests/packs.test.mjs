// Content packs: every shipped pack is valid, and pack choices behave (src/packs.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PACKS } from '../content/index.js';
import { validatePack } from '../content/validate.js';
import {
  SLOTS,
  SLOT_NAMES,
  approved,
  packFor,
  registerPack,
  itemOn,
  familyOn,
} from '../src/packs.js';
import { contentFor } from '../src/content.js';
import { readState, choosePack, defaultState, LANGUAGES } from '../src/state.js';
import { addDays } from '../src/dates.js';

// The shipped packs, captured before the tests below register a pack of their own.
const SHIPPED = PACKS.map(p => p.id);

test('every pack file is listed in content/index.js, and every listed pack is valid', () => {
  const files = fs.readdirSync('content/packs').filter(f => f.endsWith('.json'));
  assert.deepEqual(files.sort(), SHIPPED.map(id => `${id}.json`).sort());
  for (const f of files) {
    // Each file must parse on its own, exactly as the bundle imports it.
    const pack = JSON.parse(fs.readFileSync(`content/packs/${f}`, 'utf8'));
    const { errors } = validatePack(pack, f);
    assert.deepEqual(errors, [], errors.join('\n'));
  }
});

test('every block has its default pack, with approved items, in every language', () => {
  for (const slot of SLOT_NAMES)
    for (const lang of LANGUAGES) {
      const pack = packFor(SLOTS[slot].default, lang);
      assert.ok(pack && approved(pack).length >= 2, `${slot} ${lang}`);
    }
});

test('the validator catches the mistakes that matter', () => {
  const base = {
    id: 'stoics.en',
    family: 'stoics',
    slot: 'wisdom',
    lang: 'en',
    title: 'Stoics',
    version: 1,
    origin: 'quoted',
    licence: 'Public-domain translation',
  };
  const item = (id, extra = {}) => ({
    id,
    status: 'approved',
    lines: ['You have power over your mind, not outside events.'],
    credit: 'Marcus Aurelius',
    source: { work: 'Meditations', ref: '1.1' },
    ...extra,
  });
  const errors = items => validatePack({ ...base, items }).errors.join('\n');
  assert.equal(errors([item('a'), item('b', { lines: ['Another line entirely.'] })]), '');
  assert.match(errors([item('a'), item('a', { lines: ['x'] })]), /duplicate id/);
  assert.match(errors([item('a', { source: undefined })]), /needs source/);
  assert.match(errors([item('a', { lines: ['x'.repeat(200)] })]), /budget/);
  assert.match(
    errors([
      item('a'),
      item('b', { lines: ['YOU have power over your mind -- not outside events!'] }),
    ]),
    /same text/,
  );
  // Drafts and rejections never block the build.
  assert.equal(errors([item('a'), item('b', { status: 'draft', source: undefined })]), '');
  assert.equal(errors([item('a'), item('b', { status: 'rejected', lines: [] })]), '');
});

// A second puzzle family, registered for these tests only.
registerPack({
  id: 'trivia.en',
  family: 'trivia',
  slot: 'puzzle',
  lang: 'en',
  title: 'Trivia',
  version: 1,
  origin: 'original',
  items: [
    { id: 't1', status: 'approved', question: 'Q1?', answer: 'A1.' },
    { id: 't2', status: 'approved', question: 'Q2?', answer: 'A2.' },
    { id: 't3', status: 'draft', question: 'Q3?', answer: 'A3.' },
  ],
});

test('switching puzzle pack: new puzzles from that sheet, no answer to a riddle you never saw', () => {
  const D = '2027-03-10';
  const s = choosePack(defaultState(D), 'puzzle', 'trivia', D);
  const before = contentFor(addDays(D, -1), 'en', s.packs);
  const on = contentFor(D, 'en', s.packs);
  const after = contentFor(addDays(D, 1), 'en', s.packs);
  assert.equal(before.packs.puzzle, 'riddles.en', 'earlier sheets keep their pack');
  assert.equal(on.packs.puzzle, 'trivia.en');
  assert.equal(on.previousAnswer, null, 'no answer on the first sheet after a switch');
  assert.equal(after.previousAnswer, on.answer, 'then answers pair as usual');
  assert.ok(['Q1?', 'Q2?'].includes(on.riddle), 'drafts never reach the sheet');
});

test('switching again from the same or an earlier sheet replaces later choices', () => {
  let s = defaultState('2027-03-10');
  s = choosePack(s, 'puzzle', 'trivia', '2027-03-10');
  s = choosePack(s, 'puzzle', 'riddles', '2027-03-08');
  assert.deepEqual(s.packs, [{ slot: 'puzzle', family: 'riddles', from: '2027-03-08' }]);
  assert.equal(familyOn('puzzle', '2027-03-12', s.packs), 'riddles');
});

test('an unknown or missing pack falls back to the default; bad choices are dropped on load', () => {
  const choices = [{ slot: 'puzzle', family: 'no-such-pack', from: '2027-01-01' }];
  assert.equal(contentFor('2027-02-01', 'en', choices).packs.puzzle, 'riddles.en');
  assert.equal(
    contentFor('2027-02-01', 'ta', [{ slot: 'puzzle', family: 'trivia', from: '2027-01-01' }]).packs
      .puzzle,
    'riddles.ta',
    'no Tamil trivia: Tamil riddles',
  );
  const raw = JSON.stringify({
    version: 1,
    day: '2027-01-05',
    packs: [
      { slot: 'puzzle', family: 'trivia', from: '2027-01-01' },
      { slot: 'horoscope', family: 'x', from: '2027-01-01' },
      { slot: 'puzzle', family: 'Bad Name', from: '2027-01-01' },
      { slot: 'puzzle', family: 'trivia', from: 'yesterday' },
    ],
  });
  assert.equal(readState(raw, '2027-01-06').packs.length, 1);
});

test('a scheduled item wins on its date; otherwise items rotate from the pack start', () => {
  const pack = {
    id: 'seq.en',
    start: '2027-01-01',
    items: ['a', 'b', 'c'].map(id => ({ id, status: 'approved' })),
    schedule: { '12-25': 'c', '2027-01-02': 'a' },
  };
  assert.equal(itemOn(pack, '2027-01-01').id, 'a');
  assert.equal(itemOn(pack, '2027-01-02').id, 'a', 'pinned by full date');
  assert.equal(itemOn(pack, '2027-01-03').id, 'c');
  assert.equal(itemOn(pack, '2027-01-04').id, 'a');
  assert.equal(itemOn(pack, '2027-12-25').id, 'c', 'pinned every year by month-day');
  assert.equal(itemOn(pack, '2026-12-31').id, 'c', 'dates before the start still rotate');
});
