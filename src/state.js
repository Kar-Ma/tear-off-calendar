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
// Test pad (owner's request, 2 Nov 2026, while the tear is being tuned): a 2027 pad that
// starts on 1 January, where every sheet can be torn and Reset returns to 1 January.
// It has its own day (`padDay`) and undo, so the daily calendar above is untouched, and it
// is on by default in this development build. Turn it off in Settings.
import { addDays, daysBetween, isDateKey } from './dates.js';

export const STORAGE_KEY = 'dayleaf.v1'; // kept from the prototype so preferences survive
export const LANGUAGES = ['en', 'ta'];
export const LEVELS = ['normal', 'desktop', 'floating'];
export const PAD_START = '2027-01-01';

export function defaultState(today) {
  return {
    version: 1,
    day: addDays(today, -1),
    language: 'en',
    board: true,
    sound: false,
    reduced: false,
    level: 'normal',
    saved: [],
    pad: true,
    padDay: PAD_START,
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
    pad: typeof s.pad === 'boolean' ? s.pad : base.pad,
    padDay: isDateKey(s.padDay) ? s.padDay : base.padDay,
  };
  if (isDateKey(s.padUndo) && s.padUndo < state.padDay) state.padUndo = s.padUndo;
  // Undo survives a restart as long as it still points backwards from the current sheet.
  if (isDateKey(s.undoDay) && s.undoDay < state.day) state.undoDay = s.undoDay;
  return state;
}

export function canTear(day, today, practice = false) {
  return practice || daysBetween(day, today) > 0;
}

// Number of sheets between the top sheet and today's sheet.
export function sheetsBehind(day, today) {
  return Math.max(0, daysBetween(day, today));
}
