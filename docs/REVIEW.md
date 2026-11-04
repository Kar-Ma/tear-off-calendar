# Handoff for Claude or another independent reviewer

Please assess this prototype objectively. Do not assume the implementation or these notes prove quality. Read the current code, run it where possible, and separate confirmed defects, subjective design concerns, and future scope.

## Reading order

README → PRODUCT → CONTENT → ARCHITECTURE → VERIFICATION → source. Review original calendar photos before judging visual fidelity. Historical studies and Claude's earlier document are context, not current requirements.

## Review questions

1. Does it evoke the dense Tamil daily-sheet calendar, or still feel like a generic textured panel?
2. Is the landscape pad/taller board proportion convincing at desktop scale?
3. Does the tear feel attached to the pointer and paper binding? Inspect clipping, discontinuity at release, corner direction, cancellation, fatigue, and unnecessary friction.
4. Is the date behaviour understandable? (At the time, today tore to tomorrow. Resolved on 2 Nov 2026: you now tear yesterday in the morning to reveal today; see finding 1 below and docs/PRODUCT.md.)
5. Is the riddle → next-date answer sequence coherent across dates/locales/pack revisions?
6. Is the content hierarchy readable without losing density? Is the Kural box too empty? Are Embrace/Avoid and predictions funny rather than patronizing?
7. Are textures tactile or merely noisy? Is board illustration too visually dominant?
8. What architectural changes are justified before expansion? Review rendering/UI coupling, persisted state, schema migration, hardcoded layout, error recovery, and native bridge boundaries.
9. What is actually needed for Mac distribution, Windows reuse, and multilingual typography?
10. Which observations can be reproduced, and which require native hardware or fluent language review?

## Known concerns to investigate, not conceal

- Mesh deformation is art-directed, not physical fracture; fixed fall and clipped viewport.
- Date gate was changed after user frustration; validate ritual semantics.
- Tiny repeating content pack, only two Kurals, no festivals.
- Many hardcoded coordinates and compact single-line functions.
- Potential content truncation at minimum font size; no exhaustive layout tests.
- Saved “sheets” are date keys and excerpts, not visual/content snapshots.
- Limited accessibility and native-platform testing.
- Font/script coverage beyond Mac English/Tamil is unimplemented.
- Development bundle identity and ad-hoc signing are not release infrastructure.
- Old unused model fields and reverse-related code remain.
- Build outputs may retain stale files because dist is not cleaned before copying.
- Catch-up Undo reload semantics deserve inspection.

Please return findings ordered by impact with file/function references, reproduction steps, what was actually tested, and a small prioritized next-build proposal. No need to preserve the prior agent's decisions if the evidence contradicts them; distinguish a user requirement from an implementation assumption.

## Claude's review, 2 November 2026: findings and status

The findings are ordered by impact. The fixes are on branch `feat/physical-tear-and-review-fixes`; see CHANGELOG.md and the commit messages for detail.

| #   | Finding                                                                                                                                                  | Evidence                                                                                                                | Status                                                                                                                              |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Tearing today's sheet in the morning left **tomorrow's date** showing all day.                                                                           | Code reading of `canTear`; this was the ritual's traditional direction reversed.                                        | **Fixed:** you tear yesterday in the morning; today's sheet is locked but you can peek; a fresh install starts on yesterday.        |
| 2   | The tear wasn't attached to the paper: whole-sheet stretch, clipped by the canvas, a jump to a canned 900 ms animation, the fall cropped inside the pad. | Mid-drag screenshot showed the bottom row cut off; code showed the drag pose and the animation start pose didn't match. | **Rebuilt:** physical simulation, pointer-pinned, fracture along the binding, a full-window overlay for the fall. See docs/TEAR.md. |
| 3   | Hand-minified source made Git diffs unreviewable.                                                                                                        | `app.js` was ~20 KB on 56 lines.                                                                                        | **Fixed:** Prettier, modules, `format` scripts.                                                                                     |
| 4   | 31 Dec and 1 Jan printed identical sheets.                                                                                                               | Reproduced in Node.                                                                                                     | **Fixed:** continuous day-serial rotation with stable ids; tested over 3 years.                                                     |
| 5   | Undo was lost on reload after a catch-up.                                                                                                                | Reproduced in the browser.                                                                                              | **Fixed** and tested.                                                                                                               |
| 6   | A saved state without `board` loaded the bare stack.                                                                                                     | Reproduced with `readState`.                                                                                            | **Fixed:** missing values fall back to defaults.                                                                                    |
| 7   | A 60 s interval regenerated textures all day.                                                                                                            | Measured 0.67 CPU-seconds per 70 s at idle.                                                                             | **Fixed:** 0.00 s per 60 s. See docs/PERFORMANCE.md.                                                                                |
| 8   | `dist/` was never cleaned; the regex-based bundling wrapper was fragile.                                                                                 | The wrapper broke on the first multi-line import.                                                                       | **Fixed.**                                                                                                                          |
| 9   | Window drag used `NSApp.currentEvent` from an asynchronous message.                                                                                      | Code reading.                                                                                                           | **Reworked** as a synchronous native drag region. **Not verified with a real cursor.**                                              |
| 10  | Two app copies shared one defaults domain.                                                                                                               | An old `Dayleaf 2.app` was running alongside the new build.                                                             | **Fixed:** single-instance hand-off, verified.                                                                                      |
| 11  | Not ready for notarization.                                                                                                                              | Signing was ad hoc and without hardened runtime.                                                                        | **Partly fixed:** hardened runtime is on. Still needs a Developer ID, notarization and a stable bundle id.                          |
| 12  | The date font fell back to a serif in the Mac app.                                                                                                       | Found while testing this branch: a render-cache race.                                                                   | **Fixed.**                                                                                                                          |
| 13  | A tear froze when the window was covered or hidden.                                                                                                      | Found while testing this branch: WebKit stops animation frames in hidden windows.                                       | **Fixed.**                                                                                                                          |

**Still open:**

- Content is still a placeholder: there's no annual pack, no Tamil calendar dates (for example Aippasi 16), no festivals, and the Tamil text hasn't had a fluent review.
- Sheet layout coordinates are hardcoded.
- UI strings live in two places.
- Sound hasn't been signed off by ear; the third design is in (docs/TEAR.md). Haptics haven't been felt by hand.
- Tear mechanics: signed off by the owner after five hand-test rounds (docs/HANDOFF.md).
- Window levels, Spaces, VoiceOver and Retina rendering haven't been tested.
