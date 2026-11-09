// Drafts content-pack items with Claude, as `draft`, for a person to review
// (tools/content/review.mjs). Nothing drafted here reaches the sheet until it is approved.
//
// Two modes (docs/PLAN.md, section 6, "quotes are curated, never generated"):
//
//   Original content (riddles, forecasts, Embrace/Avoid): Claude writes new items in the
//   house tone.
//     node tools/content/draft.mjs riddles.en --count 60
//
//   Quotations (wisdom packs): Claude only *selects* passages from a public-domain source
//   text you supply. Every excerpt is checked to appear word for word in that text; any that
//   don't are thrown away, so a misremembered or invented quote can't get in.
//     node tools/content/draft.mjs stoics.en --count 40 \
//       --source content/sources/meditations-long-1862.txt \
//       --credit "Marcus Aurelius, Meditations {ref}" --work "Meditations" \
//       --translation "George Long (1862)"
//
// A pack that doesn't exist yet is created with --new (and added to content/index.js):
//     node tools/content/draft.mjs stoics.en --new --slot wisdom --origin quoted \
//       --title "The Stoics" --licence "Public-domain translations" ...
//
// Needs Anthropic credentials (ANTHROPIC_API_KEY, or an `ant auth login` profile). Each run
// is one request to claude-opus-5-5; drafting 60 riddles costs a few US cents.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';
import { SLOTS } from '../../src/packs.js';
import { validatePack, normalise, itemText } from '../../content/validate.js';

const MODEL = 'claude-opus-5-5';
const PACKS_DIR = 'content/packs';

const { values: opt, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    count: { type: 'string', default: '40' },
    source: { type: 'string' },
    brief: { type: 'string', default: '' },
    credit: { type: 'string' },
    work: { type: 'string' },
    translation: { type: 'string' },
    new: { type: 'boolean', default: false },
    slot: { type: 'string' },
    origin: { type: 'string' },
    title: { type: 'string' },
    licence: { type: 'string' },
    start: { type: 'string' },
    'dry-run': { type: 'boolean', default: false },
    // Skip the API and read { items: [...] } from a file (offline testing of the checks).
    'from-json': { type: 'string' },
  },
});

const packId = positionals[0];
if (!/^[a-z0-9-]+\.[a-z]{2}$/.test(packId || '')) {
  console.error('usage: node tools/content/draft.mjs <family>.<lang> [--count N] [--source file]');
  process.exit(1);
}
const file = path.join(PACKS_DIR, `${packId}.json`);
const [family, lang] = packId.split('.');
const count = Math.max(1, Math.min(200, Number(opt.count) || 40));

// --- The pack ------------------------------------------------------------------------------

let pack;
if (fs.existsSync(file)) {
  pack = JSON.parse(fs.readFileSync(file, 'utf8'));
} else if (opt.new) {
  if (!SLOTS[opt.slot]) throw new Error(`--slot must be one of ${Object.keys(SLOTS)}`);
  pack = {
    id: packId,
    family,
    slot: opt.slot,
    lang,
    title: opt.title || family,
    version: 1,
    start: opt.start || '2000-01-01',
    origin: opt.origin || (opt.slot === 'wisdom' ? 'quoted' : 'original'),
    ...(opt.licence ? { licence: opt.licence } : {}),
    items: [],
  };
} else {
  console.error(`${file} doesn't exist. Pass --new --slot <slot> to create it.`);
  process.exit(1);
}
const spec = SLOTS[pack.slot];
const quoted = pack.origin === 'quoted';
if (quoted && !opt.source) {
  console.error('A quoted pack drafts only from a source text: pass --source <file>.');
  process.exit(1);
}

// --- What to ask for -------------------------------------------------------------------------

const LANGUAGE = { en: 'English', ta: 'Tamil' }[lang] || lang;
const budget = spec.budget[lang] || spec.budget.en;
const existing = pack.items.filter(i => i.status !== 'rejected').map(i => itemText(pack.slot, i));

// House tone, from docs/CONTENT.md and docs/PRODUCT.md.
const TONE = `This is for a daily tear-off desk calendar: a dense, printed landscape sheet. The reader
tears off yesterday's sheet each morning. Keep everything secular, light and broadly relatable:
no religion, politics, astrology presented as real, health or money advice, or assumptions about
diet, lifestyle, family, gender, ability or nationality. Warm, wry and clean. Write in ${LANGUAGE}
only, natural and idiomatic (not translated-sounding).`;

const SLOT_BRIEF = {
  puzzle: `Write riddles. Each has exactly one clear answer that a thoughtful adult gets in under
a minute, and a satisfying "oh!" moment. The answer appears on the NEXT day's sheet, so it
starts with the answer itself and adds one short sentence of explanation (e.g. "A towel. It
takes up water while drying something else."). Avoid the most famous riddles unless you give
them a fresh twist. Question at most ${budget.question} characters; answer at most
${budget.answer}.`,
  forecast: `Write playful one-line "predictions" for the day. Funny, kind and broadly
relatable; never a real prediction about health, money, relationships or events. Things like
"A missing object will reappear somewhere you already looked. Twice." At most ${budget.text}
characters each.`,
  nudge: `Write Embrace / Avoid pairs: two short phrases, a playful nudge for the day (e.g.
Embrace "Small beginnings", Avoid "Overthinking"). Not a productivity score or a moral
judgement. Each phrase at most ${budget.embrace} characters, ideally 1-3 words.`,
  wisdom: `Select short passages for "Wisdom of the day".`,
};

