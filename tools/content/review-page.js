// The review page (tools/content/review.mjs serves it): every item of a pack, previewed on
// the real sheet renderer with a fit report, approved or rejected with one key.
import { renderSheet, fitReport } from '../../src/sheet.js';
import { contentFor } from '../../src/content.js';
import { SLOTS } from '../../src/packs.js';
import { dateKey } from '../../src/dates.js';

const $ = s => document.querySelector(s);

// Which fitReport block each item field is measured in (src/sheet.js).
const FIT_BLOCK = {
  lines: 'wisdom',
  credit: 'credit',
  question: 'question',
  answer: 'answer',
  text: 'forecast',
  embrace: 'embrace',
  avoid: 'avoid',
};

let pack = null;
let index = 0;
let editing = false;
let saveTimer = 0;

const visible = () =>
  pack.items
    .map((item, i) => ({ item, i }))
    .filter(({ item }) => $('#filter').value === 'all' || item.status === $('#filter').value);

const textOf = item =>
  pack.slot === 'wisdom'
    ? item.lines?.join(' ')
    : pack.slot === 'puzzle'
      ? `${item.question} → ${item.answer}`
      : pack.slot === 'nudge'
        ? `${item.embrace} / ${item.avoid}`
        : item.text;

// The sheet for today with this item in its block. A puzzle's answer is shown in the
// "yesterday's answer" box so both halves are measured.
function preview(item) {
  const k = dateKey();
  const c = { ...contentFor(k, pack.lang) };
  if (pack.slot === 'wisdom') c.wisdom = { lines: item.lines || [''], credit: item.credit || '' };
  if (pack.slot === 'puzzle') {
    c.riddle = item.question || '';
    c.previousAnswer = item.answer || '';
  }
  if (pack.slot === 'forecast') c.forecast = item.text || '';
  if (pack.slot === 'nudge') {
    c.embrace = item.embrace || '';
    c.avoid = item.avoid || '';
  }
  const sheet = renderSheet(k, pack.lang, 1, { content: c });
  const g = $('#sheet').getContext('2d');
  g.clearRect(0, 0, 1200, 850);
  g.drawImage(sheet, 0, 0);
  return fitOf();
}

function fitOf() {
  return Object.keys(SLOTS[pack.slot].fields)
    .map(field => ({ field, r: fitReport[FIT_BLOCK[field]] }))
    .filter(f => f.r);
}

function fitHtml(fits) {
  return fits
    .map(({ field, r }) => {
      if (r.truncated) return `<span class="bad">${field}: cut off ✕</span>`;
      // Below three quarters of the design size it no longer reads like the rest of the sheet.
      if (r.size < r.base * 0.75)
        return `<span class="bad">${field}: too long, shrunk ${r.base}→${r.size} ✕</span>`;
      if (r.shrunk) return `<span class="warn">${field}: shrunk ${r.base}→${r.size}</span>`;
      return `<span class="ok">${field}: fits ✓</span>`;
    })
    .join('');
}

function renderList() {
  const rows = visible();
  const counts = { draft: 0, approved: 0, rejected: 0 };
  for (const i of pack.items) counts[i.status]++;
  $('#counts').textContent =
    `${counts.approved} approved (a ${counts.approved}-day cycle) · ${counts.draft} drafts · ${counts.rejected} rejected`;
  $('#list').replaceChildren(
    ...rows.map(({ item, i }) => {
      const row = document.createElement('div');
      row.className = `row ${item.status}` + (i === index ? ' current' : '');
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', i === index);
      row.onclick = () => select(i);
      const text = document.createElement('div');
      text.className = 'text';
      text.textContent = textOf(item);
      const meta = document.createElement('div');
      meta.className = 'meta';
      meta.innerHTML = `<span class="status-${item.status}">${item.status}</span><span>${item.id}</span>`;
      row.append(text, meta);
      return row;
    }),
  );
  $('#list .current')?.scrollIntoView({ block: 'nearest' });
}

