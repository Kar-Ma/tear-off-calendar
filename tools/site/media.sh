#!/bin/sh
# Makes the website's launch pictures, off screen, from the browser build:
#   site/card.png          the 1200 x 630 social preview card (og:image)
#   site/tear.mp4          one tear, 31 December 2026 uncovering 1 January 2027
#   site/tear-poster.jpg   its first frame
#
#   npm run build && tools/site/media.sh
#
# Needs macOS (the encoder uses AVFoundation) and Google Chrome (set CHROME to another
# Chromium). Nothing is shown on screen. Re-run it when the sheet or the board changes how
# they look, look at the three files, and commit them. The dates are fixed in capture.mjs.
set -eu
cd "$(dirname "$0")/../.."
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
WORK="${TMPDIR:-/tmp}/tear-off-media"
rm -rf "$WORK"
mkdir -p "$WORK"

CHROME="$CHROME" node tools/site/capture.mjs "$WORK/capture"
swiftc -O tools/site/encode.swift -o "$WORK/encode"
"$WORK/encode" "$WORK/capture/frames" site/tear.mp4 site/tear-poster.jpg
rm -f site/tear.mp4.sb-* # the writer's temporary file, when it leaves one behind

mkdir "$WORK/card"
cp tools/site/card.html assets/date.ttf "$WORK/capture/calendar.png" "$WORK/card/"
cp assets/AppIcon.png "$WORK/card/icon.png"
"$CHROME" --headless=new --user-data-dir="$WORK/profile" --hide-scrollbars \
  --window-size=1200,630 --virtual-time-budget=3000 \
  --screenshot="$WORK/card/card.png" "file://$WORK/card/card.html" 2>/dev/null
cp "$WORK/card/card.png" site/card.png
ls -l site/card.png site/tear.mp4 site/tear-poster.jpg
