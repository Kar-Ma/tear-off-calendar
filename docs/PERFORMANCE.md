# Performance and energy

People are expected to leave the calendar open all day, so **idle cost must be zero**: no timers firing every few seconds, no animation loops, no GPU work, no audio hardware held awake. Work happens only when the date changes or when someone touches the sheet.

Precisely, at rest there is: no polling and no animation frame; **one** timer for the next midnight; and, for a short while after an interaction, a one-shot timer that releases the WebGL context (20 s after a tear or a hover, 5 s after the pointer leaves without tearing). Hovering prewarms WebGL so a grab starts without a hitch; until 4 Nov 2026 a hover without a tear kept the context alive indefinitely (Codex review, 3 Nov), and `tests/tear-controller.test.mjs` now checks that it is released.

## Rules the code follows

| Area                | Rule                                                                                                                                                                                                                                                                                                                                 | Where                                    |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------- |
| Rendering at rest   | Plain 2D canvases, drawn once per date, language and quantised scale, and cached. No WebGL.                                                                                                                                                                                                                                          | `src/main.js` `render()`, `src/sheet.js` |
| WebGL               | Created on hover over the sheet, draws only while something moves, destroyed (with `forceContextLoss`) 20 s after the last tear. Stays `display:none` until a tear starts.                                                                                                                                                           | `src/tear-view.js`                       |
| Animation loop      | `requestAnimationFrame` runs only while a sheet is held, settling or falling, and stops as soon as it settles.                                                                                                                                                                                                                       | `src/tear.js`                            |
| Date checks         | One `setTimeout` armed for the next local midnight, re-armed from the real clock on every check; plus `visibilitychange` and native wake, day-change, clock-change and time-zone notifications. No polling.                                                                                                                          | `src/main.js`, `native/Dayleaf.swift`    |
| Screen-wide overlay | The overlay window and its SceneKit view exist only while a sheet is in motion, redraw only when the page sends a frame, and have no timers. Closed when the last sheet ends and when the page is hidden or reloaded.                                                                                                                | `native/Dayleaf.swift` `FallOverlay`     |
| Turning the board   | One Web Animation per turn (two short fades with Reduced Motion), and at most 0.4 s of frames beforehand while the window makes room. At rest neither face is transformed. The back's DOM exists only while it shows: it is built when the board turns over and emptied when it turns back, so a tear does no extra work. No timers. |
| Audio               | AudioContext created on first use with sound on; loops only while paper moves; context suspended 2 s after the last sound.                                                                                                                                                                                                           | `src/audio.js`                           |
| Paper texture       | One 256 px grain tile generated once and reused as a pattern (0.1.0 drew 42,000 rects and 1,500 strokes per sheet).                                                                                                                                                                                                                  | `src/sheet.js`                           |
| Redraw on resize    | Sheet scale is quantised to 0.25 steps, so small resizes don't redraw. While a corner grip is dragged the sheets are stretched by CSS; they are typeset again once, by a one-shot 150 ms timer after the last size change. Nothing is left running.                                                                                  |

## Measurements

Apple Silicon Mac, macOS 27, external 1920 × 1050 display, window visible, no interaction. CPU is the summed CPU time of the app and its WebKit GPU, WebContent and Networking processes over the interval; memory is summed RSS (which double-counts shared frameworks, so compare it only against other rows of this table).

| Build                                          | CPU time while idle                                        | Summed RSS         |
| ---------------------------------------------- | ---------------------------------------------------------- | ------------------ |
| 0.1.0 (`3275ad0`)                              | 0.67 s per 70 s (0.96 % of a core)                         | ~368 MB            |
| This branch                                    | 0.00 s per 60 s                                            | ~210 MB            |
| Blank page in the same shell, for reference    | ~0                                                         | ~170 MB            |
| 0.9.0 with Sparkle running (10 Dec 2026)       | 0.00 s per 60 s (0.01 s without)                           | not measured       |
| 0.9.0-rc.1, notarized (10 Dec 2026)            | 0.00 s per 70 s at steady state                            | ~238 MB            |
| Offset-print look, dev build (22 Dec 2026)     | 0.00 s per 60 s                                            | ~234 MB            |
| Screen-wide overlay, review copy (23 Dec 2026) | no more than the review copy's own probe timer (see below) | app process +23 MB |

The screen-wide overlay was measured in the review copy, whose probe timer (a script evaluated every 1.5 s) costs CPU by itself: untouched, the app and its WebKit processes used 0.12 s over 60 s; starting 40 s after three tears through the overlay, 0.09 s over 60 s, with 0.00 s in the GPU process both times. So the overlay leaves nothing running. After three tears the app process held 113 MB with the overlay and 90 MB with it switched off (SceneKit stays loaded). Not measured: the shipped app without a probe timer after a tear by hand.

Sparkle (release builds only) adds one standing timer for its once-a-day update check; measured with the updater started against an unreachable feed, the app and its WebKit processes used no measurable CPU at rest.

For 0.9.0-rc.1 the first 70 s window after launch read 0.08 s (start-up settling, including Sparkle's first check); the next 70 s read 0.00 s in the app and all three WebKit processes. After a hover and three tears (review copy, same source), audio was suspended within 3 s, WebGL released within 25 s (20 s by design; 7 s after a hover alone), and the WebKit processes then used 0.00 s over 60 s.

0.1.0's idle cost came from a 60-second `setInterval` that regenerated two 1200 × 850 textures and re-rendered WebGL, and from a WebGL context kept alive permanently.

While a sheet moves, the physics costs ~0.5 ms per 60 Hz frame (16 substeps with curvature constraints since the first hand test; ~0.35 ms before) (`tests/physics.test.mjs` prints it). WebGL draws one 432-cell mesh twice (sheet and shadow).

## How to measure

1. Build: `./build-mac.sh`, then quit any running copy and `open "../Tear Off Calendar.app"`.
2. Wait about 8 seconds for start-up to finish.
3. Find the app's processes: the app PID plus the `com.apple.WebKit.*` processes with the same start time (`ps -A -o pid=,lstart=,comm=`).
4. Read `ps -o time= -p <pids>` twice, 60 seconds apart, **without touching or hovering over the window**. Hovering creates the WebGL renderer (by design), and other interaction obviously costs CPU.
5. For energy over hours, use Activity Monitor's Energy tab or `sudo powermetrics --samplers tasks`.

Measurement pitfall found while writing this: a WebKit window that is fully covered or hidden reports `visibilityState: "hidden"` and stops `requestAnimationFrame` completely. That is good for energy, but it means animation tests must run with the window visible.

## Not yet measured

- GPU memory while the WebGL overlay exists, and confirmation that it is returned after release (expected: one context and an ~4 MB sheet texture).
- Long-running stability (days), memory growth across many tears, and behaviour across sleep/wake cycles.
- Intel Macs and Retina-scale (2×) sheet canvases; the 2D canvases are larger there (~2.4 MB each at 1.25 scale).
