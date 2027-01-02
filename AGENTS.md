# Working on Tear Off Calendar (for Codex, Claude and people)

**Were you asked to make this calendar someone's own** (their lines, their dates, their language, their artwork)? Read [docs/MAKE-IT-YOURS.md](docs/MAKE-IT-YOURS.md) and follow it: it is written for you, and it is all you need for that. The rest of this page is for work on the calendar itself.

## Map

| Where                  | What                                                                                                                                                                                                                                    |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `content/packs/`       | Everything printed on a sheet, as JSON packs. `content/index.js` lists them.                                                                                                                                                            |
| `src/`                 | The page: `main.js` (state, settings, the bridge), `back.js` (the back of the board), `days.js` (the bottom line and special dates), `style.css`, `sheet.js` (drawing a sheet), the tear in `tear.js`, `tear-view.js` and `physics.js`. |
| `native/Dayleaf.swift` | The Mac shell: window, menu-bar item, updates.                                                                                                                                                                                          |
| `assets/`              | Board artwork, the date font, the icon.                                                                                                                                                                                                 |
| `tests/`               | `node:test`: calendar logic, physics, packs, layout.                                                                                                                                                                                    |
| `tools/`               | Content drafting and review, the fit check, the review copy, the release and the website.                                                                                                                                               |
| `site/`                | The website (GitHub Pages).                                                                                                                                                                                                             |
| `docs/`                | Decisions and records. Start with HANDOFF.md.                                                                                                                                                                                           |

Read [docs/HANDOFF.md](docs/HANDOFF.md) first (and [docs/EXPLORE.md](docs/EXPLORE.md) for the owner's next design explorations) (state, decisions, every hand-test round and what's next), then [README.md](README.md), [docs/PRODUCT.md](docs/PRODUCT.md) (decisions the owner made), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/TEAR.md](docs/TEAR.md) and [docs/PERFORMANCE.md](docs/PERFORMANCE.md). [CHANGELOG.md](CHANGELOG.md) summarises what changed and why.

## Before every commit

```
npm run format        # Prettier: printWidth 100, single quotes
npm test              # node:test — calendar logic + physics
npm run build         # bundles to dist/
npm run fit           # after changing content, labels or the layout (macOS): fit report
./build-mac.sh        # when native/ or anything shipped in the app changed
```

Keep the code readable. The prototype was once hand-minified onto a few very long lines, which made Git diffs useless. Don't reintroduce that.

## Commit messages

The owner hands work between agents, so commit messages carry the context. Use a conventional prefix (`feat:`, `fix:`, `perf:`, `docs:`, `chore:`), then a body that says:

- **Why:** what was wrong or missing, with evidence (what you observed, measured or reproduced).
- **What:** what changed, file by file where useful.
- **How verified:** tests, builds, browser or native checks, and what was **not** verified.

Update the relevant doc in the same commit when behaviour changes (PRODUCT, TEAR, PERFORMANCE, ARCHITECTURE, CONTENT, VERIFICATION) and add a line to CHANGELOG.md.

## Invariants (don't break these without the owner's say-so)

- **Ritual:** you tear yesterday's sheet in the morning. Every sheet tears (owner, 10 Dec 2026), but sheets past today are a session-only look-ahead that is never saved, and Back to today puts them back. A fresh install starts on yesterday's sheet. See `src/state.js` and `ahead` in `src/main.js`.
- **Zero idle cost:** no polling timers, no animation loop at rest, WebGL released shortly after the last interaction (including a hover), and audio suspended when silent. The only standing timers are the one for midnight and, in release builds, Sparkle's once-a-day update check (owner's OK, 10 Dec 2026; measured: no idle cost). Measure before and after any change that could affect this (docs/PERFORMANCE.md).
- **Dense landscape sheet:** the owner chose this layout. Don't turn it into a minimal quote card or a portrait page.
- **Secular content**, one language per sheet, and stable content ids. Riddle answers appear on the next date's sheet.

## Gotchas

- **WKWebView loads from `file://`:** use no module scripts and no top-level `await` (the bundle is an IIFE). Nothing that's cached may render before fonts are ready.
- **Hidden windows** stop `requestAnimationFrame` entirely in WebKit, and in background browser tabs too. Animation checks need a visible window.
- **Synchronous reactions:** anything that has to react to the same native mouse event (window drag) must be handled natively. Script messages arrive too late.
- **Separate UserDefaults:** the browser preview's `localStorage` and the Mac app's UserDefaults are separate states.
- **Frame timestamps:** a `requestAnimationFrame` timestamp can be earlier than a `performance.now()` you took just before. Never divide by an unclamped frame delta (it produced NaN and stopped all tearing).
- **Background browser panes** throttle animation to ~2 fps, which makes tear timing meaningless there. Judge feel in Node (scripted pulls) or in the Mac review copy.

## Checking the native app automatically

The app is menu-bar-only (`LSUIElement`, `.accessory`), so screen-automation tools can't see it. `tools/review/build-review.sh <probe.js>` does all of the following; `tools/review/stress.js` is the 25-tear stress probe. By hand, build a throwaway **review copy** in a scratch folder (never commit it):

1. Copy `../Tear Off Calendar.app`.
2. With PlistBuddy, set `CFBundleIdentifier` to `local.dayleaf.review` (this gives it a separate defaults domain and avoids the single-instance hand-off) and delete `LSUIElement`.
3. Compile `native/Dayleaf.swift` into it, with `setActivationPolicy(.accessory)` replaced by `.regular`.
4. Optionally add a timer that evaluates a JS probe file and prints the result to stdout, for example `JSON.stringify(window.dayleaf.snapshot())`.
5. Run `defaults write local.dayleaf.review windowLevel floating` so the window isn't covered (a covered window stops animating).
6. Ad-hoc sign the copy and run its binary directly to read stdout.

Synthetic background drags can't move windows (`performDrag` follows the real cursor), so check window dragging by hand. Background automation drags reach the window but **not** the web page, so to drive tears in real WebKit, dispatch `PointerEvent`s from the probe script. Set `window.DAYLEAF_DEBUG = {}` in the probe to read the live simulation (`DAYLEAF_DEBUG.sim`). A stress probe that does 25 mixed tears (both corners, slow and fast, partial then re-grab, holds, grabs during falls) and counts the ones that didn't commit is the best stability check we have; see docs/VERIFICATION.md.

## Where things stand

See docs/HANDOFF.md ("What is next"), docs/REVIEW.md (findings and their status) and docs/ROADMAP.md. After any change to the tear, run `npm test` and the stress probe.
