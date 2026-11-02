import * as THREE from 'three';
import {
  dateKey,
  parseDay,
  addDays,
  daysBetween,
  ordinal,
  canTear,
  readState,
  contentFor,
  extrasFor,
  copy,
  template,
} from './model.js';
const $ = s => document.querySelector(s),
  native = !!window.webkit?.messageHandlers?.dayleaf;
document.body.classList.add(native ? 'native' : 'web');
const storage = {
  get() {
    try {
      return localStorage.getItem('dayleaf.v1');
    } catch {
      return null;
    }
  },
  set(s) {
    try {
      localStorage.setItem('dayleaf.v1', JSON.stringify(s));
    } catch {}
  },
};
let lastTear = null;
let state = readState(window.DAYLEAF_STATE || storage.get(), dateKey()),
  practice = false,
  practiceDay = dateKey(),
  busy = false,
  reverse = false,
  drag = null,
  audio = null,
  renderer,
  geometry,
  group,
  base,
  frontMat,
  backMat,
  underMat,
  scene,
  camera,
  flatCanvas;
const W = template.width,
  H = template.height;
lastTear = state.undoDay && state.undoDay === addDays(state.day, -1) ? state.undoDay : null;
function bridge(action, value) {
  window.webkit?.messageHandlers?.dayleaf.postMessage({ action, value });
}
function persist() {
  storage.set(state);
  bridge('save', JSON.stringify(state));
}
function current() {
  return practice ? practiceDay : state.day;
}
function lang() {
  return state.language || 'en';
}
function L(en, ta) {
  return lang() === 'ta' ? ta : en;
}
function status(s) {
  $('#status').textContent = s;
}
const labels = {
  en: {
    settingsButton: 'Settings',
    hide: 'Hide',
    tear: 'Tear sheet',
    save: 'Keep this sheet',
    catchup: 'Catch up',
    dismiss: 'Put away',
    practice: 'Try the tear · practice mode',
  },
  ta: {
    settingsButton: 'அமைப்புகள்',
    hide: 'மறை',
    tear: 'தாளைக் கிழி',
    save: 'சேமி',
    catchup: 'இன்றைக்கு வா',
    dismiss: 'மூடு',
    practice: 'கிழித்துப் பழகு',
  },
};
function ui() {
  document.documentElement.lang = lang();
  $('#undo').hidden = !lastTear;
  const captions = {
    labelLanguage: ['Language', 'மொழி'],
    labelLevel: ['Desktop position', 'திரையில் அமைவிடம்'],
    labelBoard: ['Illustrated cardboard board', 'படத்துடன் அட்டை'],
    labelSound: ['Paper sound', 'காகித ஒலி'],
    labelReduced: ['Reduced motion', 'குறைந்த அசைவு'],
    kuralSource: ['Thirukkural source · Project Madurai', 'திருக்குறள் மூலம் · மதுரைத் திட்டம்'],
  };
  for (const [id, v] of Object.entries(captions)) $('#' + id).textContent = L(...v);
  const choices = {
    level: [
      ['Ordinary window', 'சாதாரண சாளரம்'],
      ['Behind app windows', 'பிற சாளரங்களுக்குப் பின்னால்'],
      ['Keep above app windows', 'பிற சாளரங்களுக்கு மேலே'],
    ],
  };
  for (const [id, values] of Object.entries(choices))
    Array.from($('#' + id).options).forEach((o, i) => (o.textContent = L(...values[i])));
  $('#undo').textContent = L('Undo tear', 'மீட்டெடு');
  for (const [id, v] of Object.entries(labels[lang()])) $('#' + id).textContent = v;
  $('#language').value = lang();
  $('#board').checked = state.board;
  $('#sound').checked = state.sound;
  $('#reduced').checked = !!state.reduced;
  $('#object').classList.toggle('bare', !state.board);
  $('#practice').textContent = practice
    ? L('Finish practice', 'பயிற்சியை முடி')
    : labels[lang()].practice;
  $('#tear').textContent = practice ? L('Practice tear', 'கிழித்துப் பழகு') : labels[lang()].tear;
  $('#catchup').hidden = practice || daysBetween(current(), dateKey()) < 2;
  $('#save').textContent = state.saved.includes(current())
    ? L('Sheet kept', 'சேமிக்கப்பட்டது')
    : labels[lang()].save;
  $('#readable summary').textContent = L('Read this sheet as text', 'தாளை உரையாகப் படி');
  $('#settings h2').textContent = L('Make it yours', 'உங்கள் விருப்பம்');
  $('#settings h3').textContent = L('Kept sheets', 'சேமித்த தாள்கள்');
  $('#packNote').textContent = L(
    'Development pack: 7 English / 2 Tamil entries repeat; 2 verified Kurals. Tamil copy awaits fluent review. English Kural lines are original adaptations.',
    'சோதனைப் பதிப்பு: 2 தமிழ் பதிவுகளும் 2 குறள்களும் மீண்டும் வரும். தமிழ் உள்ளடக்கத்திற்கு மொழிச் சரிபார்ப்பு தேவை.',
  );
  $('#languageNote').textContent = L(
    'Two-language development preview. Other language editions are not included yet.',
    'இருமொழிச் சோதனைப் பதிப்பு. பிற மொழிகள் இன்னும் சேர்க்கப்படவில்லை.',
  );
  $('#practiceNote').textContent = L(
    'Practice leaves your real calendar progress untouched.',
    'பயிற்சி உங்கள் நாள்காட்டித் தேதியை மாற்றாது.',
  );
  $('#saved').replaceChildren();
  for (const k of state.saved.slice().reverse()) {
    const b = document.createElement('button');
    b.textContent = k;
    b.onclick = () => showDetached(k);
    $('#saved').append(b);
  }
  if (!state.saved.length)
    $('#saved').textContent = L('No sheets kept yet.', 'இன்னும் தாள்கள் சேமிக்கப்படவில்லை.');
}
function wrap(
  ctx,
  text,
  x,
  y,
  width,
  size,
  lineHeight,
  max = 8,
  weight = '500',
  color = '#25231f',
) {
  ctx.font = `${weight} ${size}px ${lang() === 'ta' ? '"Tamil Sangam MN", sans-serif' : 'Arial, sans-serif'}`;
  ctx.fillStyle = color;
  let words = text.split(/\s+/),
    line = '',
    lines = [];
  for (const word of words) {
    let test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > width && line) {
      lines.push(line);
      line = word;
    } else line = test;
  }
  if (line) lines.push(line);
  if (lines.length > max && size > 18)
    return wrap(ctx, text, x, y, width, size - 1, lineHeight - 1, max, weight, color);
  for (let i = 0; i < Math.min(lines.length, max); i++)
    ctx.fillText(lines[i], x, y + i * lineHeight);
  return lines.length;
}
function fit(ctx, text, x, y, width, size, font = 'DatePrint') {
  ctx.font = `${size}px ${font}`;
  while (ctx.measureText(text).width > width && size > 12) {
    size--;
    ctx.font = `${size}px ${font}`;
  }
  ctx.fillText(text, x, y);
}
function sheetCanvas(k, back = false) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d'),
    d = parseDay(k),
    data = contentFor(k, lang()),
    t = copy[lang()],
    ink = [0, 6].includes(d.getDay()) ? '#ac3025' : '#24231f';
  g.fillStyle = '#f4eddb';
  g.fillRect(0, 0, W, H);
  let seed = 91;
  for (let i = 0; i < 42000; i++) {
    seed = (seed * 16807) % 2147483647;
    const x = seed % W;
    seed = (seed * 16807) % 2147483647;
    g.fillStyle = i % 3 === 0 ? 'rgba(92,71,38,.12)' : 'rgba(255,255,255,.22)';
    g.fillRect(x, seed % H, 1 + (i % 2), 1);
  }
  for (let i = 0; i < 1500; i++) {
    seed = (seed * 16807) % 2147483647;
    const x = seed % W;
    seed = (seed * 16807) % 2147483647;
    const y = seed % H;
    g.strokeStyle = 'rgba(104,87,51,.065)';
    g.lineWidth = 0.7;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 3 + (i % 7), y + 1);
    g.stroke();
  }
  const shade = g.createLinearGradient(0, 0, W, H);
  shade.addColorStop(0, 'rgba(124,95,45,.07)');
  shade.addColorStop(0.25, 'rgba(255,255,255,.04)');
  shade.addColorStop(0.8, 'rgba(124,95,45,.015)');
  shade.addColorStop(1, 'rgba(124,95,45,.12)');
  g.fillStyle = shade;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = ink;
  g.lineWidth = 3;
  g.fillStyle = ink;
  const box = r => g.strokeRect(...r),
    heading = (str, x, y) => {
      g.fillStyle = ink;
      g.font = `700 21px ${lang() === 'ta' ? '"Tamil Sangam MN",sans-serif' : 'Arial,sans-serif'}`;
      g.fillText(str, x, y);
    };

  const date = d.getDate() + '-' + (d.getMonth() + 1) + '-' + d.getFullYear(),
    extra = extrasFor(k, lang());
  g.textAlign = 'center';
  fit(g, date, W / 2, 286, 1140, 300);
  g.textAlign = 'left';
  box(template.band);
  g.beginPath();
  g.moveTo(320, 310);
  g.lineTo(320, 398);
  g.moveTo(842, 310);
  g.lineTo(842, 398);
  g.stroke();
  g.textAlign = 'center';
  g.fillStyle = ink;
  fit(
    g,
    d.toLocaleDateString(lang(), { month: 'long' }).toUpperCase(),
    173,
    353,
    270,
    43,
    lang() === 'ta' ? '"Tamil Sangam MN"' : 'DatePrint',
  );
  g.font = '21px Arial';
  g.fillText(d.getFullYear(), 173, 385);
  g.fillRect(320, 310, 522, 88);
  g.fillStyle = '#f4eddb';
  fit(
    g,
    d.toLocaleDateString(lang(), { weekday: 'long' }).toUpperCase(),
    581,
    371,
    490,
    55,
    lang() === 'ta' ? '"Tamil Sangam MN"' : 'DatePrint',
  );
  g.fillStyle = ink;
  g.font = 'bold 23px Arial';
  g.fillText(t.day + ' ' + ordinal(k), 1008, 348);
  g.font = '20px Arial';
  g.fillText(ordinal(d.getFullYear() + '-12-31') - ordinal(k) + ' ' + t.left, 1008, 380);
  g.textAlign = 'left';
  box(template.discovery);
  box(template.riddle);
  box(template.answer);
  heading(L('THIRUKKURAL OF THE DAY', 'இன்றைய திருக்குறள்'), 42, 432);
  heading(t.riddle, 768, 432);
  g.beginPath();
  g.moveTo(26, 446);
  g.lineTo(1174, 446);
  g.stroke();
  wrap(g, data.kural[lang()].join(' '), 42, 493, 680, lang() === 'ta' ? 30 : 34, 45, 3, '600', ink);
  g.font = lang() === 'ta' ? '19px "Tamil Sangam MN"' : '19px Arial';
  g.fillStyle = ink;
  g.fillText(
    t.kural + ' ' + data.kural.number + (lang() === 'en' ? ' · English adaptation' : ''),
    42,
    640,
  );
  wrap(g, data.riddle, 768, 481, 386, 28, 33, 2, '700', ink);
  heading(L('YESTERDAY’S ANSWER', 'நேற்றைய விடை'), 768, 588);
  wrap(g, extra.previousAnswer, 768, 619, 386, 21, 25, 2, '500', ink);
  box(template.word);
  box(template.lower);
  heading(L('EMBRACE', 'வரவேற்போம்'), 42, 696);
  heading(L('AVOID', 'தவிர்ப்போம்'), 290, 696);
  wrap(g, extra.embrace, 42, 735, 230, 27, 32, 2, '600', ink);
  wrap(g, extra.avoid, 290, 735, 218, 27, 32, 2, '600', ink);
  heading(L('TODAY’S PREDICTION', 'இன்றைய கணிப்பு'), 542, 696);
  wrap(g, extra.forecast, 542, 731, 610, 26, 31, 2, '600', ink);
  box(template.footer);
  g.fillStyle = ink;
  fit(
    g,
    t.pleasure + ' · ' + data.pleasure,
    42,
    820,
    1110,
    22,
    lang() === 'ta' ? '"Tamil Sangam MN"' : 'Arial',
  );
  return c;
}
function texture(canvas, back = false) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer?.capabilities.getMaxAnisotropy() || 1;
  if (back) {
    t.repeat.x = -1;
    t.offset.x = 1;
  }
  return t;
}
function replaceMap(mat, canvas, back = false) {
  mat.map?.dispose();
  mat.map = texture(canvas, back);
  mat.needsUpdate = true;
}
function draw() {
  if (renderer) renderer.render(scene, camera);
  else if (flatCanvas) {
    const c = sheetCanvas(current(), reverse);
    flatCanvas.getContext('2d').drawImage(c, 0, 0);
  }
}
function resetMesh() {
  if (!geometry) return;
  geometry.attributes.position.array.set(base);
  geometry.attributes.position.needsUpdate = true;
  geometry.computeVertexNormals();
  group.position.set(0, 0, 0);
  group.rotation.set(0, reverse ? Math.PI : 0, 0);
  draw();
}
function deform(pull, dx = 0, split = 0) {
  if (!geometry) return;
  const arr = geometry.attributes.position.array;
  for (let i = 0; i < arr.length; i += 3) {
    const x = base[i],
      y = base[i + 1],
      v = (4.25 - y) / 8.5;
    const released = Math.max(0, Math.min(1, (split - (1 - (x + 6) / 12)) * 12));
    const f = Math.pow(v, 1.6);
    arr[i] = x + dx * 0.5 * f;
    arr[i + 1] = y - pull * 1.2 * f - released * split * 0.7 * (1 - v);
    arr[i + 2] = Math.sin(v * 2.2) * pull * 2.2 + released * split * 0.9 * (1 - v);
    if (v < 0.05 && split > 0) arr[i + 1] += Math.sin(x * 48) * 0.026 * released;
  }
  geometry.attributes.position.needsUpdate = true;
  geometry.computeVertexNormals();
  draw();
}
function resize() {
  if (!renderer) return;
  const r = $('#canvasHost').getBoundingClientRect();
  renderer.setSize(r.width, r.height, false);
  draw();
}
function setupRenderer() {
  try {
    renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'low-power',
    });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setClearColor(0, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    $('#canvasHost').append(renderer.domElement);
    scene = new THREE.Scene();
    camera = new THREE.OrthographicCamera(-6, 6, 4.25, -4.25, 0.1, 100);
    camera.position.z = 20;
    scene.add(new THREE.AmbientLight(0xffffff, 2.6));
    const light = new THREE.DirectionalLight(0xffffff, 0.6);
    light.position.set(-5, 8, 14);
    scene.add(light);
    geometry = new THREE.PlaneGeometry(12, 8.5, 40, 30);
    base = new Float32Array(geometry.attributes.position.array);
    group = new THREE.Group();
    scene.add(group);
    frontMat = new THREE.MeshStandardMaterial({
      roughness: 1,
      metalness: 0,
      side: THREE.FrontSide,
    });
    backMat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, side: THREE.BackSide });
    group.add(new THREE.Mesh(geometry, frontMat));
    group.add(new THREE.Mesh(geometry, backMat));
    underMat = new THREE.MeshBasicMaterial();
    const under = new THREE.Mesh(new THREE.PlaneGeometry(12, 8.5), underMat);
    under.position.z = -0.08;
    scene.add(under);
    renderer.domElement.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      busy = false;
      status(
        L(
          'Graphics paused. Reopen the calendar to restore the paper.',
          'காட்சியை மீட்டெடுக்க நாள்காட்டியை மீண்டும் திறக்கவும்.',
        ),
      );
    });
    new ResizeObserver(resize).observe($('#canvasHost'));
  } catch (e) {
    console.warn('WebGL unavailable', e);
    renderer = null;
    flatCanvas = document.createElement('canvas');
    flatCanvas.width = W;
    flatCanvas.height = H;
    $('#canvasHost').append(flatCanvas);
  }
}
function sync() {
  ui();
  const k = current(),
    c = contentFor(k, lang());
  if (renderer) {
    replaceMap(frontMat, sheetCanvas(k));
    const blank = document.createElement('canvas');
    blank.width = 2;
    blank.height = 2;
    const bg = blank.getContext('2d');
    bg.fillStyle = '#e8ddc4';
    bg.fillRect(0, 0, 2, 2);
    replaceMap(backMat, blank);
    replaceMap(underMat, sheetCanvas(canTear(k, dateKey(), practice) ? addDays(k, 1) : k));
    resetMesh();
    resize();
  } else draw();
  const a = $('#accessible');
  a.replaceChildren();
  for (const txt of [
    k,
    `${copy[lang()].kural} ${c.kural.number}: ${c.kural[lang()].join(' ')}`,
    c.riddle,
    extrasFor(k, lang()).previousAnswer,
    extrasFor(k, lang()).embrace,
    extrasFor(k, lang()).avoid,
    extrasFor(k, lang()).forecast,
    `${L('Embrace / Avoid', 'வரவேற்போம் / தவிர்ப்போம்')}`,
    c.pleasure,
  ]) {
    const p = document.createElement('p');
    p.textContent = txt;
    a.append(p);
  }
  $('#canvasHost').setAttribute(
    'aria-label',
    L(
      `${k}. ${reverse ? 'Reverse of sheet.' : 'Calendar sheet.'} Drag down to tear or press Enter.`,
      `${k}. நாள்காட்டித் தாள். கிழிக்க கீழே இழுக்கவும்.`,
    ),
  );
  const behind = daysBetween(k, dateKey());
  status(
    practice
      ? L(`Practice · ${k} · real calendar is unchanged`, `பயிற்சி · ${k}`)
      : behind > 0
        ? L(
            `${behind} sheet${behind === 1 ? '' : 's'} to today · ${dateKey()}`,
            `இன்றைக்கு ${behind} தாள்கள் · ${dateKey()}`,
          )
        : behind < 0
          ? L(
              'Tomorrow’s sheet · return tomorrow, or undo the last tear.',
              'நாளைய தாள் · நாளை மீண்டும் வாருங்கள்.',
            )
          : L(
              'Pull down from a lower corner to tear today’s sheet.',
              'இன்றைய தாளைக் கிழிக்க கீழ் மூலையை இழுக்கவும்.',
            ),
  );
}
function animate(duration, frame, done) {
  const start = performance.now();
  function step(now) {
    const p = Math.min(1, (now - start) / duration);
    frame(p);
    if (p < 1) requestAnimationFrame(step);
    else done?.();
  }
  requestAnimationFrame(step);
}
function reduced() {
  return state.reduced || matchMedia('(prefers-reduced-motion: reduce)').matches;
}
function sound() {
  if (!state.sound) return;
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    audio.resume();
    const b = audio.createBuffer(1, audio.sampleRate * 0.4, audio.sampleRate);
    const a = b.getChannelData(0);
    for (let i = 0; i < a.length; i++) {
      const t = i / a.length;
      a[i] = (Math.random() * 2 - 1) * 0.12 * (1 - t) * (0.4 + Math.abs(Math.sin(t * 47)));
    }
    const s = audio.createBufferSource(),
      f = audio.createBiquadFilter();
    s.buffer = b;
    f.type = 'highpass';
    f.frequency.value = 900;
    s.connect(f);
    f.connect(audio.destination);
    s.start();
  } catch {}
}
function showDetached(k) {
  const c = contentFor(k, lang()),
    x = extrasFor(k, lang());
  $('#detached').hidden = false;
  $('#receiptDate').textContent = k;
  $('#answerHeading').textContent = copy[lang()].kural + ' ' + c.kural.number;
  $('#answer').textContent = c.kural[lang()].join(' ');
  $('#extra').textContent =
    c.riddle + ' · ' + L('Yesterday’s answer', 'நேற்றைய விடை') + ': ' + x.previousAnswer;
  $('#source').hidden = true;
  bridge('fit');
}
function tear(all = false) {
  if (busy) return;
  if (reverse) {
    status(
      L(
        'Turn back to the date before tearing.',
        'கிழிக்கும் முன் தேதிப் பக்கத்திற்குத் திரும்பவும்.',
      ),
    );
    return;
  }
  if (!canTear(current(), dateKey(), practice)) {
    status(
      L(
        'You’ve reached tomorrow. Undo the tear or try practice mode.',
        'நாளைய தாள் வந்துவிட்டது. மீட்டெடுக்கலாம் அல்லது பயிற்சி செய்யலாம்.',
      ),
    );
    resetMesh();
    return;
  }
  busy = true;
  drag = null;
  const old = current();
  sound();
  const commit = () => {
    if (practice) practiceDay = addDays(old, 1);
    else {
      state.day = all ? dateKey() : addDays(old, 1);
      state.undoDay = old;
      persist();
    }
    busy = false;
    reverse = false;
    lastTear = old;
    $('#undo').hidden = false;
    $('#stub').style.opacity = '.9';
    sync();
  };
  if (reduced() || !renderer) {
    commit();
    return;
  }
  animate(
    900,
    p => {
      const split = Math.min(1, p * 1.8),
        fall = Math.max(0, (p - 0.55) / 0.45);
      deform(0.6 + Math.sin(p * Math.PI) * 0.7, 0.2, split);
      group.position.y = -fall * 10;
      group.rotation.z = -fall * 0.2;
      group.rotation.y = fall * 0.28;
      draw();
    },
    commit,
  );
}
const host = $('#canvasHost');
host.addEventListener('pointerdown', e => {
  if (busy || reverse || e.button !== 0) return;
  drag = { x: e.clientX, y: e.clientY };
  host.setPointerCapture(e.pointerId);
});
host.addEventListener('pointermove', e => {
  if (!drag || busy) return;
  const r = host.getBoundingClientRect(),
    dy = Math.max(0, e.clientY - drag.y),
    pull = Math.min(1.3, (dy / r.height) * 3),
    dx = (e.clientX - drag.x) / r.width;
  deform(pull, dx);
  if (dy > r.height * 0.06)
    status(
      dy > Math.min(65, r.height * 0.16)
        ? L('Release to tear', 'விட்டால் கிழியும்')
        : L('Keep pulling…', 'தொடர்ந்து இழுக்கவும்…'),
    );
});
function cancel() {
  if (!drag) return;
  drag = null;
  resetMesh();
  sync();
}
host.addEventListener('pointercancel', cancel);
host.addEventListener('lostpointercapture', cancel);
host.addEventListener('pointerup', e => {
  if (!drag) return;
  const dy = e.clientY - drag.y,
    threshold = Math.min(65, host.getBoundingClientRect().height * 0.16);
  drag = null;
  if (dy > threshold) tear();
  else {
    resetMesh();
    sync();
  }
});
host.addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    tear();
  }
});
$('#tear').onclick = () => tear();
$('#undo').onclick = () => {
  if (busy || !lastTear) return;
  if (practice) practiceDay = lastTear;
  else {
    state.day = lastTear;
    delete state.undoDay;
    persist();
  }
  lastTear = null;
  $('#undo').hidden = true;
  sync();
};
$('#catchup').onclick = () => tear(true);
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
$('#handle').addEventListener('mousedown', e => {
  if (e.target.closest('button')) return;
  bridge('drag');
});
$('#level').onchange = e => {
  if (native) {
    state.level = e.target.value;
    bridge('level', state.level);
    persist();
  } else
    status(
      L(
        'Desktop positioning is available in the Mac app.',
        'இந்த அமைப்பு Mac செயலியில் கிடைக்கும்.',
      ),
    );
};
for (const id of ['language', 'board', 'sound', 'reduced'])
  $('#' + id).onchange = e => {
    if (busy) {
      ui();
      return;
    }
    state[id] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    reverse = false;
    persist();
    sync();
    bridge('fit');
  };
