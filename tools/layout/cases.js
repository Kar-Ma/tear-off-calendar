// Every piece of text the sheet can show, as { block, lang, text, label?, from }: each
// approved item of each shipped pack in its block, the headings and other labels, the date
// band for every day of four years, and every day note. tools/layout/fit.mjs measures them
// all with the real fonts; tests/layout.test.mjs checks the measurement is current.
import { PACKS } from '../../content/index.js';
import { LABELS, opening } from '../../src/content.js';
import { dayNote } from '../../src/days.js';
import { addDays } from '../../src/dates.js';
import { LAYOUT, BLOCK_OF_FIELD } from '../../src/layout.js';
import { sheetValues } from '../../src/sheet.js';

export const LANGS = Object.keys(LABELS);
const FIRST_DAY = '2026-01-01';
const DAYS = 4 * 365 + 1; // 2026-2029: every weekday, month and day count, a leap year too

export function fitCases() {
  const cases = [];
  const seen = new Set();
  const add = c => {
    const key = `${c.block}|${c.lang}|${c.label ?? ''}|${c.text}`;
    if (seen.has(key)) return;
    seen.add(key);
    cases.push(c);
  };

  for (const pack of PACKS) {
    for (const item of pack.items) {
      if (item.status !== 'approved') continue;
      for (const [field, block] of Object.entries(BLOCK_OF_FIELD)) {
        if (!(field in item)) continue;
        const text = field === 'lines' ? opening(item[field]).join(' ') : item[field];
        add({ block, lang: pack.lang, text, from: `${pack.id}/${item.id}` });
      }
    }
  }

  for (const lang of LANGS) {
    for (const el of LAYOUT.filter(el => el.label))
      add({ block: el.block, lang, text: LABELS[lang][el.label], from: `label ${el.label}` });
    add({ block: 'answer', lang, text: LABELS[lang].newPuzzles, from: 'label newPuzzles' });
    const blank = { wisdom: { lines: [''], credit: '' }, note: { label: '', text: '' } };
    for (let i = 0; i < DAYS; i++) {
      const k = addDays(FIRST_DAY, i);
      const v = sheetValues(k, lang, blank);
      for (const block of ['date', 'month', 'weekday', 'day', 'left'])
        add({ block, lang, text: v[block], from: `date ${k}` });
      const note = dayNote(k, lang);
      add({ block: 'note', lang, label: note.label, text: note.text, from: `note ${note.id}` });
    }
  }
  return cases;
}
