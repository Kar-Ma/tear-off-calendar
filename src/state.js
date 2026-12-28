// Persisted calendar state and the daily tear ritual.
//
// The ritual mirrors a paper calendar: in the morning you tear off *yesterday's* sheet to
// reveal today. `state.day` is the date printed on the sheet currently on top of the pad.
//
//   day <  today  -> the top sheet is out of date and can be torn
//   day == today  -> today's sheet is showing; it stays up until tomorrow
//   day >  today  -> never stored (clamped back to today on load)
//
// A fresh install therefore starts on yesterday's sheet, so the very first gesture is a
// real tear that reveals today. (Version 0.1.0 allowed tearing today's sheet, which left
// tomorrow's date showing all day; see docs/PRODUCT.md.)
//
// The 2027 test pad used while the tear was tuned (2 Nov 2026) was removed before release
// (Dec 2026). Old saves may still carry `pad`, `padDay` and `padUndo`; they are ignored.
//
// `rev` counts saves. The Mac shell hands the page a copy of its saved state at document
// start, and the page also has localStorage; `newestState` picks whichever copy is newer, so
// a reload or crash recovery can never roll progress back (Codex review, 3 Nov 2026, P1).
import { addDays, daysBetween, isDateKey } from './dates.js';
import { isChoice } from './packs.js';

export const STORAGE_KEY = 'dayleaf.v1'; // kept from the prototype so preferences survive
export const LANGUAGES = ['en', 'ta'];
// At the back (on the desktop, behind app windows) or in front of them (owner, 28 Dec 2026).
// An older save's 'normal' (an ordinary window) reads as the default, the back.
export const LEVELS = ['desktop', 'floating'];
const MAX_CHOICES = 50;

// Record a pack switch for `slot`, effective from the sheet `from` (the one on top when the
// reader switched, so they see it at once). Earlier sheets keep the pack they had.
export function choosePack(state, slot, family, from) {
  const kept = state.packs.filter(c => !(c.slot === slot && c.from >= from));
  return { ...state, packs: [...kept, { slot, family, from }].slice(-MAX_CHOICES) };
}

export function defaultState(today) {
  return {
    version: 1,
    day: addDays(today, -1),
    language: 'en',
    board: true,
    sound: false,
    reduced: false,
    level: 'desktop',
    saved: [],
    rev: 0,
    // Pack switches, oldest first: [{ slot, family, from: 'YYYY-MM-DD' }] (src/packs.js).
    packs: [],
  };
}

export function readState(raw, today) {
  const base = defaultState(today);
  let s;
  try {
    s = typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch {
    return base;
  }
  if (!s || typeof s !== 'object' || s.version !== 1 || !isDateKey(s.day)) return base;
  const state = {
    ...base,
    day: s.day > today ? today : s.day,
    language: LANGUAGES.includes(s.language) ? s.language : base.language,
    board: typeof s.board === 'boolean' ? s.board : base.board,
    sound: typeof s.sound === 'boolean' ? s.sound : base.sound,
    reduced: typeof s.reduced === 'boolean' ? s.reduced : base.reduced,
    level: LEVELS.includes(s.level) ? s.level : base.level,
    saved: Array.isArray(s.saved) ? s.saved.filter(isDateKey).slice(-100) : [],
    rev: Number.isInteger(s.rev) && s.rev >= 0 ? s.rev : 0,
    packs: Array.isArray(s.packs) ? s.packs.filter(isChoice).slice(-MAX_CHOICES) : [],
  };
  // Undo survives a restart as long as it still points backwards from the current sheet.
  if (isDateKey(s.undoDay) && s.undoDay < state.day) state.undoDay = s.undoDay;
  return state;
}

// Of several persisted copies (raw JSON strings or objects, any of them missing or invalid),
// the one with the highest `rev`. On a tie the earlier argument wins.
export function newestState(today, ...copies) {
  let best = null;
  for (const raw of copies) {
    if (raw == null) continue;
    const s = readState(raw, today);
    const valid = typeof raw === 'string' ? safeParse(raw)?.version === 1 : raw.version === 1;
    if (!valid) continue;
    if (!best || s.rev > best.rev) best = s;
  }
  return best || defaultState(today);
}

function safeParse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

// Every sheet tears, today's and the ones after it too (owner, 10 Dec 2026). Sheets past
// today are a look-ahead that is never saved (src/main.js `ahead`), so the next morning
// still opens on yesterday's sheet. "Back to today" appears when the top sheet is ahead of
// today, or two or more sheets behind it (it replaced Catch up).
export function offToday(top, today) {
  return top > today || daysBetween(top, today) >= 2;
}

// Number of sheets between the top sheet and today's sheet.
export function sheetsBehind(day, today) {
  return Math.max(0, daysBetween(day, today));
}
