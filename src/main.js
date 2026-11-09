// Tear Off Calendar: UI orchestration, persistence and the native bridge.
//
// Module map (docs/ARCHITECTURE.md has the full picture):
//   dates.js      local calendar-day arithmetic
//   state.js      persisted state and the daily tear ritual
//   content.js    development content pack and date -> content schedule
//   sheet.js      2D typesetting, paper grain, tear lines and the stub fringe
//   physics.js    paper simulation (pure JS, unit-tested)
//   tear-view.js  WebGL overlay used only while a sheet is moving
//   tear.js       pointer/keyboard controller tying physics, view, sound and haptics
//   audio.js      procedural tear sound
import { dateKey, addDays, daySerial, msUntilNextDay } from './dates.js';
import {
  STORAGE_KEY,
  PAD_START,
  choosePack,
  readState,
  newestState,
  canTear,
  sheetsBehind,
} from './state.js';
import { contentFor, LABELS } from './content.js';
import { SLOT_NAMES, catalogue, familyOn, activePack, approved } from './packs.js';
import { renderSheet, drawStubs, sheetText, SHEET_W } from './sheet.js';
import { createTearView } from './tear-view.js';
import { createTearController } from './tear.js';
import { createTearAudio } from './audio.js';

const $ = s => document.querySelector(s);
const native = !!window.webkit?.messageHandlers?.dayleaf;
document.body.classList.add(native ? 'native' : 'web');

// --- Persistence and native bridge -------------------------------------------------------

const storage = {
  get() {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  },
  set(s) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
    } catch {
      /* private mode or storage disabled: progress lives for this session only */
    }
  },
};

function bridge(action, value) {
  window.webkit?.messageHandlers?.dayleaf?.postMessage({ action, value });
}

// The native shell's copy (injected at document start) and localStorage can disagree after
// a reload; take the newer one by save count.
let state = newestState(dateKey(), window.DAYLEAF_STATE, storage.get());
// Practice is a session-only mode on top of the daily calendar. The pad and practice are
// mutually exclusive: switching the pad on or off ends practice (Codex review, 3 Nov 2026:
// practice used to win over the pad and both ways out were hidden). `mode()` is the single
// source of truth for which sheet is on top.
let practice = false;
let practiceDay = state.day;

function persist() {
  state.rev = (state.rev || 0) + 1;
  storage.set(state);
  bridge('save', JSON.stringify(state));
}

const today = () => dateKey();
const mode = () => (state.pad ? 'pad' : practice ? 'practice' : 'daily');
// The sheet on top: practice, the 2027 test pad (state.js) or the real daily calendar.
const current = () => ({ pad: state.padDay, practice: practiceDay, daily: state.day })[mode()];
const free = () => mode() !== 'daily'; // every sheet tears
const lang = () => state.language;
const L = (en, ta) => (lang() === 'ta' ? ta : en);
const status = s => ($('#status').textContent = s);
const reducedMotion = () => state.reduced || matchMedia('(prefers-reduced-motion: reduce)').matches;
// Undo target: persisted for the real calendar, in-memory for practice.
let practiceUndo = null;
const undoDay = () =>
  ({ pad: state.padUndo, practice: practiceUndo, daily: state.undoDay })[mode()];

// --- Rendering (only when something actually changed) ------------------------------------

const topCanvas = $('#top');
const underCanvas = $('#under');
const stubCanvas = $('#stubs');
let renderedKey = '';

function sheetScale() {
  const w = $('#paper').getBoundingClientRect().width || 660;
  const px = (w * Math.min(window.devicePixelRatio || 1, 2)) / SHEET_W;
  return Math.max(0.5, Math.ceil(px * 4) / 4); // quantised: resizes rarely force a redraw
}

function blit(canvas, source) {
  canvas.width = source.width;
  canvas.height = source.height;
  canvas.getContext('2d').drawImage(source, 0, 0);
}

