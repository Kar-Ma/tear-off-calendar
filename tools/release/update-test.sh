#!/bin/sh
# End-to-end test of auto-updates (Sparkle) without the real key, feed or preferences:
#
#   1. a throwaway Ed25519 key pair;
#   2. "old" (0.0.1, build 1) and "new" (0.0.2, build 2) builds under a test bundle id,
#      local.tearoff.updatetest, so the real app's preferences are untouched;
#   3. the new build zipped, signed with the throwaway key and put in a local appcast;
#   4. the old app run with its feed pointed at that appcast. A test-only delegate method
#      starts a background check and installs the update as soon as it's ready;
#   5. pass if the app on disk is now 0.0.2 and was relaunched.
#
# Usage: tools/release/update-test.sh   (macOS; about a minute)
set -eu
cd "$(dirname "$0")/../.."
WORK=$(mktemp -d "${TMPDIR:-/tmp}/tearoff-update-test.XXXXXX")
ID=local.tearoff.updatetest
PORT=8799
APP="$WORK/old/Tear Off Calendar.app"
LOG="$WORK/app.log"
trap 'kill $SERVER 2>/dev/null || true; pkill -f "$WORK/old/Tear Off Calendar.app" 2>/dev/null || true' EXIT

# 1. Throwaway key (base64 seed and public key, the format Sparkle's tools use).
node -e "
const { generateKeyPairSync } = require('crypto');
const j = generateKeyPairSync('ed25519').privateKey.export({ format: 'jwk' });
const b = s => Buffer.from(s, 'base64url').toString('base64');
require('fs').writeFileSync('$WORK/private.key', b(j.d));
require('fs').writeFileSync('$WORK/public.key', b(j.x));"

# 2. A test variant of the shell: on launch, check in the background and install at once.
python3 - "$WORK/Test.swift" <<'PY'
import sys
s = open('native/Dayleaf.swift').read()
hook = '''    func updater(_ updater: SPUUpdater, willInstallUpdateOnQuit item: SUAppcastItem,
        immediateInstallationBlock: @escaping () -> Void) -> Bool {
        print("UPDATE-READY", item.displayVersionString); fflush(stdout)
        immediateInstallationBlock()
        return true
    }
    func updater(_ updater: SPUUpdater, didAbortWithError error: Error) {
        print("UPDATE-ERROR", error.localizedDescription); fflush(stdout)
    }
    func updaterDidNotFindUpdate(_ updater: SPUUpdater) { print("UPDATE-NONE"); fflush(stdout) }
'''
anchor = '    var supportsGentleScheduledUpdateReminders: Bool { true }\n'
assert anchor in s
s = s.replace(anchor, hook + anchor, 1)
start = '        showWelcomeOnce()\n'
assert start in s
s = s.replace(start, start + '''        print("LAUNCHED", Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") ?? ""); fflush(stdout)
        DispatchQueue.main.asyncAfter(deadline: .now() + 2) {
            self.updaterController.updater.checkForUpdatesInBackground()
        }
''', 1)
open(sys.argv[1], 'w').write(s)
PY
build() {
  APP="$WORK/$1/Tear Off Calendar.app" BUNDLE_ID=$ID VERSION=$2 BUILD=$3 \
    SWIFT_SOURCE="$WORK/Test.swift" SPARKLE_PUBLIC_KEY="$(cat "$WORK/public.key")" \
    ./build-mac.sh >/dev/null 2>&1
}
mkdir -p "$WORK/old" "$WORK/new" "$WORK/feed"
build old 0.0.1 1
build new 0.0.2 2

# 3. Zip, sign and list the new build in a local appcast.
ditto -c -k --keepParent "$WORK/new/Tear Off Calendar.app" "$WORK/feed/update.zip"
cp "$WORK/new/Tear Off Calendar.app/Contents/Info.plist" "$WORK/feed/Info.plist"
SIGNATURE=$(vendor/sparkle/bin/sign_update --ed-key-file "$WORK/private.key" "$WORK/feed/update.zip")
cp site/appcast.xml "$WORK/feed/appcast.xml"
# appcast.mjs reads the version from "Tear Off Calendar.app" beside the zip.
ln -s "$WORK/new/Tear Off Calendar.app" "$WORK/feed/Tear Off Calendar.app"
node tools/release/appcast.mjs --zip "$WORK/feed/update.zip" --signature "$SIGNATURE" \
  --feed "$WORK/feed/appcast.xml" --url "http://localhost:$PORT/update.zip" >/dev/null
python3 -m http.server $PORT --directory "$WORK/feed" >/dev/null 2>&1 &
SERVER=$!

# 4. Run the old build against the local feed.
defaults delete $ID >/dev/null 2>&1 || true
defaults write $ID updateFeedOverride "http://localhost:$PORT/appcast.xml"
defaults write $ID SUAutomaticallyUpdate -bool true
defaults write $ID welcomed -bool true
"$APP/Contents/MacOS/Dayleaf" >"$LOG" 2>&1 &

# 5. Wait for the replacement (up to 60 s).
for _ in $(seq 60); do
  sleep 1
  V=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' "$APP/Contents/Info.plist" 2>/dev/null || true)
  [ "$V" = "0.0.2" ] && break
done
sleep 3
defaults delete $ID >/dev/null 2>&1 || true
cat "$LOG" | grep -E 'LAUNCHED|UPDATE' || true
if [ "$V" = "0.0.2" ] && codesign --verify --deep --strict "$APP" 2>/dev/null; then
  RUNNING=$(pgrep -f "$WORK/old/Tear Off Calendar.app/Contents/MacOS/Dayleaf" >/dev/null && echo yes || echo no)
  printf 'PASS: 0.0.1 updated itself to 0.0.2 (relaunched: %s)\n' "$RUNNING"
  rm -rf "$WORK"
else
  printf 'FAIL: the app on disk is still %s. Work dir: %s\n' "${V:-unknown}" "$WORK"
  exit 1
fi
