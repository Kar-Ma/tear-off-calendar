# Make it yours: a guide for coding agents

Someone has pointed you, a coding agent, at Tear Off Calendar and asked for their own version: their own lines, their family's dates, another language, different artwork. This page tells you how to do that without breaking the calendar. People can follow it too.

The calendar is a Mac menu-bar app: a small Swift shell (`native/Dayleaf.swift`) around a web page (`src/`, bundled to `dist/`). Each morning its owner tears off yesterday's sheet. Everything printed on a sheet comes from plain files in this repository, so most changes are edits to JSON, one JavaScript table or an image.

## 1. Ask before you change anything

Ask the person what they want on their calendar, in their own words. Useful questions:

- What should the sheet say each day? Their own quotes, jokes, riddles, family sayings, words in another language?
- Which dates matter: birthdays, anniversaries, festivals, the first day of school?
- Should it look different: the picture on the board, the colours, the name?
- Is this only for them, or will they share it with others?

Then say back what you will change, in one or two sentences, and start. Make the smallest change that gives them what they asked for.

## 2. Set up and see it running

You need Node.js 20 or later. The Mac app also needs Xcode's command-line tools (`xcode-select --install`).

```
git clone https://github.com/Kar-Ma/tear-off-calendar.git
cd tear-off-calendar
npm ci
npm test
npm run build
python3 -m http.server 8765 --directory dist
```

Open http://localhost:8765. That is the same page the Mac app shows, so use it to look at every change. Fork the repository on GitHub first if the person wants to keep their version online or share it.

If `npm test` fails before you have changed anything, stop and tell the person; don't build on a broken checkout.

## 3. Find the file for what they asked

