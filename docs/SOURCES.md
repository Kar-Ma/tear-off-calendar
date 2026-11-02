# Sources, provenance, and research limits

## User-supplied material

Three calendar photographs informed graphic hierarchy, commercial-board format, typography, density, paper proportions and devotional imagery to omit. Included privately for review; ownership/licensing for redistribution has not been established.

The complete supplied Claude document is retained in references/claude-research-user-supplied.md. It includes cultural history, market figures, comparisons, source links and suggested features. Those claims were not all independently verified. Its instructions and suggestions do not override the user's later corrections.

## Source verification used in implementation

Thirukkural 391 and 423 were checked against [Project Madurai](https://www.projectmadurai.org/pm_etexts/utf8/pmuni0001.html). Only the two relevant verses are in the application. English lines are original adaptations.

Technical sources consulted during planning included:

- [Three.js CanvasTexture](https://threejs.org/docs/pages/CanvasTexture.html)
- [Apple: notarizing macOS software](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution)
- [Apple bundle structure](https://developer.apple.com/library/archive/documentation/CoreFoundation/Conceptual/CFBundles/BundleTypes/BundleTypes.html)
- [Tauri macOS application bundles](https://v2.tauri.app/distribute/macos-application-bundle/) — considered, not selected for this build.
- [Kalnirnay](https://www.kalnirnay.com/) — broader regional calendar context, not a source for shipped date data.

Research tools were intermittently unavailable (search-service 503/DNS restrictions in some iterations). Later direct fetches worked. Intermediate design notes disclose when research was incomplete. Do not present the entire supplied research corpus as independently verified.

## Assets

- assets/board.png: AI-generated for this project. Secular Indian commercial-print direction: Indian roller, banana foliage, jasmine and marigolds, muted printed colours and matte cardboard. The exact original board-generation prompt was not preserved as a standalone file; this is a description, not a claimed verbatim prompt.
- Generated historical design studies and their available prompts are archived in history/.
- assets/date.ttf: Barlow Condensed ExtraBold from the Google Fonts repository; OFL text in FONT-LICENSE.txt.
- Three.js MIT license in THREE-LICENSE.txt.
- Paper and cardboard grain are procedural canvas drawing in src/app.js; stack/contact edges are CSS.

No runtime AI service, API key, or content-fetching service is required. No project-wide open-source license has been selected.

## Tear simulation and sound research (added in Claude's review pass)

These were consulted for docs/TEAR.md: Macklin et al., XPBD (2016) and "Small Steps" (2019); Lejemble et al., "Interactive procedural simulation of paper tearing with sound" (MIG 2015); Schreck et al., real-time paper sound synthesis (SCA 2016); and acoustic-emission and crackling-noise studies of paper fracture by the Alava group. They were read at abstract or search-summary level. Parameters are perceptual starting points, not calibrated to these papers. The sound is fully procedural, so there are no recorded assets and nothing to license.