// Set once the date font has loaded. Sheets are cached, so drawing one before the font
// is ready would cache a fallback-serif date (this happened in the Mac app, where the
// ResizeObserver below fires before start() finishes waiting for the font).
let fontsReady = false;

function render() {
  if (!fontsReady) return;
  const k = current();
  const scale = sheetScale();
  const key = `${k}|${lang()}|${scale}`;
  if (key === renderedKey) return;
  renderedKey = key;
  blit(topCanvas, renderSheet(k, lang(), scale, { choices: state.packs }));
  blit(underCanvas, renderSheet(addDays(k, 1), lang(), scale, { choices: state.packs }));
  drawStubs(stubCanvas, k, scale);
  const a = $('#accessible');
  a.replaceChildren(
    ...sheetText(k, lang(), state.packs).map(t =>
      Object.assign(document.createElement('p'), { textContent: t }),
    ),
  );
}

// --- Words -------------------------------------------------------------------------------

const TEXT = {
  en: {
    settingsButton: 'Settings',
    hide: 'Hide',
    tear: 'Tear sheet',
    tearPractice: 'Practice tear',
    save: 'Keep this sheet',
    saved: 'Sheet kept',
    catchup: 'Catch up',
    dismiss: 'Put away',
    practice: 'Try the tear · practice mode',
    practiceEnd: 'Finish practice',
    undo: 'Undo tear',
    reset: 'Reset to 1 January',
  },
  ta: {
    settingsButton: 'அமைப்புகள்',
    hide: 'மறை',
    tear: 'தாளைக் கிழி',
    tearPractice: 'கிழித்துப் பழகு',
    save: 'சேமி',
    saved: 'சேமிக்கப்பட்டது',
    catchup: 'இன்றைக்கு வா',
    dismiss: 'மூடு',
    practice: 'கிழித்துப் பழகு',
    practiceEnd: 'பயிற்சியை முடி',
    undo: 'மீட்டெடு',
    reset: 'ஜனவரி 1க்குத் திரும்பு',
  },
};

function statusText() {
  const k = current();
  const behind = sheetsBehind(k, today());
  if (mode() === 'practice')
    return L(
      `Practice · ${k} · tear as many as you like; your calendar is unchanged`,
      `பயிற்சி · ${k} · உங்கள் நாள்காட்டி மாறாது`,
    );
  if (mode() === 'pad')
    return L(
      '2027 test pad: tear as many sheets as you like. Reset goes back to 1 January.',
      '2027 சோதனைத் தாள்கட்டு: விருப்பம்போல் கிழிக்கலாம்.',
    );
  if (behind === 0)
    return L(
      'Today’s sheet stays up until tomorrow morning. Lift a corner to peek.',
      'இன்றைய தாள் நாளை காலை வரை இருக்கும்.',
    );
  if (behind === 1)
    return L(
      'Good morning. Pull a lower corner to tear off yesterday.',
      'காலை வணக்கம். நேற்றைய தாளைக் கிழிக்க கீழ் மூலையை இழுக்கவும்.',
    );
  return L(
    `${behind} sheets to catch up. Tear them one by one, or Catch up.`,
    `${behind} தாள்கள் மீதம். ஒவ்வொன்றாகக் கிழிக்கலாம்.`,
  );
}

// One picker per block, listing the packs with approved items in this language. A block
// with a single pack shows no picker. Switching takes effect from the sheet on top.
const SLOT_LABELS = {
  wisdom: ['Wisdom', 'அறிவுரை'],
  puzzle: ['Puzzle', 'புதிர்'],
  forecast: ['Forecast', 'கணிப்பு'],
  nudge: ['Embrace / Avoid', 'வரவேற்போம் / தவிர்ப்போம்'],
};
function packChoices() {
  const host = $('#packChoices');
  host.replaceChildren();
  for (const slot of SLOT_NAMES) {
    const options = catalogue(slot, lang());
    if (options.length < 2) continue;
    const label = document.createElement('label');
    const name = document.createElement('span');
    name.textContent = L(...SLOT_LABELS[slot]);
    const select = document.createElement('select');
    select.id = 'pack-' + slot;
    for (const o of options) select.add(new Option(`${o.title} (${o.size})`, o.family));
    select.value = familyOn(slot, current(), state.packs);
    select.onchange = () => {
      if (!tear.reset()) return ui();
      state = choosePack(state, slot, select.value, current());
      persist();
      sync();
    };
    label.append(name, ' ', select);
    host.append(label);
  }
}

