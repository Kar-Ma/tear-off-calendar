# Handoff: where the project stands and why (2 November 2026)

This is the single place to start if you are picking the project up (Codex, Claude or a person). It summarises the state, the owner's decisions, what was tried, what changed after each hand test and why. The detail lives in the documents it links to and in the commit messages, which each say why, what and how verified.

## State in one paragraph

A working Mac development prototype: a menu-bar app (Swift/AppKit around a `file://` WKWebView) showing a dense, landscape, Tamil-style daily sheet on an illustrated board. The owner is **happy with the tear mechanics** after five rounds of hand testing ("this seems good for now; from here on out it's tinkering and details"). The tear is a real-time paper simulation (XPBD curvature-bending cloth with load-based fracture along the perforation) drawn in a WebGL overlay only while paper moves; at rest the app costs nothing (no timers, no WebGL, audio suspended). The app opens on the daily ritual calendar; the **2027 test pad** (starts on 1 January, every sheet tears, **Reset to 1 January** starts over) is off by default since 4 November and can be turned on in Settings. Content is a small development pack. 30 automated tests pass. A stress probe of 25 mixed tears in the real WebKit view passes with no failures.

## How the work went (owner feedback → cause → change)

Every row was reproduced or measured before it was fixed. docs/TEAR.md has the full tables with numbers.

| Round         | Owner said                                                                                                                                                                                             | What was actually wrong                                                                                                                                                                                                                                                                                     | What changed                                                                                                                                                                                                  |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Review        | "Give me your honest read"                                                                                                                                                                             | Tearing today showed tomorrow all day; the tear was a canned animation clipped by its canvas; minified source; 31 Dec = 1 Jan; 0.67 CPU-s/70 s idle; and more (docs/REVIEW.md)                                                                                                                              | Morning ritual (tear yesterday), physical tear, Prettier and modules, day-serial content, zero-idle rendering                                                                                                 |
| 1st hand test | Tears too easily; silky like fabric; vibrates when held; weird shadows; translucent; throws fly oddly and get cropped; Settings won't open                                                             | Fracture came from solver strain (any downward pull); skip-one bend springs; the sheet was held by one jumping point and lay on the pad plane; the shadow was drawn off the pad; the back showed mirrored ink; raw release velocity; a native `[[Double]]` cast failed, so header clicks dragged the window | Load-based fracture with a soft reach limit; curvature bending; hand low-pass, hold lift and damping; the shadow clipped to the pad; an opaque back; a capped, smoothed throw; an edge fade; NSNumber parsing |
| 2nd hand test | After one tear the next sheet hangs                                                                                                                                                                    | The loop stepped only one simulation, so grabbing during a fall froze; corner grabs left a flap that folded into a knot; a "hinge" let the first row flip over the binding; a full tear needed more room than the window has                                                                                | Two simulations and two mesh slots; edge snap; a bounded buckle nudge; bending across the binding; tear effort fitted to the window                                                                           |
| 3rd hand test | After a few pages nothing tears; wind sound on grab; paper flutters as if in wind; peek folds the sheet right over; drop the year under the month; rename the Kural box; give me a 2027 pad with Reset | **A zero or negative frame step** (WebKit frame timestamps can precede `performance.now()`) turned the simulation into NaN, and a NaN sheet blocked every later tear. The noise bed and rustle loops; air drag on held paper; an unbounded upward peek                                                      | dt clamped and validated, `sim.ok()` drops a corrupted sheet; the loops removed; air drag only while falling; `holdDamping` for any held sheet; `peekReach`; the test pad; wording                            |
| 4th hand test | Mechanics good. Sound like wood breaking; corner folds inwards; better name than "thought"; quieter headings; replace "Small pleasures" with something fun about the day                               | Resonant sparse clicks plus a low thump; little lift, so the corner rolled back over the front                                                                                                                                                                                                              | A broadband rip texture driven by damage rate, pops and a bright snap; lift 0.8/0.5 so the corner bows out towards you; "Wisdom of the day"; muted headings; the day note (`src/days.js`)                     |
| 5th           | "This seems good for now"                                                                                                                                                                              |                                                                                                                                                                                                                                                                                                             | This handoff, then merged to `main`                                                                                                                                                                           |

