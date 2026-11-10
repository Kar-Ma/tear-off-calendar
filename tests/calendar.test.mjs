import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, daysBetween, ordinal, daySerial, msUntilNextDay } from '../src/dates.js';
import {
  readState,
  newestState,
  canTear,
  defaultState,
  sheetsBehind,
  PAD_START,
} from '../src/state.js';
import { contentFor, puzzleFor } from '../src/content.js';

const TODAY = '2026-11-02';

test('day arithmetic crosses DST, leap day and year end', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(addDays('2026-02-28', 1), '2026-03-01');
  assert.equal(daysBetween('2026-03-28', '2026-03-30'), 2); // EU DST change
  assert.equal(daysBetween('2026-03-07', '2026-03-09'), 2); // US DST change
  assert.equal(ordinal('2028-12-31'), 366);
  assert.equal(daySerial('2027-01-01') - daySerial('2026-12-31'), 1);
});

test('next-midnight timer is between 1 s and 24 h', () => {
  const ms = msUntilNextDay(new Date(2026, 10, 2, 23, 59, 59));
  assert.ok(ms >= 1000 && ms < 5000);
  assert.ok(msUntilNextDay(new Date(2026, 10, 2, 0, 0, 5)) <= 24 * 3600 * 1000);
});

test('ritual: a fresh install starts on yesterday so the first tear reveals today', () => {
  const s = readState(null, TODAY);
  assert.equal(s.day, '2026-11-01');
  assert.equal(canTear(s.day, TODAY), true);
  assert.equal(canTear(addDays(s.day, 1), TODAY), false, 'today stays up all day');
});

test('ritual: only past sheets tear; practice tears anything', () => {
  assert.equal(canTear('2026-11-01', TODAY), true);
  assert.equal(canTear(TODAY, TODAY), false);
  assert.equal(canTear('2026-11-03', TODAY), false);
  assert.equal(canTear(TODAY, TODAY, true), true);
  assert.equal(sheetsBehind('2026-10-20', TODAY), 13);
  assert.equal(sheetsBehind('2026-11-03', TODAY), 0);
});

test('corrupt, impossible and future states recover safely', () => {
  assert.equal(readState('oops', TODAY).day, '2026-11-01');
  assert.equal(readState('{"version":1,"day":"2026-02-31"}', TODAY).day, '2026-11-01');
  assert.equal(readState('{"version":2,"day":"2026-10-01"}', TODAY).day, '2026-11-01');
  // 0.1.0 let people tear today and store tomorrow; that now clamps back to today.
  assert.equal(readState('{"version":1,"day":"2026-11-03"}', TODAY).day, TODAY);
  assert.equal(readState('{"version":1,"day":"2027-06-01"}', TODAY).day, TODAY);
});

test('missing preferences fall back to defaults instead of undefined', () => {
  const s = readState(JSON.stringify({ version: 1, day: '2026-10-30' }), TODAY);
  const d = defaultState(TODAY);
  for (const k of ['board', 'sound', 'reduced', 'level', 'language', 'pad', 'padDay'])
    assert.equal(s[k], d[k]);
  assert.deepEqual(s.saved, []);
});

test('undo survives restart, including after a multi-day catch-up', () => {
  const raw = JSON.stringify({ version: 1, day: TODAY, undoDay: '2026-10-20' });
  assert.equal(readState(raw, TODAY).undoDay, '2026-10-20');
  const bad = JSON.stringify({ version: 1, day: '2026-10-20', undoDay: TODAY });
  assert.equal(readState(bad, TODAY).undoDay, undefined);
});

test('every date in two languages has a riddle, previous answer and a verse of 1-3 lines', () => {
  for (const l of ['en', 'ta'])
    for (let i = 0; i < 800; i++) {
      const c = contentFor(addDays('2026-01-01', i), l);
      assert.ok(c.riddle && c.answer && c.previousAnswer && c.forecast);
      assert.ok(c.note.label && c.note.text, `${l} ${addDays('2026-01-01', i)} has a day note`);
      assert.ok(c.embrace && c.avoid);
      assert.ok(c.wisdom.lines.length >= 1 && c.wisdom.lines.length <= 3);
      assert.ok(c.wisdom.credit);
    }
});

