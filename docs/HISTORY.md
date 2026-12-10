# Development history

This is a reconstructed decision record from the project conversation, not a verbatim transcript or a fabricated Git history. Work occurred on 2 November 2026; the repository begins with a handoff snapshot.

1. User supplied three Tamil daily-sheet calendar references and described the childhood ritual, density, festival colours, sayings and horoscopes. Wanted a secular, enjoyable digital interpretation.
2. User supplied a Claude research/concept document as reference only. Its Kizhi name was rejected; broader appeal was important.
3. Early HTML appearance was rejected as too generic and insufficiently related to Tamil calendars. Subsequent date hierarchy/grid was an improvement.
4. Material studies explored matte paper, board, Indian motifs, and alternative content. One study incorrectly made the paper taller. User clarified that only the board should be taller and that the page should remain dense and landscape.
5. Content grid discussion established a dense multi-cell structure with flexible future revisions.
6. Mac-first build planning considered shared web rendering/Tauri. Actual implementation used Swift/AppKit + WKWebView because Swift tools were available.
7. First native prototype used large date, a Kural strip, discovery, riddle, vocabulary, forecast, Small Pleasures, reverse answer, practice mode, board/stack and English/Tamil.
8. User reported the tear not working. Inspection found normal mode deliberately blocked today, making the main gesture unhelpful on a fresh install.
9. Latest functional revision moved Kural into discovery, removed under-date text, removed flipping, moved answers onto next date, added Embrace/Avoid, rewrote predictions, strengthened texture/depth, allowed today's tear and added Undo.
10. User requested the name **Tear Off Your Calendar**, full documentation and GitHub sharing for Claude's independent review. Internal persistence names remain compatible.

## Archived artifacts

- history/dayleaf.html: earlier standalone HTML mockup, not the latest app.
- history/dayleaf-material-study.png and prompts: generated material explorations.
- history/dayleaf-content-directions.png and prompt: rejected taller-paper exploration. Do not implement its aspect ratio.
- history/dayleaf-design-notes.txt: dated intermediate notes; several content choices are superseded.
- The supplied Claude research and the three reference calendar photos (`docs/references/`) are kept only in the private development repository (`Kar-Ma/tear-off-calendar-dev`); the photos are third-party images that can't be redistributed (docs/RELEASE.md, "Hosting").

Temporary fetched web-page bodies and one-off editing scripts were not committed. Their useful source pointers and design implications are summarized in SOURCES.md and this documentation. Installed dependencies and generated binaries belong outside source history.

11. User shortened the final name to **Tear Off Calendar**. App display names, package name, repository, documentation, and preview release were updated.

12. The owner asked Claude to review the Codex build objectively, then to fix what it found. The priorities were the tear's physics, look and sound, zero idle resource use, and thorough documentation and commit messages so Codex can continue the work. Work happened on branch `feat/physical-tear-and-review-fixes`:
    - formatting;
    - the morning ritual and content schedule;
    - the physically simulated tear with sound and haptics;
    - native fixes;
    - fixes found by driving the native app with a real mouse;
    - documentation (TEAR.md, PERFORMANCE.md, AGENTS.md, CHANGELOG.md).
13. `history/kizhi.html` is Claude's earlier single-file concept prototype from the same day (research write-up plus a 2D DOM tear). It's archived for reference. Its ideas, such as the pinned-pivot tear, the missed-days bundle and the birthday sheet, aren't requirements.
14. The owner hand-tested the app five times on 2 November and Claude fixed what each round found. These rounds covered:

    - tear firmness and paper stiffness;
    - the hang after one tear;
    - the NaN that stopped all tearing;
    - wind sound and flutter;
    - peek limits;
    - the sound;
    - the corner bow;
    - sheet wording.

    A 2027 test pad with Reset was added at the owner's request. The owner then signed off the mechanics ("this seems good for now"), and the branch was merged to `main`. docs/HANDOFF.md has the round-by-round account.