## Decisions the owner made (don't undo without asking)

- **Ritual:** tear yesterday's sheet in the morning to reveal today. Today's sheet only peeks, limited to about a third of the way. A fresh install starts on yesterday. (The 2027 test pad is a temporary testing aid on top of this; see docs/PRODUCT.md.)
- **Dense landscape sheet** on an illustrated board; secular content; one language per sheet.
- **Tear feel:** firm to start, advances as you pull, stalls when you stop, no wind or flutter while held, a corner that bows out towards you. Current numbers: first break after about 45 px of pull; torn off after about 100 px straight down or about 200 px down and across.
- **Sound:** nothing unless paper is breaking. It must sound like paper, not wood or wind. The owner offered to help get real recordings if synthesis isn't convincing.
- **Sheet wording:** month name only (no year); "Wisdom of the day" credited "Thirukkural N"; quieter headings; the bottom line is something fun about the day.
- **Zero idle cost** and thorough documentation and commit messages.

## Where things are

- **Code:**

  - `src/physics.js`: simulation, with all tuning in `PAPER_DEFAULTS`.
  - `src/tear.js`: input and lifecycle.
  - `src/tear-view.js`: WebGL.
  - `src/audio.js`: sound.
  - `src/layout.js` and `src/sheet.js`: the sheet's layout as data, and the 2D sheet drawn from it.
  - `src/content.js` and `src/days.js`: content.
  - `src/state.js`: ritual and test pad.
  - `src/main.js`: UI.
  - `native/Dayleaf.swift`: Mac shell.

  docs/ARCHITECTURE.md has the map.

- **Docs:**
  - docs/TEAR.md: mechanics, research, every hand-test table, tuning.
  - docs/PRODUCT.md: decisions.
  - docs/CONTENT.md: sheet grid, day-note rules, editorial review list.
  - docs/PERFORMANCE.md.
  - docs/VERIFICATION.md: what was and wasn't tested, newest first.
  - CHANGELOG.md.
  - AGENTS.md: conventions, invariants, gotchas.
- **Tests:** `npm test` runs these.
  - `tests/calendar.test.mjs`: dates, ritual, state, content, day notes, test pad.
  - `tests/physics.test.mjs`: tear contract, firmness, stall, no shake, throw, no squash, no flipped cells, peek limit, bad time steps, cost.
  - `tests/tear-controller.test.mjs`: the real controller with DOM stubs: back-to-back tears, return to rest, skewed frame timestamps.
- **Real-app checks:**
  - `tools/review/build-review.sh <probe.js>` builds a Dock-visible review copy that runs a probe script in the page.
  - `tools/review/stress.js` runs the 25-tear stress test.
  - `tools/review/fall-probe.js` tears a sheet every few seconds through the screen-wide overlay and records sharp folds in the paper.
  - Set `window.DAYLEAF_DEBUG = {}` in a probe to read the live simulation, and `window.DAYLEAF_PAPER = {...}` to try parameters.

## Since then (4 November 2026)

Codex reviewed `5a37995` independently (3 Nov). Its three bugs are fixed: state no longer rolls back on reload, a hover alone no longer keeps WebGL alive, and the pad and practice can no longer both be on. Headings are larger and darker, the Kural is set larger and centred, and the pad is off by default. **The product plan, including how customisation should work, is in [PLAN.md](PLAN.md)**; it lists decisions the owner still has to make.

