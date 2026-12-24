#!/bin/zsh
# Build and launch a throwaway, Dock-visible *review copy* of the Mac app for automated
# checks (AGENTS.md, "Checking the native app automatically"). Never commit its output.
#
#   ./build-mac.sh                                  # build ../Tear Off Calendar.app first
#   tools/review/build-review.sh tools/review/stress.js
#   tail -f "$REVIEW_DIR/debug.log"                 # PROBE lines: the probe's JSON result
#
# The copy has its own bundle id (local.dayleaf.review, so its own UserDefaults and no
# single-instance hand-off), a regular activation policy (visible to screen tools), and a
# timer that evaluates the given probe file in the page every 1.5 s and prints the result.
# It also logs the drag region the page reports (DRAG) and every mouse-down decision (DOWN).
# To try another size (the corner grips need a real mouse): `echo 460 > "$REVIEW_DIR/width"`
# resizes the window to that width, keeping the calendar's proportions, within 1.5 s.
# Keep its window uncovered: `defaults write local.dayleaf.review windowLevel floating`
# (a covered window stops requestAnimationFrame).
set -e
ROOT="${0:A:h:h:h}"
PROBE="${1:A}"
REVIEW_DIR="${REVIEW_DIR:-${TMPDIR:-/tmp}/tear-off-review}"
APP="$REVIEW_DIR/TearOffReview.app"
[[ -f "$PROBE" ]] || { echo "usage: $0 probe.js" >&2; exit 1; }
mkdir -p "$REVIEW_DIR"
pkill -f TearOffReview || true
sleep 1
rm -rf "$APP"
cp -R "$ROOT/../Tear Off Calendar.app" "$APP"
/usr/libexec/PlistBuddy -c "Set :CFBundleIdentifier local.dayleaf.review" \
  -c "Set :CFBundleName TearOffReview" -c "Delete :LSUIElement" "$APP/Contents/Info.plist"
sed 's/setActivationPolicy(.accessory)/setActivationPolicy(.regular)/' \
  "$ROOT/native/Dayleaf.swift" > "$REVIEW_DIR/Review.swift"
python3 - "$REVIEW_DIR/Review.swift" "$PROBE" "$REVIEW_DIR/width" <<'PY'
import sys
p, probe, width = sys.argv[1], sys.argv[2], sys.argv[3]
s = open(p).read()
hook = '''        Timer.scheduledTimer(withTimeInterval: 1.5, repeats: true) { [weak self] _ in
            if let me = self, let t = try? String(contentsOfFile: "%s", encoding: .utf8),
                let w = Double(t.trimmingCharacters(in: .whitespacesAndNewlines)),
                abs(Double(me.window.frame.width) - w) > 0.5 {
                var f = me.window.frame
                let h = f.height + (CGFloat(w) - f.width) * me.resizeSlope
                f.origin.y = f.maxY - h
                f.size = NSSize(width: CGFloat(w), height: h)
                me.window.setFrame(f, display: true)
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { me.fitContent() }
            }
            guard let js = try? String(contentsOfFile: "%s", encoding: .utf8) else { return }
            self?.web.evaluateJavaScript(js) { v, e in
                print("PROBE", v ?? "nil", e.map { "\\($0)" } ?? ""); fflush(stdout)
            }
        }
''' % (width, probe)
anchor = '        // The renderer re-checks'
assert anchor in s, 'probe anchor missing in Dayleaf.swift'
s = s.replace(anchor, hook + anchor, 1)
s = s.replace('        case "dragRegion":\n',
              '        case "dragRegion":\n            print("DRAG", body["value"] ?? ""); fflush(stdout)\n', 1)
s = s.replace('            let point = NSPoint(x: p.x, y: content.bounds.height - p.y)  // top-left origin\n',
              '            let point = NSPoint(x: p.x, y: content.bounds.height - p.y)  // top-left origin\n'
              '            print("DOWN", p, point, self.dragHeight); fflush(stdout)\n', 1)
open(p, 'w').write(s)
PY
swiftc "$REVIEW_DIR/Review.swift" -o "$APP/Contents/MacOS/Dayleaf" -framework Cocoa -framework WebKit -framework ServiceManagement \
  -F "$ROOT/vendor/sparkle" -framework Sparkle -Xlinker -rpath -Xlinker @executable_path/../Frameworks \
  -target "$(uname -m)-apple-macos13.0" -module-cache-path "$REVIEW_DIR/swiftcache"
# Ad hoc and without the hardened runtime, like build-mac.sh's ad hoc builds: with the
# runtime, library validation refuses the embedded ad hoc Sparkle framework.
codesign --force --sign - "$APP" >/dev/null 2>&1
("$APP/Contents/MacOS/Dayleaf" > "$REVIEW_DIR/debug.log" 2>&1 &)
echo "Review copy running; log: $REVIEW_DIR/debug.log"
