# Source texts for the quoted packs

Every quotation in a wisdom pack is copied word for word from one of these public-domain texts. `tools/content/draft.mjs --source <file>` rejects any excerpt it can't find in the file. They are kept here so that check can be re-run and anyone can trace a quote to its source. They are not bundled into the app.

Downloaded 10 November 2026 with the owner's permission.

| File                            | What                                                                                                                   | From                                                                                                                                                        |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `thirukkural-tamil-madurai.txt` | Thirukkural, all 1,330 Kurals in Tamil                                                                                 | Project Madurai, [pmuni0001](https://www.projectmadurai.org/pm_etexts/utf8/pmuni0001.html), HTML converted to text; their header is kept as their terms ask |
| `thirukkural-pope-madurai.txt`  | English: G. U. Pope's verse translation (1886), with the prose renderings of W. H. Drew and J. Lazarus                 | Project Madurai, [pmuni0153](https://projectmadurai.org/pm_etexts/utf8/pmuni0153.html), HTML converted to text; header kept                                 |
| `thirukkural-selection.json`    | Which Kurals ship and which English rendering each uses (prose or Pope's couplet), with a reason for each one left out | Claude's per-verse judgement, November 2026 (docs/CONTENT.md)                                                                                               |
| `meditations-long-1862.txt`     | Marcus Aurelius, _Meditations_, translated by George Long (1862): Books I–XII and Long's index                         | Project Gutenberg [#15877](https://www.gutenberg.org/ebooks/15877); the licence header, the introduction and the footer are removed                         |
| `seneca-letters-gummere.txt`    | Seneca, _Moral Letters to Lucilius_, translated by Richard M. Gummere (1917–25), all 124 letters                       | English Wikisource, "Moral letters to Lucilius"; footnotes and page furniture removed                                                                       |
| `tao-te-ching-legge-1891.txt`   | _Tao Te Ching_, translated by James Legge (1891)                                                                       | Project Gutenberg [#216](https://www.gutenberg.org/ebooks/216); the licence header and footer are removed                                                   |

## Known flaws in the Madurai texts

- The Tamil file misprints four verse numbers: 72 is labelled 71, 753 is 752, 781 is 7811 and 1293 is 12983. The packs number verses by their position, which matches the standard numbering.
- In the English file some couplets wrap onto an extra line, and some prose has OCR typos ("{of fighting)", "succee d"). The selection avoids those verses, or uses the other rendering for them.
