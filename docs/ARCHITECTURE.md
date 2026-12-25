# Architecture and implementation

## Stack

- Swift/AppKit menu-bar app: a borderless transparent window hosting a `WKWebView` (`native/Dayleaf.swift`).
- An offline HTML/CSS/JavaScript renderer, bundled by esbuild into one IIFE (`build.mjs`). It's an IIFE with no top-level `await` because WKWebView blocks module scripts loaded from `file://`.
- Three.js 0.180.0, used only for the WebGL tear overlay.
- No backend, accounts, network content, analytics or runtime AI.

Tauri was considered in planning. The development Mac had no Rust toolchain, so the shell is plain Swift. The web core is shell-agnostic apart from the small bridge described below.

## Module map

| File                              | Responsibility                                                                                                                                                                    |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/main.js`                     | Entry point. UI text and controls, persistence, native bridge, time handling (midnight timer, wake), and the render cache. Wires the modules together.                            |
| `src/dates.js`                    | Local calendar-day arithmetic: `dateKey`, `addDays`, `daysBetween`, `daySerial`, `ordinal`, `msUntilNextDay`.                                                                     |
| `src/state.js`                    | Persisted state shape, validation and migration (`readState`), and the tear ritual (`canTear`, `sheetsBehind`).                                                                   |
| `src/content.js`                  | What goes on a sheet: the active pack's item for each block (`contentFor(date, lang, choices)`), yesterday's answer, and sheet labels in English and Tamil.                       |
| `src/packs.js`                    | Content packs: slot definitions and budgets, which pack is active on a date (the reader's switch history), and which item a pack shows on a date.                                 |
| `content/`                        | The packs themselves (`packs/*.json`), the list that ships (`index.js`) and the validator (`validate.js`). See docs/CONTENT.md.                                                   |
| `tools/content/`                  | `draft.mjs` (draft items with Claude; quotations only from a supplied source text, checked word for word) and `review.mjs` (local review page on the real sheet renderer).        |
| `src/layout.js`                   | The sheet layout as data: every box, rule, heading and text block, with its position, width, design size and line limits (see "Layout" below).                                    |
| `src/sheet.js`                    | Draws the layout at device resolution (text measured and fitted per block, `fitReport`), paper grain, per-date tear lines, torn-fibre edges, the stub fringe, and the plain text. |
| `src/print.js`                    | The offset-print look: paper and ink colours, the speckle tile, and `printPlate`, which prints one layer of ink onto the paper. Used by `sheet.js` once per rendered sheet        |
| `tools/art/halftone.sh`           | Prints `assets/board.jpg` from the smooth master `tools/art/board-master.png` (done offline because WKWebView can't read the pixels of `file://` images)                          |
| `tools/layout/`                   | The fit check: `npm run fit` measures every text the sheet can show in headless WebKit and writes `content/fit-report.json`.                                                      |
| `src/physics.js`                  | Paper simulation: Verlet + XPBD grid, binding fracture, reach limit, fall with air drag. Pure JS; no DOM.                                                                         |
| `src/tear.js`                     | Tear controller: pointer, keyboard and scripted input → simulation → overlay, sound and haptics; lifecycle; recovery when the window is hidden.                                   |
| `src/tear-view.js`                | Full-window WebGL overlay used only while a sheet moves, with custom sheet and shadow shaders; two mesh slots (the sheet in hand and the one falling); lazy creation and release. |
| `src/audio.js`                    | Procedural tear sound (power-law crackle, rip bed, rustle, snap).                                                                                                                 |
| `src/back.js`                     | The back of the board: draws the settings from a list of sections (`backModel()` in `src/main.js`) and deals them into columns. `turn()` in `src/main.js` turns the card over.    |
| `src/index.html`, `src/style.css` | Board, stack edges, canvases (`#under`, `#top`, `#stubs`), the input layer (`#canvasHost`), the gear, the board's back (`#back`), and the readable-text alternative.              |
| `native/Dayleaf.swift`            | Menu bar (and its icon with today's date), window levels, drag region, single instance, haptics, persistence, and date-change notifications.                                      |
| `build.mjs` / `build-mac.sh`      | Clean `dist/`, bundle and copy assets, then build, sign (hardened runtime, ad hoc) and assemble the arm64 `.app` beside the repository.                                           |
| `tests/*.test.mjs`                | `node:test` suites for calendar logic, packs, the layout and physics.                                                                                                             |

`docs/TEAR.md` covers the tear in depth, and `docs/PERFORMANCE.md` the resource rules and measurements.

## Layout

The sheet's layout is data in `src/layout.js`: a list of elements in draw order (boxes, rules, a fill and text blocks), in sheet units (1200 × 850). `sheet.js` walks the list and draws it. Each text block has a name, the value it shows, an anchor and width, a design size (one per language where they differ) and, for wrapping text, a line height and a line limit. Text that doesn't fit shrinks one unit at a time; wrapping text that still doesn't fit in its lines is cut off with "…". Below `MIN_SCALE` (0.75) of its design size, text counts as not fitting.

Three checks keep the layout honest:

- **Geometry** (`tests/layout.test.mjs`): boxes stay on the sheet and don't overlap; no text block, at its design size and line limit, runs over a ruled line or another block, in any language; every pack field has a block.
- **Fit** (`npm run fit`, macOS): every text the sheet can show is measured in its block with the real fonts in headless WebKit, the engine the app uses (`tools/layout/webkit.swift`). That is each approved item of each shipped pack, the headings and labels, the date band for every day of 2026–2029 and every day note: about 11,000 texts in a few seconds. The result is `content/fit-report.json`.
- **Freshness** (`tests/layout.test.mjs`): the report carries a fingerprint of the texts, `layout.js`, `sheet.js` and the date font. `npm test` fails if the report is stale or lists anything that doesn't fit, so run `npm run fit` after changing content, labels or the layout. The fit check needs macOS and Swift; elsewhere the test still tells you the report is stale.

The review page (`tools/content/review.mjs`) uses the same layout and the same fit rule for drafts.

## Layers of the sheet area

From back to front inside `#paper`:

1. `.edges`: CSS stack edges.
2. `canvas#under`: tomorrow's sheet, which shows when the top sheet is lifted or torn.
3. `canvas#top`: the current sheet at rest. It's hidden while the WebGL overlay draws it.
4. `canvas#stubs`: the binding band and the stubs of sheets already torn.
5. `.staple`: the two staples.
6. `#canvasHost`: a transparent input layer (pointer and keyboard).

`canvas#tearLayer` is appended to `<body>`. It's fixed, full-window, `pointer-events: none` and `display: none` except during a tear. That's how a sheet can lift past and fall beyond the pad without being clipped. In the Mac app a moving sheet is drawn outside the page altogether, across the whole screen, by `FallOverlay` in `native/Dayleaf.swift` (docs/TEAR.md, "Beyond the window"); the WebGL layer then draws only its shadow on the pad.

Each sheet canvas is cut along that date's tear line. The band above the line is drawn by the stub canvas instead, so a torn sheet leaves its stub behind with no extra work.

## Data and state

State is stored as JSON under `localStorage['dayleaf.v1']` in the browser. In the Mac app it's also saved as `UserDefaults['calendarState']` and handed to the page at document start as `window.DAYLEAF_STATE`. The native shell replaces that injected copy on every save, and the page takes whichever of the two copies has the higher `rev` (save count), so a reload or WebContent crash recovery never rolls state back (Codex review, 3 Nov 2026).

```
{ version: 1, day: 'YYYY-MM-DD', language: 'en'|'ta', board, sound, reduced,
  level: 'normal'|'desktop'|'floating', saved: ['YYYY-MM-DD', …≤100], undoDay?,
  rev: number,
  packs: [{ slot, family, from: 'YYYY-MM-DD' }, …≤50] }
```

- `day` is the date on the top sheet. A fresh install starts at yesterday. A stored day later than today is clamped back to today.
- `readState` merges with defaults, validates every field and drops anything invalid. Unknown or old fields (for example 0.1.0's `lower`) are ignored.
- `undoDay` is kept whenever it is earlier than `day`, so Undo survives a restart and a multi-day catch-up.
- Practice mode keeps its own in-memory day and undo, and never writes state.
- Exactly one mode is active, `mode()` in `src/main.js`: `practice` for the session, else `daily`. (The 2027 test pad was removed in December 2026; old saves that carry `pad`, `padDay` or `padUndo` load without them.)
- `rev` increments on every save; see above.
- `packs` is the reader's history of pack switches (src/packs.js). For each block it stays ordered by `from`: a new switch replaces any later or same-day ones. Invalid entries are dropped on load.
- Kept sheets are stored as date keys and re-derived from the schedule. If the content pack changes, a kept sheet shows the new content. A real archive would need content snapshots or version ids.

The release bundle id is `io.github.kar-ma.tear-off-calendar` (December 2026). On first launch, when its defaults hold no calendar yet, the shell copies `calendarState`, `windowLevel` and the window frame from the prototype's domain (`local.dayleaf.prototype`) once (`migratePrototypeDefaults`). Internal names stay `dayleaf.v1`, `DAYLEAF_STATE`, `window.dayleaf`, the `dayleaf` bridge handler and the executable `Dayleaf`.

## Native bridge

The page calls `window.webkit.messageHandlers.dayleaf.postMessage({ action, value })`. All of these are optional, and the browser build ignores them.

| Action         | Effect                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `save`         | Store the state JSON in UserDefaults.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `ready`, `fit` | Fit the window height to the page content.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `hide`         | Order the window out (it stays reachable from the menu bar).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `level`        | `normal` / `desktop` (behind app windows, on all Spaces) / `floating`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `dragRegion`   | `{ height, exclude: [[x, y, w, h], …], areas: [[x, y, w, h], …], grips: [[x, y, w, h, corner], …], slope }` in CSS px. Mouse-downs inside it start `performDrag` synchronously from a local event monitor. `areas` drag the window too (the board's top down to the bound strip of the sheets). A mouse-down on a grip (the board's corners, `.grip` in the page) resizes the window from the same monitor (`resize(from:)`): the width follows the pointer and the height follows by `slope` (the calendar's height per px of width), around the opposite corner. |
| `turn`         | `true` when the board is turned over to its back, `false` when it is the front again. The back is never shown smaller than the default size: a narrower window gets the default width while turned and its own width back afterwards; either way the height is fitted to the page.                                                                                                                                                                                                                                                                                 |
| `haptic`       | `tick` or `snap` → `NSHapticFeedbackManager`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `reset`        | Centre the window.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `login`        | `true` / `false`: register or unregister the app as a login item (`SMAppService.mainApp`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `fall`         | A sheet in motion, for the screen-wide overlay: `{ id, png }` once when it is grabbed, `{ id, left, top, cols, rows, pos, front }` every frame, `{ id, end }` when it is done. The app answers with `window.dayleaf.fallShown(id, floor)`.                                                                                                                                                                                                                                                                                                                         |

Native → page calls: `window.dayleaf.refresh()` (on wake, screen wake, calendar day change, clock change and time-zone change), `window.dayleaf.showSettings()` (turns the board over to its back) and `window.dayleaf.setLoginItem(on)` (after `ready` and after every login-item change). The menu-bar menu also has Open at login, Check for Updates…, Check for updates automatically (both hidden in builds without an update key; docs/RELEASE.md, "Updates") and About. On the very first launch a popover points at the menu-bar icon and offers Open at login. A second launch of the app posts a distributed notification asking the running copy to show itself, then quits.

## Time

`refresh()` re-reads state against the real date and updates the status, buttons and lock. It runs on these triggers:

- a timer armed for the next local midnight, re-armed after every refresh because timers drift during sleep;
- `visibilitychange`;
- the native notifications listed above.

The sheet itself doesn't change at midnight. The ritual is that yesterday's sheet becomes tearable.

## Robustness notes (learned the hard way)

- **Fonts versus the render cache:** sheets are cached, so nothing may render before the `DatePrint` font has loaded. In WKWebView the `ResizeObserver` fired first, and a serif date was cached (`fontsReady` in `main.js`).
- **Hidden windows:** WebKit stops `requestAnimationFrame` completely when the window is hidden or fully covered. The tear controller resolves any tear in progress on `visibilitychange`.
- **Resizing is the app's, sizes are the page's:** the window is borderless and clear around the board, so AppKit's own edge resizing can't be reached; the page fills the window's width (`body.native #object` has no max-width), sets `--u` (its size relative to the 644 px design width) for the board's details, and typesets the sheets again 150 ms after the size stops changing (they are stretched by CSS meanwhile).
- **Async messages are late:** anything that must react to the same mouse event, such as starting a window drag, has to be decided natively and synchronously.
- **WebGL context loss:** the overlay releases itself, and the next tear recreates it. Its own `forceContextLoss()` is not reported as an error.

## Technical debt and limits

- Labels and UI strings live in two places (`content.js` LABELS for the sheet, `main.js` TEXT and inline `L()` calls for the UI). A proper message catalogue is needed before adding languages.
- The build is arm64 only. It's ad-hoc signed with hardened runtime, not notarized, and has no updater or installer.
- No CI yet. Run `npm run format:check && npm test && npm run build` before committing.
