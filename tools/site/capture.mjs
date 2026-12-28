// Captures the website's launch pictures from the browser build (dist/) in headless Chrome,
// off screen and at twice the size: a still of the calendar for the social card, and the frames of one
// tear for the video. tools/site/media.sh runs it and turns the output into site/ files.
//
//   node tools/site/capture.mjs <out dir>
//
// It tears forward from yesterday's sheet to 31 December 2026 (sheets past today are the
// session-only look-ahead), records the tear of that sheet, which uncovers 1 January 2027,
// and then takes the still. Back to today is hidden: on the morning of 1 January it would
// not be there. The pull is real mouse input sent through the DevTools protocol.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const OUT = path.resolve(process.argv[2] || 'media-out');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9337;
// Chrome's screencast ignores the device scale factor, so the page is laid out at twice
// the size instead: a 1000 px calendar in a 1200 x 1600 viewport, shown at half that.
const VIEW = { width: 1200, height: 1600 };
const CALENDAR = 1000;
const HERO = '2026-12-31';
const wait = ms => new Promise(f => setTimeout(f, ms));

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'frames'), { recursive: true });
const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${path.join(OUT, 'profile')}`,
    '--hide-scrollbars',
    '--no-first-run',
    'about:blank',
  ],
  { stdio: 'ignore' },
);

async function pageSocket() {
  for (let i = 0; i < 50; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find(t => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await wait(200);
  }
  throw new Error('Chrome did not start');
}

const ws = new WebSocket(await pageSocket());
await new Promise(f => (ws.onopen = f));
let nextId = 1;
const pending = new Map();
const frames = [];
let recording = false;
ws.onmessage = ({ data }) => {
  const m = JSON.parse(data);
  if (m.id) return pending.get(m.id)?.(m);
  if (m.method === 'Page.screencastFrame') {
    send('Page.screencastFrameAck', { sessionId: m.params.sessionId });
    if (!recording) return;
    const name = `f${String(frames.length).padStart(5, '0')}.jpg`;
    fs.writeFileSync(path.join(OUT, 'frames', name), Buffer.from(m.params.data, 'base64'));
    frames.push(`${m.params.metadata.timestamp} ${name}`);
  }
};
function send(method, params = {}) {
  const id = nextId++;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((ok, fail) =>
    pending.set(id, m => (m.error ? fail(new Error(m.error.message)) : ok(m.result))),
  );
}
const evaluate = async expression =>
  (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result
    .value;
const snapshot = () => evaluate('window.dayleaf.snapshot()');

// One pull of the lower right corner over `ms`, eased, to a point below the sheet (in
// fractions of the sheet), after an optional small `lift`; then a `hold` and the release.
async function pull({ ms, hold = 0, lift = 0 }) {
  const r = await evaluate(
    `(() => { const b = document.querySelector('#paper').getBoundingClientRect();
      return { x: b.left, y: b.top, w: b.width, h: b.height }; })()`,
  );
  const at = (fx, fy) => ({ x: r.x + fx * r.w, y: r.y + fy * r.h });
  const mouse = (type, p, buttons) =>
    send('Input.dispatchMouseEvent', { type, ...p, button: 'left', buttons, clickCount: 1 });
  const from = [0.95, 0.94];
  const to = [0.74, 1.5];
  await mouse('mouseMoved', at(...from), 0);
  await mouse('mousePressed', at(...from), 1);
  // By the clock, not by a count of steps: a round trip to Chrome takes longer than a frame.
  const move = async (a, b, time) => {
    const began = performance.now();
    for (let t = 0; t < 1; ) {
      t = Math.min(1, (performance.now() - began) / time);
      const e = t * t * (3 - 2 * t);
      await mouse('mouseMoved', at(a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e), 1);
      await wait(8);
    }
  };
  let start = from;
  if (lift) {
    // Lift the corner a little first, the way a hand finds the edge of the sheet.
    const mid = [from[0] - 0.04, from[1] + 0.1];
    await move(from, mid, lift);
    await wait(250);
    start = mid;
  }
  await move(start, to, ms);
  if (hold) await wait(hold);
  await mouse('mouseReleased', at(to[0] - 0.03, to[1]), 0);
}
async function settled(day) {
  for (let i = 0; i < 100; i++) {
    const s = await snapshot();
    if (!s.busy && s.day !== day) return s;
    await wait(100);
  }
  throw new Error(`the sheet for ${day} did not tear`);
}

await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { ...VIEW, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: pathToFileURL(path.resolve('dist/index.html')).href });
for (let i = 0; i < 100 && !(await evaluate('!!window.dayleaf')); i++) await wait(100);
await evaluate(`document.head.insertAdjacentHTML('beforeend', \`<style>
  html, body { background: #f4ecda !important; }
  body { max-width: none !important; }
  #handle { visibility: hidden; }
  main { width: ${CALENDAR}px !important; margin-inline: auto !important; }
  #card { max-width: none !important; --u: ${CALENDAR / 644} !important; }
  #backToToday, .knob { display: none !important; }
</style>\`)`);
await wait(1500);

for (let s = await snapshot(); s.day < HERO; s = await settled(s.day)) await pull({ ms: 350 });
// Let the last sheet finish falling and the page go idle: Chrome then sends no frames
// until the pull begins, and tools/site/encode.swift trims that stillness.
await wait(5000);

await send('Page.startScreencast', {
  format: 'jpeg',
  quality: 95,
  everyNthFrame: 1,
  maxWidth: VIEW.width,
  maxHeight: VIEW.height,
});
recording = true;
await wait(900);
await pull({ lift: 450, ms: 1100, hold: 350 });
const after = await settled(HERO);
await wait(1600);
recording = false;
await send('Page.stopScreencast');
fs.writeFileSync(path.join(OUT, 'frames', 'index.txt'), frames.join('\n') + '\n');

// The still: the calendar alone, on a clear background.
await evaluate(`document.head.insertAdjacentHTML('beforeend',
  '<style>html, body { background: transparent !important; }</style>')`);
await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
const box = await evaluate(
  `(() => { const b = document.querySelector('#object').getBoundingClientRect();
    return { x: b.left - 14, y: b.top - 14, width: b.width + 28, height: b.height + 28 }; })()`,
);
const shot = await send('Page.captureScreenshot', { format: 'png', clip: { ...box, scale: 1 } });
fs.writeFileSync(path.join(OUT, 'calendar.png'), Buffer.from(shot.data, 'base64'));

console.log(JSON.stringify({ frames: frames.length, day: after.day, webgl: after.webgl }));
ws.close();
chrome.kill();