function ui() {
  const t = TEXT[lang()];
  document.documentElement.lang = lang();
  const captions = {
    labelLanguage: ['Language', 'மொழி'],
    labelLevel: ['Desktop position', 'திரையில் அமைவிடம்'],
    labelBoard: ['Illustrated cardboard board', 'படத்துடன் அட்டை'],
    labelSound: ['Paper sound', 'காகித ஒலி'],
    labelReduced: ['Reduced motion', 'குறைந்த அசைவு'],
    labelPad: ['2027 test pad (tear freely)', '2027 சோதனைத் தாள்கட்டு'],
    kuralSource: ['Thirukkural source · Project Madurai', 'திருக்குறள் மூலம் · மதுரைத் திட்டம்'],
  };
  for (const [id, v] of Object.entries(captions)) $('#' + id).textContent = L(...v);
  const levels = [
    ['Ordinary window', 'சாதாரண சாளரம்'],
    ['Behind app windows', 'பிற சாளரங்களுக்குப் பின்னால்'],
    ['Keep above app windows', 'பிற சாளரங்களுக்கு மேலே'],
  ];
  Array.from($('#level').options).forEach((o, i) => (o.textContent = L(...levels[i])));
  for (const id of ['settingsButton', 'hide', 'catchup', 'dismiss'])
    $('#' + id).textContent = t[id];

  $('#language').value = lang();
  $('#board').checked = state.board;
  $('#sound').checked = state.sound;
  $('#reduced').checked = state.reduced;
  $('#pad').checked = state.pad;
  $('#level').value = state.level;
  $('#object').classList.toggle('bare', !state.board);

  $('#undo').hidden = !undoDay();
  $('#undo').textContent = t.undo;
  $('#practice').textContent = mode() === 'practice' ? t.practiceEnd : t.practice;
  $('#practice').hidden = $('#practiceNote').hidden = mode() === 'pad';
  $('#reset').hidden = mode() !== 'pad';
  $('#reset').textContent = t.reset;
  $('#tear').textContent = mode() === 'practice' ? t.tearPractice : t.tear;
  $('#catchup').hidden = free() || sheetsBehind(current(), today()) < 2;
  $('#save').textContent = state.saved.includes(current()) ? t.saved : t.save;
  $('#readable summary').textContent = L('Read this sheet as text', 'தாளை உரையாகப் படி');
  $('#settings h2').textContent = L('Make it yours', 'உங்கள் விருப்பம்');
  $('#settings h3').textContent = L('Kept sheets', 'சேமித்த தாள்கள்');
  const sizes = SLOT_NAMES.map(
    slot => approved(activePack(slot, current(), lang(), state.packs)).length,
  );
  $('#packNote').textContent = L(
    `Development content: ${sizes.join(' / ')} approved items in the wisdom, puzzle, forecast and Embrace/Avoid packs, so sheets repeat. Tamil copy awaits fluent review. English Kural lines are original adaptations.`,
    `சோதனைப் பதிப்பு: ${sizes.join(' / ')} பதிவுகள் மீண்டும் வரும். தமிழ் உள்ளடக்கத்திற்கு மொழிச் சரிபார்ப்பு தேவை.`,
  );
  packChoices();
  $('#languageNote').textContent = L(
    'Two-language development preview. Other language editions are not included yet.',
    'இருமொழிச் சோதனைப் பதிப்பு. பிற மொழிகள் இன்னும் சேர்க்கப்படவில்லை.',
  );
  $('#practiceNote').textContent = L(
    'Practice leaves your real calendar progress untouched.',
    'பயிற்சி உங்கள் நாள்காட்டித் தேதியை மாற்றாது.',
  );
  $('#canvasHost').setAttribute(
    'aria-label',
    L(
      `Calendar sheet for ${current()}. Drag a lower corner down to tear, or press Enter.`,
      `${current()} நாள்காட்டித் தாள். கிழிக்க கீழே இழுக்கவும்.`,
    ),
  );
  const saved = $('#saved');
  saved.replaceChildren();
  for (const k of state.saved.slice().reverse()) {
    const b = document.createElement('button');
    b.textContent = k;
    b.onclick = () => showKept(k);
    saved.append(b);
  }
  if (!state.saved.length)
    saved.textContent = L('No sheets kept yet.', 'இன்னும் தாள்கள் சேமிக்கப்படவில்லை.');
  status(statusText());
}

