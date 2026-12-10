#!/bin/sh
# Puts the pinned Sparkle release (auto-updates) in vendor/sparkle/: Sparkle.framework, which
# build-mac.sh embeds, and bin/ (generate_keys, sign_update, generate_appcast). The download
# is checked against the SHA-256 GitHub publishes for the release asset. vendor/ is not
# committed. Set SPARKLE_TARBALL to use an archive you already downloaded.
set -eu
cd "$(dirname "$0")/../.."
VERSION=2.10.1
SHA256=1a856d2a9edb8e628de88121d7be04cf0e2167f8641650b78fca00b14244cf27
DEST=vendor/sparkle
[ -f "$DEST/VERSION" ] && [ "$(cat "$DEST/VERSION")" = "$VERSION" ] && exit 0

TMP=$(mktemp -d)
TARBALL="${SPARKLE_TARBALL:-$TMP/Sparkle-$VERSION.tar.xz}"
if [ ! -f "$TARBALL" ]; then
  curl -sSfL -o "$TARBALL" \
    "https://github.com/sparkle-project/Sparkle/releases/download/$VERSION/Sparkle-$VERSION.tar.xz"
fi
echo "$SHA256  $TARBALL" | shasum -a 256 -c - >/dev/null || {
  echo "Sparkle $VERSION: checksum mismatch, refusing to use it" >&2
  exit 1
}
mkdir -p "$TMP/x"
tar -xf "$TARBALL" -C "$TMP/x"
rm -rf "$DEST"
mkdir -p "$DEST"
ditto "$TMP/x/Sparkle.framework" "$DEST/Sparkle.framework"
ditto "$TMP/x/bin" "$DEST/bin"
cp "$TMP/x/LICENSE" "$DEST/LICENSE"
echo "$VERSION" > "$DEST/VERSION"
rm -rf "$TMP"
printf 'Sparkle %s in %s\n' "$VERSION" "$DEST"
