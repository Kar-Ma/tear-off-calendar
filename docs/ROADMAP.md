# Remaining work

The current build plan, including customisation, is [PLAN.md](PLAN.md) (draft, 4 Nov 2026).

## Next iteration

The owner has signed off the tear mechanics after five hand-test rounds (docs/HANDOFF.md). What's left is tinkering:

- **Sound by ear:** tune the rip texture. If it isn't convincing, use real paper-tear recordings (the owner offered to help; ask before downloading CC0 clips), played through the existing damage-driven scheduler.
- **Feel details** from the owner's sessions, using the tuning table in docs/TEAR.md. Re-run `npm test` and `tools/review/stress.js` after each change.
- **Haptics** checked by hand on a Force Touch trackpad.
- **Before release:** docs/RELEASE.md.
- **Window dragging** checked with a real cursor (synchronous drag region), plus the desktop and floating levels, Spaces, multiple monitors, and sleep/wake across midnight.
- **One message catalogue** for UI and sheet strings, before adding any language.
- **Accessibility:** VoiceOver reading order, keyboard-only tearing, and a reduced-motion pass.
- **Partial tears and creases:** persist partial tears; optionally add crease memory after hard folds.

## Explorations the owner wants to pick up

- **Settings on the back of the board:** built on 24 December 2026 (docs/PRODUCT.md). Open: a variation of the flower (needs new artwork), and pages for the form if it ever outgrows three columns.
- **A torn sheet falls across the whole screen** instead of vanishing at the window's edge. See [EXPLORE.md](EXPLORE.md).

## Content foundation

- Versioned editorial schema and validated layout budgets.
- A reviewed annual pack; deterministic question/next-day-answer pairing.
- More verified Thirukkural entries and language-appropriate adaptations.
- Region-specific holiday/festival data and original artwork.
- Fluent Tamil review; staged rollout of other languages/fonts/scripts.
- Separate regional edition from language.

## Distribution

- Stable application/bundle identity with migration, app icon and About panel.
- Apple signing/notarization and a tested installer/update path.
- Decide App Sandbox and distribution route.
- Intel/universal support decision and broader Mac hardware QA.
- Windows shell selection/build/testing without assuming native parity.

## Later possibilities

Shared web landing calendar, browser new-tab extension, mobile companion/widget, alternate culture/board packs, visual saved-sheet archive, sharing/export.

These are possible next steps, not implemented features or promised launch dates.
