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
  choosePack,
  readState,
  newestState,
  defaultState,
  offToday,
  sheetsBehind,
} from './state.js';
import { contentFor, LABELS } from './content.js';
import { SLOT_NAMES, catalogue, familyOn, activePack, approved } from './packs.js';
import { renderSheet, drawStubs, sheetText, SHEET_W } from './sheet.js';
import { createTearView } from './tear-view.js';
import { createTearController, scaleOf } from './tear.js';
import { createTearAudio } from './audio.js';

const $ = s => document.querySelector(s);
const native = !!window.webkit?.messageHandlers?.dayleaf;
document.body.classList.add(native ? 'native' : 'web');
// Embedded on the website (site/, `?embed`): no page chrome, transparent around the board.
const embedded = !native && new URLSearchParams(location.search).has('embed');
document.body.classList.toggle('embed', embedded);
// Tell the website how tall the calendar is, so its frame fits without a scrollbar.
if (embedded)
  new ResizeObserver(() =>
    parent.postMessage({ tearOffHeight: Math.ceil(document.body.scrollHeight) }, '*'),
  ).observe(document.body);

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
// On the website every visit starts a few sheets back and nothing is saved, so every
// visitor (returning ones too) starts with sheets to tear. Saving there once made the demo
// a dead end after the first tear (owner, 10 Dec 2026).
const DEMO_SHEETS = 3;
let state = embedded
  ? { ...defaultState(dateKey()), day: addDays(dateKey(), -DEMO_SHEETS) }
  : newestState(dateKey(), window.DAYLEAF_STATE, storage.get());
// Practice is a session-only mode on top of the daily calendar. `mode()` is the single
// source of truth for which sheet is on top.
let practice = false;
let practiceDay = state.day;
// Sheets torn past today: a look-ahead for this session only, never saved, so tomorrow
// still opens on the real pad. While it is set, state.day is today.
let ahead = null;

function persist() {
  state.rev = (state.rev || 0) + 1;
  if (!embedded) storage.set(state);
  bridge('save', JSON.stringify(state));
}

const today = () => dateKey();
const mode = () => (practice ? 'practice' : 'daily');
// The sheet on top: practice or the real daily calendar.
const current = () => ({ practice: practiceDay, daily: ahead || state.day })[mode()];
const free = () => mode() !== 'daily'; // every sheet tears
const lang = () => state.language;
const L = (en, ta) => (lang() === 'ta' ? ta : en);
const status = s => ($('#status').textContent = s);
const reducedMotion = () => state.reduced || matchMedia('(prefers-reduced-motion: reduce)').matches;
// Undo target: persisted for the real calendar, in-memory for practice.
let practiceUndo = null;
const undoDay = () => ({ practice: practiceUndo, daily: state.undoDay })[mode()];

// --- Rendering (only when something actually changed) ------------------------------------

const topCanvas = $('#top');
const underCanvas = $('#under');
const stubCanvas = $('#stubs');
let renderedKey = '';

