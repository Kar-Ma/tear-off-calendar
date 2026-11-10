# Build plan: from prototype to a product people customise (draft, 4 November 2026)

Status: **agreed in outline (4 Nov 2026)**. The owner's answers are recorded in section 2a, and the content strategy is in section 6. Written after Codex's independent review of `5a37995` (3 Nov) and the owner's Twitter post, where people asked to make the calendar their own (stoic quotes, horoscopes, and so on).

## 1. Where we are

- The tear is done enough. Codex agrees: keep it, don't restart it.
- Codex found three real bugs, all confirmed in the code:
  - **P1, stale state on reload.** `native/Dayleaf.swift` injects UserDefaults once at launch as `window.DAYLEAF_STATE`, and `src/main.js:47` prefers it over newer `localStorage`. Any reload, including the WebContent crash recovery, rolls state back.
  - **P2, hover keeps WebGL alive.** In `src/tear.js`, `pointerenter` calls `view.ensure()`, but nothing schedules a release when the pointer leaves without tearing.
  - **P2, test pad during practice.** In `src/main.js:58`, practice wins over the pad, and `:205–206` hide both ways out.
- Other findings:
  - The headings are too small at real window sizes: 17 px on a 1200-unit sheet, at 58% alpha.
  - The Kural panel and the riddle panel are unbalanced.
  - The public release ZIP is the old build.
  - Some docs contradict each other.
- **The biggest product risk is content, not mechanics.** There are 7 English entries and 2 Kurals, so a daily user sees repeats within a week. Customisation makes this bigger, because every option is another 365 days to write.

## 2. Decisions to make first

In order: each one shapes the next.

1. **Who is v1 for?** The Tamil-nostalgia audience the product started with, or the broader "a daily desk ritual" audience the Twitter replies suggest? Recommendation: build for the broad audience, with the Tamil edition as the signature edition rather than the only one. The design (the dense landscape sheet, the board, the tear) is what people related to, and that stays the same either way.
2. **The customisation model.** Recommendation: **swap packs in fixed slots, not free-form widgets.** See section 3.
3. **Content policy.** PRODUCT.md rules out literal horoscopes and keeps the content secular. People are asking for horoscopes. Options:

   - Keep the rule.
   - Allow an opt-in, clearly playful sign-based forecast pack. The forecast slot is already whimsical, so this is a small step.
   - Also allow optional religious wisdom packs (Gita, Bible verses, Quran) as opt-in packs, never the default.

   The owner needs to make this call.

4. **The board.** Recommendation: a curated set of 3–4 boards plus the bare stack. No photo uploads in v1, because one bad upload makes the object look cheap. Reconsider later.
5. **Business model and distribution.** Free with paid packs, a one-off purchase, or free during beta? A direct notarised download (fast, Sparkle updates) or the Mac App Store (sandboxing work, review, but discovery and payments)? Recommendation: a free beta via direct download to a waitlist now, and decide pricing once we see retention.
6. **Launch scope.** Recommendation:

   - 3 wisdom packs × 365 days
   - 1 riddle pack
   - 1 forecast pack (plus a horoscope pack if approved)
   - the Embrace/Avoid pack
   - day notes
   - English, plus Tamil for the signature edition

   That is roughly 2,500 reviewed items, the real schedule driver.

## 2a. The owner's answers (4 November 2026)

- **Customisation:** yes to editions, slot packs and personal touches. The blocks stay fixed and in place, and each block offers a choice of what appears in it:
  - Wisdom
  - Puzzle
  - Forecast
  - Embrace/Avoid
  - The bottom line, which can be the fact of the day or your own content
- **Horoscope:** no real horoscope. A clearly playful, sign-flavoured forecast is acceptable as an option.
- **Interest page:** on the owner's portfolio, not a new website.
- **Money:** unsure people will buy it. Lean towards pay what you want, or "buy me a filter coffee", rather than a fixed price.
- **Still open:** who v1 is for (section 2, item 1), religious wisdom packs, and how many boards.

## 3. How to think about customisation

The sheet is the product. Everything people liked (the huge date, the dense grid, the printed-paper feel, tomorrow's answer under today's riddle, tearing yesterday) depends on it being **one printed pad**, prepared in advance. So customisation should feel like **choosing which calendar you bought**, not building a dashboard.

### Three layers