$('#practice').onclick = () => {
  if (busy) return;
  lastTear = null;
  $('#undo').hidden = true;
  practice = !practice;
  practiceDay = dateKey();
  if (!practice) lastTear = state.undoDay || null;
  reverse = false;
  $('#detached').hidden = true;
  sync();
};
$('#save').onclick = () => {
  const k = current();
  if (!state.saved.includes(k)) {
    state.saved.push(k);
    state.saved = state.saved.slice(-100);
    persist();
    ui();
  }
};
window.dayleaf = {
  showSettings() {
    $('#settings').hidden = false;
    bridge('fit');
  },
  refresh() {
    if (!busy) sync();
  },
  snapshot() {
    return { day: current(), practice, reverse, busy, renderer: !!renderer };
  },
  resetPosition() {
    bridge('reset');
  },
};
const grain = document.createElement('canvas');
grain.width = grain.height = 180;
const gg = grain.getContext('2d');
let seed = 131;
for (let i = 0; i < 12000; i++) {
  seed = (seed * 16807) % 2147483647;
  const x = seed % 180;
  seed = (seed * 16807) % 2147483647;
  gg.fillStyle = i % 2 ? 'rgba(62,42,16,.35)' : 'rgba(255,247,218,.7)';
  gg.fillRect(x, seed % 180, 1 + (i % 3), 1);
}
document.documentElement.style.setProperty('--board-grain', 'url(' + grain.toDataURL() + ')');
async function start() {
  await document.fonts.load('200px DatePrint');
  await document.fonts.ready;
  setupRenderer();
  sync();
  $('#level').value = state.level || 'normal';
  setInterval(() => {
    if (!busy && !drag && !reverse) sync();
  }, 60000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !busy) sync();
  });
  bridge('ready');
}
start().catch(e => {
  console.error(e);
  document.querySelector('#status').textContent = 'The calendar could not start: ' + e.message;
});
