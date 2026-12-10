// Adds a release to the update feed, site/appcast.xml, which the website publishes at
// https://kar-ma.github.io/tear-off-calendar/appcast.xml (Sparkle's SUFeedURL).
//
//   node tools/release/appcast.mjs --zip release/Tear-Off-Calendar.zip \
//     --signature 'sparkle:edSignature="…" length="…"' [--url <download url>]
//
// The version and build come from the app inside the zip's directory (release/), the
// signature from Sparkle's sign_update. The download URL defaults to the GitHub Release
// asset for tag v<version>. The newest item goes first; an item for the same version is
// replaced.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';

const { values: args } = parseArgs({
  options: {
    zip: { type: 'string' },
    signature: { type: 'string' },
    url: { type: 'string' },
    feed: { type: 'string' },
  },
});
const FEED = args.feed || 'site/appcast.xml';
const zip = args.zip;
const signature = args.signature;
if (!zip || !/edSignature="[^"]+"\s+(sparkle:)?length="\d+"/.test(signature || ''))
  throw new Error('usage: --zip <file> --signature \'sparkle:edSignature="…" length="…"\'');

const app = path.join(path.dirname(zip), 'Tear Off Calendar.app');
const plist = key =>
  execFileSync('/usr/libexec/PlistBuddy', ['-c', `Print :${key}`, `${app}/Contents/Info.plist`])
    .toString()
    .trim();
const version = plist('CFBundleShortVersionString');
const build = plist('CFBundleVersion');
const minimum = plist('LSMinimumSystemVersion');
const url =
  args.url ||
  `https://github.com/Kar-Ma/tear-off-calendar/releases/download/v${version}/${path.basename(zip)}`;
const notes = `https://github.com/Kar-Ma/tear-off-calendar/releases/tag/v${version}`;

const item = `    <item>
      <title>Version ${version}</title>
      <pubDate>${new Date().toUTCString()}</pubDate>
      <sparkle:version>${build}</sparkle:version>
      <sparkle:shortVersionString>${version}</sparkle:shortVersionString>
      <sparkle:minimumSystemVersion>${minimum}</sparkle:minimumSystemVersion>
      <sparkle:fullReleaseNotesLink>${notes}</sparkle:fullReleaseNotesLink>
      <enclosure url="${url}" type="application/octet-stream" ${signature.replace(/^\s+|\s+$/g, '')} />
    </item>
`;

let feed = fs.readFileSync(FEED, 'utf8');
feed = feed.replace(
  new RegExp(
    `    <item>\\n      <title>Version ${version.replace(/\./g, '\\.')}</title>[\\s\\S]*?</item>\\n`,
  ),
  '',
);
feed = feed.replace(/(<language>[^<]*<\/language>\n)/, `$1${item}`);
fs.writeFileSync(FEED, feed);
console.log(`Added ${version} (build ${build}) to ${FEED}`);