test('consecutive days never repeat a sheet, including 31 Dec -> 1 Jan', () => {
  for (const l of ['en', 'ta'])
    for (let i = 0; i < 3 * 366; i++) {
      const a = addDays('2026-01-01', i);
      const b = addDays(a, 1);
      assert.notEqual(puzzleFor(a, l).id, puzzleFor(b, l).id, `${l} ${a} -> ${b}`);
      assert.notEqual(contentFor(a, l).wisdom.id, contentFor(b, l).wisdom.id);
    }
});

test('the next sheet carries the previous riddle answer, across year boundaries', () => {
  for (const l of ['en', 'ta'])
    for (const k of ['2026-11-02', '2026-12-31', '2028-02-28', '2028-12-31'])
      assert.equal(contentFor(addDays(k, 1), l).previousAnswer, contentFor(k, l).answer);
});

test('the 2027 test pad starts on 1 January, persists, and keeps its own undo', () => {
  const fresh = readState(null, TODAY);
  assert.equal(fresh.pad, false, 'off by default since 4 Nov 2026 (testers expect a calendar)');
  assert.equal(fresh.padDay, PAD_START);
  assert.equal(PAD_START, '2027-01-01');
  const raw = JSON.stringify({
    version: 1,
    day: '2026-10-30',
    pad: true,
    padDay: '2027-03-14',
    padUndo: '2027-03-13',
  });
  const s = readState(raw, TODAY);
  assert.equal(s.padDay, '2027-03-14', 'a future pad day is not clamped to today');
  assert.equal(s.padUndo, '2027-03-13');
  assert.equal(s.day, '2026-10-30', 'the daily calendar is untouched');
  assert.equal(
    readState(JSON.stringify({ version: 1, day: '2026-10-30', pad: false }), TODAY).pad,
    false,
  );
  assert.equal(
    readState(JSON.stringify({ version: 1, day: '2026-10-30', padDay: 'x' }), TODAY).padDay,
    PAD_START,
  );
});

test('the day note names fixed observances and date facts, and otherwise rotates', async () => {
  const { dayNote } = await import('../src/days.js');
  assert.equal(dayNote('2027-03-21', 'en').text, 'World Poetry Day');
  assert.equal(dayNote('2027-03-21', 'en').label, 'TODAY IS');
  assert.equal(dayNote('2027-01-01', 'en').text, 'The first day of the year.');
  assert.equal(dayNote('2028-02-29', 'en').text.startsWith('Leap day'), true);
  assert.equal(dayNote('2027-08-13', 'en').text, 'Friday the 13th.'); // 13 Aug 2027 is a Friday
  assert.equal(
    dayNote('2027-07-02', 'en').text,
    'The middle of the year: 182 days behind, 182 ahead.',
  );
  for (let i = 0; i < 400; i++) {
    const a = addDays('2027-01-01', i);
    const b = addDays(a, 1);
    if (dayNote(a, 'en').label === 'DID YOU KNOW' && dayNote(b, 'en').label === 'DID YOU KNOW')
      assert.notEqual(dayNote(a, 'en').text, dayNote(b, 'en').text, `${a} -> ${b}`);
  }
});

test('after a reload the newest saved copy wins, wherever it came from', () => {
  // Codex review, 3 Nov 2026: the Mac shell injected its launch-time copy on every reload
  // and the page preferred it, so turning the board off and reloading turned it back on.
  const launch = JSON.stringify({ version: 1, day: '2026-11-01', board: true, rev: 3 });
  const later = JSON.stringify({ version: 1, day: '2026-11-02', board: false, rev: 5 });
  for (const [a, b] of [
    [launch, later],
    [later, launch],
  ]) {
    const s = newestState(TODAY, a, b);
    assert.equal(s.board, false);
    assert.equal(s.day, '2026-11-02');
    assert.equal(s.rev, 5);
  }
  // Older saves have no rev: the first copy (the native one) wins, as before.
  const old = JSON.stringify({ version: 1, day: '2026-10-30' });
  assert.equal(newestState(TODAY, old, null).day, '2026-10-30');
  assert.equal(newestState(TODAY, undefined, old).day, '2026-10-30');
  // Broken copies are ignored rather than resetting progress.
  assert.equal(newestState(TODAY, 'oops', later).day, '2026-11-02');
  assert.equal(newestState(TODAY, null, null).day, defaultState(TODAY).day);
});
