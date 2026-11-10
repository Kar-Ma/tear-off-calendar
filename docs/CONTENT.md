# Sheet content specification

The current sheet is 1200 × 850 logical pixels; the board is separate and taller.

| Area                             | Position / content                               | Behaviour                                                             |
| -------------------------------- | ------------------------------------------------ | --------------------------------------------------------------------- |
| Date                             | Top, almost full width                           | Huge D-M-YYYY; black weekdays, vermilion weekends                     |
| Metadata band                    | Month · reversed weekday · day of year/days left | Computed Gregorian data, localized names (no year: it is in the date) |
| Main box                         | Left, beneath band                               | "Wisdom of the day": a Thirukkural verse, credited "Thirukkural N"    |
| Upper right                      | Today's riddle                                   | Short question; no same-sheet answer                                  |
| Lower right within riddle column | Yesterday's answer                               | Exact answer from contentFor(previous local day)                      |
| Bottom left                      | Embrace / Avoid                                  | Two compact, playful suggestions                                      |
| Bottom right                     | Today's prediction                               | One humorous, broadly relatable sentence                              |
| Footer                           | Something fun about the day                      | Observance, date fact or "did you know"                               |

## Content packs (`content/packs/`, `src/packs.js`)

The blocks of the sheet are fixed; the reader chooses which **pack** fills each one (owner, 4 Nov 2026). The slots are:

- **wisdom**: 1–3 lines and a credit.
- **puzzle**: a question, and an answer that appears on the next sheet.
- **forecast**: one line.
- **nudge**: Embrace and Avoid.

The bottom line still comes from `src/days.js`. Personal dates and personal lines are planned for it.

A pack is one JSON file per family and language, for example `riddles.en.json`. Its metadata:

- `id` (`<family>.<lang>`), `family`, `slot`, `lang`, `title`, `version`
- `start`: rotation starts here
- `origin`: `quoted` or `original`; a quoted pack also needs `licence`
- `schedule` (optional): date or month-day → item id

Each item has:

- a stable `id`;
- a `status`: `draft`, `approved` or `rejected`;
- the slot's fields;
- for quotations, `source: { work, ref, translation }`.

**Only approved items reach the sheet.** `content/index.js` lists the packs that ship.

