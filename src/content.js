// What goes on the sheet for a date: content packs (src/packs.js, content/packs/) chosen
// per block by the reader, plus the bottom line from src/days.js.
//
// "Yesterday's answer" is computed from the pack that was active for the puzzle block
// yesterday. If the reader switched puzzle packs since, it is null and the sheet says new
// puzzles start today, rather than answering a riddle they never saw.
import { addDays } from './dates.js';
import { dayNote } from './days.js';
import { activePack, itemOn } from './packs.js';

export const LABELS = {
  en: {
    riddle: 'TODAY’S RIDDLE',
    kural: 'Thirukkural',
    kuralOfDay: 'WISDOM OF THE DAY',
    answer: 'YESTERDAY’S ANSWER',
    embrace: 'EMBRACE',
    avoid: 'AVOID',
    prediction: 'TODAY’S PREDICTION',
    day: 'DAY',
    left: 'DAYS LEFT',
    newPuzzles: 'New puzzles start today.',
  },
  ta: {
    riddle: 'இன்றைய விடுகதை',
    kural: 'திருக்குறள்',
    kuralOfDay: 'இன்றைய அறிவுரை',
    answer: 'நேற்றைய விடை',
    embrace: 'வரவேற்போம்',
    avoid: 'தவிர்ப்போம்',
    prediction: 'இன்றைய கணிப்பு',
    day: 'நாள்',
    left: 'நாட்கள் மீதம்',
    newPuzzles: 'புதிய விடுகதைகள் இன்று தொடக்கம்.',
  },
};

export function puzzleFor(k, lang = 'en', choices = []) {
  return itemOn(activePack('puzzle', k, lang, choices), k);
}

// `choices`: the reader's pack switches, [{ slot, family, from }] (src/state.js).
export function contentFor(k, lang = 'en', choices = []) {
  const pick = slot => {
    const pack = activePack(slot, k, lang, choices);
    return { pack, item: itemOn(pack, k) };
  };
  const wisdom = pick('wisdom');
  const puzzle = pick('puzzle');
  const forecast = pick('forecast');
  const nudge = pick('nudge');
  const yesterday = addDays(k, -1);
  const samePuzzles = activePack('puzzle', yesterday, lang, choices) === puzzle.pack;
  return {
    id: puzzle.item.id,
    riddle: puzzle.item.question,
    answer: puzzle.item.answer,
    previousAnswer: samePuzzles ? puzzleFor(yesterday, lang, choices).answer : null,
    embrace: nudge.item.embrace,
    avoid: nudge.item.avoid,
    forecast: forecast.item.text,
    wisdom: { id: wisdom.item.id, lines: opening(wisdom.item.lines), credit: wisdom.item.credit },
    packs: {
      wisdom: wisdom.pack.id,
      puzzle: puzzle.pack.id,
      forecast: forecast.pack.id,
      nudge: nudge.pack.id,
    },
    note: dayNote(k, lang), // the bottom line: src/days.js
  };
}

// Quotations are stored exactly as the source prints them, and an excerpt can begin
// mid-sentence ("to want little, and to work with my own hands"). On the sheet it stands
// alone, so its first letter is capitalised, as when quoting.
export function opening(lines) {
  const [first = '', ...rest] = lines;
  return [first.charAt(0).toUpperCase() + first.slice(1), ...rest];
}
