// The back of the board: the settings, printed on the cardboard like the back of a real
// calendar (owner, 24 Dec 2026; docs/PRODUCT.md).
//
// The back is drawn from a list of sections, so a new setting or pack is one more entry in
// the list (`backModel()` in src/main.js), not a new layout. A section is one of:
//
//   choice    pick one of `options`. Up to LIST_LIMIT options print as a list to tick; more
//             than that become one line that opens a menu.
//   switches  independent boxes to tick.
//   kept      the kept sheets, as torn stubs, with a button to keep the one on top.
//   action    one button with a note.
//
// Sections are dealt into columns, shortest column first, and stretch so the rules always
// close the form's box. They start in two columns under the full masthead; when they don't
// fit, the masthead folds down to one line and the form takes three.
const LIST_LIMIT = 4;
const KEPT_SHOWN = 4;

function el(tag, props = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e[k] = v;
    else if (k in e && k !== 'list') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...children.filter(c => c != null && c !== false));
  return e;
}

const SVG = 'http://www.w3.org/2000/svg';
function icon(paths) {
  const s = document.createElementNS(SVG, 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  for (const d of paths) {
    const p = document.createElementNS(SVG, 'path');
    p.setAttribute('d', d);
    s.append(p);
  }
  return s;
}
export const turnIcon = () => icon(['M4 13a8 8 0 1 0 3-6.2', 'M3 4v5h5']);

// Which column each section goes in: the shortest so far, the first of equals.
export function deal(heights, columns) {
  const used = Array(columns).fill(0);
  return heights.map(h => {
    const to = used.indexOf(Math.min(...used));
    used[to] += h;
    return to;
  });
}

// A box to tick. The real input is kept (keyboard, screen readers) and only hidden from
// view; the printed box beside it shows its state and its focus ring.
function tick(type, { id, name, label, note, checked, onChange }) {
  const input = el('input', { type, id, name, checked: !!checked });
  input.onchange = () => onChange(input.checked);
  return el(
    'label',
    { class: 'opt' + (type === 'radio' ? ' round' : '') },
    input,
    el('i', { 'aria-hidden': 'true' }),
    el('span', {}, label),
    note && el('small', {}, note),
  );
}

function menu({ id, labelledby, options, value, onChange }) {
  const select = el('select', { id, 'aria-labelledby': labelledby });
  for (const o of options) select.add(new Option(o.label, o.value));
  select.value = value;
  select.onchange = () => onChange(select.value);
  return el('div', { class: 'pick' }, select);
}

function cell(s) {
  const heading = el('h3', { id: 'back-' + s.id }, s.title);
  const c = el('div', { class: 'cell', 'aria-labelledby': heading.id }, heading);
  if (s.kind === 'choice' && s.options.length > LIST_LIMIT) {
    c.append(menu({ ...s, id: 'set-' + s.id, labelledby: heading.id }));
  } else if (s.kind === 'choice') {
    c.setAttribute('role', 'radiogroup');
    for (const o of s.options) {
      const row = tick('radio', {
        id: `set-${s.id}-${o.value}`,
        name: 'set-' + s.id,
        label: o.label,
        note: o.note,
        checked: o.value === s.value,
        onChange: on => on && s.onChange(o.value),
      });
      // A source goes in brackets after its option, outside the label: a link inside a
      // label would tick the box as well.
      c.append(
        o.link
          ? el(
              'div',
              { class: 'sourced' },
              row,
              el('a', { href: o.link.href, target: '_blank', rel: 'noreferrer' }, o.link.text),
            )
          : row,
      );
    }
  } else if (s.kind === 'switches') {
    c.setAttribute('role', 'group');
    for (const o of s.options) c.append(tick('checkbox', { ...o, id: 'set-' + o.id }));
  } else if (s.kind === 'kept') {
    c.setAttribute('role', 'group');
    heading.append(
      el(
        'button',
        { class: 'plain', id: 'set-keep', disabled: s.keep.done, onclick: s.keep.onClick },
        s.keep.label,
      ),
    );
    const row = el('div', { class: 'row' });
    for (const k of s.sheets.slice(0, KEPT_SHOWN))
      row.append(
        el('button', { class: 'stub', id: 'set-kept-' + k, onclick: () => s.onOpen(k) }, k),
      );
    const rest = s.sheets.slice(KEPT_SHOWN);
    if (rest.length)
      row.append(
        menu({
          id: 'set-kept-more',
          labelledby: heading.id,
          options: [
            { value: '', label: s.more(rest.length) },
            ...rest.map(k => ({ value: k, label: k })),
          ],
          value: '',
          onChange: k => k && s.onOpen(k),
        }),
      );
    if (!s.sheets.length) row.append(el('span', { class: 'note' }, s.empty));
    c.append(row);
  } else if (s.kind === 'action') {
    c.append(
      el(
        'div',
        { class: 'row' },
        el('button', { class: 'stamp', id: 'set-' + s.id, onclick: s.onClick }, s.label),
        s.note && el('span', { class: 'note' }, s.note),
      ),
    );
  }
  return c;
}

// Deal the sections into columns: two if everything fits at its natural height, else
// three under the folded masthead. (Past that the form scrolls; a fourth column would
// make the type too small to read.)
function fill(host, cells, sections) {
  for (const columns of [2, 3]) {
    host.classList.toggle('compact', columns === 3);
    const cols = Array.from({ length: columns }, () => el('div', { class: 'col' }));
    cells.replaceChildren(...cols);
    const made = sections.map(cell);
    // Measure each section at this column width, then place it.
    made.forEach(c => {
      c.style.flex = 'none';
      cols[0].append(c);
    });
    const heights = made.map(c => c.offsetHeight);
    const used = cols.map(() => 0);
    deal(heights, columns).forEach((to, i) => {
      used[to] += heights[i];
      made[i].style.flex = '';
      cols[to].append(made[i]);
    });
    if (Math.max(...used) <= cells.clientHeight) return;
  }
}

// Draw the back into `host` from `model` (see backModel() in src/main.js). Safe to call
// again after any change: the control that had the keyboard focus keeps it.
export function renderBack(host, model) {
  const focused = host.contains(document.activeElement) ? document.activeElement.id : '';
  const cells = el('div', { class: 'cells' });
  host.replaceChildren(
    el('div', { class: 'hole' }),
    el(
      'div', // not a <header>: the page's own header is styled by tag
      { class: 'mast' },
      el('img', { class: 'flower', src: 'flower.png', alt: '' }),
      el('div', { class: 'rule' }),
      el(
        'div',
        {},
        el('h2', { class: 'title' }, model.title),
        el('ol', { class: 'how' }, ...model.how.map(line => el('li', {}, line))),
      ),
    ),
    el(
      'section',
      { class: 'form', 'aria-label': model.heading },
      el('div', { class: 'band' }, el('span', {}, model.heading), el('small', {}, model.hint)),
      cells,
      model.note && el('p', { class: 'foot' }, model.note),
    ),
    el(
      'footer',
      { class: 'imprint' },
      el('span', {}, model.imprint),
      el('button', { class: 'pto', id: 'turnBack', onclick: model.onTurn }, model.turn, turnIcon()),
    ),
  );
  fill(host, cells, model.sections);
  if (focused) document.getElementById(focused)?.focus({ preventScroll: true });
}