const DESIGN_WIDTH = 644; // px: the board's width in the app's first window (style.css --u)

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
    save: 'Keep this sheet',
    saved: 'Sheet kept',
    today: 'Back to today',
    dismiss: 'Put away',
    practice: 'Try the tear · practice mode',
    practiceEnd: 'Finish practice',
  },
  ta: {
    settingsButton: 'அமைப்புகள்',
    hide: 'மறை',
    save: 'சேமி',
    saved: 'சேமிக்கப்பட்டது',
    today: 'இன்றைக்குத் திரும்பு',
    dismiss: 'மூடு',
    practice: 'கிழித்துப் பழகு',
    practiceEnd: 'பயிற்சியை முடி',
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
  if (k > today())
    return L(
      `Looking ahead to ${k}. Back to today returns to today’s sheet.`,
      `${k} · முன்னோட்டம்.`,
    );
  if (behind === 0) return L('Today’s sheet.', 'இன்றைய தாள்.');
  if (behind === 1)
    return L(
      'Good morning. Pull a lower corner to tear off yesterday.',
      'காலை வணக்கம். நேற்றைய தாளைக் கிழிக்க கீழ் மூலையை இழுக்கவும்.',
    );
  return L(
    `${behind} sheets to catch up. Tear them one by one, or go back to today.`,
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
    labelLogin: ['Open at login', 'கணினி தொடங்கும்போது திற'],
    kuralSource: ['Thirukkural source · Project Madurai', 'திருக்குறள் மூலம் · மதுரைத் திட்டம்'],
  };
  for (const [id, v] of Object.entries(captions)) $('#' + id).textContent = L(...v);
  const levels = [
    ['Ordinary window', 'சாதாரண சாளரம்'],
    ['Behind app windows', 'பிற சாளரங்களுக்குப் பின்னால்'],
    ['Keep above app windows', 'பிற சாளரங்களுக்கு மேலே'],
  ];
  Array.from($('#level').options).forEach((o, i) => (o.textContent = L(...levels[i])));
  for (const id of ['settingsButton', 'hide', 'dismiss']) $('#' + id).textContent = t[id];

  $('#language').value = lang();
  $('#board').checked = state.board;
  $('#sound').checked = state.sound;
  $('#reduced').checked = state.reduced;
  $('#level').value = state.level;
  $('#object').classList.toggle('bare', !state.board);

  $('#practice').textContent = mode() === 'practice' ? t.practiceEnd : t.practice;
  $('#save').textContent = state.saved.includes(current()) ? t.saved : t.save;
  $('#readable h2').textContent = L('This sheet as text', 'இந்தத் தாள் உரையாக');
  // The website demo starts a few sheets back on purpose: there it only offers a way back
  // from tearing ahead.
  showToday(!free() && (embedded ? current() > today() : offToday(current(), today())));
  $('#backToToday').textContent = t.today;
  $('#settings h2').textContent = L('Make it yours', 'உங்கள் விருப்பம்');
  $('#settings h3').textContent = L('Kept sheets', 'சேமித்த தாள்கள்');
  $('#packNote').textContent = L(
    'Quotations are from public-domain texts and translations, credited on each sheet. Tamil copy is still being reviewed by fluent readers.',
    'மேற்கோள்கள் பொதுவுடைமை நூல்களிலிருந்து எடுக்கப்பட்டவை. தமிழ் உள்ளடக்கம் இன்னும் சரிபார்க்கப்படுகிறது.',
  );
  packChoices();
  $('#languageNote').textContent = L(
    'English and Tamil editions. More languages may follow.',
    'ஆங்கிலம், தமிழ் பதிப்புகள். பிற மொழிகள் பின்னர் வரலாம்.',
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

// A sheet in motion is drawn across the whole screen by the Mac app (FallOverlay in
// native/Dayleaf.swift), so it isn't cut off at the edge of the calendar's window while
// you pull it or when it falls (owner, 22 Dec 2026). The paper is still simulated here. A
// sheet's picture goes over once, when it is grabbed (it is made ready on hover, and the
// next sheet's while the last one falls); after that each frame sends only the shape of
// the paper. The app answers through `window.dayleaf.fallShown` once it has drawn a
// sheet, and says how far down the screen goes. Two sheets can be up at once: the one in
// hand and the one still falling. In a browser there is no overlay and the sheet stays in
// the page, as before. `window.DAYLEAF_FALL_OVERLAY = false` turns it off for a comparison.
const fallOverlay = (() => {
  const on = () => native && window.DAYLEAF_FALL_OVERLAY !== false;
  const live = new Map(); // id -> { sent, shown }
  let lastId = 0;
  let floor = Infinity;
  // The last sheet's picture as a data URL: encoding it takes longer than a frame.
  let picture = { canvas: null, url: null, waiting: [] };
  function withPicture(canvas, then) {
    if (picture.canvas !== canvas) {
      const mine = (picture = { canvas, url: null, waiting: [] });
      canvas.toBlob(blob => {
        const reader = new FileReader();
        reader.onload = () => {
          mine.url = reader.result;
          mine.waiting.splice(0).forEach(f => f(mine.url));
        };
        reader.readAsDataURL(blob);
      });
    }
    if (!then) return;
    if (picture.url) then(picture.url);
    else picture.waiting.push(then);
  }
  return {
    prepare(canvas) {
      if (on()) withPicture(canvas);
    },
    begin(canvas) {
      if (!on()) return 0;
      const id = ++lastId;
      const state = { sent: false, shown: false };
      live.set(id, state);
      withPicture(canvas, png => {
        if (live.get(id) !== state) return;
        bridge('fall', { id, png });
        state.sent = true;
      });
      return id;
    },
    frame(id, sim, rect, front) {
      const state = live.get(id);
      if (!state?.sent) return false;
      const k = scaleOf(sim, rect); // simulated at one size, shown at the sheet's
      bridge('fall', {
        id,
        front,
        left: rect.left,
        top: rect.top,
        cols: sim.cols,
        rows: sim.rows,
        pos: Array.from(sim.pos, v => Math.round(v * k * 100) / 100),
      });
      return state.shown;
    },
    floor: () => floor,
    end(id) {
      if (live.delete(id)) bridge('fall', { id, end: true });
    },
    shown(id, bottom) {
      const state = live.get(id);
      if (state) state.shown = true;
      floor = bottom;
    },
  };
})();

const tear = createTearController({
  host: $('#canvasHost'),
  paper: $('#paper'),
  topCanvas,
  view,
  audio,
  seedFor: () => daySerial(current()) * 31 + 7,
  sheet: () => renderSheet(current(), lang(), sheetScale(), { choices: state.packs }),
  locked: () => false, // every sheet tears (owner, 10 Dec 2026)
  reducedMotion,
  haptic: kind => native && bridge('haptic', kind),
  overlay: fallOverlay,
  onLockedTug: () => {},
  onTorn: ({ all }) => {
    const old = current();
    if (mode() === 'practice') {
      practiceUndo = old;
      practiceDay = addDays(old, 1);
    } else if (all || addDays(old, 1) <= today()) {
      state.day = all ? today() : addDays(old, 1);
      state.undoDay = old;
      persist();
    } else {
      ahead = addDays(old, 1); // past today: look-ahead only
    }
    sync();
  },
});

// "Back to today": embossed in the artwork, it reveals itself while the top sheet is ahead
// of today or two or more sheets behind, and closes once used. CSS transitions only.
function showToday(on) {
  const b = $('#backToToday');
  b.classList.toggle('shown', on);
  b.tabIndex = on ? 0 : -1;
  b.setAttribute('aria-hidden', String(!on));
  $('#object').classList.toggle('offToday', on);
  reportDragRegion(); // the button must stay clickable inside the board's drag area
}

// The way back rewinds the tear (owner's pick, 10 Dec 2026): from ahead, the sheets in between
// float back up from below, tilted the way they fell, and settle onto the binding one after
// another, today's last; from behind, the missed sheets fall away like a tear until today's
// shows. Flat 2D movement (a 3D flip over the binding looked distorted). At most RIFFLE
// sheets move; the rest change unseen. Web Animations on throwaway 2D canvases, removed
// when done.
const RIFFLE = 5;
let riffling = false;
function sheetCard(k) {
  const c = document.createElement('canvas');
  c.className = 'riffle';
  blit(c, renderSheet(k, lang(), sheetScale(), { choices: state.packs }));
  return c;
}
async function riffle(days, back) {
  const paper = $('#paper');
  const cards = days.map(sheetCard);
  // Coming back down, the last card (today's) ends on top; flying away, the first goes first.
  if (back) cards.forEach(c => paper.insertBefore(c, $('#stubs')));
  else
    cards
      .slice()
      .reverse()
      .forEach(c => paper.insertBefore(c, $('#stubs')));
  // Each sheet starts while the one before is still settling.
  const gap = Math.max(140, Math.min(220, 800 / cards.length));
  const rewind = [
    { transform: 'translate(16%, 115%) rotate(14deg)', opacity: 0 },
    { opacity: 1, offset: 0.25 },
    { transform: 'translate(0.8%, 1.5%) rotate(1.2deg)', offset: 0.8 },
    { transform: 'none', opacity: 1 },
  ];
  const fallAway = [
    { transform: 'none', opacity: 1 },
    { transform: 'translate(3%, 12%) rotate(3deg)', opacity: 1, offset: 0.35 },
    { transform: 'translate(14%, 120%) rotate(13deg)', opacity: 0 },
  ];
  const runs = cards.map(
    (c, i) =>
      c.animate(back ? rewind : fallAway, {
        duration: back ? 850 : 650,
        delay: i * gap,
        easing: back ? 'cubic-bezier(.2,.7,.2,1)' : 'cubic-bezier(.45,0,.8,.5)',
        fill: 'both',
      }).finished,
  );
  if (native) runs.at(-1).then(() => bridge('haptic', 'tick'));
  await Promise.all(runs).catch(() => {});
  return cards;
}

$('#backToToday').onclick = async () => {
  if (free() || riffling || !tear.reset()) return;
  const from = current();
  const go = () => {
    if (ahead) ahead = null;
    else if (state.day < today()) {
      state.undoDay = state.day;
      state.day = today();
      persist();
    }
    sync();
  };
  if (reducedMotion()) return go();
  riffling = true;
  showToday(false);
  let cards = [];
  if (from > today()) {
    // Back down: the sheets nearest today, landing in turn, today's last.
    const days = [];
    for (let k = today(); k < from && days.length < RIFFLE; k = addDays(k, 1)) days.unshift(k);
    cards = await riffle(days, true);
    go();
  } else {
    // Up and away: today's goes underneath first, then the missed sheets fly off it.
    const days = [];
    for (let k = from; k < today() && days.length < RIFFLE; k = addDays(k, 1)) days.push(k);
    go();
    cards = await riffle(days, false);
  }
  cards.forEach(c => c.remove());
  riffling = false;
};
$('#canvasHost').addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    tear.tear(false);
  }
});

