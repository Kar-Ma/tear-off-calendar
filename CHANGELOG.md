# Changelog

Newest first. Each entry says what changed and why. The commit messages have the full detail and evidence.

## Unreleased: release preparation and the website (10 December 2026)

- **The website links to how it was made** (2 Jan 2027): the footer points at the write-up in the owner's portfolio, karthikmahadevan.com/projects/tear-off-calendar, which links back here.
- **v0.9.2 is published** (2 Jan 2027): [the release](https://github.com/Kar-Ma/tear-off-calendar/releases/tag/v0.9.2), build 59, signed, notarized and stapled, and its entry in `site/appcast.xml`, so 0.9.0 and 0.9.1 installs update to it. It carries the two fixes below, for the Mac app.
- **No name above the calendar, and no speckle behind Back to today without the board** (owner, 2 Jan 2027). In the Mac app the header's "Tear Off Calendar" showed as dark type over the desktop; it is hidden there (the strip still drags the window). Without the board, the board's grain overlay was still drawn over the whole object, so it showed as noise on the clear strip that opens for Back to today, the gear and Send to back; it is off with the board. `src/style.css`.
- **v0.9.1 is published** (2 Jan 2027): [the release](https://github.com/Kar-Ma/tear-off-calendar/releases/tag/v0.9.1), build 56, signed, notarized and stapled, and its entry in `site/appcast.xml`, so 0.9.0 installs update to it. It carries the new back of the board and the website's new address.
- **The website is at karthikmahadevan.com/tear-off-calendar** (owner, 2 Jan 2027), served from the same GitHub Pages build through a rewrite in the owner's portfolio site. The update feed stays where installed copies look for it.
- **On the website, a torn sheet falls across the whole page** (owner, 2 Jan 2027), not only inside the calendar's frame: the moving sheet is drawn on a layer over the page (`stage` in `src/tear-view.js`). The Mac app and the standalone `try/` page are unchanged.
- **Kept sheets and Practice are gone from the back of the board** (owner, 30 Dec 2026). Kept sheets stay in the saved state, unused; the review probes switch practice on with `window.dayleaf.practice(true)`.
- **The back links out** (owner, 30 Dec 2026): "Designed by Karthik Mahadevan" links to karthikmahadevan.com, and a new line says the calendar is open source and yours to change, with a link to the website.
- **Made for coding agents** (owner, 30 Dec 2026): docs/MAKE-IT-YOURS.md is a guide an agent can follow to make someone their own calendar (what to ask, which file holds what, the checks, building the app); AGENTS.md starts with a pointer to it and a map of the repository; the website has a "Make it your own" section with a prompt to copy into an agent, and `llms.txt`. README no longer says the project has no open-source licence.
- **A midnight probe** for the review copy (`tools/review/midnight.js`): leave it running over a night and its log shows whether the page noticed the new day without a relaunch. docs/LAUNCH.md gained a 35-second voiceover reel script.
- **A launch plan** (docs/LAUNCH.md, 29 Dec 2026): what is still open, the days around 1 January, and drafts of the posts (X, LinkedIn, Reddit, Show HN, Product Hunt), a shot list for a film of the Mac app, and answers to keep ready. The website now says where the calendar is after install (on the desktop, behind your windows, with Bring to front in the menu) and that this is the 0.9 public beta; the README's status says 0.9.0 is out.
- **A social preview card and a film of one tear** for the launch (#10): `site/card.png` (1200×630, now the page's `og:image` by its absolute URL, with `twitter:card`) and `site/tear.mp4` (31 December 2026 torn off to show 1 January 2027; five seconds, 1.6 MB), which plays beside the ritual on the website. Both are made off screen by `tools/site/media.sh` (docs/RELEASE.md, "Launch pictures").
- **v0.9.0 is published** (28 Dec 2026): [the release](https://github.com/Kar-Ma/tear-off-calendar/releases/tag/v0.9.0), build 49, signed, notarized and stapled, and its entry in `site/appcast.xml`. The website's Download button works from now on.
- **Send to back and bring to front** (owner, 28 Dec 2026: the calendar should wait on the desktop, not hover over his work, and flip the way his Lucky Dangle does). The calendar is either at the back (on the desktop, behind app windows, on every Space) or in front of app windows; a fresh install starts at the back, and the ordinary-window level is gone (installs that had it are at the back). A button beside the gear and a menu-bar item flip it, and the first-launch popover says the calendar is behind your windows. `src/state.js`, `src/main.js`, `src/index.html`, `src/style.css`, `native/Dayleaf.swift`.
- **The Hide button is gone from the calendar** (owner, 26 Dec 2026). The menu-bar menu's first item now reads Hide calendar while the calendar is showing and Show calendar otherwise (`toggleCalendar` in `native/Dayleaf.swift`); the `hide` bridge message is removed.
- **The settings are on the back of the board** (owner, 24 Dec 2026). The Settings button and the panel under the calendar are gone. A small gear shows while the pointer is over the calendar; it, ⌘, and the menu-bar item turn the whole board over, and its back is plain cardboard with the settings printed on it: the icon's marigold, the name, how the calendar works, and a form to tick (language, packs, kept sheets, desktop position, board, sound, motion, login, practice), with the credit "Designed by Karthik Mahadevan" and the version. Turn over or Escape turns it to the front. With Reduced Motion it fades instead of turning. The back is drawn from a list of sections and lays itself out in two or three columns, so new settings need no redesign; it is never shown smaller than the default size (a smaller calendar grows while it is turned). Nothing runs at rest and the back is only drawn while it shows. The gear is a gold-rimmed label in Back to today's row, and the back's type has the sheets' offset-print speckle (`wearMask` in `src/print.js`), both after the owner's first try.
- **A grabbed sheet no longer shows behind the next one** (owner, 24 Dec 2026: "26 is behind 27, and comes out from behind it"). A click on the calendar brings its window to the front of its level, above the screen-wide overlay if that is already up for a sheet still falling; the sheet just grabbed was then drawn under the calendar. The overlay is put back above the calendar after every mouse-down on it and whenever a sheet is added.
- **Drag the calendar by its top** (owner, 24 Dec 2026): the board from its top edge down to the bound strip of the sheets moves the window, like the header. With the board off, the strip at the top of the stack does. Back to today and the corner grips stay clickable.
- **Resize the calendar by its corners** (owner, 24 Dec 2026). Drag any corner of the board and the whole calendar grows or shrinks, keeping its proportions; the size is remembered. The window has no frame and is clear around the board, so the corners are grips the app handles itself, like the header's drag. The board's edges, staples and page edges scale with the sheet, and the sheets are typeset again at the new size when you let go. The paper is now simulated at one fixed size and drawn scaled, so the tear feels the same at every size. Without the board only the top corners resize (the lower ones tear). The calendar can't grow taller than the screen.
- **A torn sheet has its torn edge again** (owner, 23 Dec 2026: a flat band of paper sat above the jagged edge of a sheet in hand or falling). Since the offset-print look of 22 December, the cut along the tear line used whatever fill was set last, which had become the nearly clear paper-grain pattern, so only about 4% of the band above the line was removed. The cut now uses an opaque fill. One line in `src/sheet.js`; the fit report was regenerated because it records that file.
- **A sheet is no longer cut off by the calendar's window** (owner, 22 Dec 2026). In the Mac app, a sheet in motion is drawn across the whole screen from the moment you grab it: you can pull it past the window's edge, and a torn sheet falls to the bottom of the screen with the same curl and flutter as the tear. The paper is the same simulation as before; only the drawing moves, to a clear, click-through overlay (`FallOverlay` in `native/Dayleaf.swift`, SceneKit) that exists only while a sheet moves. Idle cost is still zero. In a browser the sheet stays inside the page as before. See docs/TEAR.md, "Beyond the window".
- **The menu-bar icon shows today's date** (owner, 22 Dec 2026): a small sheet with the date, in the calendar's own number face, hanging under the torn stub of yesterday's. It replaces Apple's stock calendar symbol. It is one colour, so it follows the menu bar; it always shows the real date, whichever sheet the calendar is on; and a dot marks a waiting update. macOS's date-change notifications can arrive off the main thread, so `refresh` now hops to it first.
- **The calendar is printed like its icon** (owner, 22 Dec 2026: the flat black looked glossy beside the Soft Offset icon). The sheet's ink is now a warm brown-black with fine pale speckle on a warmer cream paper, and the big date has an orange plate printed slightly out of register underneath (weekends stay red). The artwork is halftoned to match. The ink and paper colours were measured from the icon. The paper is matte: the diagonal highlight that read as gloss is gone, and an uneven, fibrous grain replaces the old specks. The texture is drawn once per sheet (`src/print.js`) and the artwork once, by `tools/art/halftone.sh`, so nothing runs at rest.
- **Tear as far as you like, and come back:** today's sheet and the ones after it now tear (owner's call; until now today's sheet was locked). Sheets past today are a look-ahead that is never saved, so the morning ritual is unchanged. **Back to today**, a paper label with a gold rim embossed in the artwork, fades in with one gold glint while you are ahead (or two or more sheets behind, replacing Catch up). Pressing it rewinds the tear: the sheets float back up onto the pad, or the missed ones fall away.
- **A new app icon, the 2027 marigold, Soft Offset version** (approved by the owner on 11 Dec 2026, made outside the repo): a South Indian daily tear-off calendar on an oxblood cardboard mount, with staples, a small tear at the top and a raised lower-left corner over a stack of thin sheets. The marigold and the year look printed together on one thin cream slip: fine grain breaks up the black ink, halftone dots shape the orange petals, and the leaves are muted olive. The year, 20 over 27 in the app's Barlow Condensed ExtraBold date face, overlaps it with orange and paper-coloured outlines so it reads in the Dock. The artwork first filled the whole icon, so macOS's rounded corners cut its board away; since 22 Dec there is no board: the sheet itself takes the icon's rounded shape, with page edges along the bottom (owner, after trying a smaller calendar on a visible board). `tools/icon/marigold-master.png` is the artwork master, and `tools/icon/make-icon.sh` composes the icon from it and derives the `.icns` (the code-drawn icon and `make-icon.swift` are gone).
- **No controls under the calendar:** the status line and the Tear, Keep, Undo and Catch up buttons are gone (owner: "this was more like a trial"). Undo is ⌘Z; Keep this sheet moved into Settings; "Read this sheet as text" is kept for screen readers but no longer shown.
- **Release identity:** bundle id `io.github.kar-ma.tear-off-calendar` (was `local.dayleaf.prototype`), version 0.9.0, an app icon drawn from the calendar's own date face (`tools/icon/`), an About panel with credits, and a universal build for Apple Silicon and Intel. The prototype's progress and window position are copied over once on first launch.
- **Open at login**, in the menu-bar menu and in Settings, and a one-time popover on first launch that points at the menu-bar icon (a menu-bar-only app is otherwise easy to lose).
- **The 2027 test pad is gone**, as planned before release. Old saves still load. The stress probe uses practice mode instead.
- Settings no longer says "Development content… sheets repeat"; it credits the public-domain sources instead.
- **Website** (`site/`, `npm run site`): a landing page for GitHub Pages that embeds the real calendar, so visitors can tear a sheet, plus install steps and questions. A workflow publishes it on every push to `main`.
- **Public repository:** the project moved to a fresh public `Kar-Ma/tear-off-calendar` with `docs/references/` (third-party calendar photos) removed from its history. The original is now the private `Kar-Ma/tear-off-calendar-dev` (docs/RELEASE.md, "Hosting").
- **An open project:** an MIT licence for the code and CC BY 4.0 for original writing (`content/LICENSE.md`), CONTRIBUTING.md (how to add a pack, and what goes in the main calendar), a code of conduct, issue templates (pack idea, bug), a pull-request template, and a Checks workflow that runs format, tests and build on every pull request. The website gains "Make it with us".
- **Fixed: the website demo stopped tearing** after one visit. It saved progress like the app, so once a visitor had torn yesterday's sheet, every later visit opened on today's sheet, which can't be torn. The demo now starts three sheets back on every visit and never saves.
- **Auto-updates (Sparkle 2.10.1):** "Check for Updates…" and an automatic once-a-day check; a scheduled update badges the menu-bar icon instead of opening a window. The feed is `site/appcast.xml` on the website, and `release.sh` signs each release for it. `tools/release/update-test.sh` proves an old build replaces itself with a new one. Development builds no longer use the hardened runtime, which refused to load the embedded framework.
- **Release script** (`tools/release/release.sh`): Developer ID signing, notarization and stapling. The plan and the QA checklist are in docs/RELEASE.md.
- **First signed release candidate:** [v0.9.0-rc.1](https://github.com/Kar-Ma/tear-off-calendar/releases/tag/v0.9.0-rc.1), notarized and accepted by Gatekeeper, published as a GitHub pre-release. Idle cost in the release build is still zero, including after a hover and after tears. The review-copy script links Sparkle again.

## Unreleased: the sheet layout as data (10 November 2026)

- **Declarative layout:** every box, rule, heading and text block of the sheet is now described in `src/layout.js`, and `src/sheet.js` draws from that list instead of hardcoded calls. Sheets look exactly as before: 160 sheets (40 dates, English and Tamil, two scales) are pixel-identical in WebKit.
- **Fit check:** `npm run fit` measures every text the sheet can show (about 11,000: all approved pack items, labels, four years of dates and every day note) with the real fonts in headless WebKit, and writes `content/fit-report.json`. None is cut off or below 0.75 of its design size today. `npm test` fails if the report is stale or lists a failure, and checks that no block runs over a ruled line or another block.

## Unreleased: content packs and the drafting pipeline (9 November 2026)

- **Content packs:** each block of the sheet (wisdom, puzzle, forecast, Embrace/Avoid) now takes its items from a pack: a JSON file in `content/packs/` with stable ids and an editorial status. Only approved items appear. The development content moved into packs unchanged, so today's sheets look the same.
- **Choosing packs:** readers can switch a block's pack (a picker appears in Settings once a block has more than one). A switch applies from the sheet on top, and earlier sheets keep theirs. After a switch of puzzle pack, the first sheet says "New puzzles start today" instead of answering a riddle you never saw.
- **Drafting:** `npm run content:draft` drafts items with Claude. Quotations come only from a public-domain text you supply, and each is checked word for word against it.
- **Review:** `npm run content:review` shows each item on the real sheet, says whether it fits, and approves or rejects it with one key.
- **A year of content:** riddles, forecasts and Embrace/Avoid now have 365 approved items each, in English and in Tamil (about 2,100 new items). Claude wrote them in parallel per pack, then deduplicated them, checked them against the house rules, measured them with the real fonts and edited them. Anything that printed noticeably smaller was reworded. The owner asked Claude to approve them on its own judgement. The bundle grows from 1.19 MB to 1.81 MB. Wisdom (Thirukkural and the quoted packs) still has only 2 items.
- **Drafting in a Claude session:** drafts are written in a Claude Code session (the owner's Max plan, so no API key or extra cost) and reviewed on a phone-friendly page, one tap each for Keep, Tweak or Drop. `tools/content/review-batch.mjs` sends batches to that page and applies the decisions. `window.fitAll()` on the local review page checks every item's fit with the real fonts first. The first batch, 60 English riddles, was reviewed and all 60 approved: the English riddle cycle grows from 7 to 67 days.
- **Wisdom packs:** the Thirukkural grows from 2 to 590 Kurals in English and Tamil, and two English packs arrive: The Stoics (369 passages from Marcus Aurelius and Seneca) and the Tao Te Ching (104). All are quoted verbatim from public-domain texts, now in `content/sources/` and downloaded with the owner's OK. Claude selected them, leaving out religious, dated and context-dependent passages, and measured each with the real fonts. English Kurals are the 1886 Pope/Drew/Lazarus translation, replacing the two original adaptations. The English wisdom budget rises from 110 to 140 characters, because three lines at a slightly smaller size still read well. A wisdom item may be one line of prose or a two-line couplet. The bundle grows to 2.58 MB.
- **Validation:** `npm test` fails if an approved item is missing fields, over budget, duplicated or unsourced.

## Unreleased: Phase 0 after Codex's review (4 November 2026)

- **Fixed: a reload restored old settings and progress** in the Mac app. The shell injected its launch-time copy of the state on every reload, including WebKit crash recovery. It now refreshes that copy on every save, and the page takes the newest copy by save count (`rev`).
- **Fixed: hovering kept WebGL alive.** A hover prewarms the renderer and now always schedules its release (5 s after the pointer leaves).
- **Fixed: switching on the 2027 pad during practice** left you in practice with no way out. There is now one mode at a time; switching the pad ends practice.
- **The 2027 test pad is off by default.** The app opens on the real daily calendar.
- **Readable headings:** 21 units at 80% (were 17 at 58%), still quieter than the content. The Kural is larger and centred in its box instead of leaving it half empty. The leap-day note no longer says "every four years".
- **Docs:** PLAN.md (product plan and customisation); stale passages fixed in PRODUCT, REVIEW, ARCHITECTURE, PERFORMANCE, README and AGENTS.

## Unreleased: review and rework by Claude (2 November 2026, branch `feat/physical-tear-and-review-fixes`)

### After the owner's fourth hand test ("tear mechanics good; sound like wood breaking")

- **A lifted corner bows out towards you** instead of folding back over the sheet (more lift towards the viewer).

- **A new tear sound:** a dense, bright rip texture that plays only while paper is breaking, plus perforation pops and a bright snap. No resonant clicks and no low thump, which is what made it sound woody.
- **Sheet design:** "Wisdom of the day"; quieter grey section headings; the bottom line is now something fun about the day (an observance, a fact about the date, or a "did you know") instead of "Small pleasures".

### After the owner's third hand test ("after a few pages I cannot tear any more")

- **Fixed the real stability bug:** a zero or negative frame step turned the paper simulation into NaN, after which nothing could be torn. Steps are now clamped, and a corrupted sheet is dropped. A 25-tear stress test in the real app passes 3 times out of 3 (it failed 22 of 25 before).
- **2027 test pad:** starts on 1 January, every sheet tears, and **Reset to 1 January** brings you back. It's on by default in this development build and can be switched off in Settings.
- **No wind:** the noise bed and rustle that started on grab are gone; held paper no longer flutters (air drag only while falling, more damping while held).
- **Peeking is limited:** today's sheet curls back about a third of the way and springs back.
- **Sheet wording:** month name without the year; "Your thought of the day" credited "Thirukkural 391".

### After the owner's second hand test ("after one tear the whole thing hangs")

- **You can tear sheet after sheet.** Grabbing the next sheet while the last one was still falling froze it in your hand; both now animate at once.
- **No more knots or twists:** corner grabs take the corner itself; sideways pulls buckle the paper towards you instead of squashing it; the first row can no longer flip over the binding.
- **A tear fits in the window:** first break ≈ 45 px, torn off ≈ 100 px straight down (it still stops when you stop pulling).
- **Native:** a mouse-down outside the window's content can no longer start a window drag.

### After the owner's first hand test (docs/TEAR.md, "First hand test")

- **Settings and Hide work in the Mac app.** The header's button areas never reached the native side (a failed `[[Double]]` cast), so every click there started a window drag.
- **Paper, not fabric:** curvature-based bending replaces skip-one springs, shear is near rigid and shading is matte, so the sheet curls in large smooth curves.
- **A firm, controllable tear:** the binding now fails from how far you pull past the paper's reach. First break ≈ 70 px of pull (was 28), and the tear advances as you pull and stalls when you stop (it used to run away).
- **A steady hold and a sensible throw:** a torn-off sheet follows a low-passed hand, is held off the pad and damped; a throw takes the hand's smoothed velocity, capped at 1600 px/s.
- **No odd shadows or translucency:** the shadow stays on the pad and fades after tearing off; the back of the sheet is opaque; the sheet fades at the window's edge instead of being cut off.
- **A momentary window hide no longer cancels a tear in progress** (it now waits 600 ms).

### Ritual and content

- **You now tear yesterday's sheet in the morning to reveal today.** Today's sheet stays up all day; you can lift it to peek but not tear it. A fresh install starts on yesterday's sheet. _Why:_ 0.1.0 let you tear today, which left tomorrow's date showing all day.
- **Content is scheduled by a continuous day count with stable ids.** _Why:_ 31 Dec and 1 Jan printed identical sheets, which would have happened on launch day.
- **Undo survives a restart**, including after Catch up, and missing preferences fall back to defaults instead of `undefined`.

### The tear (docs/TEAR.md)

- **New physically simulated paper:**
  - The grabbed point follows the pointer exactly.
  - The paper goes taut instead of stretching.
  - The binding fails progressively from the side you pull.
  - A sheet released half torn finishes under its weight.
  - A detached sheet hangs from your hand, can be thrown, and floats down past the pad with flutter.
- **Torn edges and stubs:** each date has its own jagged, fibrous tear line, and the stubs of sheets torn this year build up into a fringe at the binding.
- **WebGL only while paper moves:** the 3D overlay covers the whole window, so nothing is clipped, and it renders exactly like the 2D sheet when flat. It's released 20 s after the last tear.
- **Procedural sound:** power-law fibre crackle driven by the simulated damage, a rip bed that follows tear speed, a rustle during the fall, and a snap. Off by default.
- **Trackpad haptics** while tearing, on Force Touch trackpads.

### Performance (docs/PERFORMANCE.md)

- **Idle CPU went from 0.67 s per 70 s to 0.00 s per 60 s**, and summed memory from ~368 MB to ~210 MB.
  - The 60 s polling is gone, replaced by a midnight timer plus wake and date-change events.
  - There's no WebGL at rest.
  - Paper grain is drawn from a cached tile.
  - Audio suspends when silent.

### Mac shell

- **Window dragging** is now a synchronous native drag region (needs a manual check).
- **Single instance:** a second launch hands off to the copy already running, so two copies no longer overwrite each other's state.
- **Date refresh** on wake, at midnight and on clock or time-zone changes.
- **Hardened runtime** signing.

### Fixes found by testing the real Mac app

- The date font fell back to a serif because of a render-cache race.
- A tear froze when the window was covered.
- An empty overlay was composited on hover.

### Engineering

- Prettier formatting and `format` scripts.
- Modules split out: `dates`, `state`, `content`, `sheet`, `physics`, `tear`, `tear-view`, `audio`.
- `dist/` is cleaned on every build, and the regex bundling wrapper is replaced.
- Dead flip and vocabulary code removed.
- 17 tests.
- Added AGENTS.md (conventions and the native review-copy technique), TEAR.md and PERFORMANCE.md.

## 0.1.0: first Mac prototype by Codex (2 November 2026)

A Swift/AppKit shell with a WKWebView, and a dense landscape sheet with Thirukkural, riddle, yesterday's answer, Embrace/Avoid, prediction and Small Pleasures. It had an illustrated board or a bare stack, English and Tamil, practice mode, Undo, and window levels. See docs/HISTORY.md.
