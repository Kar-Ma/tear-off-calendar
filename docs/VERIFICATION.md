# Verification record

## 2 January 2027: the website at karthikmahadevan.com/tear-off-calendar; a torn sheet over the whole page; 0.9.1

- **The address.** After the portfolio's rewrite was deployed: `/tear-off-calendar` redirects (307) to `/tear-off-calendar/`; that page, `site.css`, `try/`, `try/?embed`, `tear.mp4`, `card.png`, `llms.txt` and `appcast.xml` all answer 200 with the right types; the page has the `#yours` section. The portfolio's home, `/about`, `/links` and the shop's `/flow-calendar` still answer 200. The first version of the rewrite gave a 404 for `try/` (its pattern did not match an address ending in a slash); fixed and checked again.
- **A torn sheet over the whole page** (the built site in headless Chrome at 1280×800, real mouse input on the embedded calendar): during the pull the sheet is drawn well to the left of the frame's edge (frame from x = 627; paper visible from about x = 550), over the page's own text column; after release it falls out of the bottom of the browser window; the day advanced by one; afterwards there is one layer in the page, none in the frame, and it is hidden. Stills looked at. `npm test`: 52 pass.
- **0.9.2, build 59** (from commit fa1cd63, a clean tree): notarization Accepted, `stapler validate` worked, `spctl` says accepted, "Notarized Developer ID", universal (x86_64 arm64); the bundle's `style.css` has both fixes. The published zip's SHA-256 is eb7d0b7e…dfb0. The fixes were checked in a review copy by reading computed styles (title hidden, header 42 px, no grain overlay without the board), not by eye. Not verified: an update from an installed 0.9.1 through Sparkle.
- **0.9.1, build 56** (from commit dc87a54, a clean tree): notarization Accepted, `stapler validate` worked, `spctl` says accepted, "Notarized Developer ID", universal (x86_64 arm64). The published zip's SHA-256 is 083cb12a…8f4e. The owner had it open before it was published; what he tried is not recorded here.
- **Not verified:** the same in Safari or on a phone; a page scrolled while a part-torn sheet hangs (the layer is redrawn on the page's scroll, by the same code as before, but nobody looked); the tear's feel on the page (headless frames say little about timing); the live karthikmahadevan.com page with this change, which is only there after a push.

## 30 December 2026: the midnight probe's result; the back without Kept sheets and Practice; the agent guide

- **The midnight probe** (review copy, started fresh at 20:14 on 29 December on the sheet for 28 December): at 00:00:01 its line changed to `off: true, backToToday: true`, with `up` at 13,512 seconds and still counting. So the page noticed the new day by its own midnight timer, without a relaunch. **The Mac did not sleep that night:** the log has a line every 1.5 seconds with no gap, so this shows midnight while awake, not a wake after midnight. The sleep case is still the owner's to try (#5). From 09:07 the log shows sheets being torn in that copy by hand (to 2027-01-04); it was then quit and the review defaults restored.
- **The back of the board** (dist in headless Chrome, looked at in English and Tamil): four sections in English (Language, Wisdom of the day, On the desktop, The calendar), three in Tamil; no Kept sheets, no Practice; the form doesn't overflow. Its links read `Karthik Mahadevan -> https://karthikmahadevan.com/` and `kar-ma.github.io/tear-off-calendar -> …/#yours` (since 2 Jan 2027 the address is karthikmahadevan.com/tear-off-calendar), in the board's ink, the website's on one line.
- **The probes' way into practice:** `window.dayleaf.practice(true)` twice, then `false`, gave `practice, practice, daily`.
- **The website's prompt** (the built site, at 1280 and 390 wide): the section and the prompt fit with no sideways scroll. In headless Chrome the clipboard was refused, so the button's fallback ran (the prompt selected, "Press ⌘C to copy"). **The copy itself was not seen working**: try it once in a real browser.
- `npm test` 52 pass; `npm run fit`: 0 texts don't fit; `./build-mac.sh` builds.
- **Not verified:** the two links clicked in the Mac app (they use the same path as the Project Madurai link, which opens in the browser); the stress probe was not rerun in real WebKit after its first line changed (it needs the review copy in front of the owner's windows); the guide has not been followed end to end by another agent.

## 29 December 2026: the website's download, a fresh first launch, and a midnight probe left running

- **The download, as Gatekeeper sees it.** The zip from the website's link (`releases/latest/download/Tear-Off-Calendar.zip`) was fetched with curl: the same SHA-256 as the build the owner tried (80f25622…). curl sets no quarantine flag, so one was written by hand on the zip and on the unzipped app, as a browser download has. Then: `spctl --assess --type execute` says accepted, "Notarized Developer ID"; `codesign --verify --deep --strict` passes; `stapler validate` passes; `syspolicy_check distribution` says it passed all pre-distribution checks. The binary holds no path under `/Users/`, links nothing outside the system but its own embedded Sparkle, and loads its page from `Contents/Resources/web`.
- **A fresh first launch** (review copy; its defaults emptied with `migratedPrototype` set, and its WebKit storage moved aside, which earlier runs had not done): `windowLevel = desktop`, `welcomed` set, and the top sheet is 2026-12-28, yesterday's.
- **A midnight probe is running** from 20:15 on 29 December: `tools/review/midnight.js` in that fresh review copy, at the back, logging every 1.5 s to the review folder's `debug.log`. At midnight its top sheet becomes two days old, so `off` and `backToToday` must turn true while `up` keeps counting (no relaunch). **Read the log on 30 December** and write the result here; the folder is in a scratch directory that a reboot clears.
- **Not verified:** an actual second Mac or a second user account (creating one needs the owner); the downloaded copy was assessed, not launched (it would hand off to the owner's running copy, and macOS's first-open question is the owner's to answer); a tear in the fresh copy (at the back and covered, it draws no frames); the repository's social preview is still not uploaded (the Chrome reached from here was not signed in to GitHub); the update key is still not backed up (owner: "skip for now", 29 Dec).

## 28 December 2026 (later): the social card and the tear video

- `tools/site/media.sh` ran end to end and wrote `site/card.png` (1200×630, 565 kB), `site/tear.mp4` (900×1200, 5.2 s, 1.65 MB, H.264) and `site/tear-poster.jpg`. Looked at: the card; frames pulled out of the finished MP4 at seven moments (still, corner lifting, tearing, falling, and 1-1-2027 alone at the end); and headless stills of the built page (`npm run site`) at 1280 px, where the film sits beside the ritual's steps and was mid-tear, so it plays.
- `npm run format`, `npm test` (52 pass) and `npm run site` pass.
- **The owner watched the film** the same day: "it works".
- **The live page in Safari on simulators (iOS 27)**, after the push:
  - iPhone 17, portrait: the hero, the demo and the sections lay out in one column; a slow touch pull on the demo's lower right corner tore 25-12-2026 and showed 26-12-2026 (a quick 0.6 s flick before it did not tear; not looked into); the film sits under the ritual's steps, plays inline without a tap and reaches 1-1-2027. Landscape (784 px wide) is still one column, film centred and playing.
  - iPad Pro 13-inch, portrait: the two-column layout, with the film beside the steps, playing.
- **Not verified:** Safari on the Mac itself (it can be looked at but not driven from here; the iPad's Safari stands in for the wide layout); the reduced-motion path; the live page in a link-preview debugger (the third box of #10); the repository's social preview, which the owner has to upload by hand.
- A first try at recording the Mac review copy on screen was dropped: the owner was using the Mac (the staged window was dragged and quit), and the display is 1×.

## 28 December 2026: send to back and bring to front

- `npm run format`, `npm test` (52 pass), `npm run build` and `./build-mac.sh` pass. `npm run fit` passed before the two-place rework (0 texts don't fit) and was not re-run after it: the sheet is untouched.
- **Mac review copy** (real WebKit; its defaults domain emptied with `migratedPrototype` set, and restored afterwards; window layers read from the window list):
  - a fresh install wrote `windowLevel = desktop` and its window was on screen at layer -2147483602, the desktop-icon level plus one;
  - a domain holding the old `windowLevel = normal` came up at the same layer, with `desktop` written back;
  - a probe clicked the new button: the saved level went `desktop` → `floating`, the button's title went Bring to front → Send to back, and the window moved to layer 3 (floating); a second run clicked it the other way. A still of the window shows the button beside the gear, same size, 12 px apart;
  - found and fixed: the page's saved level and the shell's `windowLevel` could disagree at launch (the review copy's web storage said one, its defaults the other). The page now sends its level once it has loaded and the shell follows it.
- **The owner tried the rebuilt app by hand** the same day, starting at the back (his old `normal` setting had moved there): "it works". He did not say which of the points below he covered, so they stay listed.
- **Not verified:**
  - **the menu-bar item** (Bring to front / Send to back): automation can't open a menu-bar menu. It calls the same `applyLevel` and tells the page through `levelChanged`.
  - **tearing, corner resizing and turning the board over at the back.** Behind the owner's app windows WebKit runs no frames, so the stress probe says nothing there. The owner has to try these by hand.
  - the first-launch popover's new wording by eye, and clicks on the calendar while a Finder desktop icon lies under it.
  - the new Tamil labels (பின்னால் அனுப்பு, முன்னால் கொண்டு வா and the two on the back of the board): drafted, not reviewed by a fluent reader.

## 24 December 2026 (later): the settings on the back of the board

- `npm test`: 52 pass (3 new, for how sections are dealt into columns). `npm run format:check`, `npm run build` and `./build-mac.sh` pass. `npm run fit` was not re-run: the sheet's layout and content are unchanged (the fit report's hash test passes).
- **Browser preview** (http://localhost:8765, driven by script and looked at): the gear shows on hover, in Back to today's row on the artwork with the board (same height, same line) and at the top right of the sheets without it; the back's type shows the sheet's speckle and the orange plate under the name; the board turns over and back; every control changes its setting and the back is drawn again with the keyboard focus kept on the control used; Keep this sheet adds a stub; Tamil fits with nothing overflowing; Escape and Turn over turn back and put the focus on the gear; the front is `inert` while turned and the back is hidden and emptied afterwards; without the board the card takes the back's height for the turn. No console errors.
- **Mac review copy** (real WebKit, driven by a probe; stills of its own window only):
  - With the board off: turned over and back four times; 79 to 83 frames in the 1.1 s around a turn, worst frame 22 ms after the first turn (75 ms on the first, when the back is first drawn); the window grew from the sheet's height to the back's (841) and shrank again. Stills show the card mid-turn in perspective, inside the window, and the back as designed.
  - With the board on, at 460 points wide: turning over widened the window to 680 (`--u` 1.0), Escape and Turn over brought it back to 460; focus went to the back and then to the gear; `inert` and `hidden` were as intended at each step; Reduced Motion on and off; practice started from the back turned the board to the front in practice mode. The second half of this run happened while the window was not visible (another desktop), which exercised the no-animation path.
  - Found and fixed on the way: `--u` and the sheet scale were read from the drawn width, which narrows mid-turn (now the laid-out width); a turn started while the window can't be seen waited for it to be seen (now it just changes face); the window was 3 points too tall after turning back at a small size (the height is fitted again after layout).
- **Not verified:**
  - **the 25-tear stress probe after this change**: the review copy's window was on a desktop the owner wasn't viewing, where WebKit runs no frames. `src/tear.js`, `src/physics.js` and `src/tear-view.js` are untouched and the controller tests pass; run `tools/review/build-review.sh tools/review/stress.js` before a release;
  - the gear on hover and a real click on it in the Mac app (automation can't hover; the probe called `showSettings()` and clicked by script), ⌘, and the menu-bar item by hand, and that the gear and Turn over don't start a window drag;
  - the feel of the turn by hand, the Reduced Motion fade by eye, the back at large sizes by eye (`--u` above 1), a screen narrower than 680 points;
  - VoiceOver on the back; the Tamil wording on the back (drafted here, not reviewed by a fluent reader);
  - idle cost after a turn was not measured (by construction: one animation per turn, no timers, the back's DOM removed when it turns back).

## 24 December 2026: resizing the calendar by its corners

- **Tests:** 49 pass. The new one pulls the same sheet, as fractions of its size, at 0.6×, 1× and 1.8×: it comes off on the same frame and the grabbed point moves the same way (within 0.01 px of simulation), so the tear doesn't depend on the calendar's size.
- **Sizes, by eye** (review copy, resized through `$REVIEW_DIR/width`, see `tools/review/build-review.sh`): 460, 680 and 900 points wide. The board's border and padding, the staples, the page edges and Back to today scale with the sheet; the sheets are typeset again sharply after the resize. At 460 a falling sheet in the screen-wide overlay is the same size as the sheet on the pad.
- **Stress probe** (review copy, overlay off so sheets stay in the window): at 680 and 740 wide, 4 runs, 0 of 100 failed. At 460 wide, 6 runs: the first three had 1, 1 and 2 pulls that didn't commit (the owner was working in other apps and Spaces at the time), the last three had none. The earlier records show the same occasional miss at the default size, so this is not counted against the size, but it is not explained either.
- **Seen in passing:** while the probe tore sheets and the owner was in another Space, falling sheets were drawn over that Space (the calendar itself was not on it). Real tears need the calendar in front of you, so this needs a Space switch in the middle of a fall; "a full-screen app's Space" was already listed as unverified.
- **Later the same day,** two more changes from the owner's hand test: the overlay is raised above the calendar after each mouse-down (a grabbed sheet showed behind the next one while another was still falling), and the board's top and the stack's top drag the window. Tests: 49 pass; the app and the review copy built. Neither was reproduced or checked by automation: both need real clicks on the window (synthetic pointer events don't bring a window forward or start a window drag). The owner tried both by hand in the review copy: "Both work". The cause of the first was read from the code: the overlay was ordered front once, and never again.
- **By hand:** the corner drag follows the real mouse, which automation can't drive; the owner resized the review copy by its corners ("this is good").
- **Not verified:** the grips with the board off (top corners only), a second display, and the limit at the screen's height by hand (on a 1080-point screen the calendar with its board can grow from 680 to about 755 points wide).

## 23 December 2026 (later): the torn edge of a sheet in motion

- **Reproduced:** in a review copy with `tools/review/fall-probe.js`, a screen capture of a falling sheet showed a pale band with a straight top above the jagged line. The picture the overlay received (900 × 638) was read back in Swift: the rows above the tear line had alpha 242 to 251, not 0.
- **Cause:** `renderSheet` cut the band with `destination-out` and the fill style left by `paper()`, the grain pattern, which is almost clear.
- **After the fix:** the same capture shows the jagged edge as the sheet's top, with no band. The pad at rest looks as before (the stub fringe covers that strip).
- **Tests:** 48 pass after `npm run fit` (11,348 texts, none that don't fit). Stress probe (review copy, overlay on): 0 of 25 failed, idle end state.
- **Not verified:** the browser preview and the website demo by eye (same `renderSheet`, so the same cut); the release build was built but only the review copy was run.

## 23 December 2026: a sheet in motion is drawn across the whole screen

- **Tests:** 48 pass (5 new, for the hand-over in `tests/tear-controller.test.mjs`).
- **Looked at:** captures of the overlay window alone during scripted tears in the review copy: the still-attached sheet mid-pull, the curled sheet falling, its front and its plain back, on a transparent background. The owner tore by hand in the review copy ("seems to be working good now").
- **Stress probe** (review copy, 25 tears), overlay on: 4 clean runs (0 failed), 1 run with 1 failed pull, and 2 runs that stalled partway (19 and 24 of 25 after 3 minutes) in one batch around midnight. The runs straight after (three with the overlay and two without, with a counter on `visibilitychange`) were clean and the page was never hidden, so the stall was not reproduced and its cause is not known. A window that is covered stops animating (AGENTS.md), which would look like this.
- **Stress probe, overlay off** (`window.DAYLEAF_FALL_OVERLAY = false`): 5 runs, 0 failed.
- **Earlier the same session**, before the overlay moved into the app: with the page's hook present but off, 9 runs had 4 failed pulls in 225 (every sheet did come off); 3 runs of the commit before had none. The 22 December entry saw the same odd failure without any of this.
- **Idle:** see docs/PERFORMANCE.md: nothing left running after tears through the overlay; the app process holds about 23 MB more.
- **Fold recorder** (`tools/review/fall-probe.js`): in 13 hand tears by the owner, the sharp folds were all at the grabbed point while the sheet was attached (docs/TEAR.md, "Known gaps").
- **Not verified:** the release build (`./build-mac.sh` built, but only the review copy was run); "Behind app windows" and "Keep above" levels by eye (the review copy runs floating); several displays; a full-screen app's Space; moving the calendar while a sheet is up (the overlay re-aims each frame, untested); x86_64.

## 22 December 2026: the offset-print look

- **Tests:** 43 pass. The fit report was regenerated in WebKit: 11,348 texts, none that don't fit.
- **Looked at:** English, a red Sunday and Tamil at 2x, and a 520 px window at 1x, in headless Chrome; the shipped page in WebKit from `file://`.
- **Stress probe** (review copy, 25 tears): one run had 1 failed pull, the next 0. The previous commit, run the same day with the same probe, also had 1, so the odd failure is not from this change (it was 0 of 25 on 10 Dec; not investigated). Frame gaps over 40 ms in 25 tears: 43 and 68 ms with the new look, none before.
- **Idle:** 0.00 s over 60 s in the app and its three WebKit processes.
- **Matte paper and the board-free icon (later the same day):** stress probe 0 of 25 failed, one frame gap over 40 ms (45 ms). The page was rendered in WebKit from the built app. The icon macOS assigns to the app was drawn at 128, 64 and 32 pt on light and dark: nothing is cut off by the rounded corners and the year is legible at 32 pt.
- **Menu-bar icon (same day):** the app's drawing code rendered 1 to 31 and the update dot at 1x and 2x on light and dark; all legible. In a throwaway copy, the real status button was set to 22, was redrawn after a day-change notification posted from a background thread, and gained and lost the update dot; its VoiceOver label gives the full date. Idle: 0.00 s of CPU over 55 s in the app and its three WebKit processes.
- **Not verified:** the feel of a tear by hand with the new sheets, the icon in Launchpad, the menu-bar icon seen on the real menu bar (macOS hosts it outside the app, so it could not be captured), a real midnight, and Intel.

## 10 December 2026: Back to today, and no controls under the calendar

- `npm test`: 43 pass (the ritual tests now cover `offToday`; a stored future day still clamps to today).
- **Browser** (dist, in-app browser): a fresh state tore 9 → 10 → 11 → 12 Dec by keyboard; the button showed from 11 Dec; storage kept 10 Dec. A state 3 sheets behind showed the button low in the artwork (screenshot checked); clicking it moved to 10 Dec, saved it with undo 7 Dec, and faded it out; ⌘Z went back to 7 Dec. The bar under the calendar is gone.
- **Mac review copy** (board off, so the strip layout): from 39 sheets behind, the button showed; clicking it went to 10 Dec; two real-WebKit pointer tears went to 11 and 12 Dec with the button shown; clicking it returned to 10 Dec, and the saved state stayed 10 Dec.
- **Stress probe:** `"fails":0`, 25 of 25, ending idle.
- **Later the same day** (owner's rounds of feedback): the button became an embossed paper label with a gold rim that fades in with one gold glint (probe: the glint ran once and stopped at rest), and the way back became a rewind of the tear. Review-copy probes: back from 3 sheets ahead, 3 sheets rose in turn and the day ended on 10 Dec; catching up from 5 behind, 5 sheets fell away in turn and the day ended on 10 Dec; the animated sheets were removed both times.
- **Not verified:** the fade's feel by eye in the Mac app (screen capture of the window isn't permitted here), the website embed after the change, VoiceOver reading the hidden sheet text.

## 10 December 2026: first signed release candidate and idle cost (#6)

- **Signing:** a new Developer ID Application certificate (Karthik Mahadevan B.V., 9PM25HR9FX, valid to Jan 2028) was created from a request made on the build Mac. Double-clicking the `.cer` did not make a usable identity; `security import` into the login keychain, with Apple's Developer ID G2 intermediate, did (`security find-identity -v -p codesigning`: 1 valid).
- **`tools/release/release.sh`** ran for the first time: tests 43 pass, universal build 0.9.0 (37), notarization Accepted, ticket stapled, `spctl`: `source=Notarized Developer ID`. A copy unzipped from the release zip and given a quarantine flag also passes Gatekeeper. The app carries `SUPublicEDKey`, and the zip is EdDSA-signed.
- **Published** as the pre-release [v0.9.0-rc.1](https://github.com/Kar-Ma/tear-off-calendar/releases/tag/v0.9.0-rc.1); the zip downloaded back from GitHub is byte-identical. `releases/latest/download/...` still 404s, as intended for a pre-release. The appcast entry was not committed.
- **Idle cost, release build:** 0.00 s over 70 s at steady state across the app and its three WebKit processes (the first 70 s after launch read 0.08 s); ~238 MB summed RSS.
- **After interaction** (review copy, probe with sound on): WebGL released 5 s after a hover alone, audio suspended within 3 s of the last tear and WebGL released within 25 s; then 0.00 s over 60 s in the WebKit processes. All three tears committed.
- **Fixed:** `tools/review/build-review.sh` had not been updated for Sparkle and would no longer compile; it now links Sparkle and signs ad hoc without the hardened runtime (as `build-mac.sh` does).
- **Not verified:** the Intel slice (Rosetta is not installed on the build Mac) [#4](https://github.com/Kar-Ma/tear-off-calendar/issues/4); the release build's first launch on a clean Mac, and the update window on screen.

## 10 December 2026: auto-updates (Sparkle)

- Sparkle 2.10.1 downloaded from its GitHub release (owner's OK); SHA-256 `1a856d2a…cf27` matches the digest GitHub publishes for the asset.
- `./build-mac.sh`: universal build with Sparkle embedded; `codesign --verify --deep --strict` passes; the binary links `@rpath/Sparkle.framework`.
- **Found and fixed:** the first test build crashed at launch: dyld refused Sparkle ("mapping process and mapped file (non-platform) have different Team IDs"), the hardened runtime's library validation with ad-hoc signatures. Ad-hoc builds now sign without the runtime; Developer ID builds keep it.
- **`tools/release/update-test.sh` passes:** the 0.0.1 build, pointed at a local appcast, found 0.0.2, downloaded it, accepted its EdDSA signature (throwaway key) and replaced itself on disk; the replaced app's signature verifies. It did not relaunch in this silent install-now path (the test's own delegate hook); the normal path, through Sparkle's window, was not exercised.
- **Idle cost:** at rest over 60 s, the app plus its WebKit processes used 0.00 s with the updater running and 0.01 s without.
- `npm test` 43 pass.
- **The real update key** was created in the owner's login keychain (`generate_keys`); a signature made with it verifies against `native/sparkle-public-key.txt` (checked with Node's Ed25519). Only Developer ID builds carry it; an ad-hoc build's Info.plist has no `SUPublicEDKey`.
- **Not verified:** a Developer ID-signed update (needs the owner's certificate); Sparkle's update window and the gentle-reminder badge on screen; an update from a real GitHub Release and the live appcast.

## 10 December 2026: release preparation and the website

- `npm test`: 43 pass. The pad test is replaced by one that loads an old save with `pad`, `padDay` and `padUndo` and checks the daily calendar is untouched.
- `./build-mac.sh` builds a universal binary (`lipo -archs`: x86_64 arm64) with the new bundle id, the icon and version 0.9.0 (build 30).
- **Stress probe in real WebKit** (review copy, now in practice mode): `"fails":0`, 25 of 25, ending idle (busy false, 2D sheet visible).
- **Website** (`npm run site`, served locally, checked in the in-app browser): the embedded calendar loads with no console errors; a first visit shows yesterday (9 Dec) and Tear sheet revealed today (10 Dec) with Undo; at 375 px wide there is no sideways scroll and the frame resizes to the calendar (606 px).
- **Not verified:**
  - The release app was not opened by hand. The first-launch popover, the About panel, Open at login (including after a real log-in) and the defaults migration have not been seen working.
  - The x86_64 slice has not run on an Intel Mac or under Rosetta.
  - `tools/release/release.sh` has not run: there is no Developer ID yet. Only its syntax was checked (`sh -n`).
  - The GitHub Pages workflow has not run (the repository is private and Pages is not enabled).

## 10 November 2026: the sheet layout as data

- **Pixels unchanged:** before the change, 160 sheets (every 9th day from 1 Nov 2026, English and Tamil, scales 1 and 2, with a pack switch in the history) were rendered in headless WebKit and their pixels hashed. The hashes were identical twice in a row before the change, and identical after it.
- `npm test`: 43 pass, including the four new layout tests.
- **The checks catch problems:** narrowing the Embrace block to 120 units made the test report a stale fit report, and `npm run fit` then listed 4 items that no longer fit (one cut off). Moving the forecast down 30 units failed the geometry test ("forecast (en) crosses the line 526,790,1174,790"). Both were reverted.
- **Fit check today:** 11,348 texts measured, none fails; 1,648 shrink a little (English wisdom, riddles and long dates), none below 0.75.
- **Review page:** `fitAll()` gives the same results as before (English Kurals: 311 fit, 279 shrunk); fit labels show per field.
- `npm run build` and `./build-mac.sh` succeed.
- **Not verified:** the Mac app was rebuilt but not opened by hand; the pixel comparison ran in the same WebKit engine, not inside the app's window.

## 9 November 2026: content packs and the drafting pipeline

- `npm test`: 39 pass. New tests in `tests/packs.test.mjs`:
  - every shipped pack is valid and listed in `content/index.js`;
  - defaults exist per block and language;
  - the validator catches duplicate ids, missing sources, over-budget text and near-duplicates, while drafts and rejected items don't fail the build;
  - a puzzle-pack switch shows no stray answer and earlier sheets keep their pack;
  - a re-switch replaces later choices;
  - unknown packs fall back to the default, and invalid choices are dropped on load;
  - schedule and rotation pick the right items.
- Existing tests still pass after moving the content into packs, including consecutive-day uniqueness and answer pairing across year ends.
- **Browser preview:** the sheet and the readable text show the same content as before, with no console errors.
- **Mac app:** rebuilt; a review-copy probe read the sheet text from real WebKit.
- **Drafting script:**
  - `--dry-run` printed the prompt.
  - `--from-json` in a scratch copy: an invented quote was dropped as "not found in source", a quote spanning a line break in the source was accepted, a duplicate riddle was dropped, and a new pack was created and registered in `content/index.js`.
- **Review page** (against the scratch copy): drafts render on the sheet; `A` approved and moved on, and the file was updated; editing re-rendered live and autosaved; an overlong passage showed as shrunk 40→17. That is now flagged "too long".
- **Not verified:**
  - **a live call to the Claude API:** there are no Anthropic credentials on this machine, so the request shape (structured output, adaptive thinking, the default refusal fallback) is unexercised;
  - the Settings pack picker, because no block has two shipped packs yet (switching logic is covered by the tests);
  - Tamil fit in the review page.

## 4 November 2026: Phase 0 fixes after Codex's review

- `npm test`: 32 tests pass, including new ones for newest-copy hydration and for releasing WebGL after a hover.
- Browser preview: pad off → practice → pad on → pad off switches cleanly between modes, and the right buttons show each time. Sheet checked by eye in English and Tamil: headings readable, Kural centred, nothing overflows.
- Native review copy, reload probe: switch the board off, reload the document. The board stays off, and the injected `DAYLEAF_STATE` matches it. Before the fix it came back on (Codex reproduced this).
- Native review copy, stress probe (now switches the pad on itself): this build reported 6, 6 and 7 non-committing pulls out of 25. The **unchanged `5a37995` build reported 3 and 6 on the same machine and day**, and Codex measured 0 on its machine. Every run ended idle (busy false, overlay hidden, 2D sheet visible), and the pad advanced about 28 days per 25 attempts. That points to probe timing (the 80 ms check after release) rather than broken tears. It is not resolved: re-baseline the probe before trusting it as a pass/fail gate.
- Not checked: crash recovery by actually killing WebContent, and a real hover with a real cursor (synthetic events only).

## 2 November 2026 (late): sound and sheet design after the fourth hand test

- `npm test` runs 30 passing tests. The new one checks the day note: observances, date facts, and that consecutive fact days differ.
- Checked on screen in the review copy (2027 pad, 21 Mar): "WISDOM OF THE DAY", muted headings, "TODAY IS World Poetry Day", and "World Water Day" on the next sheet.
- **Not verified:** the new sound by ear. The design follows the analysis in docs/TEAR.md.
- **Corner bow:** checked on screen in the review copy, where the sheet bows out with its front facing you. The stress probe (25 mixed tears with peek lifts) had 0 failures and ended idle.

## 2 November 2026 (night): after the third hand test ("after a few pages nothing tears")

- **Reproduced in the real WebKit view** (review copy) with a stress probe of 25 mixed tears: both corners, slow and fast, partial-then-re-grab, holds, and grabs while the last sheet was still falling.
  - 22 of 25 failed after a few tears.
  - The live simulation (`DAYLEAF_DEBUG.sim`) showed `pinLoad` = NaN.
  - The cause was a zero or negative frame step (see docs/TEAR.md).
- **After the fix:** three stress runs with different seeds had 0 failures, ending idle with the 2D sheet shown (Jan 3 → Feb 1, and on through March and April).
- **Automated:** `npm test` runs 29 passing tests. New ones:
  - a bad time step doesn't produce NaN;
  - frame timestamps that are early or equal don't break tearing;
  - today's sheet lifts only part of the way;
  - the 2027 pad's state.
  - The previous controller fails the controller tests through the zero-step path.
- **Checked on screen in the review copy:**
  - the 2027 pad, with "APRIL" (no year), "YOUR THOUGHT OF THE DAY" and "Thirukkural 391";
  - Reset to 1 January (padDay became 2027-01-01);
  - the limited peek on today's sheet in daily mode.
- **Not verified:** real-cursor tearing by hand, sound by ear (the wind loops are removed in code), haptics.

## 2 November 2026 (evening): after the second hand test ("it hangs after one tear")

- **Reproduced:**
  - **Browser:** a sheet crumpled into a knot at the grabbed corner and stayed stuck.
  - **Node:** corner pulls squashed edges by up to 85 %.
  - **Review copy:** a probe read the live simulation and showed the first row of cells flipped over the binding, with the cell tilt reading 178°.
  - **Code reading:** the frame loop stepped only one simulation, so grabbing the next sheet while the last one was still falling froze it in your hand.
- **Automated:** `npm test` runs 25 passing tests. New ones:
  - a sideways pull doesn't squash or fold the paper;
  - no cell flips;
  - the tear controller with DOM stubs: two tears back to back, then back to rest with no animation loop. This test fails on the previous controller.
- **Real WebKit (review copy):** pointer events were scripted from a probe, with animation at 53–75 fps.
  - Three tears 300 ms apart went 28 → 31 Oct and ended idle, with the overlay hidden and the 2D sheet shown.
  - The partial tear → hold → throw sequence ended idle on 29 Oct.
  - A flat held sheet lined up exactly with the 2D sheet.
- **Not verified:**
  - Real-cursor tearing. Background automation drags reach the window but not the web page, and automation sends a mouse-down at (−1, −1), now ignored.
  - Feel by hand, sound by ear, haptics.

## 2 November 2026 (later): fixes after the owner's first hand test

- **Automated:** `npm test` runs 21 passing tests. Four are new: a 40 px tug doesn't tear, a tear stalls when the hand stops, a held torn-off sheet doesn't shake, and a throw is capped and follows the hand. Physics costs ~0.5 ms per frame.
- **Feel, measured in Node** (scripted pulls on a 622 × 440 sheet; old → new):
  - Slow pull down and across: first break 28 → 73 px, torn off 85 → 268 px.
  - Straight down: 33/80 → 68/150 px.
  - Stopping at 30 % torn: ran on to 100 % in 0.75 s → stays at about 48 % after 2 s.
- **Settings:** reproduced in a Dock-visible review copy with a real click; the log showed "Window move completed without beginning". After the fix the same click opened Settings.
- **Browser preview:** checked by eye:
  - lifting a corner, a partial tear, a torn sheet held at the cursor, and a throw;
  - the edge fade at the window border;
  - a tear surviving a momentary hide caused by a screenshot.
- **Not verified:** the feel by hand (that's next, with the owner), sound by ear, haptics, and the Settings fix in the menu-bar build itself (it was verified in the review copy built from the same source).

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
  - A frame costs under 2 ms; measured ~0.35 ms (~0.5 ms after the later fixes).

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

- Found and fixed three bugs: a date font fallback caused by a render-cache race, a tear freezing when the window is covered, and empty overlay compositing on hover. The details are in commit `0dff8df`.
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