// Undo the last tear with Cmd-Z (Ctrl-Z elsewhere). Looking ahead, it steps back a sheet.
function undo() {
  if (!tear.reset()) return;
  if (mode() === 'daily' && ahead) {
    const back = addDays(ahead, -1);
    ahead = back > today() ? back : null;
    return sync();
  }
  const back = undoDay();
  if (!back) return;
  if (mode() === 'practice') {
    practiceDay = back;
    practiceUndo = null;
  } else {
    state.day = back;
    delete state.undoDay;
    persist();
  }
  sync();
}
document.addEventListener('keydown', e => {
  if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.key.toLowerCase() !== 'z') return;
  if (e.target.closest?.('input, select, textarea')) return;
  e.preventDefault();
  undo();
});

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
  const exclude = [...$('#handle').querySelectorAll('button'), $('#backToToday.shown')]
    .filter(Boolean)
    .map(b => {
      const r = b.getBoundingClientRect();
      return [r.left, r.top, r.width, r.height];
    });
  // The calendar itself is a handle too (owner, 24 Dec 2026): everything from the top of
  // the board down to the bound strip at the top of the sheets. Without the board that
  // is just the strip, the top of the stack.
  const strip = $('#padTop').getBoundingClientRect();
  // The resize grips at the board's corners, each with the corner it is, and how much
  // taller the calendar gets per px of width (the shell resizes the window to match while
  // a grip is dragged, before the page has laid out again).
  const object = $('#object').getBoundingClientRect();
  const areas = [[object.left, object.top, object.width, strip.bottom - object.top]];
  const grips = [...document.querySelectorAll('.grip')]
    .map(g => [g.getBoundingClientRect(), g.classList[1]])
    .filter(([r]) => r.width > 0)
    .map(([r, corner]) => [r.left, r.top, r.width, r.height, corner]);
  bridge('dragRegion', {
    height: header.bottom,
    exclude,
    areas,
    grips,
    slope: object.width ? object.height / object.width : 1,
  });
}
new ResizeObserver(reportDragRegion).observe($('#handle'));
new ResizeObserver(reportDragRegion).observe($('#object'));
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
for (const id of ['language', 'board', 'sound', 'reduced'])
  $('#' + id).onchange = e => {
    if (!tear.reset()) return ui();
    state[id] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    audio.enabled = state.sound;
    persist();
    sync();
    bridge('fit');
  };
