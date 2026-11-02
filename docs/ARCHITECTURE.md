# Architecture and implementation

## Stack

- Swift/AppKit borderless transparent window with WKWebView.
- Local, offline HTML/CSS/JavaScript; Three.js 0.180.0.
- esbuild 0.25.11 bundles the renderer; npm lockfile committed.
- Canvas-generated 1200 × 850 print texture mapped onto a subdivided sheet mesh.
- No backend, accounts, cloud database, or runtime API dependency.

Tauri was considered in planning. The development Mac had Swift/Xcode but no Rust toolchain, so the first build used a small native shell. The web core remains reusable, but Windows packaging is not done.

## File map

| File | Responsibility |
| --- | --- |
| src/model.js | Local-day arithmetic, state validation, sample content, Thirukkural entries, layout rectangles |
| src/app.js | Canvas typesetting, paper material, Three.js scene, gesture/animation, controls, persistence bridge |
| src/style.css | Cardboard, stack, staples, controls, responsive presentation |
| src/index.html | UI structure, settings, readable text alternative |
| native/Dayleaf.swift | Menu bar, native window levels, WKWebView, saved native state, external links, wake handling |
| build.mjs | Bundle JS and copy local assets to dist |
| build-mac.sh | Create arm64 app, Info.plist, compile Swift, ad-hoc sign |
| tests/model.test.mjs | Six focused model tests |

## Date and persistence model

Date keys use local YYYY-MM-DD calendar days. Arithmetic uses local noon for parsing and UTC day serials for differences, avoiding common daylight-saving 23/25-hour subtraction errors.

State includes version, displayed day, language, board/sound/reduced-motion preferences, window level, saved date keys, and undoDay. Web uses localStorage; native injects a UserDefaults JSON snapshot and receives save messages. Saved sheets are limited to 100 date keys, not immutable content snapshots.

Today and overdue sheets may tear; tomorrow is preserved across restart, while more distant stored dates reset to today. Catch-up jumps to today when multiple sheets are overdue. Practice has a separate in-memory date.

Internal names intentionally remain dayleaf.v1, DAYLEAF_STATE, window.dayleaf, bridge handler dayleaf, local.dayleaf.prototype, executable Dayleaf, and native/Dayleaf.swift. This avoids losing existing prototype preferences. Visible app title/name/package identity are Tear Off Your Calendar. A stable shipping bundle ID and migration strategy remain release work.

## Tear mechanics: what actually exists

- Pointer capture, downward drag, preview deformation, release threshold min(65 px, 16% sheet height).
- A 40 × 30 subdivided plane with procedural vertex displacement; progressive top release; approximately 900 ms fall/rotation.
- Next sheet is already rendered below the top sheet.
- A narrow decorative torn stub appears after a completed tear.
- Optional synthesized high-pass noise; no sound recording dependency.
- Reduced motion commits without the full animation; button/Enter/Space alternatives exist.

This is **not** a physically simulated fracture or constraint solver. The pointer does not pin the exact grabbed mesh point; release is not yet directionally tailored to the chosen corner. The calendar-sized rendering viewport can clip the departing sheet. The stub is decorative and does not accumulate over the year. Sound is one short noise burst rather than fracture-synchronized audio. These are primary review targets.

## Material rendering

Procedural canvas fibres/flecks, warm paper shading, matte mesh materials, CSS layered stack edges/contact shadows, procedural board grain, and a generated printed board image. The materials are approximations rather than captured paper scans. Evaluate them at actual desktop sizes, not just enlarged screenshots.

## Native behaviour

Accessory app (menu bar rather than Dock); hide/show/settings/quit; transparent borderless resizable window; ordinary, above-window, and desktop-level modes; saved frame; basic fit-to-content; wake refresh. External HTTP(S) links open in the browser.

Native shell is not App Sandbox enabled. Build is ad-hoc signed, not notarized. No updater or installer. Window levels/Spaces/multi-monitor interactions need testing. A WebGL failure uses flat canvas where possible; context loss asks the user to reopen.

## Technical debt

The JS is densely formatted and mixes rendering, UI, and state orchestration. Layout rectangles are partly configurable, but many coordinates/type metrics remain hardcoded. Old unused discovery/word data, copy labels, and reverse flags remain in source even though the UI no longer exposes those concepts. Refactoring is warranted; avoid mistaking dead data for approved features.

build.mjs wraps source in an async function using regular expressions around import statements. This works for the current source format but is fragile for future multiline imports. Native build is arm64 only. There is no enforced Node engine or automatic CI workflow yet.
