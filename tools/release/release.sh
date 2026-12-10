#!/bin/sh
# Builds, signs, notarizes and staples a release, and leaves release/Tear-Off-Calendar.zip
# ready to attach to a GitHub Release (the website's Download button points at the newest
# release's Tear-Off-Calendar.zip).
#
# One-time setup (needs the owner's Apple Developer account):
#   1. Install a "Developer ID Application" certificate in the login keychain.
#   2. xcrun notarytool store-credentials tear-off-notary \
#        --apple-id <apple id> --team-id <team id> --password <app-specific password>
#
# Then:
#   SIGN_IDENTITY="Developer ID Application: Name (TEAMID)" tools/release/release.sh
#   gh release create v$(node -p "require('./package.json').version") release/Tear-Off-Calendar.zip
#   git commit site/appcast.xml && git push    # publishes the update to existing installs
#
# Updates are signed with the private EdDSA key in the login keychain (created once with
# vendor/sparkle/bin/generate_keys; its public half is native/sparkle-public-key.txt).
# SPARKLE_KEY_FILE signs with a key file instead (used by the update test).
set -eu
cd "$(dirname "$0")/../.."
: "${SIGN_IDENTITY:?Set SIGN_IDENTITY to your Developer ID Application identity}"
NOTARY_PROFILE="${NOTARY_PROFILE:-tear-off-notary}"
# A release must carry the update-signing key, or the people who install it never get updates.
[ -s native/sparkle-public-key.txt ] || { echo "native/sparkle-public-key.txt is missing (docs/RELEASE.md)" >&2; exit 1; }
OUT=release
APP="$OUT/Tear Off Calendar.app"
ZIP="$OUT/Tear-Off-Calendar.zip"

rm -rf "$OUT"
mkdir -p "$OUT"
npm test
APP="$APP" SIGN_IDENTITY="$SIGN_IDENTITY" ./build-mac.sh
codesign --verify --deep --strict --verbose=2 "$APP"

# Notarize a zip of the app, staple the ticket to the app, then zip the stapled app.
ditto -c -k --keepParent "$APP" "$ZIP"
xcrun notarytool submit "$ZIP" --keychain-profile "$NOTARY_PROFILE" --wait
xcrun stapler staple "$APP"
rm "$ZIP"
ditto -c -k --keepParent "$APP" "$ZIP"
spctl --assess --type execute --verbose=2 "$APP"

# Sign the zip for Sparkle and add it to the update feed.
if [ -n "${SPARKLE_KEY_FILE:-}" ]; then
  SIGNATURE=$(vendor/sparkle/bin/sign_update --ed-key-file "$SPARKLE_KEY_FILE" "$ZIP")
else
  SIGNATURE=$(vendor/sparkle/bin/sign_update "$ZIP")
fi
node tools/release/appcast.mjs --zip "$ZIP" --signature "$SIGNATURE"
printf 'Ready: %s (and site/appcast.xml)\n' "$ZIP"