// Open at Login is a macOS login item owned by the native shell, not part of the saved
// state: the shell reports the real status after load and after every change.
$('#login').onchange = e => bridge('login', e.target.checked);
$('#practice').onclick = () => {
  if (!tear.reset()) return;
  practice = !practice;
  practiceDay = current();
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
  if (ahead && ahead <= today()) ahead = null; // the day caught up with the look-ahead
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
  setLoginItem(on) {
    $('#login').checked = on;
  },
  fallShown: (id, bottom) => fallOverlay.shown(id, bottom),
  snapshot: () => ({
    day: current(),
    practice,
    mode: mode(),
    busy: tear.busy(),
    webgl: view.ready(),
  }),
};

document.addEventListener('visibilitychange', () => !document.hidden && refresh());
// The calendar changed size (the Mac app's window was resized by a grip). The board's
// details follow at once through --u. The sheets are stretched by CSS meanwhile and
// typeset again at the new size only once the size has stopped changing: rendering a
// sheet takes longer than a frame, and a drag passes through many sizes.
let resizeTimer = 0;
new ResizeObserver(() => {
  if (native) {
    const u = $('#object').getBoundingClientRect().width / DESIGN_WIDTH;
    if (u > 0) $('#object').style.setProperty('--u', u.toFixed(4));
  }
  clearTimeout(resizeTimer);
  if (!renderedKey) render();
  else resizeTimer = setTimeout(render, 150);
}).observe($('#paper'));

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
