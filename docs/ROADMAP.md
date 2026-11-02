# Remaining work

## Next iteration

- **Hands-on checks** of the new tear on a real trackpad and mouse: slow and fast pulls, both corners, throwing, peeking. Tune using the table in docs/TEAR.md.
- **Sound and haptics** tuned by ear and by hand. Consider a small set of recorded paper grains played through the existing power-law scheduler.
- **Window dragging** checked with a real cursor (synchronous drag region), plus the desktop and floating levels, Spaces, multiple monitors, and sleep/wake across midnight.
- **Declarative sheet layout** with per-field budgets and overflow tests, replacing the coordinates hardcoded in `sheet.js`.
- **One message catalogue** for UI and sheet strings, before adding any language.
- **Accessibility:** VoiceOver reading order, keyboard-only tearing, and a reduced-motion pass.
- **Partial tears and creases:** persist partial tears; optionally add crease memory after hard folds.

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
