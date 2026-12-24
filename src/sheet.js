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
import { LAYOUT, HEADING, sizeFor } from './layout.js';
import {
  PAPER,
  INK,
  HOLIDAY_INK,
  PLATE,
  PLATE_SHIFT,
  INK_SPREAD,
  printPlate,
  rng,
} from './print.js';

export const SHEET_W = 1200;
export const SHEET_H = 850;
export const TEAR_Y = 26; // mean height of the tear line in sheet units
export const STUB_H = 44; // height of the stub fringe canvas in sheet units
const TEAR_POINTS = 241; // one point every 5 sheet units

const fontFor = lang => (lang === 'ta' ? '"Tamil Sangam MN", sans-serif' : 'Arial, sans-serif');

// --- Paper grain: one tile generated once and reused as a pattern. -----------------------
//
// Uncoated paper: a soft, uneven surface lit from the upper left, with short fibres lying in
// it. Matte paper has no highlight of its own, so no gradient runs across the sheet (one used
// to, and it read as gloss; owner, 22 Dec 2026).

const GRAIN = 512;
let grainTile = null;
function grain() {
  if (grainTile) return grainTile;
  const r = rng(91);
  // Smooth random height, repeating at the tile's edges; `w` x `h` is the size of a bump.
  const bumps = (w, h) => {
    const nx = GRAIN / w;
    const ny = GRAIN / h;
    const lattice = Array.from({ length: nx * ny }, r);
    return (x, y) => {
      const cx = Math.floor(x / w);
      const cy = Math.floor(y / h);
      const u = x / w - cx;
      const v = y / h - cy;
      const at = (i, j) => lattice[((cy + j) % ny) * nx + ((cx + i) % nx)];
      const top = at(0, 0) + (at(1, 0) - at(0, 0)) * u;
      const low = at(0, 1) + (at(1, 1) - at(0, 1)) * u;
      return top + (low - top) * v;
    };
  };
  const layers = [
    [bumps(2, 2), 0.5],
    [bumps(8, 4), 1.1],
    [bumps(16, 16), 1],
  ];
  const height = new Float32Array(GRAIN * GRAIN);
  for (let y = 0; y < GRAIN; y++)
    for (let x = 0; x < GRAIN; x++)
      for (const [f, k] of layers) height[y * GRAIN + x] += f(x, y) * k;
  // Fibres: short, slightly bent ridges in every direction.
  for (let i = 0; i < 900; i++) {
    let x = r() * GRAIN;
    let y = r() * GRAIN;
    let angle = r() * Math.PI;
    const bend = (r() - 0.5) * 0.16;
    for (let n = 6 + r() * 16; n > 0; n--) {
      height[(Math.floor(y) & (GRAIN - 1)) * GRAIN + (Math.floor(x) & (GRAIN - 1))] += 0.3;
      x += Math.cos(angle);
      y += Math.sin(angle);
      angle += bend;
    }
  }
  const c = document.createElement('canvas');
  c.width = c.height = GRAIN;
  const g = c.getContext('2d');
  const image = g.createImageData(GRAIN, GRAIN);
  for (let y = 0; y < GRAIN; y++) {
    for (let x = 0; x < GRAIN; x++) {
      const next = ((y + 1) & (GRAIN - 1)) * GRAIN + ((x + 1) & (GRAIN - 1));
      const slope = height[next] - height[y * GRAIN + x]; // facing the light if positive
      const o = (y * GRAIN + x) * 4;
      const [red, green, blue, alpha] =
        slope > 0 ? [255, 250, 238, slope * 0.36] : [104, 74, 40, -slope * 0.115];
      image.data.set([red, green, blue, Math.min(1, alpha) * 255], o);
    }
  }
  g.putImageData(image, 0, 0);
  return (grainTile = c);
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

// --- Text ----------------------------------------------------------------------------------

// How the last typeset sheet fitted: for each block of the layout (src/layout.js), its design
// size, the size it was set at, how many lines it took and whether it was cut off. The
// review page and the fit check (tools/layout/fit.mjs) read it.
export const fitReport = {};

const families = {
  body: lang => fontFor(lang),
  display: lang => (lang === 'ta' ? '"Tamil Sangam MN"' : 'DatePrint'),
  date: () => 'DatePrint',
};

function setFont(g, el, size, lang) {
  const weight = el.heading ? HEADING.weight : el.weight;
  g.font = `${weight ? weight + ' ' : ''}${size}px ${families[el.font](lang)}`;
  if (el.heading && 'letterSpacing' in g) g.letterSpacing = HEADING.tracking[lang] ?? '0px';
}

function breakLines(g, text, width) {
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
  return lines;
}

// Lay out one text element without drawing it: the lines, the size they are set at and the
// line height. A `line` shrinks until it fits its width; a `wrap` shrinks (with its line
// height) until it fits in `max` lines, then is cut off with an ellipsis. Leaves the
// context's font set for drawing.
export function layoutText(g, el, text, lang) {
  const base = sizeFor(el, lang);
  let size = base;
  if (el.type === 'wrap') {
    const min = el.minSize ?? 16;
    let lineHeight = el.lineHeight;
    setFont(g, el, size, lang);
    let lines = breakLines(g, text, el.w);
    const baseLines = lines.length;
    while (lines.length > el.max && size > min) {
      size--;
      lineHeight--;
      setFont(g, el, size, lang);
      lines = breakLines(g, text, el.w);
    }
    const truncated = lines.length > el.max;
    if (truncated) {
      lines.length = el.max;
      lines[el.max - 1] = lines[el.max - 1].replace(/\s*\S*$/, '…');
    }
    return { lines, size, base, lineHeight, baseLines, truncated };
  }
  const min = el.minSize ?? 12;
  setFont(g, el, size, lang);
  while (g.measureText(text).width > el.w && size > min) setFont(g, el, --size, lang);
  const truncated = g.measureText(text).width > el.w;
  return { lines: [text], size, base, lineHeight: 0, baseLines: 1, truncated };
}

// Measure one text element of the layout as it would be drawn: `text` is its text and
// `label` the label in front of it (for a `labelled` element). Returns layoutText's result
// plus `x`, where the text starts.
export function measureElement(g, el, text, lang, label = '') {
  if (el.type !== 'labelled') return { ...layoutText(g, el, text, lang), x: el.x };
  g.save();
  setFont(g, { ...el, heading: true }, el.labelSize, lang);
  const lw = g.measureText(label).width;
  g.restore();
  const rest = { ...el, type: 'line', x: el.x + lw + el.gap, w: el.w - lw - el.gap };
  return { ...layoutText(g, rest, text, lang), x: rest.x };
}

// Draw one element of the layout. `v` holds the sheet's values (sheetValues), `t` its labels.
function drawElement(g, el, v, t, lang, ink) {
  if (el.type === 'box') return g.strokeRect(el.x, el.y, el.w, el.h);
  if (el.type === 'fill') return g.fillRect(el.x, el.y, el.w, el.h);
  if (el.type === 'rule') {
    g.beginPath();
    g.moveTo(el.x1, el.y1);
    g.lineTo(el.x2, el.y2);
    return g.stroke();
  }
  g.save();
  g.fillStyle = ink;
  // Reversed text is bare paper: a hole in the ink, not cream ink on top.
  if (el.color === 'paper') g.globalCompositeOperation = 'destination-out';
  g.textAlign = el.align || 'left';
  if (el.type === 'labelled') {
    // A quiet label, then the text fitted into the rest of the line.
    g.save();
    g.globalAlpha = HEADING.alpha;
    setFont(g, { ...el, heading: true }, el.labelSize, lang);
    g.fillText(v[el.labelValue], el.x, el.labelY);
    g.restore();
  }
  if (el.heading) g.globalAlpha = HEADING.alpha;
  const text = el.label ? t[el.label] : v[el.value];
  const r = measureElement(g, el, text, lang, v[el.labelValue]);
  let y = el.y;
  // Centre vertically on the line count at the design size, so a verse doesn't jump when it
  // shrinks.
  if (el.centre) {
    const n = Math.min(r.baseLines, el.max);
    y = el.centre.top + (el.centre.height - (n - 1) * el.lineHeight - r.base) / 2 + r.base * 0.8;
  }
  if (el.block === 'date') {
    g.lineJoin = 'round';
    g.lineWidth = INK_SPREAD;
    g.strokeStyle = ink;
    r.lines.forEach((l, i) => g.strokeText(l, r.x, y + i * r.lineHeight));
  }
  r.lines.forEach((l, i) => g.fillText(l, r.x, y + i * r.lineHeight));
  fitReport[el.block] = {
    size: r.size,
    base: r.base,
    shrunk: r.size < r.base,
    truncated: r.truncated,
    lines: r.lines.length,
  };
  g.restore();
}

// Everything a sheet shows, by the names the layout uses (src/layout.js).
export function sheetValues(k, lang, c) {
  const d = parseDay(k);
  const t = LABELS[lang];
  return {
    date: `${d.getDate()}-${d.getMonth() + 1}-${d.getFullYear()}`,
    month: d.toLocaleDateString(lang, { month: 'long' }).toUpperCase(),
    weekday: d.toLocaleDateString(lang, { weekday: 'long' }).toUpperCase(),
    day: `${t.day} ${ordinal(k)}`,
    left: `${daysInYear(k) - ordinal(k)} ${t.left}`,
    wisdom: c.wisdom.lines.join(' '),
    credit: c.wisdom.credit,
    question: c.riddle,
    answer: c.previousAnswer ?? t.newPuzzles,
    embrace: c.embrace,
    avoid: c.avoid,
    forecast: c.forecast,
    noteLabel: c.note.label,
    note: c.note.text,
  };
}

// --- The sheet ---------------------------------------------------------------------------

function typeset(g, k, lang, c) {
  for (const key of Object.keys(fitReport)) delete fitReport[key];
  const ink = [0, 6].includes(parseDay(k).getDay()) ? HOLIDAY_INK : INK;
  const v = sheetValues(k, lang, c);
  g.strokeStyle = ink;
  g.fillStyle = ink;
  g.lineWidth = 3;
  for (const el of LAYOUT) drawElement(g, el, v, LABELS[lang], lang, ink);
}

// The orange plate: the date again, slightly out of register. The date itself is knocked out
// of it, so the dark ink prints on bare paper and keeps one even colour.
const DATE = LAYOUT.find(el => el.block === 'date');
function datePlate(g, k, lang, c) {
  const v = sheetValues(k, lang, c);
  g.save();
  g.translate(...PLATE_SHIFT);
  drawElement(g, DATE, v, LABELS[lang], lang, PLATE);
  g.restore();
  g.globalCompositeOperation = 'destination-out';
  drawElement(g, DATE, v, LABELS[lang], lang, '#000');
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
  const values = content || contentFor(k, lang, choices);
  printPlate(g, SHEET_W, SHEET_H, scale, 0.6, q => datePlate(q, k, lang, values));
  printPlate(g, SHEET_W, SHEET_H, scale, 1, q => typeset(q, k, lang, values));
  // Cut away the binding band and give the edge torn fibres.
  const ys = tearLine(k);
  g.save();
  g.globalCompositeOperation = 'destination-out';
  // An opaque fill: destination-out removes only as much as the fill covers, and the last
  // fill style is the nearly clear grain pattern, which left the band in place (23 Dec 2026).
  g.fillStyle = '#000';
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
