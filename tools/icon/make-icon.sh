#!/bin/sh
# Regenerates assets/AppIcon.icns (and assets/AppIcon.png) from tools/icon/make-icon.swift.
set -eu
cd "$(dirname "$0")/../.."
TMP=$(mktemp -d)
swiftc tools/icon/make-icon.swift -o "$TMP/make-icon" -module-cache-path "$TMP/cache"
"$TMP/make-icon" assets/date.ttf assets/AppIcon.png
SET="$TMP/AppIcon.iconset"
mkdir -p "$SET"
for s in 16 32 128 256 512; do
  sips -z $s $s assets/AppIcon.png --out "$SET/icon_${s}x${s}.png" >/dev/null
  d=$((s * 2))
  sips -z $d $d assets/AppIcon.png --out "$SET/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$SET" -o assets/AppIcon.icns
rm -rf "$TMP"
printf 'Wrote assets/AppIcon.icns\n'
