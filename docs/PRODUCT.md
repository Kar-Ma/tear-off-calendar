# Product and design decisions

## Intent

Recreate the daily ritual and visual character of Tamil wall calendars as a desirable desktop object. The starting audience includes people with childhood memories of those calendars; the English name and modular editions should permit broader cultural appeal.

Mac desktop first; Windows next. Shared web and browser new-tab versions are possible later. Mobile apps/widgets are future ideas, not current scope. The full interactive tear belongs in an app surface.

## Confirmed direction

- Current name: **Tear Off Calendar**, explicitly chosen by the user. Dayleaf was provisional; Kizhi was rejected as hard to pronounce internationally.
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
6. ~~Small Pleasures stays for now.~~ Superseded on 2 Nov 2026: the footer is now something fun about the day (see "Sheet wording" below).
7. Keep content/layout editable as the concept evolves.

## Daily ritual (revised 2 November 2026)

The owner agreed with this change after Claude's review.

- **Tear yesterday in the morning to reveal today.** Only sheets older than today can be torn. Today's sheet stays up all day; you can lift a corner to peek at tomorrow, but it won't tear.
- **A fresh install starts on yesterday's sheet**, so the first thing a new user does is a real tear.
- In 0.1.0, today's sheet could be torn, which then left _tomorrow's_ date showing for the rest of the day. Codex chose this because a fresh install had nothing to tear.
- After days away, the top sheet is the last one torn. You can tear sheets one by one or use **Catch up**, which takes them off in one go.
- **Undo** restores the previous sheet. It survives a restart.
- Practice mode tears without limit and never touches real progress.
- **Peeking is limited:** today's sheet curls back about a third of the way (`peekReach`), enough to glimpse tomorrow's riddle answer, and springs back. Folding it right over looked as if it had come off (owner, 2 Nov).

## 2027 test pad (owner's request, 2 November 2026; temporary)

While the tear is being tuned, the owner wants a simple pad to test with: the **2027 calendar from 1 January**, every sheet tearable, and a **Reset to 1 January** button. It was on by default while the tear was tuned; since 4 November 2026 it is **off by default** (testers expect a real calendar) and can be switched on in Settings ("2027 test pad"). It keeps its own day and undo (`padDay`, `padUndo` in `src/state.js`), so the daily calendar is untouched. Practice mode is hidden while the pad is on, and switching the pad on or off ends practice, so only one mode is ever active. Remove it before release.

## The tear

The owner asked for a tear that feels and sounds physical, and that costs nothing while the calendar sits open. docs/TEAR.md describes the behaviour contract; docs/PERFORMANCE.md covers the resource rules. In short:

- The paper follows your hand.
- It tears from the side you pull, with jagged, fibrous edges.
- It leaves a stub that builds up into a fringe over the year.
- It falls past the pad, fluttering only once it is falling free (held paper doesn't flutter).
- It crackles when sound is on, and gives trackpad ticks on a Force Touch trackpad. There's no sound unless paper is actually breaking (no wind or rustle; owner, 2 Nov).

## Sheet wording (owner, 2 November 2026)

- The metadata band shows the **month name only**; the year is already in the date.
- The main box is headed **"Wisdom of the day"** (Tamil: இன்றைய அறிவுரை, awaiting fluent review). The owner first asked for "Your thought of the day", then for a term that suits the Kural better; the Thirukkural is a book of ethics and practical wisdom. The text is credited simply as "Thirukkural 391", with no "English adaptation" label on the sheet. The Settings note still says the English lines are original adaptations.
- **Section headings** are quieter than the content under them: smaller, semibold, letter-spaced, in a muted tint of the day's ink.
- **The bottom line** used to be "Small pleasures". It's now something fun about the day (`src/days.js`): a fixed-date observance ("Today is World Poetry Day"), a fact about the date itself (Friday the 13th, the 100th day, the middle of the year, leap day), or otherwise a short true "Did you know" fact.

No account, sync, external content generation, tracking or notifications is implemented.

## Deliberately removed or rejected

- Generic sparse stationery appearance.
- Taller portrait paper.
- A solitary curiosity panel replacing the dense calendar.
- A verse strip beneath the date.
- Back-of-sheet reading and flipping.
- Vocabulary lessons.
- Literal horoscope or religious timing content.

Older studies and the supplied Claude research contain some of these ideas. Their presence in the archive does not reinstate them.
