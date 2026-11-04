# Build plan: from prototype to a product people customise (draft, 4 November 2026)

Status: **proposal, waiting on the owner's decisions** (section 2). Written after Codex's independent review of `5a37995` (3 Nov) and the owner's Twitter post, where people asked to make the calendar their own (stoic quotes, horoscopes, and so on).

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
