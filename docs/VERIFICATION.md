# Verification record

## 2 November 2026: Claude's review-and-fix pass (branch `feat/physical-tear-and-review-fixes`)

### Automated

`npm test` runs 17 passing `node:test` tests.

- **tests/calendar.test.mjs (10):**
  - DST changes in the EU and the US, leap years and year ends.
  - The midnight timer's range.
  - A fresh install starts on yesterday; only past sheets tear; practice tears anything.
  - Corrupt, impossible and future states recover.
  - Missing preferences fall back to defaults.
  - Undo survives restart after a catch-up.
  - Every date for 800 days has complete content in both languages.
  - No consecutive repeats over 3 years, including 31 Dec → 1 Jan.
  - The previous answer pairs correctly across year boundaries and leap days.
- **tests/physics.test.mjs (7):**
  - The tear starts on the pulled side.
  - The grabbed point follows the pointer exactly.
  - A locked sheet never tears and settles flat.
  - A small tug doesn't tear.
  - A sheet released at least half torn finishes tearing.
  - A detached sheet falls away.
  - A frame costs under 2 ms; measured ~0.35 ms.

These checks also pass: `npm run format:check`, `npm run build` and `./build-mac.sh`. The app is ad-hoc signed with `flags=0x10002(adhoc,runtime)`.

### Browser preview (scripted pointer events, in Claude's built-in browser)

- **Fresh install:** opens on 1 Nov with "Good morning. Pull a lower corner to tear off yesterday."
- **Tear:**
  - Lifting the lower-right corner curls it towards the viewer, showing the paper's back and a shadow.
  - Pulling down and to the left tears the binding.
  - The sheet hangs from the pointer, rotated and curled, with 2 Nov showing beneath it.
  - On release it falls past the pad.
  - State is committed, Undo is offered and the overlay is hidden.
- **Today's sheet:**
  - A downward tug gives slightly and springs back, with the explanation shown.
  - Lifting a corner reveals tomorrow beneath it, and nothing tears.
- **Other controls:**
  - Undo returns to 1 Nov.
  - The Tear button runs the scripted physical pull.
  - A 13-day catch-up works in Tamil with reduced motion, committing instantly.
  - Tamil sheet rendering checked visually.

### Native Mac app (real pointer input on a Dock-visible review copy; see AGENTS.md)

- Found and fixed three bugs: a date font fallback caused by a render-cache race, a tear freezing when the window is covered, and empty overlay compositing on hover. The details are in commit `5509ab2`.
- After the fixes, a real mouse drag tore 1 Nov, committed 2 Nov, showed Undo and the correct status, and hid the overlay.
- The single-instance guard works: a second launch while another copy was running handed off and quit.
- Idle CPU and memory were measured against 0.1.0; see docs/PERFORMANCE.md.
- A saved 0.1.0 state whose day was tomorrow loaded as today.

### Not verified

- **Window dragging by the header with a real cursor.** The new synchronous drag region is implemented, but synthetic background drags can't move windows, and the test window was on a second display. Needs a manual check.
- **Feel, by hand:** trackpad versus mouse, slow and fast pulls from both corners, and throwing a detached sheet.
- **Sound** levels and character have not been checked by ear. **Haptics** haven't been felt on a Force Touch trackpad.
- **Window levels:** desktop and floating levels, Spaces, multiple monitors, and sleep/wake across midnight in the running app.
- **Accessibility:** VoiceOver and keyboard-only use of the tear.
- **Other hardware:** Retina (2×) rendering scale and Intel Macs.
- **GPU memory** being returned after the overlay is released.
- **Content:** fluent Tamil review and a full annual pack.

## 2 November 2026: Codex's first prototype (0.1.0)

Codex's record, kept for history: six model tests passed, and the npm and Swift builds succeeded. In manual native checks, a tear from 2 Nov showed 3 Nov with the correct previous answer, Undo worked, and the Tamil grid didn't clip at 680 px. Codex noted that many native and feel aspects were unverified.
