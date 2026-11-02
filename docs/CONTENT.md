# Sheet content specification

The current sheet is 1200 × 850 logical pixels; the board is separate and taller.

| Area | Position / content | Behaviour |
| --- | --- | --- |
| Date | Top, almost full width | Huge D-M-YYYY; black weekdays, vermilion weekends |
| Metadata band | Month/year · reversed weekday · day of year/days left | Computed Gregorian data, localized names |
| Main box | Left, beneath band | Thirukkural of the day, number, English adaptation label where relevant |
| Upper right | Today's riddle | Short question; no same-sheet answer |
| Lower right within riddle column | Yesterday's answer | Exact answer from contentFor(previous local day) |
| Bottom left | Embrace / Avoid | Two compact, playful suggestions |
| Bottom right | Today's prediction | One humorous, broadly relatable sentence |
| Footer | Small Pleasures | One small observation |

## Actual pack

- Seven English riddle/content entries; two Tamil entries; repeated by ordinal day.
- Two Thirukkural verses: 391 and 423, checked against Project Madurai.
- English Kural lines are original adaptations, not quoted published translations.
- Seven English Embrace/Avoid pairs and seven predictions; two Tamil pairs/predictions.
- Old unused discovery and vocabulary fields remain in the data model.
- No completed 365/366-day editorial pack, festival dataset, or multi-language translation corpus.

The previous answer is computed from the previous date, including January 1 → December 31. Selection restarts at each year's ordinal day; a production scheduling scheme should be explicit.

## Editorial direction for annual content

Generate or draft in advance, then edit and ship offline. Avoid runtime AI dependence. Give each piece a stable identifier, locale, editorial status, date/schedule, attribution/source where needed, and length budget.

Keep humour light and broadly relatable; avoid predictions that claim actual astrology or certainty about consequential events. Embrace/Avoid should feel like a playful nudge, not a productivity score or moral judgement. Small Pleasures should not assume a specific diet, lifestyle, or ability.

Riddles must be checked for ambiguity and translated culturally, not word for word. Keep question/answer IDs paired so editing a pack cannot silently mismatch the next day's answer. Saved sheets will eventually need content versioning if readers expect archives to remain unchanged.

## Localization target

English plus Assamese, Bengali, Bodo, Dogri, Gujarati, Hindi, Kannada, Kashmiri, Konkani, Maithili, Malayalam, Manipuri, Marathi, Nepali, Odia, Punjabi, Sanskrit, Santali, Sindhi, Tamil, Telugu, Urdu.

Only English/Tamil work today. Tamil uses macOS font fallback and needs fluent editorial review. Other languages need bundled font coverage, script decisions, shaping, longer strings, potentially RTL grids, numeral preferences, and native-language review. Language and regional holiday/art edition should be separate settings.
