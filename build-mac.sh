#!/bin/sh
# Builds "Tear Off Calendar.app" beside the repository: a universal (Apple Silicon + Intel)
# menu-bar app around the offline renderer in dist/.
#
#   ./build-mac.sh                          ad-hoc signed development build
#   SIGN_IDENTITY="Developer ID Application: …" ./build-mac.sh
#                                           signed for distribution (then tools/release/)
#
# The version comes from package.json; the build number is the commit count.
set -eu
cd "$(dirname "$0")"
npm run build
APP="${APP:-../Tear Off Calendar.app}"
BUNDLE_ID="io.github.kar-ma.tear-off-calendar"
VERSION=$(node -p "require('./package.json').version")
BUILD=$(git rev-list --count HEAD 2>/dev/null || echo 1)
SIGN_IDENTITY="${SIGN_IDENTITY:--}"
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
</dict>
</plist>
PLIST

# One slice per architecture, then lipo them into a universal binary.
for arch in arm64 x86_64; do
  swiftc native/Dayleaf.swift -O -o "$CACHE/Dayleaf-$arch" \
    -framework Cocoa -framework WebKit -framework ServiceManagement \
    -target "$arch-apple-macos13.0" -module-cache-path "$CACHE/swift-$arch"
done
lipo -create "$CACHE/Dayleaf-arm64" "$CACHE/Dayleaf-x86_64" -output "$APP/Contents/MacOS/Dayleaf"
rm -rf "$CACHE"

# Hardened runtime is required for notarization. "-" signs ad hoc (a development build).
if [ "$SIGN_IDENTITY" = "-" ]; then
  codesign --force --options runtime --sign - "$APP"
else
  codesign --force --options runtime --timestamp --sign "$SIGN_IDENTITY" "$APP"
fi
printf 'Built %s (%s, build %s, %s)\n' "$APP" "$VERSION" "$BUILD" "$(lipo -archs "$APP/Contents/MacOS/Dayleaf")"
