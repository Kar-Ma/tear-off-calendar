#!/bin/sh
# Makes the app icon: assets/AppIcon.png, then assets/AppIcon.icns in every macOS size.
#
# The artwork master is tools/icon/marigold-master.png (1024 x 1024, the Soft Offset marigold,
# approved by the owner 11 Dec 2026) and is never written here. compose.swift gives its sheet
# the icon's own rounded shape, with no board around it.
set -eu
cd "$(dirname "$0")/../.."
MASTER=tools/icon/marigold-master.png
ICON=assets/AppIcon.png
[ "$(sips -g pixelWidth "$MASTER" | awk '/pixelWidth/ {print $2}')" = 1024 ] ||
  { echo "$MASTER must be 1024 x 1024" >&2; exit 1; }
swift tools/icon/compose.swift "$MASTER" "$ICON"
TMP=$(mktemp -d)
SET="$TMP/AppIcon.iconset"
mkdir -p "$SET"
for s in 16 32 128 256 512; do
  sips -z $s $s "$ICON" --out "$SET/icon_${s}x${s}.png" >/dev/null
  d=$((s * 2))
  sips -z $d $d "$ICON" --out "$SET/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$SET" -o assets/AppIcon.icns
rm -rf "$TMP"
printf 'Wrote assets/AppIcon.icns from %s\n' "$ICON"
