# Product and design decisions

## Intent

Recreate the daily ritual and visual character of Tamil wall calendars as a desirable desktop object. The starting audience includes people with childhood memories of those calendars; the English name and modular editions should permit broader cultural appeal.

Mac desktop first; Windows next. Shared web and browser new-tab versions are possible later. Mobile apps/widgets are future ideas, not current scope. The full interactive tear belongs in an app surface.

## Confirmed direction

- Current name: **Tear Off Your Calendar**, explicitly chosen by the user. Dayleaf was provisional; Kizhi was rejected as hard to pronounce internationally.
- Preserve the **landscape rectangular paper pad**. The request for a taller object referred to the **backboard**, not the paper.
- Dense printed content is part of the aesthetic. Do not turn this into a minimal quote card.
- Oversized condensed full numeric date, straight black rules, reversed weekday strip, compact cells.
- Matte uncoated paper, fibres, layered sheet edges, metal staples, tangible printed cardboard. Fresh print-shop material rather than glossy plastic or distressed parchment.
- Choice of illustrated board or bare stack.
- Secular Indian motifs: kolam, flowers, foliage, local commercial-print character. No devotional imagery required. Current board has bird/banana leaves/jasmine/marigolds; kolam alternatives remain unbuilt.
- Weekend colour variation (currently both Saturday and Sunday vermilion). Festival artwork/colours are desired but not implemented.
- One selected language throughout, not a Tamil-English mixed sheet. Proper names and script choice need editorial judgment.
- Eventually support major Indian languages; English plus all 22 scheduled languages was recorded as the target, not delivered scope.

## Latest content decisions, which override older documents

1. Nothing between the huge date and the month/weekday band.
2. Thirukkural of the day replaces the discovery box.
3. Riddle answer appears on the **next date's front**. No turning over, rear content, or detached answer after a tear.
4. Replace vocabulary/word-learning with **Embrace / Avoid**.
5. Keep a whimsical, funny prediction. Avoid narrow assumptions such as everyone taking tea breaks.
6. Small Pleasures stays for now.
7. Keep content/layout editable as the concept evolves.

## Current behaviour chosen during implementation

Today can be torn to expose tomorrow; later dates resist. This fixes the earlier prototype's misleading gesture, which blocked today's sheet entirely. The user asked to make tearing work and reveal the next answer; this exact date gate is an implementation interpretation and should be reviewed in use.

Undo is provided for accidental tears. Practice mode is isolated from normal progress. No account, sync, external content generation, tracking, or notifications is implemented.

## Deliberately removed or rejected

- Generic sparse stationery appearance.
- Taller portrait paper.
- A solitary curiosity panel replacing the dense calendar.
- A verse strip beneath the date.
- Back-of-sheet reading and flipping.
- Vocabulary lessons.
- Literal horoscope or religious timing content.

Older studies and the supplied Claude research contain some of these ideas. Their presence in the archive does not reinstate them.