const schemas = {
  puzzle: z.object({ question: z.string(), answer: z.string() }),
  forecast: z.object({ text: z.string() }),
  nudge: z.object({ embrace: z.string(), avoid: z.string() }),
  wisdom: z.object({
    quote: z.string().describe('The passage, copied exactly, character for character'),
    ref: z.string().describe('Where it is in the source, e.g. "4.3" or "Letter 2"'),
  }),
};
const Output = z.object({ items: z.array(schemas[pack.slot]) });

let sourceText = '';
let prompt;
if (quoted) {
  sourceText = fs.readFileSync(opt.source, 'utf8');
  prompt = `${TONE}

Below is the full text of a public-domain source. Choose ${count} passages that each stand
on their own as a thought for the day: memorable, practical, not dependent on context, and
not about gods or religious practice. Each must be at most ${budget.lines} characters.

COPY EACH PASSAGE EXACTLY as it appears in the text: the same words in the same order, with
no paraphrase, no modernising, no joining of separate sentences from different places. You may
start and end at sentence boundaries inside a longer paragraph. Give its location (book and
section, letter number, or chapter) in "ref".

Avoid passages that say the same thing as these already in the pack:
${existing.map(t => `- ${t}`).join('\n') || '(none yet)'}

${opt.brief}

<source>
${sourceText}
</source>`;
} else {
  prompt = `${TONE}

${SLOT_BRIEF[pack.slot]}

Write ${count} new items. Make them varied in subject and shape. Don't repeat or closely
echo any of these, which are already in the pack:
${existing.map(t => `- ${t}`).join('\n') || '(none yet)'}

${opt.brief}`;
}

if (opt['dry-run']) {
  console.log(prompt.length > 4000 ? prompt.slice(0, 4000) + '\n…' : prompt);
  process.exit(0);
}

// --- Ask Claude ------------------------------------------------------------------------------

const drafted = opt['from-json']
  ? JSON.parse(fs.readFileSync(opt['from-json'], 'utf8')).items
  : await askClaude();

async function askClaude() {
  const client = new Anthropic();
  let response;
  try {
    response = await client.beta.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      thinking: { type: 'adaptive' },
      output_config: { effort: 'high', format: betaZodOutputFormat(Output) },
      // If a safety classifier declines, the API retries on a fallback model in the same call.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      messages: [{ role: 'user', content: prompt }],
    });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError)
      console.error(
        'No valid Anthropic credentials: set ANTHROPIC_API_KEY or run `ant auth login`.',
      );
    else if (error instanceof Anthropic.RateLimitError)
      console.error('Rate limited; try again shortly.');
    else if (error instanceof Anthropic.APIError)
      console.error(`API error ${error.status}: ${error.message}`);
    else throw error;
    process.exit(1);
  }
  if (response.stop_reason === 'refusal') {
    console.error(
      `The request was declined (${response.stop_details?.category ?? 'no category'}).`,
    );
    process.exit(1);
  }
  if (response.stop_reason === 'max_tokens') console.warn('Output hit max_tokens; ask for fewer.');
  return response.parsed_output?.items ?? [];
}

// --- Check and add the drafts ----------------------------------------------------------------

const squash = s => normalise(s).replace(/\s+/g, ' ');
const haystack = quoted ? squash(sourceText) : '';
const seen = new Set(pack.items.map(i => squash(itemText(pack.slot, i))));
const numbers = pack.items.map(i => Number(i.id.match(/-(\d+)$/)?.[1])).filter(Number.isFinite);
let next = Math.max(0, ...numbers) + 1;
const added = [];
const dropped = [];

for (const d of drafted) {
  let item;
  if (quoted) {
    // The guard against invented quotations: the excerpt must be in the source.
    if (!haystack.includes(squash(d.quote))) {
      dropped.push(`not found in source: ${d.quote}`);
      continue;
    }
    const ref = d.ref.trim();
    item = {
      lines: [d.quote.replace(/\s+/g, ' ').trim()],
      credit: (opt.credit || `${opt.work || pack.title} {ref}`).replace('{ref}', ref),
      source: {
        work: opt.work || pack.title,
        ref,
        ...(opt.translation ? { translation: opt.translation } : {}),
      },
    };
  } else item = Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.trim()]));

  const key = squash(itemText(pack.slot, item));
  if (seen.has(key)) {
    dropped.push(`duplicate: ${itemText(pack.slot, item)}`);
    continue;
  }
  seen.add(key);
  const full = { id: `${family}-${next++}`, status: 'draft', ...item };
  added.push(full);
}
pack.items.push(...added);

const { errors, warnings } = validatePack(pack, `${packId}.json`);
if (errors.length) {
  console.error('The pack would be invalid; nothing written:\n' + errors.join('\n'));
  process.exit(1);
}
fs.writeFileSync(file, JSON.stringify(pack, null, 2) + '\n');
registerInIndex(pack);

console.log(`${added.length} drafts added to ${file} (${drafted.length} returned).`);
for (const d of dropped) console.log(`  dropped, ${d}`);
const over = warnings.filter(w => /budget/.test(w));
if (over.length) console.log(`  ${over.length} drafts are over budget; trim them in review.`);
console.log('Review them with: node tools/content/review.mjs ' + packId);

// Add a newly created pack to content/index.js so it ships.
function registerInIndex(p) {
  const indexFile = 'content/index.js';
  let src = fs.readFileSync(indexFile, 'utf8');
  if (src.includes(`./packs/${p.id}.json`)) return;
  const name = p.id.replace(/[.-](\w)/g, (_, c) => c.toUpperCase());
  src = src.replace(
    /\nexport const PACKS = \[/,
    `import ${name} from './packs/${p.id}.json' with { type: 'json' };\n\nexport const PACKS = [`,
  );
  src = src.replace(/\n\];\s*$/, `\n  ${name},\n];\n`);
  fs.writeFileSync(indexFile, src);
}
