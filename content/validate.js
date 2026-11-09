// Checks a content pack against the format in src/packs.js. Used by tests/packs.test.mjs
// (which fails the build on any error) and by the drafting and review tools.
//
// Errors block shipping. Warnings are for drafts and rejected items, which never reach the
// sheet: a draft over budget is worth knowing about but shouldn't fail the build.
import { SLOTS, STATUSES, FAMILY_RE } from '../src/packs.js';
import { isDateKey } from '../src/dates.js';
import { LANGUAGES } from '../src/state.js';

const ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const MONTH_DAY_RE = /^\d\d-\d\d$/;

// Lowercase, letters and digits only: catches near-duplicates that differ in punctuation.
export const normalise = text =>
  String(text)
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ')
    .trim();

// The text an item is judged by for duplicates.
export function itemText(slot, item) {
  if (slot === 'wisdom') return (item.lines || []).join(' ');
  if (slot === 'puzzle') return item.question;
  if (slot === 'forecast') return item.text;
  if (slot === 'nudge') return `${item.embrace} / ${item.avoid}`;
  return '';
}

export function validatePack(pack, fileName) {
  const errors = [];
  const warnings = [];
  const where = pack?.id || fileName || 'pack';
  const err = m => errors.push(`${where}: ${m}`);

  if (!pack || typeof pack !== 'object') return { errors: [`${where}: not an object`], warnings };
  const spec = SLOTS[pack.slot];
  if (!spec) err(`unknown slot "${pack.slot}"`);
  if (!LANGUAGES.includes(pack.lang)) err(`unknown language "${pack.lang}"`);
  if (!FAMILY_RE.test(pack.family || '')) err(`bad family "${pack.family}"`);
  if (pack.id !== `${pack.family}.${pack.lang}`) err(`id must be "<family>.<lang>"`);
  if (fileName && fileName !== `${pack.id}.json`) err(`file must be named ${pack.id}.json`);
  if (typeof pack.title !== 'string' || !pack.title) err('missing title');
  if (!Number.isInteger(pack.version) || pack.version < 1)
    err('version must be a positive integer');
  if (pack.start !== undefined && !isDateKey(pack.start)) err(`bad start date "${pack.start}"`);
  if (!['quoted', 'original'].includes(pack.origin)) err('origin must be "quoted" or "original"');
  if (pack.origin === 'quoted' && !pack.licence) err('a quoted pack needs a licence note');
  if (!Array.isArray(pack.items))
    return { errors: [...errors, `${where}: items missing`], warnings };
  if (!spec) return { errors, warnings };

  const ids = new Set();
  const texts = new Map();
  for (const item of pack.items) {
    const at = `${where} ${item?.id ?? '(no id)'}`;
    const shipping = item?.status === 'approved';
    const problem = m => (shipping ? errors : warnings).push(`${at}: ${m}`);
    if (!ID_RE.test(item?.id || '')) errors.push(`${at}: bad id`);
    else if (ids.has(item.id)) errors.push(`${at}: duplicate id`);
    ids.add(item?.id);
    if (!STATUSES.includes(item?.status)) errors.push(`${at}: bad status "${item?.status}"`);
    if (item?.status === 'rejected') continue;

    for (const [field, type] of Object.entries(spec.fields)) {
      const v = item[field];
      if (type === 'lines') {
        const ok =
          Array.isArray(v) &&
          v.length >= 1 &&
          v.length <= 3 &&
          v.every(l => typeof l === 'string' && l.trim());
        if (!ok) problem(`${field} must be 1-3 non-empty lines`);
      } else if (typeof v !== 'string' || !v.trim()) problem(`${field} is missing`);
      const budget = spec.budget[pack.lang]?.[field];
      const length = [...(Array.isArray(v) ? v.join(' ') : String(v ?? ''))].length;
      if (budget && length > budget) problem(`${field} is ${length} characters (budget ${budget})`);
    }
    if (pack.origin === 'quoted' && !(item.source?.work && item.source?.ref))
      problem('a quotation needs source.work and source.ref');

    const key = normalise(itemText(pack.slot, item));
    if (key && texts.has(key)) problem(`same text as ${texts.get(key)}`);
    else if (key) texts.set(key, item.id);
  }

  for (const [date, id] of Object.entries(pack.schedule || {})) {
    if (!isDateKey(date) && !MONTH_DAY_RE.test(date)) err(`bad schedule date "${date}"`);
    const target = pack.items.find(i => i.id === id);
    if (!target || target.status !== 'approved') err(`schedule ${date} -> ${id} is not approved`);
  }
  return { errors, warnings };
}
