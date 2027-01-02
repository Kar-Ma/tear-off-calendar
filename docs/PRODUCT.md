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
- **Resizable by its corners** (owner, 24 Dec 2026: "hold the corners and make it bigger or smaller, like other applications"). The calendar keeps its proportions; the board, staples and page edges grow with the sheet. Without the board, only the top two corners resize, because the lower corners are where a sheet is torn. The size is remembered. It can't grow taller than the screen.
- Secular Indian motifs: kolam, flowers, foliage, local commercial-print character. No devotional imagery required. Current board has bird/banana leaves/jasmine/marigolds; kolam alternatives remain unbuilt.
- **Offset-print look** (owner, 22 Dec 2026, from the approved Soft Offset icon; picked over printing only the sheet, and over an oxblood board): speckled warm brown-black ink on cream, an orange plate out of register under the big date only (small text stays clean for reading), and halftoned artwork. The paper is matte, with no gradient or highlight across the sheet. The board stays cardboard.
- **Menu-bar icon** (owner, 22 Dec 2026; picked "torn stub" over a solid cut-out sheet and a printed sheet in colour): today's real date on an outlined sheet with a lifted corner, under a torn stub. One colour, following the menu bar. It never shows the sheet you're on when that differs from today.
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

- **Tear yesterday in the morning to reveal today.**
- **Every sheet tears, today's and later ones too** (owner, 10 Dec 2026; until then today's sheet was locked). Sheets torn past today are a look-ahead for the session and are never saved, so the next morning still opens on yesterday's sheet. **Back to today**, a label printed on the calendar's paper with a gold double rule, embossed low in the artwork (owner: a translucent first try was too faint, a drop-shadowed one floated), fades in softly with a single gold glint across it while you are ahead of today (the owner's pick of four reveals) and presses in like a button. Using it rewinds the tear: the sheets in between float back up from below and settle onto the binding, today's last; catching up, the missed sheets fall away like a tear (the owner chose this over a 3D flip, a drop from above and a deal from the side). With the board off, a strip opens above the sheet for it.
- **A fresh install starts on yesterday's sheet**, so the first thing a new user does is a real tear.
- In 0.1.0, today's sheet could be torn, which then left _tomorrow's_ date showing for the rest of the day. Codex chose this because a fresh install had nothing to tear.
- After days away, the top sheet is the last one torn. You can tear sheets one by one; from two sheets behind, **Back to today** takes them off in one go (it replaced Catch up).
- **No controls under the calendar** (owner, 10 Dec 2026): the status line and the Tear, Keep, Undo and Catch up buttons are gone. Undo is ⌘Z, and the sheet's text stays in the page for screen readers only.
- **The calendar is at the back or in front** (owner, 28 Dec 2026: "not always in my face… I only see it every time I see my desktop"; then, the same day, "like Lucky Dangle… a send to back and a bring to front button… from the top bar icon as well"). At the back it sits on the desktop just above the wallpaper and icons, behind every app window, on all Spaces; in front it floats above app windows. **A fresh install starts at the back.** One control flips it, named for what it will do (**Send to back** / **Bring to front**): a button beside the gear, shown with it while the pointer is over the calendar, and the second item of the menu-bar menu. The back of the board has the same choice under **On the desktop**. The ordinary-window level is gone; an install that had it is at the back. Because a calendar at the back can open behind whatever is on screen, the first-launch popover says where it is and how to bring it forward.
- **The settings are printed on the back of the board** (owner, 24 Dec 2026: "the board physically flips"; no Settings button sits on the window all the time).
  - **The way in:** a small gear shows while the pointer is over the calendar, in the row where Back to today appears and as the same gold-rimmed paper label (owner, 24 Dec 2026, after trying it on the cardboard lip); at the top right of the sheets when the board is off. The type on the back is printed like the sheets': the same ink speckle, and the orange plate out of register under the name (owner, same day). ⌘, and the menu-bar item do the same. **Turn over** (bottom right of the back, where the gear was) and Escape turn it to the front again. Starting practice turns it to the front too.
  - **The turn:** the whole calendar turns once around its upright axis in about 0.6 s. With Reduced Motion the faces change with a short fade.
  - **The back** is plain cardboard, lighter and finer-grained than the front, with everything printed on it in the sheet's ink (the owner rejected a cream paper label pasted on the board: "I like the version where it seemed printed on the board itself"). From the top: the marigold's bloom from the app icon, without the year (owner: "only keep the flower"), rising over a rule; the name; three lines on how the calendar works; then the form, **Make it yours · Tick what applies**: boxes ticked in red pen, kept sheets as torn stubs, practice as a rubber stamp. The foot has the credit **Designed by Karthik Mahadevan** and the version. The Thirukkural's source, Project Madurai, is a link in brackets after that pack's name, not a line of its own (owner).
  - **Legibility comes first** (owner): ink on the board is about 8.7:1 and the red about 5:1; nothing is smaller than 10.5 px or lighter than semi-bold at the default size. So that this holds, the back is never shown smaller than the default size: a calendar that was made smaller grows to the default width for as long as it is turned over and gets its own size back afterwards. The corners don't resize while it is turned.
  - **It grows without a redesign** (owner: "think of scalability"): the back is drawn from a list of sections (`backModel()` in `src/main.js`, drawn by `src/back.js`). A section is a choice (up to four options print as a list to tick; more become one line that opens a menu), a set of switches, or a button. Sections are dealt into two columns; when they no longer fit, the masthead folds to one line and the form takes three. A block of the sheet gets a section as soon as it has two packs.
  - Without the board the back is still cardboard (the pad's own backing), at the same size; the window grows for it.
  - The website's demo has no settings and no gear.
  - **No Hide button on the calendar** (owner, 26 Dec 2026). The first item of the menu-bar menu hides the calendar while it is showing and shows it otherwise.
- **Undo** (⌘Z) restores the previous sheet. It survives a restart; looking ahead, it steps back one sheet.
- **Kept sheets and Practice are off the back of the board** (owner, 30 Dec 2026: "remove kept sheets and practice from the setting"). Sheets kept earlier stay in the saved state (`saved`) but nothing shows or adds to them. Practice mode still exists for the review probes (`window.dayleaf.practice()`), with no control of its own.
- **The back says whose it is and that it can be changed** (owner, 30 Dec 2026): "Designed by" has the owner's name as a link to karthikmahadevan.com, and a line under the form says the calendar is open source and yours to change, with a link to the website's "Make it your own" section. Links are printed in the board's ink and open in the browser.
- **On the website, a torn sheet has the whole page** (owner, 2 Jan 2027: it "disappears in the corner of the calendar itself"; it should leave the frame as it leaves the window on the Mac). The calendar is in a frame there, so the moving sheet is drawn on a layer over the whole web page (`stage` in `src/tear-view.js`), and it falls until it is below the browser window.
- **Made to be changed by agents** (owner, 30 Dec 2026: "people can just point their AI agents to it"): docs/MAKE-IT-YOURS.md is the guide a coding agent follows to make someone their own version, AGENTS.md opens with a pointer to it and a map, and the website has a prompt to copy and paste into an agent.
- **Peeking is limited** (from when today's sheet was locked): a locked sheet curls back about a third of the way (`peekReach`), enough to glimpse tomorrow's riddle answer, and springs back. Folding it right over looked as if it had come off (owner, 2 Nov).

## 2027 test pad (2 November to December 2026; removed)

While the tear was being tuned, the owner asked for a 2027 pad starting on 1 January where every sheet tears, with **Reset to 1 January**. It was off by default from 4 November and was **removed before the public beta** (December 2026), as planned. Practice mode (Settings → Try the tear) covers tearing freely, and the stress probe now uses it.

## An open project (owner, 10 December 2026)

The owner wants to keep designing this with other people. The repository is public. Contributors add packs (the modular blocks make daily-changing text easy to add), languages, boards and fixes through pull requests, and anyone can fork it and make their own version. The main calendar keeps its point of view: secular, with no real astrology. As the owner put it, someone who wants astrology is free to fork and build it. CONTRIBUTING.md has the rules for what goes in the main calendar. Licences: code MIT, original writing and the board CC BY 4.0, and quotations from public-domain sources only.

## Public beta (December 2026)

The owner wants to launch from GitHub: the website on GitHub Pages and the downloads on GitHub Releases (docs/RELEASE.md). The website embeds the real browser build of the calendar, so a visitor can tear a sheet before downloading. A first visit starts on yesterday's sheet, exactly like a fresh install.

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
