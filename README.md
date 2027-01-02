# Tear Off Calendar

A tactile, secular desktop tear-off calendar inspired by Tamil daily-sheet wall calendars. Each morning you tear yesterday's sheet to reveal today: a riddle (answered on tomorrow's sheet), a whimsical forecast, a line of public-domain wisdom, Embrace/Avoid, and something fun about the day. Former working names: Dayleaf and, in an external concept, Kizhi.

**Try it and download it at https://karthikmahadevan.com/tear-off-calendar/** (Mac, macOS 13 or later).

**Make it your own.** Point a coding agent (Claude Code, Codex, Cursor or another) at this repository and tell it what you want on your calendar: your own lines, your family's dates, another language, different artwork. [docs/MAKE-IT-YOURS.md](docs/MAKE-IT-YOURS.md) tells it, and you, exactly what to change and how to build your Mac app; the website has a prompt to paste.

**Make it with us.** The sheet is built from blocks, and each block takes its text from a pack: a JSON file anyone can write. New packs, languages, boards and fixes are welcome, and so are forks that take it somewhere this project won't. Start with [CONTRIBUTING.md](CONTRIBUTING.md). Code is MIT ([LICENSE](LICENSE)); original writing is CC BY 4.0 and quotations are public domain ([content/LICENSE.md](content/LICENSE.md)).

**Status: the free public beta, 0.9.2, is out** ([download](https://github.com/Kar-Ma/tear-off-calendar/releases/latest), 0.9.0 on 28 December 2026, 0.9.1 and 0.9.2 on 2 January 2027, the day it was announced). Built on 2 November 2026 and reworked over five rounds of the owner's hand testing; see docs/HANDOFF.md and CHANGELOG.md. The tear is signed off, every block has a year of content in English and Tamil, and the app is a universal (Apple Silicon and Intel) build for macOS 13 or later. What's left for the launch is in [docs/LAUNCH.md](docs/LAUNCH.md) and [docs/RELEASE.md](docs/RELEASE.md): a by-hand QA pass and the launch itself. There's no Windows build yet.

## Start here

- **[Handoff](docs/HANDOFF.md): read this first.** It covers where things stand, the owner's decisions, every hand-test round (feedback → cause → change), and what's next.
- [Make it yours](docs/MAKE-IT-YOURS.md): the guide for coding agents (and people) changing the calendar for one person.
- [AGENTS.md](AGENTS.md): working conventions, invariants and gotchas for whoever picks this up next (Codex, Claude or a person).
- [Changelog](CHANGELOG.md): what changed, and why.
- [Product and design decisions](docs/PRODUCT.md): what the owner wants, including corrections.
- [The tear](docs/TEAR.md): behaviour contract, simulation, look, sound, research and the tuning table.
- [Performance and energy](docs/PERFORMANCE.md): the zero-idle rules and measurements.
- [Architecture](docs/ARCHITECTURE.md): module map, layers, state, native bridge.
- [Content specification](docs/CONTENT.md): sheet grid, scheduling and editorial requirements.
- [Verification](docs/VERIFICATION.md): what was tested and what was not.
- [Review findings and status](docs/REVIEW.md).
- [Release](docs/RELEASE.md): the launch plan, the website, signing and the QA checklist.
- [Development history](docs/HISTORY.md), [Sources](docs/SOURCES.md), [Roadmap](docs/ROADMAP.md).

## Run and build

Requires Node.js/npm. The Mac build also needs Swift/Xcode command-line tools and codesign.

    npm ci
    npm run format:check
    npm test
    npm run build
    python3 -m http.server 8765 --directory dist

Open http://localhost:8765 for the shared web renderer. Native window placement is available only in the Mac app.

    ./build-mac.sh
    open "../Tear Off Calendar.app"

The website (GitHub Pages: the landing page plus a working calendar under `try/`):

    npm run site
    python3 -m http.server 8766 --directory _site

To check the real app automatically (a review copy plus probe scripts, including the 25-tear stress test):

    tools/review/build-review.sh tools/review/stress.js

The build produces a universal .app beside the repository, ad-hoc signed unless `SIGN_IDENTITY` names a Developer ID. `tools/release/release.sh` signs, notarizes and zips a release (docs/RELEASE.md). GitHub Releases has a `v0.1.0-preview` archive, but it predates the reworked tear and the morning ritual, so it is **not** the current app.

## Use

- **Tearing:** each morning, tear off yesterday's sheet to reveal today. Grab a lower corner and pull down and away; the paper tears from the side you pull. You can also focus the sheet and press Enter or Space.
- **Tearing ahead:** today's sheet and the ones after it tear too. Sheets past today are a look-ahead that isn't saved: **Back to today** fades in low in the artwork, a paper label with a gold rule, and puts them back. Tomorrow morning yesterday's sheet is still waiting.
- **After days away**, tear the missed sheets one by one, or press **Back to today**.
- **Undo** with ⌘Z restores the previous sheet, even after a restart.
- **Yesterday's riddle answer** appears on today's sheet.

Settings are printed on the back of the board. Move the pointer over the calendar and click the small gear (a gold-rimmed label on the artwork, in the row where Back to today appears; at the top right of the sheets when the board is off), press ⌘, or choose Settings in the menu-bar menu: the board turns over. **Turn over** or Escape turns it to the front again.

- board or bare stack;
- English or Tamil;
- paper sound (a procedural rip that plays only while paper is breaking; off by default);
- Open at login (Mac app);
- reduced motion;
- send to back (on the desktop, behind app windows; the default) and bring to front, on the calendar and in the menu-bar menu.

A Force Touch trackpad gives haptic ticks while you tear. The back of the board also links to the designer's website and to this project's, where it says how to make the calendar your own.

## Repository scope

Current source lives at the root in src/, native/, assets/, and tests/. Historical mockups live in docs/history/ and are not the current implementation. Supplied reference photos and Claude research are kept in the private development repository (`Kar-Ma/tear-off-calendar-dev`), because the photos are third-party images.

The repository intentionally excludes installed dependencies, generated dist files, duplicate .app bundles, temporary scripts, downloaded full-page research caches, local settings, credentials, and unrelated files. The lockfile and build scripts reproduce the source build; a downloadable app is provided separately.

Third-party font and Three.js licences are preserved in `assets/`. Reference photographs are not cleared for redistribution and are not in this repository.
