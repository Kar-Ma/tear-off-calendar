// Typesetting and paper rendering for a single calendar sheet, plus the torn stub fringe.
//
// Everything is drawn in "sheet units" (1200 x 850) and scaled to the device resolution,
// so text stays crisp at any window size. A rendered sheet is cached by date, language and
// scale; nothing is redrawn while the calendar is idle.
//
// Each sheet has its own deterministic jagged tear line (seeded by its date). Paper above
// the line belongs to the binding: it stays behind as a stub when the sheet is torn. The
// sheet canvas is therefore cut along the line, and the stub fringe canvas draws the bands
// of the current sheet and of the sheets already torn this year.
import { parseDay, ordinal, daysInYear, addDays, daySerial } from './dates.js';
import { contentFor, LABELS } from './content.js';

export const SHEET_W = 1200;
export const SHEET_H = 850;
export const TEAR_Y = 26; // mean height of the tear line in sheet units
export const STUB_H = 44; // height of the stub fringe canvas in sheet units
const TEAR_POINTS = 241; // one point every 5 sheet units
const PAPER = '#f4eddb';

const fontFor = lang => (lang === 'ta' ? '"Tamil Sangam MN", sans-serif' : 'Arial, sans-serif');

function rng(seed) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

// --- Paper grain: one small tile generated once and reused as a pattern. ---------------

let grainTile = null;
function grain() {
  if (grainTile) return grainTile;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const r = rng(91);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = i % 3 === 0 ? 'rgba(92,71,38,.13)' : 'rgba(255,255,255,.24)';
    g.fillRect(r() * 256, r() * 256, 1 + (i % 2), 1);
  }
  g.lineWidth = 0.7;
  g.strokeStyle = 'rgba(104,87,51,.07)';
  for (let i = 0; i < 110; i++) {
    const x = r() * 256;
    const y = r() * 256;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 3 + (i % 7), y + (r() - 0.5) * 2);
    g.stroke();
  }
  grainTile = c;
  return c;
}

function paper(g, x, y, w, h, tint = 0) {
  g.fillStyle = PAPER;
  g.fillRect(x, y, w, h);
  g.fillStyle = g.createPattern(grain(), 'repeat');
  g.fillRect(x, y, w, h);
  if (tint) {
    g.fillStyle = `rgba(124,95,45,${tint})`;
    g.fillRect(x, y, w, h);
  }
}

// --- Tear line ---------------------------------------------------------------------------

const lineCache = new Map();
// y values (sheet units) of the jagged tear line for a date, TEAR_POINTS samples across.
export function tearLine(k) {
  if (lineCache.has(k)) return lineCache.get(k);
  const r = rng(daySerial(k) * 7919 + 17);
  const ys = new Float32Array(TEAR_POINTS);
  // Low-frequency wander + perforation zigzag + fibre-scale roughness.
  const p1 = r() * 6.28;
  const p2 = r() * 6.28;
  const offset = (r() - 0.5) * 9; // each sheet tears a little higher or lower: a visible fringe
  let rough = 0;
  for (let i = 0; i < TEAR_POINTS; i++) {
    const t = i / (TEAR_POINTS - 1);
    rough = rough * 0.55 + (r() - 0.5) * 3.2;
    ys[i] =
      TEAR_Y +
      offset +
      Math.sin(t * 6.28 * 1.3 + p1) * 4 +
      Math.sin(t * 6.28 * 3.7 + p2) * 1.6 +
      (i % 2 ? 1.1 : -1.1) +
      rough;
  }
  if (lineCache.size > 64) lineCache.clear();
  lineCache.set(k, ys);
  return ys;
}

function tracePath(g, ys, above) {
  g.beginPath();
  g.moveTo(0, above ? -2 : ys[0]);
  if (above) g.lineTo(0, ys[0]);
  for (let i = 0; i < ys.length; i++) g.lineTo((i / (ys.length - 1)) * SHEET_W, ys[i]);
  if (above) {
    g.lineTo(SHEET_W, -2);
    g.closePath();
  }
}

