# Launch: 2 January 2027

The plan for putting Tear Off Calendar in front of people, the words to post, and what is still open. Written on 29 December 2026 for a launch on 1 January; **the owner announces on Saturday 2 January** (decided that day). [RELEASE.md](RELEASE.md) covers building and publishing a release; this file covers telling people.

**The hook:** a tear-off calendar for the new year. The film shows 31 December torn off and 1 January underneath, which still reads as "the year starts here" on the 2nd.

**Links to use everywhere**

- Website (try it, download it): https://karthikmahadevan.com/tear-off-calendar/
- Source: https://github.com/Kar-Ma/tear-off-calendar
- The film: `site/tear.mp4` (900×1200, 5 s, 1.6 MB, no sound). The card: `site/card.png` (1200×630).

## Where things stand (29 December)

| Thing                                         | State                                                                                                                                                                                                                                                                                                                          |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| v0.9.0, signed and notarized                  | Published 28 Dec. The website's Download button serves it.                                                                                                                                                                                                                                                                     |
| Website                                       | Live, with the film and the social card. Checked in Safari on an iPhone and an iPad.                                                                                                                                                                                                                                           |
| Updates                                       | The feed lists 0.9.0. A fix after launch ships as 0.9.1 and installs reach it alone.                                                                                                                                                                                                                                           |
| Link preview                                  | The page's tags and the card were fetched as a crawler would (29 Dec): all present.                                                                                                                                                                                                                                            |
| Repository social preview                     | **Not set.** Owner uploads `site/card.png` (GitHub has no API for it).                                                                                                                                                                                                                                                         |
| Sparkle private key backup                    | **Not done** (owner, 29 Dec: skip for now). Without it, a lost keychain means no install can ever update.                                                                                                                                                                                                                      |
| Sleep across midnight, second Mac (#5)        | The website's download passes Gatekeeper's checks as a quarantined download, and a fresh first launch opens on yesterday's sheet (29 Dec, on this Mac). The page noticed midnight on its own, without a relaunch (30 Dec), but the Mac was awake all night. **Sleep across midnight and a real second Mac are still untried.** |
| Sound (#7), support link (#11)                | Owner's decisions. Neither blocks: sound is off by default, the link can come later.                                                                                                                                                                                                                                           |
| Tamil review (#8), day notes (#9), Intel (#4) | Open to contributors. The website says Tamil is still being reviewed.                                                                                                                                                                                                                                                          |

## Before the launch (owner, about an hour in all)

1. **Back up the update key:** `vendor/sparkle/bin/generate_keys -x <file>`, keep the file somewhere safe outside the repository, then delete it from the Mac's Downloads or Desktop.
2. **Upload the social preview:** GitHub → the repository → Settings → General → Social preview → `site/card.png`.
3. **Tonight or tomorrow night:** leave the calendar running, sleep the Mac before midnight, wake it after. Yesterday's sheet should tear without a relaunch (#5).
4. **A second Mac or a fresh user account:** download from the website, open it with no Gatekeeper warning, see yesterday's sheet, tear it (#5).
5. **Record your own clip of the Mac app** (optional, but it is the better film): see "The film you record" below. The film in `site/` is of the website's calendar; only the app's sheet falls across the whole screen.
6. **Read the posts below aloud once** and change anything that doesn't sound like you.

## The days

| When (CET)                | What                                                                                                                                                                    |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Sat 2 Jan, today**      | **The launch post on X** with the film, then the thread under it, and the reply in the original thread to people who asked.                                             |
| Sat 2 Jan, after it       | LinkedIn, the Instagram reel (the clearest source of Lucky Dangle's first sales) and anywhere else you post as yourself. Bluesky and Mastodon take the X post as it is. |
| Sat 2 or Sun 3 Jan        | Reddit: r/macapps (read its self-promotion rule first; it changes). One post, then stay in the comments.                                                                |
| Mon 4 or Tue 5 Jan, 15:00 | Show HN. A weekday, not the holiday weekend. Be at the keyboard for two hours after.                                                                                    |
| Tue 5 Jan or later        | Product Hunt, if you want it. It needs a gallery and a day of attention; the app doesn't depend on it.                                                                  |
| Every day, first week     | Issues: crashes and install problems first. A real bug gets a fix the same day (`tools/release/release.sh`, RELEASE.md).                                                |
| Sat 9 Jan                 | One-week post: what people tore, what they asked for, the call for packs and translators again.                                                                         |

The teaser and the afternoon quote post below were written for 31 December and 1 January. Skip them.

## The announcement, spoken (30 seconds, over a screen recording)

For a short video on X, LinkedIn or Instagram: record the Mac app (the shot list below), and say this over it. About 75 words.

```text
When I was growing up, there was a calendar on the wall with one sheet for every day. Each morning somebody tore off yesterday.

I missed that. So I made one for the Mac.

It sits on your desktop. You pull the corner, the paper tears, and there is today: a line of old wisdom, a riddle, and a forecast you shouldn't trust.

It's free and open source, and you can make it your own. Happy new year.
```

On screen at the end: `karthikmahadevan.com/tear-off-calendar`

## The posts

Everything here is a draft in the owner's voice, to edit. X posts are under 280 characters with the link.

### X: the launch post (attach `site/tear.mp4`)

```text
Remember the tear-off calendar on the kitchen wall?

I made one for the Mac. Every morning you tear off yesterday.

Free and open source. Happy new year.

https://karthikmahadevan.com/tear-off-calendar/
```

### X: the thread under it

```text
Each sheet has a line of old wisdom (Thirukkural, the Stoics or the Tao Te Ching), a riddle, a forecast that is never a real one, and something fun about the day.

The riddle's answer is on tomorrow's sheet. You sleep on it.
```

```text
The paper is the point. It follows your hand, tears along the perforation from the side you pull, and leaves a stub behind. By December there's a fringe of 365 of them.
```

```text
It sits on your desktop, behind your windows, and does nothing until you touch it. No account and no tracking. In English or Tamil.
```

```text
It's open source and meant to be made together. Every block on the sheet reads from a plain file anyone can write: riddles in your language, the wisdom you'd want each morning, a new board.

The Tamil edition needs fluent readers most.

https://github.com/Kar-Ma/tear-off-calendar
```

### X: the reply in the original thread

```text
It's out. You can tear a sheet on the website before you download anything: https://karthikmahadevan.com/tear-off-calendar/
```

### X: the afternoon quote post

```text
It's still the first of January somewhere. Yesterday is waiting to be torn off.
```

### X: the teaser (31 December, optional, attach `site/tear-poster.jpg`)

```text
One sheet left.
```

### LinkedIn

```text
In a lot of homes, the year hangs on the wall as a block of paper, and the day starts when someone tears off yesterday.

I built that for the Mac. Tear Off Calendar sits on your desktop, and each morning you pull a corner and the sheet comes away. Underneath is today: a line of old wisdom, a riddle whose answer is on tomorrow's sheet, a forecast you shouldn't trust, and something fun about the day.

It's free, it's open source, and it's in English and Tamil. It launches today because there is no better day to start a calendar.

You can tear a sheet in your browser before downloading anything:
https://karthikmahadevan.com/tear-off-calendar/
```

### Reddit, r/macapps

Title:

```text
I made a daily tear-off calendar for the Mac desktop: you tear off yesterday each morning (free, open source)
```

Body:

```text
It's a paper calendar that sits on your desktop behind your windows. Each morning you pull a corner of yesterday's sheet and it tears off and falls. Under it is today's: a quotation (Thirukkural, the Stoics or the Tao Te Ching), a riddle answered on the next sheet, a joke forecast and a line about the day.

Things this sub tends to ask:

- Free, no account, no tracking. The only network use is one update check a day, which you can turn off.
- Menu-bar app, no Dock icon. Universal, macOS 13 or later, signed and notarized.
- It does nothing at rest: no polling and no animation loop until you touch the paper.
- MIT licensed. The text comes from plain JSON packs, so you can add your own.

It's a 0.9 beta. I haven't been able to run it on an Intel Mac myself, so reports from one are very welcome.

You can try the tear in your browser first: https://karthikmahadevan.com/tear-off-calendar/
Source: https://github.com/Kar-Ma/tear-off-calendar
```

### Show HN

Title:

```text
Show HN: Tear Off Calendar – a paper calendar for the Mac you tear each morning
```

Text:

```text
This is a desktop version of the daily tear-off calendars that hang in South Indian homes and shops: a block of 365 sheets, and you tear off yesterday each morning.

Most of the work went into the paper. The sheet is a small position-based simulation, so it bends where you hold it, tears along the perforation from whichever side you pull, and leaves its stub on the binding. The website runs the same code in WebGL, so you can tear a sheet there without installing anything.

The other thing I cared about is that it costs nothing while it sits there. There is no animation loop and no polling at rest, the GL context is released shortly after you stop touching it, and the only standing timers are one for midnight and the once-a-day update check.

The Mac app is a thin AppKit shell around a web view, MIT licensed. The text on the sheets (quotations from public-domain translations, plus original riddles and joke forecasts) comes from JSON packs that anyone can add to. It's in English and Tamil; the Tamil still needs fluent review.

https://karthikmahadevan.com/tear-off-calendar/
https://github.com/Kar-Ma/tear-off-calendar
```

### Product Hunt (if used)

- Name: `Tear Off Calendar`
- Tagline (under 60 characters): `Tear off yesterday. A paper calendar for your Mac.`
- Description (under 260 characters): `A daily tear-off calendar for your Mac desktop. Each morning you tear yesterday's sheet to reveal today: old wisdom, a riddle, a forecast and something fun about the day. Free, open source, in English and Tamil.`
- Topics: Mac, Productivity, Open Source, Calendar.
- Gallery: `site/card.png` first, then the film, then two stills of the app (front, and the back of the board).

## The film you record (25 seconds, the Mac app)

The film in `site/` is good enough to launch with. A hand-recorded one of the Mac app is better for the launch post because the sheet falls down the whole screen. Record with ⌘⇧5 at the Mac's full resolution, sound off, a plain desktop, the calendar in front.

| Seconds | On screen                                                                                   | Caption (burnt in, or as the post's text) |
| ------- | ------------------------------------------------------------------------------------------- | ----------------------------------------- |
| 0–3     | A still desktop. The calendar in a corner, on yesterday's sheet.                            | Every morning,                            |
| 3–8     | The pointer finds the lower right corner, lifts it a little, lets go. The paper falls back. |                                           |
| 8–13    | Pull the corner down slowly. The sheet tears along the top and comes away in the hand.      | tear off yesterday.                       |
| 13–17   | Let go. The sheet falls down the screen. Today's sheet is on top.                           |                                           |
| 17–22   | Hold on today's sheet long enough to read the riddle.                                       | Today is underneath.                      |
| 22–25   | Click the gear: the board turns over. Turn it back.                                         | Tear Off Calendar. Free, for your Mac.    |

Keep it one take, with no cuts and no music. If it runs long, drop the last row.

## The reel (35 seconds, with your voice)

For Instagram and TikTok, in the shape of the Lucky Dangle charm reels: a hook, where it comes from, why you made it, the ritual, a close. About 100 words of voiceover. The line in `[brackets]` is a prompt for your own memory: it isn't made up for you, so replace it or cut it. Film 9:16; the screen recording from the shot list above covers beats four and five.

| Beat            | Seconds | On screen                                                                                      |
| --------------- | ------- | ---------------------------------------------------------------------------------------------- |
| Hook            | 0–3     | Text over a close-up of the date numerals: "How do you start a day?"                           |
| Where it's from | 3–13    | A real daily calendar on a wall if you have one to film, or the app's board and sheet, slowly. |
| The ritual      | 13–20   | The corner lifting, in close-up.                                                               |
| Why I made it   | 20–28   | You, or the calendar on your own desktop among your windows.                                   |
| The tear        | 28–33   | The full tear. The sheet falls. Today is on top.                                               |
| Close           | 33–35   | "Tear Off Calendar. Free, for your Mac." and the website address.                              |

Voiceover:

```text
In Tamil Nadu, the year hangs on the wall. A fat block of paper, one sheet for every day, nailed up in kitchens, tea shops and tailors.

Each morning someone tears off yesterday, and there is today: the date in huge numbers, with a proverb and a little advice around it.

[Who tore the sheet in your house? Were you allowed to?]

I missed that small way of starting a day. So I made one for the Mac. You pull the corner, the paper tears, and yesterday falls away.

Tear Off Calendar. It's free.
```

Caption:

```text
The tear-off calendar from the kitchen wall, on your Mac. Tear off yesterday each morning. Free and open source, link in bio.
```

## Answers to keep ready

- **Windows? iPhone?** Mac only for now. Windows is the next one I'd like to see, and it's open for anyone to start (#20). The tear needs a real app surface, so not a widget.
- **Is it really free? What's the catch?** Free, MIT, no account. If a support link appears later, it will be a tip jar, not a paywall.
- **The Tamil has a mistake.** Thank you, that's exactly the help it needs. An issue with the date of the sheet is enough (#8).
- **It won't open / Gatekeeper warns.** It is signed and notarized, so this should not happen: ask for the macOS version and how it was downloaded, and open an issue.
- **I can't find it after launching.** It is on the desktop behind your windows. The menu-bar icon with today's date has Bring to front.
- **Can I add my own quotes or dates?** Packs are JSON files (CONTRIBUTING.md). Importing one without rebuilding is planned (#14); personal dates too (#18).
- **How much battery does it use?** Nothing measurable at rest: no polling and no drawing until you touch the paper (docs/PERFORMANCE.md has the measurements).

## Watching the first week

There is no analytics on the website, by design ("No tracking" is on the page). What can be counted:

```bash
gh release view v0.9.0 -R Kar-Ma/tear-off-calendar --json assets -q '.assets[] | "\(.name): \(.downloadCount) downloads"'
```

```bash
gh api repos/Kar-Ma/tear-off-calendar -q '"\(.stargazers_count) stars, \(.open_issues_count) open issues, \(.forks_count) forks"'
```

Repository → Insights → Traffic shows visits and where they came from for the last 14 days.

A crash or an install failure outranks everything else that week. Fix it, bump to 0.9.1, run `tools/release/release.sh`, publish the release, then push the appcast (RELEASE.md, "Making a release").

## After the first week

The `after launch` issues, in the order people are likely to ask: bring your own pack (#14), more languages (#15), more wisdom packs (#16), personal dates (#18), accessibility (#17), more boards (#19), Windows (#20).
