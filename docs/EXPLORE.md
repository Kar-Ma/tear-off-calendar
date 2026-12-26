# Two explorations for a later session

Noted by the owner on 10 December 2026, after the public-beta work, to pick up in a new session. Nothing here is built yet. Each section says what the owner wants, how the app works today, the options with their trade-offs, a suggested first step, and what to watch for.

## 1. Settings on the back of the board

**Built on 24 December 2026.** What was decided is in docs/PRODUCT.md; the notes below are the exploration as it was written. The way in became a gear that shows on hover; Hide stayed in the header until 26 December 2026, when it moved to the menu-bar menu.

**What the owner wants:** settings shouldn't open below the calendar. The whole board flips over, and the settings are on its back. The Settings button shouldn't float on top of the window all the time; the way in should belong to the board itself.

**Today:** `#settings` is a section under the calendar in `src/index.html`. The Settings and Hide buttons sit in the `#handle` header, which is also the native drag region (`reportDragRegion()` in `src/main.js`). Opening settings calls `bridge('fit')`, and `fitContent()` in `native/Dayleaf.swift` grows the borderless window to the page's height (capped to the screen). The menu-bar menu's "Settings" item calls `window.dayleaf.showSettings()`.

**How a flip could work:**

- `#object` becomes a card with two faces: the front (artwork and pad, as now) and a back. The board turns with `rotateY(180deg)` in perspective, with `backface-visibility: hidden` on both faces. With Reduced Motion on, it crossfades.
- **The back** is the cardboard's reverse: plain, unprinted board with the grain, and settings printed on it like the back of a real calendar (the publisher's block, a ruled "this calendar belongs to" panel). Language, sound, board, desktop position, Open at login, practice, kept sheets and credits all live there. A "turn back" control sits at the same place as the way in.
- **The way in, without a floating button** (pick one or two):
  - the standard Mac shortcut ⌘, and the existing menu-bar "Settings" item (both already reach `showSettings()`)
  - a small turned-up corner of the board (bottom right, on the cardboard, not on the pad), which lifts a little on hover and turns the board when clicked
  - a small mark that appears on hover at the board's edge, in the style of Back to today (paper label, gold rim)
- **Hide** could move to the menu-bar menu and Escape, leaving the window with no chrome at all. The header still has to exist as an invisible drag region (window dragging has to stay synchronous and native; see AGENTS.md).

**Watch for:**

- **Size:** the back has to fit the front's size, or the window has to resize after the flip, not during it. Today's settings are taller than the board (pack pickers, kept sheets), so the back needs a compact two-column layout, or kept sheets on their own small panel.
- No tearing while turned over: `tear.reset()` and a guard in the controller. WebGL release and the zero-idle rules are unaffected (the flip is a CSS transition).
- **Accessibility:** move focus into the back when it turns, mark the hidden face `aria-hidden`/`inert`, Escape turns back, and the button labels say which side you're on.
- **The website demo** has no settings; keep the flip native and browser-preview only.

**A first step:** a static mock of the back (design only), shown to the owner. Then the flip with the existing settings moved over, then the way in.

## 2. A torn sheet that falls across the screen

> **Built on 23 December 2026**, differently from the options below. The owner tried a spike of option B (a bitmap carried by Core Animation) and found it flat: "it doesn't have the paper feel of the tear". What shipped keeps the paper simulation in the page and moves only the drawing to an overlay window, from the moment the sheet is grabbed. See docs/TEAR.md, "Beyond the window". The options are kept here for the reasoning. Not built: landing on the Dock (the owner wants the sheet to flow cleanly off the screen), and the website demo.

**What the owner wants:** a torn sheet shouldn't vanish at the edge of the calendar's rectangle. It should fall across the screen and land at the side or bottom of it.

**Today:** the window is borderless, transparent, shadowless and sized to the calendar (`CalendarWindow` in `native/Dayleaf.swift`, `fitContent()`). The tear is drawn by WebGL in `#tearLayer`, which covers the web view (`src/tear-view.js`). After release, the falling sheet is simulated until it leaves the window (`tear.js`, "falls until it leaves the window"). So the window's edge is where the paper disappears. The website demo is an iframe and is clipped the same way.

**Options:**

| Option                                                                                                                                                                                                                                                                                                                                                                         | For                                                                                                                                                                                               | Against                                                                                                                                                                                                                                          |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **A. Grow the window during the fall.** On release, enlarge the transparent window to the screen's visible frame, keep the board where it was on screen (offset the page), let the existing WebGL fall run to the screen's bottom, then shrink back.                                                                                                                           | Reuses the real physics and renderer; one window.                                                                                                                                                 | Resizing a WKWebView mid-animation can hitch and re-lay out the page. The enlarged, mostly transparent window may catch clicks meant for apps behind it (alpha hit-testing has to be checked). The autosaved frame must not record the big size. |
| **B. A separate overlay window for the fall.** A borderless, clear, `ignoresMouseEvents` window over the screen, created only while a sheet falls. When the sheet crosses the calendar window's edge, hand it over: its position, velocity, spin, and a bitmap of the curled sheet. Core Animation (or a small Metal/SceneKit layer) carries it down with gravity and flutter. | No resizing of the calendar; clicks pass through; the overlay is destroyed afterwards, so idle cost stays zero; the sheet can land at the screen's bottom (above the Dock) or slide off its side. | Two renderers to keep looking alike: the flutter after the hand-off is approximate, not the cloth simulation. The hand-off needs care so there is no visible jump.                                                                               |
| **C. A second WKWebView in the overlay** running the same tear-view for the fall.                                                                                                                                                                                                                                                                                              | Pixel-identical paper.                                                                                                                                                                            | Heavy: a second web process and WebGL context per tear. Start-up latency at the moment of release. Hard to justify against the zero-idle rule.                                                                                                   |

**Suggested direction:** B. Start with a plain hand-off: a snapshot of the sheet as it leaves, then a 2D fall with gentle sway and rotation to the bottom of the screen the calendar is on. If it feels right, add landing (the sheet slides to rest against the Dock edge and fades after a few seconds, or a small pile builds up and clears on the next interaction).

**Watch for:**

- **Zero idle:** the overlay and its layers exist only during a fall and are torn down after it, with no timers left. Measure as in docs/PERFORMANCE.md.
- **Window levels:** with "Behind app windows" (desktop level), the fall should stay behind apps too: use the calendar's level for the overlay. With "Keep above", above. Spaces and full-screen apps: `canJoinAllSpaces` as the main window has.
- **Several displays:** fall within the calendar's screen and stop at its edge; don't cross to another display.
- **Reduced Motion:** keep today's behaviour (no overlay).
- **Grabbing a falling sheet** works today inside the window. In an overlay that ignores clicks it won't, so hand off only once the sheet has left the calendar window.
- **The website:** the iframe could post the hand-off to the page (`postMessage`, as `tearOffHeight` does), and the page animates an image of the sheet down the viewport. That's optional, and a nice touch for the demo.

**A first step:** a native spike in the review copy. Fake a hand-off from a probe (a fixed snapshot, position and velocity) and judge the overlay's fall on screen, before wiring it to the real tear.