// Torn paper shows a lighter, fibrous edge: inner fibres carry less surface ink.
function fibreEdge(g, ys, seed, side) {
  g.save();
  tracePath(g, ys, false);
  g.strokeStyle = 'rgba(255,252,242,.9)';
  g.lineWidth = 1.6;
  g.stroke();
  const r = rng(seed);
  g.strokeStyle = 'rgba(250,246,234,.75)';
  g.lineWidth = 0.6;
  for (let i = 0; i < 160; i++) {
    const t = r();
    const x = t * SHEET_W;
    const y = ys[Math.round(t * (ys.length - 1))];
    const len = 1.5 + r() * 3.5;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (r() - 0.5) * 3, y + side * len);
    g.stroke();
  }
  g.restore();
}

// --- Text helpers ------------------------------------------------------------------------

// How the last typeset sheet fitted: for each block, whether its text had to shrink below
// the design size or was cut off. The review tool (tools/content/review.mjs) reads this to
// measure drafts with the real fonts.
export const fitReport = {};

function wrap(g, text, x, y, width, size, lineHeight, max, weight, color, lang, slot, base) {
  base ??= size;
  g.font = `${weight} ${size}px ${fontFor(lang)}`;
  g.fillStyle = color;
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const test = line ? line + ' ' + word : word;
    if (g.measureText(test).width > width && line) {
      lines.push(line);
      line = word;
    } else line = test;
  }
  if (line) lines.push(line);
  if (lines.length > max && size > 16)
    return wrap(
      g,
      text,
      x,
      y,
      width,
      size - 1,
      lineHeight - 1,
      max,
      weight,
      color,
      lang,
      slot,
      base,
    );
  const truncated = lines.length > max;
  if (truncated) {
    lines.length = max;
    lines[max - 1] = lines[max - 1].replace(/\s*\S*$/, '…');
  }
  if (slot) fitReport[slot] = { size, base, shrunk: size < base, truncated, lines: lines.length };
  lines.forEach((l, i) => g.fillText(l, x, y + i * lineHeight));
  return lines.length;
}

function countLines(g, text, width, font) {
  g.font = font;
  let lines = 0;
  let line = '';
  for (const word of text.split(/\s+/)) {
    const test = line ? line + ' ' + word : word;
    if (g.measureText(test).width > width && line) {
      lines++;
      line = word;
    } else line = test;
  }
  return lines + (line ? 1 : 0);
}

function fit(g, text, x, y, width, size, font, slot) {
  const base = size;
  g.font = `${size}px ${font}`;
  while (g.measureText(text).width > width && size > 12) g.font = `${--size}px ${font}`;
  g.fillText(text, x, y);
  if (slot) {
    const truncated = g.measureText(text).width > width;
    fitReport[slot] = { size, base, shrunk: size < base, truncated, lines: 1 };
  }
}

const HEADING_ALPHA = 0.8;

// --- The sheet ---------------------------------------------------------------------------

