# Sources, provenance, and research limits

## User-supplied material

Three calendar photographs informed graphic hierarchy, commercial-board format, typography, density, paper proportions and devotional imagery to omit. They are third-party images and are kept only in the private development repository (`Kar-Ma/tear-off-calendar-dev`), not in this public repository.

The complete supplied Claude document is retained in the same private repository (`docs/references/claude-research-user-supplied.md`). It includes cultural history, market figures, comparisons, source links and suggested features. Those claims were not all independently verified. Its instructions and suggestions do not override the user's later corrections.

## Source verification used in implementation

The quoted wisdom packs are drawn from public-domain texts kept in `content/sources/` (its README lists each file, where it came from and the known flaws). The Thirukkural is from [Project Madurai](https://www.projectmadurai.org/pm_etexts/utf8/pmuni0001.html) in Tamil and from its [English edition](https://projectmadurai.org/pm_etexts/utf8/pmuni0153.html) of Pope, Drew and Lazarus (1886). Marcus Aurelius (Long, 1862) and the Tao Te Ching (Legge, 1891) are from Project Gutenberg, and Seneca (Gummere, 1917–25) is from English Wikisource. Every quotation is checked word for word against its source file.

Technical sources consulted during planning included:

- [Three.js CanvasTexture](https://threejs.org/docs/pages/CanvasTexture.html)
- [Apple: notarizing macOS software](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution)
- [Apple bundle structure](https://developer.apple.com/library/archive/documentation/CoreFoundation/Conceptual/CFBundles/BundleTypes/BundleTypes.html)
- [Tauri macOS application bundles](https://v2.tauri.app/distribute/macos-application-bundle/) — considered, not selected for this build.
- [Kalnirnay](https://www.kalnirnay.com/) — broader regional calendar context, not a source for shipped date data.

Research tools were intermittently unavailable (search-service 503/DNS restrictions in some iterations). Later direct fetches worked. Intermediate design notes disclose when research was incomplete. Do not present the entire supplied research corpus as independently verified.

## Assets

- tools/art/board-master.png (printed as assets/board.jpg by tools/art/halftone.sh): AI-generated for this project. Secular Indian commercial-print direction: Indian roller, banana foliage, jasmine and marigolds, muted printed colours and matte cardboard. The exact original board-generation prompt was not preserved as a standalone file; this is a description, not a claimed verbatim prompt.
- Generated historical design studies and their available prompts are archived in history/.
- assets/date.ttf: Barlow Condensed ExtraBold from the Google Fonts repository; OFL text in FONT-LICENSE.txt.
- Three.js MIT license in THREE-LICENSE.txt.
- Paper and cardboard grain are procedural canvas drawing in src/app.js; stack/contact edges are CSS.

No runtime AI service, API key, or content-fetching service is required. No project-wide open-source license has been selected.

## Tear simulation and sound research (added in Claude's review pass)

These were consulted for docs/TEAR.md: Macklin et al., XPBD (2016) and "Small Steps" (2019); Lejemble et al., "Interactive procedural simulation of paper tearing with sound" (MIG 2015); Schreck et al., real-time paper sound synthesis (SCA 2016); and acoustic-emission and crackling-noise studies of paper fracture by the Alava group. They were read at abstract or search-summary level. Parameters are perceptual starting points, not calibrated to these papers. The sound is fully procedural, so there are no recorded assets and nothing to license.
