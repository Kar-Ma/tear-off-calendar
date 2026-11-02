#!/bin/sh
set -eu
cd "$(dirname "$0")"
npm run build
APP="../Tear Off Calendar.app"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources/web" /tmp/dayleaf-swift-cache
cp -R dist/. "$APP/Contents/Resources/web/"
cat > "$APP/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd"><plist version="1.0"><dict><key>CFBundleExecutable</key><string>Dayleaf</string><key>CFBundleIdentifier</key><string>local.dayleaf.prototype</string><key>CFBundleName</key><string>Tear Off Calendar</string><key>CFBundleDisplayName</key><string>Tear Off Calendar</string><key>CFBundleVersion</key><string>1</string><key>CFBundleShortVersionString</key><string>0.1.0</string><key>CFBundlePackageType</key><string>APPL</string><key>LSMinimumSystemVersion</key><string>13.0</string><key>NSHighResolutionCapable</key><true/><key>LSUIElement</key><true/></dict></plist>
PLIST
swiftc native/Dayleaf.swift -o "$APP/Contents/MacOS/Dayleaf" -framework Cocoa -framework WebKit -target arm64-apple-macos13.0 -module-cache-path /tmp/dayleaf-swift-cache
# Hardened runtime is required for notarization; ad-hoc signing keeps this a dev build.
codesign --force --options runtime --sign - "$APP"
printf 'Built %s\n' "$APP"