function sync() {
  ui();
  render();
}

function showKept(k) {
  const c = contentFor(k, lang(), state.packs);
  const t = LABELS[lang()];
  $('#detached').hidden = false;
  $('#receiptDate').textContent = k;
  $('#answerHeading').textContent = c.wisdom.credit;
  $('#answer').textContent = c.wisdom.lines.join(' ');
  $('#extra').textContent = `${c.riddle} · ${t.answer}: ${c.answer}`;
  bridge('fit');
}

// --- Tearing -----------------------------------------------------------------------------

const audio = createTearAudio();
audio.enabled = state.sound;
const view = createTearView({
  onContextLost: () =>
    status(
      L('Graphics were reset. The next tear will restart them.', 'காட்சி மீட்டமைக்கப்பட்டது.'),
    ),
});

const tear = createTearController({
  host: $('#canvasHost'),
  paper: $('#paper'),
  topCanvas,
  view,
  audio,
  seedFor: () => daySerial(current()) * 31 + 7,
  sheet: () => renderSheet(current(), lang(), sheetScale(), { choices: state.packs }),
  locked: () => !canTear(current(), today(), free()),
  reducedMotion,
  haptic: kind => native && bridge('haptic', kind),
  onLockedTug: () =>
    status(
      L(
        'That’s today’s sheet: it stays up until tomorrow. Peek all you like.',
        'இது இன்றைய தாள்: நாளை வரை இருக்கும்.',
      ),
    ),
  onTorn: ({ all }) => {
    const old = current();
    if (mode() === 'practice') {
      practiceUndo = old;
      practiceDay = addDays(old, 1);
    } else if (mode() === 'pad') {
      state.padUndo = old;
      state.padDay = addDays(old, 1);
      persist();
    } else {
      state.day = all ? today() : addDays(old, 1);
      state.undoDay = old;
      persist();
    }
    sync();
  },
});

$('#tear').onclick = () => tear.tear(false);
$('#catchup').onclick = () => tear.tear(true);
$('#canvasHost').addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    tear.tear(false);
  }
});

$('#undo').onclick = () => {
  const back = undoDay();
  if (!back || !tear.reset()) return;
  if (mode() === 'practice') {
    practiceDay = back;
    practiceUndo = null;
  } else if (mode() === 'pad') {
    state.padDay = back;
    delete state.padUndo;
    persist();
  } else {
    state.day = back;
    delete state.undoDay;
    persist();
  }
  sync();
};

// --- Settings and other controls ---------------------------------------------------------

