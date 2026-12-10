#!/bin/sh
# Derives assets/AppIcon.icns from the approved artwork master, assets/AppIcon.png
# (1024 x 1024, the 2027 marigold icon; approved by the owner, 10 Dec 2026). The PNG is never
# redrawn or written here: replace it with a new approved master, then run this script.
# Every standard macOS size is made from the master with sips, which keeps the crop,
# colours, lettering and fold, and iconutil packs them.
set -eu
cd "$(dirname "$0")/../.."
MASTER=assets/AppIcon.png
[ "$(sips -g pixelWidth "$MASTER" | awk '/pixelWidth/ {print $2}')" = 1024 ] ||
  { echo "$MASTER must be 1024 x 1024" >&2; exit 1; }
TMP=$(mktemp -d)
SET="$TMP/AppIcon.iconset"
mkdir -p "$SET"
for s in 16 32 128 256 512; do
  sips -z $s $s "$MASTER" --out "$SET/icon_${s}x${s}.png" >/dev/null
  d=$((s * 2))
  sips -z $d $d "$MASTER" --out "$SET/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$SET" -o assets/AppIcon.icns
rm -rf "$TMP"
printf 'Wrote assets/AppIcon.icns from %s\n' "$MASTER"