**9 November:** content packs and the drafting pipeline landed. See docs/CONTENT.md ("Content packs" and "The pipeline") and section 6 of docs/PLAN.md. Drafting happens in Claude Code sessions (the owner's Max plan, no API key; docs/CONTENT.md, "Drafting in a Claude session"). After the owner kept all of the first 60 riddles, they asked Claude to write the rest and approve it on its own judgement. Riddles, forecasts and Embrace/Avoid now have 365 approved items each in English and Tamil. **10 November:** with the owner's OK to download public-domain texts, wisdom filled in too. The Thirukkural has 590 Kurals (Tamil, plus the 1886 Pope/Drew/Lazarus English), The Stoics has 369 passages (Marcus Aurelius and Seneca) and the Tao Te Ching has 104. All are verbatim and checked against `content/sources/`. Every block now has at least a year of content in English; in Tamil, wisdom is the Thirukkural only. Later that day the sheet layout became data (`src/layout.js`), drawn pixel-for-pixel as before, with geometry tests and a fit check that measures every text the sheet can show in headless WebKit (`npm run fit`; docs/ARCHITECTURE.md, "Layout").

**10 December:** release preparation for a free public beta on 1 January 2027, hosted entirely on GitHub (website on Pages, downloads on Releases). Done: the release bundle id with a migration, version 0.9.0, the icon, About, a universal build, Open at login, a first-launch hint, the test pad removed, and a website in `site/` that embeds the real calendar. Waiting on the owner: an Apple Developer ID for signing and notarization, a public repository (or a separate public one) for Pages and Releases, and the OK to download Sparkle. **docs/RELEASE.md has the status table, hosting options and the QA checklist.**

Later on 10 December: the public repo, Sparkle with the real key, and a new Developer ID certificate (valid to Jan 2028) are all done. The first notarized release candidate is out as the pre-release [v0.9.0-rc.1](https://github.com/Kar-Ma/tear-off-calendar/releases/tag/v0.9.0-rc.1), and idle cost in the release build is still zero (#6). Don't commit the 0.9.0 entry `release.sh` writes to `site/appcast.xml` until the final v0.9.0 exists. Then, the same day: every sheet tears, tearing past today is a session-only look-ahead, and **Back to today**, a paper label with a gold rule in the artwork, brings you back (it also replaced Catch up); the controls under the calendar are gone (⌘Z undoes, Keep is in Settings). The app icon is now the owner's approved 2027 marigold, Soft Offset version (11 Dec): a South Indian tear-off calendar with a halftone marigold and the year 20/27 in the date face, printed together on one cream slip. `tools/icon/marigold-master.png` is the artwork master; since 22 Dec `tools/icon/make-icon.sh` gives its sheet the icon's own rounded shape with no board (`compose.swift`; the owner chose this over a smaller calendar on an oxblood board) and derives the `.icns`. The release candidate predates this, so the next candidate needs a rebuild. Next: the owner tries the candidate (#3), QA (#5), Rosetta or an Intel Mac (#4), the website card (#10).

**10 December, later:** the project is public and open to contributors (Kar-Ma/tear-off-calendar; the private archive is Kar-Ma/tear-off-calendar-dev). The launch plan is tracked as the [0.9 public beta milestone](https://github.com/Kar-Ma/tear-off-calendar/milestone/1) with one issue per step; docs/RELEASE.md has the week-by-week schedule.

**22 December:** the calendar now has the icon's offset-print look: `src/print.js` for the sheet, `tools/art/halftone.sh` for the artwork (docs/PRODUCT.md). The menu-bar icon shows today's date under a torn stub (`MenuBarIcon` in `native/Dayleaf.swift`). v0.9.0-rc.1 predates all of this.

## What is next (tinkering and details)

**2 January 2027, later: v0.9.2 is published** (build 59, from commit fa1cd63, notarized; the download and the update feed serve it). It has two fixes the owner asked for in the Mac app, both in `src/style.css`: the header's name is hidden there (the strip still drags the window), and the board's grain overlay is off with the board, so the strip for Back to today has no speckle. Neither was looked at by eye over a wallpaper by Claude.

**2 January 2027:** the website's public address is now https://karthikmahadevan.com/tear-off-calendar/ (a rewrite in the owner's portfolio repository to GitHub Pages; docs/RELEASE.md), the app's link and the page's share tags use it, and the update feed stays on github.io. On the website a sheet in motion is drawn over the whole page (`stage`, src/tear-view.js). Version 0.9.1 carries the new back of the board; it was **published on 2 January** (build 56, notarized; the download and the update feed serve it). The `tear-off-notary` keychain profile could not be read earlier that day and could an hour later, with nothing stored in between; if notarization fails that way again, try again before asking the owner to store it.

**30 December 2026:** the midnight probe passed with the Mac awake (docs/VERIFICATION.md); sleep across midnight is still untried. The owner took Kept sheets and Practice off the back of the board, asked for his name to link to his website, a line about making the calendar your own, and a repository agents can be pointed at: docs/MAKE-IT-YOURS.md, the map at the top of AGENTS.md, `site/llms.txt` and the website's "Make it your own" section with a prompt to copy. The app changes ship with the next release (0.9.1); 0.9.0 still has the old back.

**29 December 2026:** the launch plan and the drafted posts are in [LAUNCH.md](LAUNCH.md). Posting is the owner's; so are the key backup, the social preview upload and the midnight check listed there.

**28 December 2026: v0.9.0 is published** on GitHub Releases (build 49, from commit 075bbf1), with its appcast entry; the owner ran the release build by hand first ("it works"). Still open before the 1 January launch: the QA list in docs/RELEASE.md (sleep across midnight, a fresh account, a second Mac), the tear video and social card (#10), and backing up the Sparkle private key. A fix now means 0.9.1.

**28 December 2026:** the calendar is **at the back or in front** (owner; docs/PRODUCT.md): on the desktop behind app windows by default, flipped by a button beside the gear or the menu-bar menu, as in the owner's Lucky Dangle. The ordinary-window level is gone. The back level is old code that nobody has used by hand: the owner still has to tear, resize and turn the board over there, and try the menu item (docs/VERIFICATION.md, 28 December).

**24 December 2026:** the owner listed three changes to build one by one. Done: the torn edge of a sheet in motion (a regression in `renderSheet`), and resizing the calendar by its corners (grips handled by the app; the paper simulated at one size; see CHANGELOG and docs/TEAR.md). The same day: the overlay is kept above the calendar after clicks, and the board's top drags the window; the owner tried all three by hand. Then the third: **the settings are on the back of the board, which turns over** (docs/PRODUCT.md has the decisions; `src/back.js`, `turn()` in `src/main.js`, `turn` in the native shell). The owner chose the design over three static mocks (printed on the board, not a pasted label; the icon's flower without the year; his credit). Still to do by hand with the owner: the feel of the turn, the gear on hover, and Tamil wording on the back (drafted, not reviewed by a fluent reader). The flower is the icon's (`tools/icon/flower.swift`); the owner is open to a variation, which would need new artwork.

The owner's next design explorations, written up with options in [EXPLORE.md](EXPLORE.md): settings on the back of a flipping board (**built on 24 December**), and a torn sheet that falls across the whole screen (**built on 23 December**: a sheet in motion is drawn by a screen-wide overlay from the moment it is grabbed; docs/TEAR.md, "Beyond the window"; open points in the 23 December entry of docs/VERIFICATION.md).

1. **Sound by ear.** Tune the rip texture (docs/TEAR.md, "Sound"). If it still doesn't sound like paper, use real recordings: the owner's own, or a CC0 clip (ask before downloading), sliced into grains and played by the same damage-driven scheduler.
2. **Feel details** from the owner's next sessions. The tuning table in docs/TEAR.md maps a complaint to a parameter. Re-run `npm test` and the stress probe after any change.
3. **Content:** a fluent-Tamil skim of the new Tamil packs; an editorial check of the day notes (docs/CONTENT.md), and fluent Tamil review, including இன்றைய அறிவுரை. Optionally, leave rejected items and `source` fields out of the bundle (2.58 MB now, all text).
4. **Before release:** see docs/RELEASE.md (signing and notarization, Sparkle, hosting, and the QA checklist). The test pad and the bundle id are done.
5. **Engineering:** one message catalogue (docs/ROADMAP.md). The declarative layout is done; run `npm run fit` after content or layout changes.

## Things that bit us (read before changing the tear)

- `requestAnimationFrame` timestamps can be earlier than a `performance.now()` you just took. **Never divide by an unclamped frame delta.**
- A hidden or covered WebKit window stops animation frames. Browser panes in the background run at about 2 fps, so judge feel in Node or the review copy, never there.
- Position-based solvers accept **mirrored cells**: keep bending constraints active across the binding, and keep the no-flip test.
- A sheet lying exactly flat on z = 0 can't start buckling on its own. The bounded `buckle` nudge must stay bounded (an unbounded one ballooned it 280 px).
- Background automation drags reach the Mac window but not the web page. Drive tears from a probe with synthetic `PointerEvent`s.
- WebKit hands mixed integer and fractional numbers to Swift as NSNumber; read each value rather than casting arrays.
