# Contributing to Tear Off Calendar

Tear Off Calendar is meant to be designed together. The sheet is built from blocks (wisdom, a puzzle, a forecast, Embrace/Avoid, and something about the day), and each block takes its text from a **pack**: a plain JSON file anyone can write. So the easiest way to help is to bring something worth reading every morning.

You're welcome to:

- **Add or improve a pack:** a new wisdom source, a riddle pack in your language, a better forecast.
- **Translate:** an edition in your language, or a fluent read of the Tamil (it still needs one).
- **Fix and build:** bugs, accessibility, a Windows shell, new boards.
- **Fork it and make your own.** Everything is MIT (code) and CC BY 4.0 (original content), so you can take it in a direction this project won't. See "What goes in the main calendar" below.

New here? Open an issue with your idea first, especially for a new pack, so we can agree on its shape before you write 365 of anything.

## What goes in the main calendar

The calendar that ships from this repository has a point of view. Pull requests that fit it are very welcome:

- **Secular by default.** No devotional content, and no prayer or ritual timings. Wisdom from religious traditions may be offered as an opt-in pack later, never as the default.
- **No real astrology or fortune-telling.** The forecast is whimsical and never a real prediction. The owner doesn't want astrology in the main app. If you do, a fork is the right home for it, and you have every freedom there.
- **Quotations are real, sourced and public domain.** Never generated, paraphrased or "in the style of". Each quote names its work, place in the text and translator, and appears word for word in a public-domain source added to `content/sources/`.
- **Original writing is kind and broadly relatable.** Don't assume a diet, a job, a family, an ability or a budget. Humour should be light and should never be at someone's expense.
- **One language per sheet**, never a mix.
- **A dense printed sheet**, not a minimal quote card. Everything has to fit its block at the real type size (the fit check measures this).

## Running it

You need Node.js 20 or later. The Mac app also needs Xcode's command-line tools.

```
npm ci
npm test                 # calendar logic, physics, packs and layout checks
npm run build            # the renderer, in dist/
python3 -m http.server 8765 --directory dist     # open http://localhost:8765
./build-mac.sh           # the Mac app, beside the repository (macOS; downloads Sparkle once)
npm run site             # the website, in _site/
```

## Adding to a pack, or adding a pack

Packs live in `content/packs/`, one file per family and language (`riddles.en.json`). The format is in [docs/CONTENT.md](docs/CONTENT.md), "Content packs". In short:

```json
{
  "id": "riddles.en",
  "family": "riddles",
  "slot": "puzzle",
  "lang": "en",
  "title": "Riddles",
  "version": 1,
  "start": "2000-01-01",
  "origin": "original",
  "items": [{ "id": "en-riddle-1", "status": "approved", "question": "…", "answer": "…" }]
}
```

- Give every item a **stable id** and never reuse or renumber one. Ids are how sheets stay the same from year to year.
- New items go in as `"status": "draft"`. A maintainer approves them after review. Only approved items reach the sheet.
- A new pack also goes in `content/index.js`.
- `npm run content:review` opens a local page that shows each item on the real sheet and says whether it fits.
- `npm test` checks fields, length budgets, duplicates and sources. `npm run fit` (macOS only) measures every item with the real fonts. If you can't run it, say so in the pull request and a maintainer will.
- A pack needs about a year of items (365) before it becomes a choice in Settings. A shorter one repeats, which is fine for a start.

## Pull requests

- Keep the code readable and run `npm run format` (Prettier).
- Run `npm test` and `npm run build`.
- Write the commit message so the next person understands it: a conventional prefix (`feat:`, `fix:`, `content:`, `docs:`), then **Why** (what was wrong or missing), **What** (what changed) and **How verified** (and what wasn't).
- If behaviour changes, update the doc that describes it and add a line to [CHANGELOG.md](CHANGELOG.md).
- Touching the tear? Read [docs/TEAR.md](docs/TEAR.md) and the invariants in [AGENTS.md](AGENTS.md) first. In particular, the calendar must cost nothing while it sits still.

[docs/HANDOFF.md](docs/HANDOFF.md) is the best overview of how things stand and why. Be kind in issues and reviews ([CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)).
