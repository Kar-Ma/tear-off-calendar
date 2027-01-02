# Release: getting to a public beta (December 2026)

**Target:** a free public beta, version 0.9.0, live on **1 January 2027**. A tear-off calendar that goes live on New Year's Day is the launch hook. Mac only; English and Tamil.

**Where it lives:** everything on GitHub. The website is on GitHub Pages and the downloads are on GitHub Releases. Sparkle's update feed will be on Pages too.

## The plan to 1 January

Tracked on GitHub: the **[0.9 public beta milestone](https://github.com/Kar-Ma/tear-off-calendar/milestone/1)**, one issue per step. Issues labelled `owner` need the owner (accounts, sign-off, decisions); `help wanted` ones are open to contributors.

The critical path is **Developer ID ([#1](https://github.com/Kar-Ma/tear-off-calendar/issues/1)) → signed release candidate ([#12](https://github.com/Kar-Ma/tear-off-calendar/issues/12)) → QA by hand ([#5](https://github.com/Kar-Ma/tear-off-calendar/issues/5)) → final release → launch ([#13](https://github.com/Kar-Ma/tear-off-calendar/issues/13))**. Apple's enrolment can take a few days, so it starts first.

**Week 1, 10–16 December: unblock and build**

- Owner: enrol for the Apple Developer ID [#1](https://github.com/Kar-Ma/tear-off-calendar/issues/1); pick the support platform [#11](https://github.com/Kar-Ma/tear-off-calendar/issues/11).
- Claude: Sparkle 2 auto-updates [#2](https://github.com/Kar-Ma/tear-off-calendar/issues/2); check the new native features in the real app [#3](https://github.com/Kar-Ma/tear-off-calendar/issues/3); re-measure idle cost [#6](https://github.com/Kar-Ma/tear-off-calendar/issues/6); social preview card and tear video [#10](https://github.com/Kar-Ma/tear-off-calendar/issues/10).
- Contributors: fluent Tamil review [#8](https://github.com/Kar-Ma/tear-off-calendar/issues/8); day-note check [#9](https://github.com/Kar-Ma/tear-off-calendar/issues/9); Intel Mac run [#4](https://github.com/Kar-Ma/tear-off-calendar/issues/4).

**Week 2, 17–23 December: release candidate**

- Signed and notarized 0.9.0 release candidate around 20 December [#12](https://github.com/Kar-Ma/tear-off-calendar/issues/12).
- QA by hand on it, above all sleep across midnight [#5](https://github.com/Kar-Ma/tear-off-calendar/issues/5); sound by ear [#7](https://github.com/Kar-Ma/tear-off-calendar/issues/7).
- Fix whatever QA finds.

**Week 3, 24–31 December: final**

- Final v0.9.0 on 30–31 December, published on GitHub Releases with its appcast entry [#12](https://github.com/Kar-Ma/tear-off-calendar/issues/12).
- From a second Mac: the website's Download button, no Gatekeeper warning, first launch on yesterday's sheet.

**1 January: launch** [#13](https://github.com/Kar-Ma/tear-off-calendar/issues/13): the tear video and the link, a reply to the people who asked for it, and a call for contributors.

**After launch** (label `after launch`): bring your own pack [#14](https://github.com/Kar-Ma/tear-off-calendar/issues/14), more languages [#15](https://github.com/Kar-Ma/tear-off-calendar/issues/15), more wisdom packs [#16](https://github.com/Kar-Ma/tear-off-calendar/issues/16), accessibility [#17](https://github.com/Kar-Ma/tear-off-calendar/issues/17), personal dates [#18](https://github.com/Kar-Ma/tear-off-calendar/issues/18), more boards [#19](https://github.com/Kar-Ma/tear-off-calendar/issues/19), Windows [#20](https://github.com/Kar-Ma/tear-off-calendar/issues/20).

## Status

| Item                                                               | Status                                                                                                                                                                                                                                                                  |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Release bundle id `io.github.kar-ma.tear-off-calendar`, migration  | Done (10 Dec). Prototype progress is copied once on first launch. Not seen working yet [#3](https://github.com/Kar-Ma/tear-off-calendar/issues/3).                                                                                                                      |
| Version from `package.json` (0.9.0), build number = commit count   | Done                                                                                                                                                                                                                                                                    |
| Universal binary (arm64 + x86_64)                                  | Done. Not yet run on an Intel Mac or under Rosetta (not installed on the build Mac) [#4](https://github.com/Kar-Ma/tear-off-calendar/issues/4).                                                                                                                         |
| App icon (`tools/icon/make-icon.sh` → `assets/AppIcon.icns`)       | Done. The owner's approved 2027 marigold (Soft Offset); `tools/icon/marigold-master.png` is the master; the script composes the icon and derives sizes.                                                                                                                 |
| About panel, Open at Login, first-launch hint                      | Done. Not yet checked by hand [#3](https://github.com/Kar-Ma/tear-off-calendar/issues/3).                                                                                                                                                                               |
| 2027 test pad removed                                              | Done. The stress probe uses practice mode instead.                                                                                                                                                                                                                      |
| Public repository, website on Pages, Checks workflow               | Done (10 Dec): https://kar-ma.github.io/tear-off-calendar/                                                                                                                                                                                                              |
| Open project: licences, CONTRIBUTING, templates                    | Done (10 Dec)                                                                                                                                                                                                                                                           |
| Website demo                                                       | Fixed: every visit starts three sheets back and never saves.                                                                                                                                                                                                            |
| Developer ID signing and notarization (`tools/release/release.sh`) | Done (10 Dec). New Developer ID certificate (valid to Jan 2028); release candidate [v0.9.0-rc.1](https://github.com/Kar-Ma/tear-off-calendar/releases/tag/v0.9.0-rc.1) is notarized and passes Gatekeeper [#12](https://github.com/Kar-Ma/tear-off-calendar/issues/12). |
| Sparkle updates                                                    | Done (10 Dec): tested end to end; the real key signs releases. The owner still has to back up the private key.                                                                                                                                                          |
| Download button                                                    | Works: [v0.9.0](https://github.com/Kar-Ma/tear-off-calendar/releases/tag/v0.9.0) was published on 28 Dec 2026 (build 49, notarized), with its appcast entry.                                                                                                            |
| Sound                                                              | Off by default. Still to judge by ear [#7](https://github.com/Kar-Ma/tear-off-calendar/issues/7).                                                                                                                                                                       |
| Tamil fluent review                                                | Open to contributors [#8](https://github.com/Kar-Ma/tear-off-calendar/issues/8). The website and Settings say it is still being reviewed.                                                                                                                               |
| Feedback route                                                     | GitHub Issues (the bug template asks for the app and macOS versions).                                                                                                                                                                                                   |
| "Buy me a filter coffee" link                                      | Owner picks a platform [#11](https://github.com/Kar-Ma/tear-off-calendar/issues/11).                                                                                                                                                                                    |

## Hosting

**Decided 10 December 2026:** this repository, `Kar-Ma/tear-off-calendar`, is **public** and is where work continues: the website (https://kar-ma.github.io/tear-off-calendar/), the releases and Issues (the feedback route).

It was created fresh. The original repository had three third-party calendar images in `docs/references/` from its second commit (a seller's product photo, a calendar printed for a real business with its address, and a watermarked scan). They can't be redistributed, and merged pull requests on GitHub keep old commits even after a history rewrite. So the original was renamed to **`Kar-Ma/tear-off-calendar-dev`** and kept **private** as the archive of pull requests #1–#5 and the reference material, and this repository got the same history with `docs/references/` removed from every commit. Commit hashes therefore differ from the dev repository, and "(#N)" in older merge messages refers to the dev repository's pull requests.

Pages is set to build from **GitHub Actions**. The workflow publishes on every push to `main`. The website's Download button points at `releases/latest/download/Tear-Off-Calendar.zip` (one constant at the bottom of `site/index.html`).

## Launch pictures (the social card and the tear video)

`npm run build && tools/site/media.sh` makes three files in `site/`, which the website workflow publishes:

- `card.png`, 1200×630: the social preview card (`og:image`, by its absolute URL). **GitHub has no API for a repository's social preview**: the owner uploads this file under Settings → General → Social preview.
- `tear.mp4`, 900×1200, about five seconds and 1.6 MB: the sheet for 31 December 2026 torn off, uncovering 1 January 2027. It plays beside the ritual on the website and is the clip for the launch post.
- `tear-poster.jpg`: its first frame.

They are made off screen in headless Chrome from the browser build (`tools/site/capture.mjs`), not in the Mac app: the build Mac's display is 1×, a recording of the screen needs the screen to itself, and the page laid out at twice its size gives a true 2× picture. So the film shows the website's tear, where the sheet falls inside the page; the Mac app's sheet falling across the whole screen is not in it. The pull is real mouse input through the DevTools protocol; the sheets before 31 December are torn first as the look-ahead, and Back to today is hidden because on the morning of 1 January it would not be there. `tools/site/encode.swift` turns the frames into H.264 (AVFoundation; there is no ffmpeg on the build Mac).

## Making a release

One-time setup, with the owner's Apple Developer account (US$99 a year):

1. Create a **Developer ID Application** certificate and install it in the login keychain.
2. Store notarization credentials: `xcrun notarytool store-credentials tear-off-notary --apple-id … --team-id … --password <app-specific password>`.
3. **The update-signing key (once, ever; done 10 Dec 2026, public key committed):** `tools/release/fetch-sparkle.sh && vendor/sparkle/bin/generate_keys`. It stores the private key in the login keychain and prints the public key. Put the public key (just the base64 string) in `native/sparkle-public-key.txt` and commit it. **Back up the private key** (`generate_keys -x <file>`, kept somewhere safe and never committed): if it's lost, existing installs can never be updated again.

Each release:

```
npm pkg set version=0.9.1          # when the version changes
SIGN_IDENTITY="Developer ID Application: … (TEAMID)" tools/release/release.sh
gh release create v0.9.1 release/Tear-Off-Calendar.zip --notes "…"
```

`release.sh` runs the tests, builds a universal app signed with the hardened runtime, notarizes it, staples the ticket, checks it with `spctl`, signs the zip for Sparkle and adds it to `site/appcast.xml`. Commit and push that file after the GitHub Release exists: pushing it is what tells existing installs about the update.

## Updates (Sparkle)

- **Sparkle 2.10.1**, pinned with its SHA-256 in `tools/release/fetch-sparkle.sh`, which `build-mac.sh` runs. It is downloaded into `vendor/sparkle/` (not committed) and embedded in `Contents/Frameworks` without its XPC services (the app isn't sandboxed).
- **The website's public address** is https://karthikmahadevan.com/tear-off-calendar/ (owner, 2 Jan 2027). The pages are still built here and published to GitHub Pages; the owner's portfolio site (`Kar-Ma/portfolio`, `site/vercel.json`) rewrites `/tear-off-calendar/…` to them, so a push to `main` here updates both addresses. The github.io address keeps working and must: it is where installed copies look for updates.
- **Feed:** `https://kar-ma.github.io/tear-off-calendar/appcast.xml`, which is `site/appcast.xml` published by the website workflow. Each item's zip is the GitHub Release asset, with an EdDSA signature the app checks before installing.
- **In the app:** "Check for Updates…" and "Check for updates automatically" in the menu-bar menu; a check once a day by default. A scheduled check that finds an update doesn't open a window: it puts a dot on the menu-bar icon and renames the menu item ("gentle reminders"). Only Developer ID builds carry the public key (`native/sparkle-public-key.txt`); ad-hoc development builds never check and hide both items, so builds from source never replace themselves with a release.
- **Signing:** a Developer ID build signs Sparkle's `Autoupdate`, `Updater.app`, the framework and the app, inside out, with the hardened runtime. Ad-hoc development builds are signed **without** the hardened runtime, because its library validation refuses a framework that isn't signed by the app's own team, and ad-hoc signatures have none (the app crashed at launch, 10 Dec).
- **Testing:** `tools/release/update-test.sh` builds 0.0.1 and 0.0.2 under a test bundle id with a throwaway key, serves a local appcast, and checks that the old app replaces itself. It doesn't touch the real preferences, key or feed.

## QA by hand before launch

- A fresh user account (or `defaults delete io.github.kar-ma.tear-off-calendar`): the first-launch hint appears once, the first sheet is yesterday, one tear reveals today.
- A Mac that ran the prototype: progress carries over.
- **Sleep before midnight and wake after it:** yesterday's sheet becomes tearable without relaunching.
- Open at Login survives a log-out and log-in. Turning it off removes it from System Settings → General → Login Items.
- Send to back and bring to front, from the calendar's button and from the menu-bar menu. A fresh install starts at the back: try a tear, a corner resize and turning the board over there, Spaces, a second monitor, dragging by the header.
- An Intel Mac (or Rosetta: `arch -x86_64` on the binary), and a non-Retina screen.
- The downloaded zip from the website opens without a Gatekeeper warning.
- The tear stress probe: `tools/review/build-review.sh tools/review/stress.js` reports `"fails":0`.