function renderDetail() {
  const item = pack.items[index];
  if (!item) {
    $('#fit').textContent = 'Nothing to show with this filter.';
    $('#edit').replaceChildren();
    return;
  }
  $('#fit').innerHTML = fitHtml(preview(item));
  $('#source').textContent = item.source
    ? `Source: ${item.source.work} ${item.source.ref}${item.source.translation ? ' · ' + item.source.translation : ''}`
    : '';
  const form = $('#edit');
  form.replaceChildren(
    ...Object.entries(SLOTS[pack.slot].fields).map(([field, type]) => {
      const label = document.createElement('label');
      label.textContent = field + (type === 'lines' ? ' (one line per row)' : '');
      const input = document.createElement(type === 'lines' ? 'textarea' : 'input');
      input.name = field;
      input.value = type === 'lines' ? (item[field] || []).join('\n') : item[field] || '';
      if (type === 'lines') input.rows = 3;
      input.oninput = () => {
        item[field] =
          type === 'lines' ? input.value.split('\n').filter(l => l.trim()) : input.value;
        $('#fit').innerHTML = fitHtml(preview(item));
        scheduleSave();
      };
      input.onfocus = () => (editing = true);
      input.onblur = () => (editing = false);
      label.append(input);
      return label;
    }),
  );
}

function select(i) {
  index = i;
  renderList();
  renderDetail();
}

function move(step) {
  const rows = visible();
  if (!rows.length) return;
  const at = rows.findIndex(r => r.i === index);
  const next = rows[Math.max(0, Math.min(rows.length - 1, (at < 0 ? 0 : at) + step))];
  select(next.i);
}

function setStatus(status) {
  const item = pack.items[index];
  if (!item) return;
  // Keep the cursor moving through what's still to review.
  const rows = visible();
  const at = rows.findIndex(r => r.i === index);
  item.status = status;
  save();
  const after = visible();
  const next = after.find(r => r.i > index) || after[Math.min(at, after.length - 1)];
  select(next ? next.i : index);
}

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(save, 400);
}

async function save() {
  clearTimeout(saveTimer);
  const res = await fetch(`/api/pack?id=${pack.id}`, {
    method: 'PUT',
    body: JSON.stringify(pack),
  });
  const body = await res.json();
  const msg = $('#message');
  if (res.ok) {
    msg.className = '';
    msg.textContent = `Saved ${new Date().toLocaleTimeString()}`;
  } else {
    msg.className = 'bad';
    msg.textContent = 'Not saved: ' + (body.errors || []).join('; ');
  }
  renderList();
}

async function load(id) {
  pack = await (await fetch(`/api/pack?id=${id}`)).json();
  index = visible()[0]?.i ?? 0;
  renderList();
  renderDetail();
}

// Measure every item of the open pack at once with the real fonts, for a pre-check before
// review: `await window.fitAll()` in the console lists the ones that don't fit cleanly.
window.fitAll = () =>
  pack.items.map(item => {
    const fits = preview(item);
    const bad = fits.filter(({ r }) => r.truncated || r.size < r.base * 0.75);
    const shrunk = fits.filter(({ r }) => r.shrunk);
    return {
      id: item.id,
      status: item.status,
      fit: bad.length ? 'too-long' : shrunk.length ? 'shrunk' : 'fits',
      detail: fits.map(
        ({ field, r }) => `${field} ${r.base}→${r.size}${r.truncated ? ' cut' : ''}`,
      ),
    };
  });

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    document.activeElement?.blur();
    return;
  }
  if (editing || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === 'j' || e.key === 'ArrowDown') move(1);
  else if (k === 'k' || e.key === 'ArrowUp') move(-1);
  else if (k === 'a') setStatus('approved');
  else if (k === 'r') setStatus('rejected');
  else if (k === 'd') setStatus('draft');
  else if (k === 'e') $('#edit textarea, #edit input')?.focus();
  else return;
  e.preventDefault();
});

(async () => {
  await document.fonts.load('200px DatePrint');
  const { packs, initial } = await (await fetch('/api/packs')).json();
  const sel = $('#pack');
  for (const p of packs) {
    const c = p.counts;
    sel.add(new Option(`${p.title} · ${p.lang} · ${c.draft} drafts, ${c.approved} approved`, p.id));
  }
  const firstWithDrafts = packs.find(p => p.counts.draft)?.id;
  sel.value = initial || firstWithDrafts || packs[0].id;
  sel.onchange = () => load(sel.value);
  $('#filter').onchange = () => {
    index = visible()[0]?.i ?? 0;
    renderList();
    renderDetail();
  };
  if (!firstWithDrafts && !initial) $('#filter').value = 'all';
  await load(sel.value);
})();