**Shipping today** (approved items; a pack's cycle is that many days):

- **Riddles, whimsical forecasts, Embrace/Avoid:** 365 each, in English and Tamil, written in Claude sessions.
- **Thirukkural** (the default wisdom pack): 590 Kurals, the same verses in both languages. The Tamil is Project Madurai's text. The English is quoted verbatim from the 1886 edition: the prose rendering by Drew and Lazarus where it is clear and short, otherwise G. U. Pope's rhymed couplet. Chapter 1 (praise of God) and the Book of Love (1081–1330) are left out. So are verses that are religious, demeaning to women or about birth status, about war, spies or forts, or only meaningful to a king. `content/sources/thirukkural-selection.json` records the decision and reason for every verse.
- **The Stoics** (English only): 369 passages, 217 from Marcus Aurelius (_Meditations_, tr. George Long, 1862) and 152 from Seneca (_Letters to Lucilius_, tr. Richard M. Gummere), mixed in a fixed shuffled order.
- **Tao Te Ching** (English only): 104 passages from James Legge's translation (1891).

The source texts are in `content/sources/` (see its README). Every quotation passed the word-for-word check in `draft.mjs`. A quotation can start mid-sentence; the sheet capitalises its first letter (`src/content.js`) but the stored text stays verbatim. Packs with no Tamil items fall back to the default pack on Tamil sheets.

### Which item, which pack (`src/packs.js`)

- **Item on a date:** a `schedule` entry for that date (full date, or month-day every year) wins. Otherwise approved items rotate by the number of days since the pack's `start`. Everyone with the same pack sees the same item on the same date. Rotation is continuous across years, so 31 December and 1 January never share a sheet. (The very first scheme used day of year, which repeated them.)
- **Pack on a date:** the reader's switches are kept as a history, `state.packs = [{ slot, family, from }]`. The last switch on or before the date wins; with none, the slot's default family applies. A switch takes effect from the sheet on top, and earlier sheets keep their pack. If the chosen family has no approved items in this language, the default is used.
- **Yesterday's answer** comes from the puzzle pack that was active yesterday. On the first sheet after a switch of puzzle pack it is replaced by "New puzzles start today", so the reader never sees an answer to a riddle they didn't see.
- **Caution:** approving or reordering items shifts which item later dates get. Saved sheets are re-derived, so they can change. An archive that never changes would need content snapshots; see section 6 of docs/PLAN.md.

### The pipeline: draft, review, validate

1. **Draft** with `npm run content:draft -- <family>.<lang> --count 60`. It asks `claude-opus-5-5` (needs `ANTHROPIC_API_KEY` or an `ant auth login` profile) and adds items as `draft`.
   - **Original content** (riddles, forecasts, nudges) is written in the house tone. The prompt is in `tools/content/draft.mjs`.
   - **Quoted packs** draft only from a public-domain source text you pass with `--source`. Every excerpt must appear word for word in that text, or it's dropped. Quotes are never generated.
   - `--new --slot <slot> --title …` creates a pack and registers it in `content/index.js`.
   - `--dry-run` prints the prompt. `--from-json` feeds canned output to test the checks offline.
2. **Review** with `npm run content:review` and open http://localhost:4321.
   - Each item is shown on the real sheet, with a fit report per field: fits, shrunk, too long, or cut off, measured with the real fonts.
   - Keys: `A` approve, `R` reject, `D` back to draft, `E` edit, `J`/`K` move.
   - Every save is validated, and refused if it would break the build.
3. **Validate** with `npm test` (`tests/packs.test.mjs` and `content/validate.js`). Every approved item must:

   - have the slot's fields, within a character budget per language (wisdom: 140 characters in English, which is three lines shrunk to no less than 0.75 of the design size) (a rough proxy; the fit check below is the real measure);
   - have a unique id;
   - not be a near-duplicate of another item;
   - have a source, if it is a quotation.

   - fit its block with the real fonts: `npm run fit` (macOS) measures every approved item in headless WebKit and writes `content/fit-report.json`, and `npm test` fails if that report is stale or lists anything cut off or shrunk below 0.75 of the design size (docs/ARCHITECTURE.md, "Layout").

   Schedules must point at approved items, every file in `content/packs/` must be listed in `content/index.js`, and every slot needs its default pack in every language. Drafts that break these rules are only warnings.

### Drafting in a Claude session (the default)

The owner has a Claude Max plan, so drafting happens in a Claude Code session instead of through the API: no key and no extra cost. Steps 1 and 2 above become:

1. **Claude writes a batch** (about 60 items) to a JSON file `{ "items": [...] }` in its scratchpad, then runs `node tools/content/draft.mjs <pack> --from-json <file>`. The same checks apply as for an API run: duplicates dropped, quotes checked word for word against `--source`, validation.
2. **Claude checks fit with the real fonts.** Open the local review page (`npm run content:review`) and run `window.fitAll()` in it. Reword anything that is too long or shrinks noticeably before the owner sees it. After approving, run `npm run fit` so the fit report covers the new items.
3. **The owner reviews on the phone-friendly review page** (a private claude.ai artifact, "Tear-off Draft Review": https://claude.ai/artifact/Hqd5QeHYiNXwiRELxTPCZh). One item at a time, tap **Keep**, **Tweak** (with a note) or **Drop**. On a keyboard: K, T, D and the arrow keys. Claude sends a batch there with `node tools/content/review-batch.mjs export <pack> --batch N --out <dir>`, which writes one file per item, then makes an ArtifactData batch write into the `items` collection, at most 50 per call.
4. **Claude applies the decisions.** It reads the `decisions` collection with ArtifactData `list` and `out_dir`, then runs `node tools/content/review-batch.mjs apply <pack> --decisions <dir>/decisions`. Keep becomes approved. Drop becomes rejected; the item stays in the file so the same idea isn't drafted again. Tweak stays a draft with `reviewNote`, which Claude rewords and sends back in the next batch. Then `npm test` runs and the result is committed.

## Editorial direction for annual content

Generate or draft in advance, then edit and ship offline. Avoid runtime AI dependence. Give each piece a stable identifier, locale, editorial status, date/schedule, attribution/source where needed, and length budget.

Keep humour light and broadly relatable; avoid predictions that claim actual astrology or certainty about consequential events. Embrace/Avoid should feel like a playful nudge, not a productivity score or moral judgement. The drafting prompt in `tools/content/draft.mjs` encodes these rules. Day notes should not assume a specific diet, lifestyle, or ability.

Riddles must be checked for ambiguity and translated culturally, not word for word. Keep question/answer IDs paired so editing a pack cannot silently mismatch the next day's answer. Saved sheets will eventually need content versioning if readers expect archives to remain unchanged.

## Localization target

English plus Assamese, Bengali, Bodo, Dogri, Gujarati, Hindi, Kannada, Kashmiri, Konkani, Maithili, Malayalam, Manipuri, Marathi, Nepali, Odia, Punjabi, Sanskrit, Santali, Sindhi, Tamil, Telugu, Urdu.

Only English/Tamil work today. Tamil uses macOS font fallback and needs fluent editorial review. Other languages need bundled font coverage, script decisions, shaping, longer strings, potentially RTL grids, numeral preferences, and native-language review. Language and regional holiday/art edition should be separate settings.

## The bottom line: something fun about the day (`src/days.js`)

It replaced "Small pleasures" (owner, 2 Nov 2026). For each date, it picks in this order:

1. **A fixed-date observance**, labelled "TODAY IS". These are UN international days (for example World Poetry Day on 21 Mar and International Mother Language Day on 21 Feb), a few national days in India (Republic Day, Independence Day, Teachers' Day, Gandhi Jayanti, Children's Day), and widely known fun days (Pi Day, Star Wars Day, World Emoji Day, Talk Like a Pirate Day). Days whose date moves each year are excluded.
2. **A fact about the date itself**, labelled "TODAY": the first and last day of the year, leap day, Friday the 13th, the 100th day, day 256 (Programmers' Day) and the middle of the year.
3. **Otherwise a short "did you know" fact**, rotated by the day count so consecutive days differ.

**Editorial review needed before release:**

- Check every observance against its official source (UN days: un.org/en/observances).
- Check each fact for wording and accuracy.
- Have the Tamil names and facts reviewed by a fluent reader.

The Tamil list is shorter, so Tamil sheets fall back to a fact more often. Tests check the observance and date-fact picks and that consecutive fact days differ.
