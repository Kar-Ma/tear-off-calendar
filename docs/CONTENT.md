# Sheet content specification

The current sheet is 1200 × 850 logical pixels; the board is separate and taller.

| Area                             | Position / content                                    | Behaviour                                                               |
| -------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------- |
| Date                             | Top, almost full width                                | Huge D-M-YYYY; black weekdays, vermilion weekends                       |
| Metadata band                    | Month/year · reversed weekday · day of year/days left | Computed Gregorian data, localized names                                |
| Main box                         | Left, beneath band                                    | Thirukkural of the day, number, English adaptation label where relevant |
| Upper right                      | Today's riddle                                        | Short question; no same-sheet answer                                    |
| Lower right within riddle column | Yesterday's answer                                    | Exact answer from contentFor(previous local day)                        |
| Bottom left                      | Embrace / Avoid                                       | Two compact, playful suggestions                                        |
| Bottom right                     | Today's prediction                                    | One humorous, broadly relatable sentence                                |
| Footer                           | Small Pleasures                                       | One small observation                                                   |

## Actual pack

- Seven English entries and two Tamil entries, each with a stable id (`en-towel`, `ta-clock`, …), a riddle, its answer and a small pleasure.
- Seven English Embrace/Avoid pairs and seven predictions; two Tamil pairs and two Tamil predictions.
- Two Thirukkural verses, 391 and 423, checked against Project Madurai. The English lines are original adaptations, not quoted published translations.
- No completed 365/366-day pack, festival dataset or translation corpus yet.

## Scheduling (src/content.js)

A date resolves to content in one of two ways:

1. **An explicit override** in `SCHEDULE[lang][date] = entryId`. This is empty in the development pack. Use it for festivals, anniversaries and hand-placed content.
2. **Otherwise, rotation by `daySerial`** (days since 2000-01-01). Riddles, Kurals, pairs and predictions each rotate through their own list.

Rotation is continuous across years. The old scheme used day-of-year, which restarted every 1 January, so 31 December and 1 January printed identical sheets, on the planned launch day.

"Yesterday's answer" is always taken from the entry scheduled for the previous date. Editing or reordering the pack therefore can't pair a riddle with the wrong answer. Tests check that consecutive days never repeat an entry over three years and that answers pair correctly across 31 Dec → 1 Jan and 28/29 Feb.

## Editorial direction for annual content

Generate or draft in advance, then edit and ship offline. Avoid runtime AI dependence. Give each piece a stable identifier, locale, editorial status, date/schedule, attribution/source where needed, and length budget.

Keep humour light and broadly relatable; avoid predictions that claim actual astrology or certainty about consequential events. Embrace/Avoid should feel like a playful nudge, not a productivity score or moral judgement. Small Pleasures should not assume a specific diet, lifestyle, or ability.

Riddles must be checked for ambiguity and translated culturally, not word for word. Keep question/answer IDs paired so editing a pack cannot silently mismatch the next day's answer. Saved sheets will eventually need content versioning if readers expect archives to remain unchanged.

## Localization target

English plus Assamese, Bengali, Bodo, Dogri, Gujarati, Hindi, Kannada, Kashmiri, Konkani, Maithili, Malayalam, Manipuri, Marathi, Nepali, Odia, Punjabi, Sanskrit, Santali, Sindhi, Tamil, Telugu, Urdu.

Only English/Tamil work today. Tamil uses macOS font fallback and needs fluent editorial review. Other languages need bundled font coverage, script decisions, shaping, longer strings, potentially RTL grids, numeral preferences, and native-language review. Language and regional holiday/art edition should be separate settings.
