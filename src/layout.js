// The sheet's layout as data: every ruled box, line, heading and block of text, in draw order.
// src/sheet.js draws it; tests/layout.test.mjs checks its geometry; tools/layout/fit.mjs
// measures every pack item in its block with the real fonts (docs/ARCHITECTURE.md, "Layout").
//
// Units are sheet units (the sheet is 1200 × 850). Text elements:
//
// - `block` names the element in `fitReport` (src/sheet.js) and in the fit check.
// - `value` is a key of `sheetValues()` (src/sheet.js); `label` is a key of LABELS
//   (src/content.js).
// - `field` is the pack item field shown here; the review page uses it to find the block.
// - `x`, `y` are the anchor and baseline; `align` is left (default) or center, with `x`
//   being the centre. `w` is the width the text must fit in.
// - `size` (a number, or one per language) is the design size. `line` text shrinks one unit
//   at a time to fit `w`, down to `minSize`; `wrap` text breaks into at most `max` lines and
//   shrinks (with its line height) until it fits, down to `minSize`, then truncates with "…".
// - `font`: `body` (the language's text face), `display` (the date face; Tamil uses its text
//   face) or `date` (always the date face).
// - `centre: { top, height }` centres a wrap block vertically in that band.
// - `heading: true` gives the quiet section-heading style (owner, 2 Nov 2026).

// Below three quarters of its design size, text no longer reads like the rest of the sheet:
// the fit check and the review page treat that as too long.
export const MIN_SCALE = 0.75;

// Section headings are quieter than the content under them (owner, 2 Nov): smaller,
// semibold, letter-spaced and in a muted tint of the day's ink. Codex's review (3 Nov)
// measured the first version (17 units at 58% alpha) at about 8.5 CSS px and 2.6:1
// contrast on weekends at the usual window size; 21 units at 80% stays quieter than the
// content but reads at a glance.
export const HEADING = { alpha: 0.8, weight: '600', tracking: { en: '1.2px', ta: '0px' } };

const heading = (label, x, y, w, size = 21) => ({
  type: 'line',
  block: `heading.${label}`,
  label,
  heading: true,
  x,
  y,
  w,
  size,
  font: 'body',
});

export const LAYOUT = [
  // The date, huge, across the top.
  {
    type: 'line',
    block: 'date',
    value: 'date',
    x: 600,
    y: 286,
    w: 1140,
    size: 300,
    font: 'date',
    align: 'center',
    minSize: 12,
  },

  // Band: month | weekday (reversed) | day of year and days left. The month name only: the
  // year is already in the date (owner, 2 Nov).
  { type: 'box', x: 26, y: 310, w: 1148, h: 88 },
  { type: 'rule', x1: 320, y1: 310, x2: 320, y2: 398 },
  { type: 'rule', x1: 842, y1: 310, x2: 842, y2: 398 },
  {
    type: 'line',
    block: 'month',
    value: 'month',
    x: 173,
    y: 370,
    w: 270,
    size: 50,
    font: 'display',
    align: 'center',
  },
  { type: 'fill', x: 320, y: 310, w: 522, h: 88 },
  {
    type: 'line',
    block: 'weekday',
    value: 'weekday',
    x: 581,
    y: 371,
    w: 490,
    size: 55,
    font: 'display',
    align: 'center',
    color: 'paper',
  },
  {
    type: 'line',
    block: 'day',
    value: 'day',
    x: 1008,
    y: 348,
    w: 300,
    size: 23,
    weight: 'bold',
    font: 'body',
    align: 'center',
  },
  {
    type: 'line',
    block: 'left',
    value: 'left',
    x: 1008,
    y: 380,
    w: 300,
    size: 20,
    font: 'body',
    align: 'center',
  },

  // Wisdom | riddle over yesterday's answer.
  { type: 'box', x: 26, y: 400, w: 725, h: 266 },
  { type: 'box', x: 751, y: 400, w: 423, h: 160 },
  { type: 'box', x: 751, y: 560, w: 423, h: 106 },
  heading('kuralOfDay', 42, 432, 690),
  heading('riddle', 768, 432, 386),
  { type: 'rule', x1: 26, y1: 446, x2: 1174, y2: 446 },
  // The verse is set large and centred in its box rather than leaving the lower half empty
  // (Codex review, 3 Nov).
  {
    type: 'wrap',
    block: 'wisdom',
    value: 'wisdom',
    field: 'lines',
    x: 42,
    y: 460,
    w: 680,
    size: { en: 40, ta: 34 },
    lineHeight: 54,
    max: 3,
    weight: '600',
    font: 'body',
    centre: { top: 460, height: 150 },
  },
  {
    type: 'line',
    block: 'credit',
    value: 'credit',
    field: 'credit',
    x: 42,
    y: 640,
    w: 680,
    size: 19,
    font: 'body',
  },
  {
    type: 'wrap',
    block: 'question',
    value: 'question',
    field: 'question',
    x: 768,
    y: 481,
    w: 386,
    size: 28,
    lineHeight: 33,
    max: 2,
    weight: '700',
    font: 'body',
  },
  heading('answer', 768, 588, 386),
  // After a switch of puzzle pack there is no answer to show (src/content.js).
  {
    type: 'wrap',
    block: 'answer',
    value: 'answer',
    field: 'answer',
    x: 768,
    y: 621,
    w: 386,
    size: 23,
    lineHeight: 27,
    max: 2,
    weight: '500',
    font: 'body',
  },

  // Embrace / Avoid | prediction.
  { type: 'box', x: 26, y: 668, w: 500, h: 122 },
  { type: 'box', x: 526, y: 668, w: 648, h: 122 },
  heading('embrace', 42, 696, 230),
  heading('avoid', 290, 696, 218),
  {
    type: 'wrap',
    block: 'embrace',
    value: 'embrace',
    field: 'embrace',
    x: 42,
    y: 735,
    w: 230,
    size: 27,
    lineHeight: 32,
    max: 2,
    weight: '600',
    font: 'body',
  },
  {
    type: 'wrap',
    block: 'avoid',
    value: 'avoid',
    field: 'avoid',
    x: 290,
    y: 735,
    w: 218,
    size: 27,
    lineHeight: 32,
    max: 2,
    weight: '600',
    font: 'body',
  },
  heading('prediction', 542, 696, 610),
  {
    type: 'wrap',
    block: 'forecast',
    value: 'forecast',
    field: 'text',
    x: 542,
    y: 731,
    w: 610,
    size: 26,
    lineHeight: 31,
    max: 2,
    weight: '600',
    font: 'body',
  },

  // Something fun about the day (src/days.js): a quiet label, then the note in the rest of
  // the line.
  { type: 'box', x: 26, y: 792, w: 1148, h: 42 },
  {
    type: 'labelled',
    block: 'note',
    labelValue: 'noteLabel',
    value: 'note',
    x: 42,
    y: 820,
    labelY: 819,
    w: 1110,
    gap: 14,
    labelSize: 19,
    size: 22,
    font: 'body',
  },
];

export const sizeFor = (el, lang) => (typeof el.size === 'number' ? el.size : el.size[lang]);

// Which block shows each pack item field (the review page and the fit check use this).
export const BLOCK_OF_FIELD = Object.fromEntries(
  LAYOUT.filter(el => el.field).map(el => [el.field, el.block]),
);

// Whether a measured block is acceptable: not cut off, and not shrunk below MIN_SCALE.
export const fitsWell = r => !r.truncated && r.size >= r.base * MIN_SCALE;
