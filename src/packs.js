// Content packs: what can appear in each block of the sheet (docs/PLAN.md, section 6).
//
// The blocks stay fixed; the reader chooses which pack fills each one. A pack is a JSON file
// in content/packs/ (`<family>.<lang>.json`) listed in content/index.js. Its items have
// stable ids and an editorial `status`; only `approved` items reach the sheet. Drafts come
// from tools/content/draft.mjs and are approved in tools/content/review.mjs.
//
// Which item appears on a date: everyone with the same pack sees the same item on the same
// date (shareable, and tomorrow's answer is deterministic). An explicit `schedule` entry
// for the date wins; otherwise items rotate by days since the pack's `start` date, so a
// pack continues across years and never restarts on 1 January.
//
// Which pack is active on a date: `choices` is the reader's history of switches,
// [{ slot, family, from }] (src/state.js). The last switch whose `from` is on or before the
// date wins; otherwise the slot's default family. Keeping the history means a sheet from
// before a switch still shows what it showed then, and "yesterday's answer" is never an
// answer to a riddle the reader didn't see.
import { daysBetween, isDateKey } from './dates.js';
import { PACKS } from '../content/index.js';

// What each slot's items hold. `budget` is a rough character limit per field and language,
// used by the validator (tests/packs.test.mjs); the review tool measures the real fit with
// the sheet's fonts.
export const SLOTS = {
  wisdom: {
    default: 'thirukkural',
    fields: { lines: 'lines', credit: 'string' },
    budget: { en: { lines: 140, credit: 48 }, ta: { lines: 90, credit: 40 } },
  },
  puzzle: {
    default: 'riddles',
    fields: { question: 'string', answer: 'string' },
    budget: { en: { question: 72, answer: 72 }, ta: { question: 60, answer: 60 } },
  },
  forecast: {
    default: 'whimsical',
    fields: { text: 'string' },
    budget: { en: { text: 95 }, ta: { text: 70 } },
  },
  nudge: {
    default: 'embrace-avoid',
    fields: { embrace: 'string', avoid: 'string' },
    budget: { en: { embrace: 24, avoid: 24 }, ta: { embrace: 24, avoid: 24 } },
  },
};
export const SLOT_NAMES = Object.keys(SLOTS);
export const STATUSES = ['draft', 'approved', 'rejected'];
export const FAMILY_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const byId = new Map(PACKS.map(p => [p.id, p]));
const approvedCache = new Map();

// Add a pack at runtime (tests, and the review tool previewing a pack before it is listed
// in content/index.js). Replaces a pack with the same id.
export function registerPack(pack) {
  const i = PACKS.findIndex(p => p.id === pack.id);
  if (i >= 0) PACKS.splice(i, 1, pack);
  else PACKS.push(pack);
  byId.set(pack.id, pack);
  approvedCache.delete(pack);
}

export function packFor(family, lang) {
  return byId.get(`${family}.${lang}`) || null;
}

export function approved(pack) {
  if (!approvedCache.has(pack)) {
    approvedCache.set(
      pack,
      pack.items.filter(i => i.status === 'approved'),
    );
  }
  return approvedCache.get(pack);
}

// Families a reader can choose for a slot in a language (those with approved items).
export function catalogue(slot, lang) {
  return PACKS.filter(p => p.slot === slot && p.lang === lang && approved(p).length > 0).map(p => ({
    family: p.family,
    title: p.title,
    size: approved(p).length,
  }));
}

// The family chosen for `slot` on date k.
export function familyOn(slot, k, choices = []) {
  let family = SLOTS[slot].default;
  for (const c of choices) if (c.slot === slot && c.from <= k) family = c.family;
  return family;
}

// The pack actually used for `slot` on date k: the chosen family if it exists in this
// language and has approved items, otherwise the slot's default.
export function activePack(slot, k, lang, choices = []) {
  const chosen = packFor(familyOn(slot, k, choices), lang);
  if (chosen && approved(chosen).length) return chosen;
  return packFor(SLOTS[slot].default, lang);
}

// The item a pack shows on date k.
export function itemOn(pack, k) {
  const items = approved(pack);
  const id = pack.schedule?.[k] ?? pack.schedule?.[k.slice(5)];
  const pinned = id && items.find(i => i.id === id);
  if (pinned) return pinned;
  const n = daysBetween(pack.start || '2000-01-01', k);
  return items[((n % items.length) + items.length) % items.length];
}

export function isChoice(c) {
  return (
    c &&
    SLOT_NAMES.includes(c.slot) &&
    typeof c.family === 'string' &&
    FAMILY_RE.test(c.family) &&
    isDateKey(c.from)
  );
}