function typeset(g, k, lang, c) {
  const d = parseDay(k);
  for (const key of Object.keys(fitReport)) delete fitReport[key];
  const t = LABELS[lang];
  const ink = [0, 6].includes(d.getDay()) ? '#ac3025' : '#24231f';
  const display = lang === 'ta' ? '"Tamil Sangam MN"' : 'DatePrint';
  // Section headings are quieter than the content under them (owner, 2 Nov): smaller,
  // semibold, letter-spaced and in a muted tint of the day's ink. Codex's review (3 Nov)
  // measured the first version (17 units at 58% alpha) at about 8.5 CSS px and 2.6:1
  // contrast on weekends at the usual window size; 21 units at 80% stays quieter than the
  // content but reads at a glance.
  const heading = (s, x, y) => {
    g.save();
    g.fillStyle = ink;
    g.globalAlpha = HEADING_ALPHA;
    g.font = `600 21px ${fontFor(lang)}`;
    if ('letterSpacing' in g) g.letterSpacing = lang === 'ta' ? '0px' : '1.2px';
    g.fillText(s, x, y);
    g.restore();
  };
  const box = (x, y, w, h) => g.strokeRect(x, y, w, h);

  g.strokeStyle = ink;
  g.fillStyle = ink;
  g.lineWidth = 3;

  // Date.
  g.textAlign = 'center';
  fit(
    g,
    `${d.getDate()}-${d.getMonth() + 1}-${d.getFullYear()}`,
    SHEET_W / 2,
    286,
    1140,
    300,
    'DatePrint',
  );

  // Month · weekday · day count band.
  box(26, 310, 1148, 88);
  g.beginPath();
  g.moveTo(320, 310);
  g.lineTo(320, 398);
  g.moveTo(842, 310);
  g.lineTo(842, 398);
  g.stroke();
  // Month name only: the year is already in the date above (owner, 2 Nov).
  fit(g, d.toLocaleDateString(lang, { month: 'long' }).toUpperCase(), 173, 370, 270, 50, display);
  g.fillRect(320, 310, 522, 88);
  g.fillStyle = PAPER;
  fit(g, d.toLocaleDateString(lang, { weekday: 'long' }).toUpperCase(), 581, 371, 490, 55, display);
  g.fillStyle = ink;
  g.font = `bold 23px ${fontFor(lang)}`;
  g.fillText(`${t.day} ${ordinal(k)}`, 1008, 348);
  g.font = `20px ${fontFor(lang)}`;
  g.fillText(`${daysInYear(k) - ordinal(k)} ${t.left}`, 1008, 380);
  g.textAlign = 'left';

  // Kural | riddle + yesterday's answer.
  box(26, 400, 725, 266);
  box(751, 400, 423, 160);
  box(751, 560, 423, 106);
  heading(t.kuralOfDay, 42, 432);
  heading(t.riddle, 768, 432);
  g.beginPath();
  g.moveTo(26, 446);
  g.lineTo(1174, 446);
  g.stroke();
  // The verse is short (two lines of the Kural), so it is set larger and centred in its box
  // rather than leaving the lower half empty (Codex review, 3 Nov).
  const verse = c.wisdom.lines.join(' ');
  const vSize = lang === 'ta' ? 34 : 40;
  const vLines = countLines(g, verse, 680, `600 ${vSize}px ${fontFor(lang)}`);
  const vTop = 460 + (150 - (Math.min(vLines, 3) - 1) * 54 - vSize) / 2 + vSize * 0.8;
  wrap(g, verse, 42, vTop, 680, vSize, 54, 3, '600', ink, lang, 'wisdom');
  g.fillStyle = ink;
  fit(g, c.wisdom.credit, 42, 640, 680, 19, fontFor(lang), 'credit');
  wrap(g, c.riddle, 768, 481, 386, 28, 33, 2, '700', ink, lang, 'question');
  heading(t.answer, 768, 588);
  // After a switch of puzzle pack there is no answer to show (src/content.js).
  wrap(g, c.previousAnswer ?? t.newPuzzles, 768, 621, 386, 23, 27, 2, '500', ink, lang, 'answer');

  // Embrace / Avoid | prediction.
  box(26, 668, 500, 122);
  box(526, 668, 648, 122);
  heading(t.embrace, 42, 696);
  heading(t.avoid, 290, 696);
  wrap(g, c.embrace, 42, 735, 230, 27, 32, 2, '600', ink, lang, 'embrace');
  wrap(g, c.avoid, 290, 735, 218, 27, 32, 2, '600', ink, lang, 'avoid');
  heading(t.prediction, 542, 696);
  wrap(g, c.forecast, 542, 731, 610, 26, 31, 2, '600', ink, lang, 'forecast');

  // Something fun about the day (src/days.js): a quiet label, then the note.
  box(26, 792, 1148, 42);
  g.save();
  g.fillStyle = ink;
  g.globalAlpha = HEADING_ALPHA;
  g.font = `600 19px ${fontFor(lang)}`;
  if ('letterSpacing' in g) g.letterSpacing = lang === 'ta' ? '0px' : '1.2px';
  g.fillText(c.note.label, 42, 819);
  const lw = g.measureText(c.note.label).width;
  g.restore();
  g.fillStyle = ink;
  fit(g, c.note.text, 42 + lw + 14, 820, 1110 - lw - 14, 22, fontFor(lang), 'note');
}