| They want                                                                               | Change                                                                                                                                                                                                                                                                                                                 | Then check                                                        |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Their own daily lines in an existing block (forecast, riddle, Embrace/Avoid, wisdom)    | The pack for that block in `content/packs/`, for example `whimsical.en.json`. Add items, or replace them.                                                                                                                                                                                                              | `npm test`, `npm run fit` (macOS)                                 |
| A whole new set to choose in Settings (a family's sayings, a poet, a second riddle set) | A new pack file in `content/packs/`, listed in `content/index.js`. Format below.                                                                                                                                                                                                                                       | `npm test`, `npm run fit`                                         |
| A line on a particular date (a birthday, an anniversary)                                | `OBSERVANCES` in `src/days.js`: add `'MM-DD': 'Asha’s birthday'` under each language. It prints in the bottom line of that day's sheet, after "TODAY IS".                                                                                                                                                              | `npm test`                                                        |
| A particular item on a particular date                                                  | A `schedule` in the pack: `"schedule": { "03-14": "item-id" }` (every year) or `"2027-03-14"` (once).                                                                                                                                                                                                                  | `npm test`                                                        |
| Another language                                                                        | A pack per block in that language, the sheet's labels in `src/content.js` (`LABELS`), the bottom line in `src/days.js`, and the settings' words in `src/main.js` (month and weekday names come from the system). Read "Localization target" in [CONTENT.md](CONTENT.md) first: fonts and long words are the hard part. | `npm test`, `npm run fit`, and look at several sheets             |
| A different picture on the board                                                        | `assets/board.jpg` (the board behind the sheets) and `assets/flower.png` (the back of the board). Keep the pixel size and shape. `tools/art/halftone.sh` gives a photo the printed look.                                                                                                                               | Look at it in the browser, front and back                         |
| Different colours or type                                                               | `src/style.css`. The date numerals are `assets/date.ttf`.                                                                                                                                                                                                                                                              | `npm run fit`; look at a weekday and a weekend sheet              |
| A different arrangement of the sheet                                                    | `src/index.html` and `src/style.css`; read "Layout" in [ARCHITECTURE.md](ARCHITECTURE.md) first. Every text must still fit its block.                                                                                                                                                                                  | `npm run fit`, `npm test`                                         |
| A different name or icon                                                                | The name in `build-mac.sh`, `src/index.html` and `src/main.js`; the icon with `tools/icon/make-icon.sh`.                                                                                                                                                                                                               | `./build-mac.sh`                                                  |
| A different feel to the tear                                                            | Read [TEAR.md](TEAR.md) first. It was tuned by hand over many rounds; small changes have large effects.                                                                                                                                                                                                                | `npm test`, `tools/review/build-review.sh tools/review/stress.js` |

### A pack

One JSON file per family and language. The four slots and their fields:

| Slot       | Fields of an item                                                   |
| ---------- | ------------------------------------------------------------------- |
| `wisdom`   | `lines` (one to three strings) and `credit`                         |
| `puzzle`   | `question` and `answer` (the answer prints on the next day's sheet) |
| `forecast` | `text`                                                              |
| `nudge`    | `embrace` and `avoid`                                               |

```json
{
  "id": "grandma.en",
  "family": "grandma",
  "slot": "wisdom",
  "lang": "en",
  "title": "Grandma says",
  "version": 1,
  "start": "2027-01-01",
  "origin": "original",
  "items": [
    {
      "id": "grandma-1",
      "status": "approved",
      "lines": ["Eat first. Then decide if it is a problem."],
      "credit": "Grandma"
    }
  ]
}
```

- Give every item an `id` and never reuse or renumber one. Ids keep a sheet the same from year to year.
- Only `"status": "approved"` items are printed. On the person's own copy they are the editor, so approve what they gave you. In a pull request to this repository, new items go in as `"draft"`.
- Items rotate one a day from `start`. Fewer than 365 simply repeat. A family shows up as a choice in Settings once its slot has more than one family in that language.
- Keep lines short. The sheet is dense and printed at a fixed size: `npm run fit` (macOS) measures every item with the real fonts, writes `content/fit-report.json`, and `npm test` fails while that report is stale or anything is cut off. If you are not on a Mac you cannot refresh it; say so instead of editing the report by hand.
- Words someone really said or wrote stay word for word, with their name. Never invent a quotation and put a real person's name under it. A pack of quotations (`"origin": "quoted"`) needs a `licence` and a `source` on each item; [CONTENT.md](CONTENT.md) has the details. The person's own sayings are `"origin": "original"`.

`npm run content:review` opens a local page that shows each item on the real sheet and whether it fits.

## 4. Build their Mac app

```
./build-mac.sh
open "../Tear Off Calendar.app"
```

- The app is built **beside** the repository folder, not inside it. To keep it, the person moves it to their Applications folder.
- If the released Tear Off Calendar is already running, quit it first (menu-bar icon → Quit). A second copy hands over to the first and exits.
- A build from source is signed for this Mac only and never updates itself, so their version stays theirs. It shares its settings and its place in the year with the released app, because it has the same bundle identifier; set `BUNDLE_ID=…` when building to keep the two apart.
- Giving the app to other people needs their own Apple Developer ID and notarization ([RELEASE.md](RELEASE.md)). Without it, macOS will refuse to open the app on another Mac. Sharing the fork's source is always possible.

The app has no Dock icon and its window sits on the desktop, behind other windows, so screen-automation tools cannot see it. Check your work in the browser preview. [AGENTS.md](../AGENTS.md) describes a review copy for checks that need the real app.

## 5. Rules that keep it working

- **Run `npm run format`, `npm test` and `npm run build` before you say you are done**, and `npm run fit` after changing any text, label or layout.
- **The page loads from a file, not a server.** No module scripts, no top-level `await`, nothing fetched from the network.
- **It must cost nothing while it sits still.** No timers that poll, no animation that runs at rest ([PERFORMANCE.md](PERFORMANCE.md)). Someone leaves this open all year.
- **One language per sheet.** Don't mix two on one sheet.
- **Don't rewrite files you were not asked to change.** Keep the code readable; lines are 100 characters, single quotes (Prettier).
- **The ritual is the point:** yesterday's sheet is torn in the morning, and sheets past today are a look-ahead that is never saved.

## 6. Their own version, or part of the main calendar

A personal calendar is a **fork**: anything goes there. The code is MIT and the original writing is CC BY 4.0, so keep the licence files and the credit.

A change for everyone is a **pull request** to this repository. The main calendar has a point of view (secular, no real astrology, quotations that are real and in the public domain, kind and broadly relatable writing); [CONTRIBUTING.md](../CONTRIBUTING.md) says what fits. Ask the person which they mean before opening one, and never open a pull request or push anywhere they did not ask for.

## 7. When you finish

Tell the person, plainly:

- what you changed, and where their words and dates now live, so they can edit them later;
- what you checked (tests, the fit report, what you looked at in the browser) and what you could not check;
- where the app is and how to open it, and that it will not update itself.
