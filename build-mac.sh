#!/bin/sh
# Builds "Tear Off Calendar.app" beside the repository: a universal (Apple Silicon + Intel)
# menu-bar app around the offline renderer in dist/.
#
#   ./build-mac.sh                          ad-hoc signed development build
#   SIGN_IDENTITY="Developer ID Application: …" ./build-mac.sh
#                                           signed for distribution (then tools/release/)
#
# The version comes from package.json; the build number is the commit count.
#
# Updates (Sparkle, vendor/sparkle via tools/release/fetch-sparkle.sh): a Developer ID build
# carries the public half of the update-signing key, native/sparkle-public-key.txt
# (docs/RELEASE.md). Ad-hoc development builds don't, so builds from source never check the
# live feed or replace themselves with a release. SPARKLE_PUBLIC_KEY sets a key for any
# build (used by the update test).
set -eu
cd "$(dirname "$0")"
npm run build
tools/release/fetch-sparkle.sh
SPARKLE=vendor/sparkle/Sparkle.framework
FEED_URL="https://kar-ma.github.io/tear-off-calendar/appcast.xml"
SIGN_IDENTITY="${SIGN_IDENTITY:--}"
PUBLIC_KEY="${SPARKLE_PUBLIC_KEY:-}"
if [ -z "$PUBLIC_KEY" ] && [ "$SIGN_IDENTITY" != "-" ]; then
  PUBLIC_KEY=$(cat native/sparkle-public-key.txt)
fi
UPDATE_KEYS=""
if [ -n "$PUBLIC_KEY" ]; then
  UPDATE_KEYS="<key>SUPublicEDKey</key><string>$PUBLIC_KEY</string>"
fi
APP="${APP:-../Tear Off Calendar.app}"
# BUNDLE_ID, VERSION, BUILD and SWIFT_SOURCE overrides exist for tools/release/update-test.sh.
BUNDLE_ID="${BUNDLE_ID:-io.github.kar-ma.tear-off-calendar}"
VERSION="${VERSION:-$(node -p "require('./package.json').version")}"
SWIFT_SOURCE="${SWIFT_SOURCE:-native/Dayleaf.swift}"
BUILD="${BUILD:-$(git rev-list --count HEAD 2>/dev/null || echo 1)}"
CACHE=$(mktemp -d)

rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources/web"
cp -R dist/. "$APP/Contents/Resources/web/"
cp assets/AppIcon.icns "$APP/Contents/Resources/AppIcon.icns"
cat > "$APP/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleExecutable</key><string>Dayleaf</string>
  <key>CFBundleIdentifier</key><string>$BUNDLE_ID</string>
  <key>CFBundleName</key><string>Tear Off Calendar</string>
  <key>CFBundleDisplayName</key><string>Tear Off Calendar</string>
  <key>CFBundleIconFile</key><string>AppIcon</string>
  <key>CFBundleShortVersionString</key><string>$VERSION</string>
  <key>CFBundleVersion</key><string>$BUILD</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>LSApplicationCategoryType</key><string>public.app-category.lifestyle</string>
  <key>LSMinimumSystemVersion</key><string>13.0</string>
  <key>NSHighResolutionCapable</key><true/>
  <key>LSUIElement</key><true/>
  <key>NSHumanReadableCopyright</key><string>© 2026 Karthik Mahadevan</string>
  <key>SUFeedURL</key><string>$FEED_URL</string>
  <key>SUEnableAutomaticChecks</key><true/>
  <key>SUScheduledCheckInterval</key><integer>86400</integer>
  $UPDATE_KEYS
</dict>
</plist>
PLIST

# One slice per architecture, then lipo them into a universal binary.
for arch in arm64 x86_64; do
  swiftc "$SWIFT_SOURCE" -O -o "$CACHE/Dayleaf-$arch" \
    -framework Cocoa -framework WebKit -framework ServiceManagement \
    -F vendor/sparkle -framework Sparkle -Xlinker -rpath -Xlinker @executable_path/../Frameworks \
    -target "$arch-apple-macos13.0" -module-cache-path "$CACHE/swift-$arch"
done
lipo -create "$CACHE/Dayleaf-arm64" "$CACHE/Dayleaf-x86_64" -output "$APP/Contents/MacOS/Dayleaf"
rm -rf "$CACHE"

# Embed Sparkle. The app isn't sandboxed, so Sparkle's XPC services aren't needed.
mkdir -p "$APP/Contents/Frameworks"
ditto "$SPARKLE" "$APP/Contents/Frameworks/Sparkle.framework"
rm -rf "$APP/Contents/Frameworks/Sparkle.framework/Versions/B/XPCServices" \
  "$APP/Contents/Frameworks/Sparkle.framework/XPCServices"

# Sign inside out. A Developer ID build gets the hardened runtime notarization requires.
# "-" signs ad hoc (a development build) *without* it: the hardened runtime's library
# validation only loads frameworks signed by the app's own team, and ad-hoc signatures have
# no team, so an ad-hoc app with the runtime crashes loading Sparkle (seen 10 Dec 2026).
sign() {
  if [ "$SIGN_IDENTITY" = "-" ]; then
    codesign --force --sign - "$@"
  else
    codesign --force --options runtime --timestamp --sign "$SIGN_IDENTITY" "$@"
  fi
}
FW="$APP/Contents/Frameworks/Sparkle.framework/Versions/B"
sign "$FW/Autoupdate"
sign "$FW/Updater.app"
sign "$APP/Contents/Frameworks/Sparkle.framework"
sign "$APP"
printf 'Built %s (%s, build %s, %s)\n' "$APP" "$VERSION" "$BUILD" "$(lipo -archs "$APP/Contents/MacOS/Dayleaf")"