const sheetCache = new Map();

// A canvas for the sheet of date k, cut along its tear line. `scale` = device px per unit.
// `choices` are the reader's pack switches (src/packs.js). `content` overrides the sheet's
// content entirely (the review tool uses it to preview a draft); such sheets aren't cached.
export function renderSheet(k, lang, scale, { choices = [], content = null } = {}) {
  const key = `${k}|${lang}|${scale.toFixed(3)}|${JSON.stringify(choices)}`;
  if (!content && sheetCache.has(key)) return sheetCache.get(key);
  const c = document.createElement('canvas');
  c.width = Math.round(SHEET_W * scale);
  c.height = Math.round(SHEET_H * scale);
  const g = c.getContext('2d');
  g.scale(scale, scale);
  paper(g, 0, 0, SHEET_W, SHEET_H);
  const shade = g.createLinearGradient(0, 0, SHEET_W, SHEET_H);
  shade.addColorStop(0, 'rgba(124,95,45,.07)');
  shade.addColorStop(0.25, 'rgba(255,255,255,.04)');
  shade.addColorStop(0.8, 'rgba(124,95,45,.015)');
  shade.addColorStop(1, 'rgba(124,95,45,.12)');
  g.fillStyle = shade;
  g.fillRect(0, 0, SHEET_W, SHEET_H);
  typeset(g, k, lang, content || contentFor(k, lang, choices));
  // Cut away the binding band and give the edge torn fibres.
  const ys = tearLine(k);
  g.save();
  g.globalCompositeOperation = 'destination-out';
  tracePath(g, ys, true);
  g.fill();
  g.restore();
  fibreEdge(g, ys, daySerial(k) + 3, -1); // fibres stand up from the sheet's top edge
  if (content) return c;
  if (sheetCache.size > 6) sheetCache.delete(sheetCache.keys().next().value);
  sheetCache.set(key, c);
  return c;
}

// Draw the stub fringe for the pad whose top sheet is k: the current sheet's own band at
// the back, then one stub per sheet already torn this year (most recent first, oldest in
// front), capped at `maxLayers`. On 1 January the pad is new and has no stubs.
export function drawStubs(canvas, k, scale, maxLayers = 8) {
  canvas.width = Math.round(SHEET_W * scale);
  canvas.height = Math.round(STUB_H * scale);
  const g = canvas.getContext('2d');
  g.setTransform(scale, 0, 0, scale, 0, 0);
  g.clearRect(0, 0, SHEET_W, STUB_H);
  const layers = Math.min(ordinal(k) - 1, maxLayers);
  for (let j = 0; j <= layers; j++) {
    const day = addDays(k, -j);
    const ys = tearLine(day);
    g.save();
    tracePath(g, ys, true);
    g.clip();
    paper(g, 0, 0, SHEET_W, STUB_H, j === 0 ? 0 : 0.02 + j * 0.008);
    g.restore();
    if (j > 0) {
      // A hair of shadow under each stub separates it from the paper behind.
      g.save();
      g.translate(0, 1.2);
      tracePath(g, ys, false);
      g.strokeStyle = 'rgba(60,45,20,.16)';
      g.lineWidth = 1.4;
      g.stroke();
      g.restore();
      fibreEdge(g, ys, daySerial(day) + 5, 1); // and hang down from the stub
    }
  }
}

// Plain-text reading of a sheet, for the accessible text view.
export function sheetText(k, lang, choices = []) {
  const c = contentFor(k, lang, choices);
  const t = LABELS[lang];
  const d = parseDay(k);
  return [
    d.toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
    `${c.wisdom.credit}: ${c.wisdom.lines.join(' ')}`,
    `${t.riddle}: ${c.riddle}`,
    `${t.answer}: ${c.previousAnswer ?? t.newPuzzles}`,
    `${t.embrace}: ${c.embrace}. ${t.avoid}: ${c.avoid}.`,
    `${t.prediction}: ${c.forecast}`,
    `${c.note.label}: ${c.note.text}`,
  ];
}