| Layer          | What the user chooses                                                                                                                                                                                                                                                                                                          | What stays fixed                             |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------- |
| **Edition**    | A coherent preset: language, board art, weekend colours and default packs. For example "Tamil Classic", "English · Stoic", "Minimal bare stack".                                                                                                                                                                               | The grid, typography system, tear and ritual |
| **Slot packs** | Per slot, one pack from a curated catalogue:<br>• **Wisdom:** Thirukkural, Stoics, Zen, Tao Te Ching, poetry…<br>• **Puzzle:** riddles, word puzzles, trivia (answer tomorrow)<br>• **Forecast:** whimsical, or a playful horoscope by sign if approved<br>• **Nudge:** Embrace/Avoid<br>• **Day note:** observances and facts | The slot's position, size and type budget    |
| **Personal**   | Your own dates (birthdays, anniversaries), which take over the day note on that date. Your weekend days. Later, perhaps one short line of your own.                                                                                                                                                                            | Nothing live: no feeds, weather or network   |

### Why not widgets

- **Layout:** arbitrary content breaks the dense grid. Every slot has a measured text budget, and the sheet only looks printed when content fits it.
- **Quality:** the content is the product. A curated, edited pack beats a blank box the user has to fill.
- **Performance and metaphor:** live widgets (weather, feeds) need the network and timers, which breaks the zero-idle invariant and the "printed in advance" metaphor. Tomorrow's answer only works because tomorrow's sheet already exists.
- **Cost:** every slot type is a renderer, layout budgets and tests. Five well-made slot types beat twenty mediocre ones.

### The escape hatch for power users

Once the pack schema exists, a **pack file format** (a JSON file of dated or rotating items with stable ids) lets people bring their own quotes. It validates against the slot's budget at import. This is cheap after Phase 1 and covers the long tail without widgets. It needs no server: share the file.

### Technical consequences

- Slots become declarative: id, role, rectangle, font budget and overflow rule. They replace the coordinates hardcoded in `src/sheet.js`. This is already on the roadmap and is now the core of the work.
- Each pack has: id, version, locale, slot role, editorial status, source, and items with stable ids.
- **Puzzle answers must be keyed by pack.** If the user switches puzzle pack, tomorrow's sheet would show an answer to a riddle they never saw. On a switch, the first new sheet says "New puzzles start today" instead of an answer.
- Settings become two things:
  - **"Your calendar"**: edition, then per-slot packs, with a live preview of tomorrow's sheet.
  - **Personal dates.**
- Saved sheets eventually need content snapshots (or pack versions), so that past sheets don't change when a pack is edited.

## 4. Phases

Each phase ends in something the owner can use daily.

### Phase 0: make the prototype trustworthy (about 1 week, needs no decisions)

**Done 4 Nov 2026** except publishing a new preview: the README now says the old ZIP is outdated. The 25-tear stress probe currently reports 3–7 non-committing pulls on both the old and new builds on this machine, so treat it as noisy until it is re-baselined (VERIFICATION.md).