$('#dismiss').onclick = () => {
  $('#detached').hidden = true;
  bridge('fit');
};
$('#settingsButton').onclick = () => {
  $('#settings').hidden = !$('#settings').hidden;
  bridge('fit');
};
$('#hide').onclick = () => {
  if (native) bridge('hide');
  else
    status(
      L(
        'In the Mac app, Hide returns the calendar to the menu bar.',
        'Mac செயலியில் இது நாள்காட்டியை மறைக்கும்.',
      ),
    );
};
// Window dragging by the header is handled natively and synchronously: tell the shell
// where the header is and which controls inside it must stay clickable.
function reportDragRegion() {
  if (!native) return;
  const header = $('#handle').getBoundingClientRect();
  const exclude = [...$('#handle').querySelectorAll('button')].map(b => {
    const r = b.getBoundingClientRect();
    return [r.left, r.top, r.width, r.height];
  });
  bridge('dragRegion', { height: header.bottom, exclude });
}
new ResizeObserver(reportDragRegion).observe($('#handle'));
$('#level').onchange = e => {
  state.level = e.target.value;
  persist();
  if (native) bridge('level', state.level);
  else
    status(
      L(
        'Desktop positioning is available in the Mac app.',
        'இந்த அமைப்பு Mac செயலியில் கிடைக்கும்.',
      ),
    );
};
$('#reset').onclick = () => {
  if (!tear.reset()) return;
  state.padDay = PAD_START;
  delete state.padUndo;
  $('#detached').hidden = true;
  persist();
  sync();
};
for (const id of ['language', 'board', 'sound', 'reduced', 'pad'])
  $('#' + id).onchange = e => {
    if (!tear.reset()) return ui();
    state[id] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    if (id === 'pad') {
      practice = false; // one mode at a time
      practiceUndo = null;
      $('#detached').hidden = true;
    }
    audio.enabled = state.sound;
    persist();
    sync();
    bridge('fit');
  };
$('#practice').onclick = () => {
  if (!tear.reset() || mode() === 'pad') return;
  practice = !practice;
  practiceDay = state.day;
  practiceUndo = null;
  $('#detached').hidden = true;
  sync();
};
$('#save').onclick = () => {
  const k = current();
  if (state.saved.includes(k)) return;
  state.saved = [...state.saved, k].slice(-100);
  persist();
  ui();
};

// --- Time: re-check the date at midnight, on wake and when the window becomes visible ----

let midnightTimer = 0;
function scheduleMidnight() {
  clearTimeout(midnightTimer);
  midnightTimer = setTimeout(() => {
    refresh();
    scheduleMidnight();
  }, msUntilNextDay());
}
function refresh() {
  if (tear.busy()) return;
  state = readState(state, today()); // clamps if the clock moved backwards
  sync();
  scheduleMidnight(); // timers drift during sleep; re-arm from the real clock
}

window.dayleaf = {
  showSettings() {
    $('#settings').hidden = false;
    bridge('fit');
  },
  refresh,
  snapshot: () => ({
    day: current(),
    practice,
    pad: state.pad,
    mode: mode(),
    busy: tear.busy(),
    webgl: view.ready(),
  }),
};

document.addEventListener('visibilitychange', () => !document.hidden && refresh());
new ResizeObserver(() => render()).observe($('#paper'));

// Cardboard grain: one small tile, generated once.
function boardGrain() {
  const c = document.createElement('canvas');
  c.width = c.height = 180;
  const g = c.getContext('2d');
  let seed = 131;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 4000; i++) {
    g.fillStyle = i % 2 ? 'rgba(62,42,16,.35)' : 'rgba(255,247,218,.7)';
    g.fillRect(r() * 180, r() * 180, 1 + (i % 3), 1);
  }
  document.documentElement.style.setProperty('--board-grain', `url(${c.toDataURL()})`);
}

async function start() {
  boardGrain();
  await document.fonts.load('200px DatePrint');
  await document.fonts.ready;
  fontsReady = true;
  sync();
  scheduleMidnight();
  bridge('ready');
}

start().catch(e => {
  console.error(e);
  status('The calendar could not start: ' + e.message);
});
