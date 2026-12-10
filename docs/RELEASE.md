# Release: getting to a public beta (December 2026)

**Target:** a free public beta, version 0.9.0, live on **1 January 2027**. A tear-off calendar that goes live on New Year's Day is the launch hook. Mac only; English and Tamil.

**Where it lives:** everything on GitHub. The website is on GitHub Pages and the downloads are on GitHub Releases. Sparkle's update feed will be on Pages too.

## Status

| Item                                                               | Status                                                                                  |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| Release bundle id `io.github.kar-ma.tear-off-calendar`, migration  | Done (10 Dec). Prototype progress is copied once on first launch.                       |
| Version from `package.json` (0.9.0), build number = commit count   | Done                                                                                    |
| Universal binary (arm64 + x86_64)                                  | Done. **Not yet run on an Intel Mac.**                                                  |
| App icon (`tools/icon/make-icon.sh` → `assets/AppIcon.icns`)       | Done. A first version drawn in code; replace it if you get a designed one.              |
| About panel with credits                                           | Done                                                                                    |
| Open at Login (menu and Settings)                                  | Done. **Not yet checked across a real log-out and log-in.**                             |
| First-launch hint pointing at the menu-bar icon                    | Done                                                                                    |
| 2027 test pad removed                                              | Done. The stress probe uses practice mode instead.                                      |
| "Development content" note in Settings                             | Replaced with source credits                                                            |
| Website (`site/`, `npm run site`, `.github/workflows/pages.yml`)   | Built and checked locally. **The repository is private**, see "Hosting" below.          |
| Developer ID signing and notarization (`tools/release/release.sh`) | Script written, **untested**: needs the owner's Apple Developer account.                |
| Sparkle updates                                                    | **Not started**: needs the OK to download the Sparkle framework.                        |
| Sound: sign off by ear, or off by default                          | Off by default already. Still to judge by ear.                                          |
| Tamil copy skimmed by a fluent reader                              | Not done. The website and Settings say the Tamil is still being reviewed.               |
| Feedback route                                                     | Not decided (GitHub Issues needs a public repository; otherwise an email or form link). |
| "Buy me a filter coffee" link                                      | Not added. Needs a Ko-fi, Buy Me a Coffee, Gumroad or Lemon Squeezy page.               |

## Hosting

**Decided 10 December 2026:** this repository, `Kar-Ma/tear-off-calendar`, is **public** and is where work continues: the website (https://kar-ma.github.io/tear-off-calendar/), the releases and Issues (the feedback route).

It was created fresh. The original repository had three third-party calendar images in `docs/references/` from its second commit (a seller's product photo, a calendar printed for a real business with its address, and a watermarked scan). They can't be redistributed, and merged pull requests on GitHub keep old commits even after a history rewrite. So the original was renamed to **`Kar-Ma/tear-off-calendar-dev`** and kept **private** as the archive of pull requests #1–#5 and the reference material, and this repository got the same history with `docs/references/` removed from every commit. Commit hashes therefore differ from the dev repository, and "(#N)" in older merge messages refers to the dev repository's pull requests.

Pages is set to build from **GitHub Actions**. The workflow publishes on every push to `main`. The website's Download button points at `releases/latest/download/Tear-Off-Calendar.zip` (one constant at the bottom of `site/index.html`).

## Making a release

One-time setup, with the owner's Apple Developer account (US$99 a year):

1. Create a **Developer ID Application** certificate and install it in the login keychain.
2. Store notarization credentials: `xcrun notarytool store-credentials tear-off-notary --apple-id … --team-id … --password <app-specific password>`.

Each release:

```
npm pkg set version=0.9.1          # when the version changes
SIGN_IDENTITY="Developer ID Application: … (TEAMID)" tools/release/release.sh
gh release create v0.9.1 release/Tear-Off-Calendar.zip --notes "…"
```

`release.sh` runs the tests, builds a universal app signed with the hardened runtime, notarizes it, staples the ticket and checks it with `spctl`.

## QA by hand before launch

- A fresh user account (or `defaults delete io.github.kar-ma.tear-off-calendar`): the first-launch hint appears once, the first sheet is yesterday, one tear reveals today.
- A Mac that ran the prototype: progress carries over.
- **Sleep before midnight and wake after it:** yesterday's sheet becomes tearable without relaunching.
- Open at Login survives a log-out and log-in. Turning it off removes it from System Settings → General → Login Items.
- Window levels (ordinary, behind app windows, above), Spaces, a second monitor, dragging by the header.
- An Intel Mac (or Rosetta: `arch -x86_64` on the binary), and a non-Retina screen.
- The downloaded zip from the website opens without a Gatekeeper warning.
- The tear stress probe: `tools/review/build-review.sh tools/review/stress.js` reports `"fails":0`.
