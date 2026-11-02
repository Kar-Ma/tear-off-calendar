# Verification record · 2 November 2026

## Automated

npm test: six passing Node tests at the latest functional revision:
1. DST-adjacent date arithmetic, leap years, year boundaries.
2. Today can tear; tomorrow cannot; practice may advance.
3. Malformed and implausibly future saved dates recover.
4. All sample days expose a riddle, answer, and numbered verse in both languages.
5. Next-date answer matches the previous riddle across year boundaries.
6. A legitimate one-day-ahead state persists on restart.

These are model tests, not renderer or native integration tests.

npm run build and the Swift Mac build succeeded. codesign --verify --deep --strict passed for the ad-hoc-signed app.

## Manual native checks observed

- Earlier iteration: startup, board/stack preference persistence, practice isolated from actual date, English/Tamil text rendering.
- Latest functional revision: dragged November 2 from lower right downward; saw deformation, then November 3.
- November 3 showed “A clock. Its hands point to the time.”, the correct answer to November 2's riddle.
- Undo returned to November 2.
- Revised Tamil grid rendered without visible clipping in the inspected 680 px-wide window.
- Restored English, board on, normal date, settings closed for user handoff.
- Latest persisted-Undo change passed model tests/build; restart-specific Undo was not separately exercised manually.

The computer-use session displayed screenshots but did not save them as repository artifacts. Archived generated images are design studies, not screenshots of the running app.

## Not established

- Realistic material/tear feel: remains subjective and needs the user's review.
- Correctness across all viewport sizes and all content lengths.
- Sound playback quality, VoiceOver usability, reduced-motion end-to-end flow.
- Slow/fast pulls from both corners, interrupted drag/window resize, context loss/recovery.
- Midnight/wake/time-zone changes in a running native app.
- Catch-up plus Undo across a multi-day gap.
- Multi-monitor/Spaces, desktop and floating levels.
- Intel Mac, Windows, mobile, browser extensions.
- Full annual content, fluent Tamil accuracy, other languages.
- Memory/energy profiling or long-running stability.
- Notarization, sandboxing, public distribution, automated updates.

## Review procedure

Run model tests and a fresh build. Compare the running object with user-calendar-reference-3.png. Test today's drag, tomorrow limit, Undo, practice entry/exit, saved sheet viewing, board/stack, Tamil, and reduced motion. Try a narrow window, a long riddle, and a year boundary. Inspect whether an animation is physically convincing rather than merely present.