1. Fix stale hydration. The native shell answers a `hydrate` request per page load, or injects with a revision number and the page takes the newest. Add a save → reload → state-preserved test.
2. Release the hover-prewarmed WebGL after a short timeout on `pointerleave`, without cancelling active tears. Add lifecycle tests for hover without a tear and hover after a tear.
3. Turn practice and the pad into one `mode` state (`daily | practice | pad`) with tested transitions.
4. Default the test pad off, behind a developer flag.
5. Make headings readable at the smallest window size (larger and darker, still quieter than content), and balance the Kural and riddle panels. Soften "once every four years" for leap day.
6. Clean up the docs (PRODUCT's "Small pleasures stays", REVIEW's old ritual, ARCHITECTURE's state example, an accurate "zero idle" wording). Mark the old release ZIP as outdated.

### Phase 1: slots and packs (about 2 weeks)

**Started 9 Nov 2026.** These are done:

- the pack format, loader, switch history, pack-switch rule and validator;
- the drafting script and the review page;
- a minimal per-block picker in Settings, which appears once a block has two packs;
- a declarative layout (`src/layout.js`) with geometry tests and a fit check of every text with the real fonts (10 Nov).

Still to do:

- the message catalogue;
- the bottom line as a pack slot, with personal dates and lines.

- A declarative layout engine with per-slot budgets and overflow tests (every item in every pack fits its slot in every language).
- A pack schema and loader. The current content is migrated into packs, so there is no visible change.
- One message catalogue for UI strings.
- Puzzle answers keyed by pack, and the pack-switch rule.

### Phase 2: a content pipeline and a 30-day dogfood (2–3 weeks, can overlap Phase 1)

- Draft packs in bulk (an LLM can draft, a person edits), with `status: draft | reviewed | approved` and a source for every factual or quoted item. The validator rejects anything over budget or without a source.
- **30 approved days** for each of: Thirukkural, one other wisdom pack (Stoics, public-domain translations), riddles, forecast and Embrace/Avoid.
- The owner uses it daily for 30 days. This tells us whether the ritual holds attention before we write 2,500 items.

### Phase 3: customisation UI (about 2 weeks)

- An edition picker, per-slot pack pickers with a preview, personal dates and a board choice (2–3 boards plus the bare stack).
- Native work: keyboard access and VoiceOver for the settings.

### Phase 4: private beta (2–4 weeks)

- A Developer ID-signed, notarised build with Sparkle updates, a stable bundle id and an app icon.
- A waitlist from the Twitter replies; invite 50–200 people.
- Opt-in feedback only. There is no tracking today, so keep it that way and ask instead: a "how is it?" link in Settings and a short survey at day 7 and day 21.
- QA: sleep/wake across midnight, Spaces, multiple monitors, window levels, Retina and Intel.

### Phase 5: launch

- Full 365-day packs for the launch set, a landing page and a decision on pricing.
- Afterwards:
  - pack import for power users
  - more boards
  - festival art
  - more languages
  - then Windows

## 5. What can start now

**Phase 0** doesn't depend on any decision in section 2. **Setting up the waitlist** should happen while the Twitter interest is fresh. The owner owns this step: a simple form linked from the post.

## 6. Content strategy

### What each slot needs, and where it comes from

The rule: **quotes are curated from real sources, never generated.** A made-up Marcus Aurelius line is worse than none, and people will check. Original, playful content (riddles, forecasts, nudges) can be drafted with an LLM, because it has no source to misrepresent. Everything is edited by a person before it ships.

| Slot / pack             | Size needed                                                             | Source                                                                                                                                                                                                                                                        | Effort                                                                                                                |
| ----------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Wisdom: Thirukkural     | 1,330 couplets exist: more than three and a half years without a repeat | Tamil text is public domain. English: G. U. Pope's 1886 translation is public domain; or our own plain adaptations, labelled as such and checked against the Tamil                                                                                            | Low: no curation, just order (in sequence 1 → 1330 is itself a nice ritual) and a check of fit                        |
| Wisdom: Stoics          | 365 short excerpts                                                      | Public-domain translations: Marcus Aurelius (George Long, 1862), Seneca's letters (Gummere, 1917–25), Epictetus (Long / Oldfather; check each)                                                                                                                | Medium: an LLM proposes excerpts from the source text with chapter and verse, a person checks each against the source |
| Wisdom: Tao Te Ching    | 81 chapters, so lines, not chapters                                     | Legge (1891) is public domain. About 365 lines and couplets exist                                                                                                                                                                                             | Medium, as above                                                                                                      |
| Wisdom: Zen             | Risky                                                                   | The best-known English collections (_Zen Flesh, Zen Bones_ and others) are still in copyright. Public-domain sources are thinner                                                                                                                              | High. Defer, or use proverbs and koans from public-domain sources only                                                |
| Puzzle: riddles         | 365                                                                     | Original or folk riddles. An LLM drafts about 1,000, and a person keeps the best 365. Check that each has one clear answer and no duplicates                                                                                                                  | Medium: the quality bar is high, and a bad riddle costs two days (today's and tomorrow's answer)                      |
| Forecast: whimsical     | 365                                                                     | Original, LLM-drafted, edited for tone (light, broadly relatable, never a real prediction)                                                                                                                                                                    | Low                                                                                                                   |
| Forecast: playful signs | 12 signs                                                                | Not 12 × 365. Each day, each sign gets a line from one shared pool of about 400 whimsical lines, offset by sign, so signs differ on the same day and nobody sees a repeat for about a year. Clearly framed as fun ("The stars, being balls of gas, suggest…") | Low to medium. Needs a sign picker in settings                                                                        |
| Embrace / Avoid         | 365 pairs                                                               | Original, LLM-drafted, edited                                                                                                                                                                                                                                 | Low                                                                                                                   |
| Bottom line             | Observances (about 150 fixed dates) + date facts + 365 facts            | Observances from official lists (un.org). Facts need a source each. **Your own content** replaces it                                                                                                                                                          | Facts are the costly part: each needs checking. Fewer, better facts beat many unchecked ones                          |

**Launch set (proposal):**

- Thirukkural, Stoics and one more wisdom pack (Tao, or whichever wins the interest-page poll)
- Riddles
- Whimsical forecast and playful signs
- Embrace/Avoid
- Bottom line: observances, date facts and the facts pool
- Personal dates and personal lines

That is about 2,000 items to review. At about 10 seconds per item in a fast review tool, it is roughly 6 hours of the owner's time, spread over weeks. That's feasible.

### The pipeline

1. **Packs are data in the repository.** One file per pack (`content/packs/stoics.en.json`). Each item has a stable id, its text, its source (work, chapter and verse, translator) where it quotes, and a `status` of `draft`, `approved` or `rejected`. The pack has an id, version, slot, locale and licence note.
2. **Drafting script.** It calls the Claude API (batch, so it's cheap) to:

   - propose excerpts from a public-domain source text kept in `content/sources/`, with their location;
   - draft original riddles, forecasts and pairs, several times more than needed.

   Drafts are written into the pack as `draft`.

3. **Review page.** A local HTML page shows each draft on a real rendered sheet slot, and you press one key to approve, reject or edit it. This is what makes 2,000 items feasible.
4. **Validator in `npm test`.** It fails the build if:
   - any approved item overflows its slot (measured with the real fonts, in each language);
   - a quote has no source;
   - an item is a near-duplicate of another;
   - a riddle has no answer;
   - an id changes.
5. **Ship** only `approved` items.

### How content reaches people

- **Everything ships inside the app.** Text is tiny: ten packs × 365 items × about 200 bytes is about 0.7 MB. There's no server, no account and no network at runtime, which keeps the zero-idle and privacy promises.
- New packs and next year's content arrive with app updates (Sparkle). Board art is the only heavy part, at 1–3 MB per board, still fine to bundle 3–4.
- Downloadable packs (signed JSON from a static URL) are worth building only if the catalogue outgrows the app.

### Which item appears on which day

- **By date, not by install day.** For a given pack, everyone sees the same item on the same date. That makes sheets shareable ("today's Stoic sheet"), keeps tomorrow's riddle answer deterministic, and is how printed calendars work.
- A pack is either **sequential** (Thirukkural 1 → 1330, continuing across years) or **rotating** by day count, or a fixed **dated** schedule (observances, festivals). Hand-placed items override rotation, which `content.js` already supports.
- A pack shorter than a year repeats, and the catalogue shows its length ("81-day cycle") so nobody is surprised.
- **Switching packs** starts the new pack on today's date in its own sequence. The puzzle slot shows "New puzzles start today" instead of an answer the first day.

### Personal content (the bottom line)

- **Personal dates:** a birthday or anniversary with a short line. It takes over the bottom line on that date, every year.
- **Your own lines:** paste a list, one line per day, and it rotates. The length is checked as you type. This is the simplest form of "bring your own pack". The JSON pack format for sharing comes later.
- It is all stored locally with the rest of the state.

## 7. Money and the interest page

- **Pay what you want fits.** The app is a small, delightful object, not a tool people budget for, and you don't yet know who will pay.
- **Recommendation:** a free download with an optional **"Buy me a filter coffee"** (one coffee, about ₹100–250 or US$3–5, as a pay-what-you-want with a $0 minimum). Gumroad or Lemon Squeezy do pay-what-you-want and handle the download, receipts, tax and an email list in one place. Buy Me a Coffee / Ko-fi only do the tip.
- Expect a small share of people to pay. That's fine for validation. Revisit only if packs or editions turn into something people clearly want more of.
- **Signing:** distribution needs an Apple Developer ID (US$99 a year) for notarisation. Without it, macOS warns people off the download.
- **Interest page (on the portfolio):**
  - A short looping video of a tear (the strongest asset)
  - One line of pitch
  - An email field
  - **A two-question poll:** "Which wisdom would you want on your sheet?" (Thirukkural, Stoics, Tao, Zen, other) and "Mac or Windows?". This turns the waitlist into the content priority list.
  - A form service (Tally, Buttondown, ConvertKit) stores sign-ups; no backend.
