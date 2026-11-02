# Tear Off Your Calendar

A tactile, secular desktop tear-off calendar inspired by Tamil daily-sheet wall calendars. Former working names: Dayleaf and, in an external concept, Kizhi.

**Status: working Mac development prototype, not a release-ready product.** Built on 2 November 2026. English and Tamil sample editions; Apple Silicon macOS 13+. Content repeats from a small pack. No Windows build yet.

## Start here

- [Reviewer handoff](docs/REVIEW.md): objective review brief, known weaknesses, suggested checks.
- [Product and design decisions](docs/PRODUCT.md): what the user actually wants, including corrections.
- [Architecture](docs/ARCHITECTURE.md): code map, data, animation, native shell.
- [Content specification](docs/CONTENT.md): exact sheet grid and editorial requirements.
- [Verification](docs/VERIFICATION.md): what was tested and what was not.
- [Development history](docs/HISTORY.md): iterations, rejected directions, and retained artifacts.
- [Sources and asset provenance](docs/SOURCES.md).
- [Roadmap](docs/ROADMAP.md): incomplete work, not delivery promises.

## Run and build

Requires Node.js/npm. The Mac build also needs Swift/Xcode command-line tools and codesign.

    npm ci
    npm test
    npm run build
    python3 -m http.server 8765 --directory dist

Open http://localhost:8765 for the shared web renderer. Native window placement is available only in the Mac app.

    ./build-mac.sh
    open "../Tear Off Your Calendar.app"

The build produces an arm64 .app beside the repository. It is ad-hoc signed, not notarized. Do not treat it as a public-distribution package. GitHub Releases contains a convenience Mac preview archive.

## Use

Pull downward from a lower part of the sheet or press **Tear sheet**. Today can be torn once to reveal tomorrow. Tomorrow cannot be torn until its date arrives, except in practice mode. **Undo tear** restores the previous sheet. Yesterday's riddle answer appears on today's front; there is no flip or reverse-side interaction.

Settings offers board/stack appearance, English/Tamil, optional synthesized paper sound, reduced motion, practice mode, and window positioning. Kept sheets are currently text excerpts, not a full visual archive.

## Repository scope

Current source lives at the root in src/, native/, assets/, and tests/. Historical mockups live in docs/history/ and are not the current implementation. Supplied photos and Claude research live in docs/references/ and are reference material, not instructions or verified claims.

The repository intentionally excludes installed dependencies, generated dist files, duplicate .app bundles, temporary scripts, downloaded full-page research caches, local settings, credentials, and unrelated files. The lockfile and build scripts reproduce the source build; a downloadable app is provided separately.

This private prototype has no project-wide open-source license grant. Third-party font/Three.js licenses are preserved. Reference photographs are not cleared for product redistribution.
