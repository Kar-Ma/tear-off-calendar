// Bundles the offline renderer into dist/ for the browser preview and the Mac app.
//
// src/main.js is the entry point. It must not use top-level await: the bundle is an
// IIFE loaded by a classic <script> so that it works from file:// inside WKWebView
// (module scripts loaded from file URLs are blocked by WebKit's CORS rules).
import { build } from 'esbuild';
import fs from 'node:fs';

fs.rmSync('dist', { recursive: true, force: true });
fs.mkdirSync('dist', { recursive: true });

await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  outfile: 'dist/app.js',
  format: 'iife',
  target: 'safari16',
  minify: false,
  legalComments: 'eof',
  // Printed on the back of the board with the credit.
  define: { APP_VERSION: JSON.stringify(JSON.parse(fs.readFileSync('package.json')).version) },
});

fs.copyFileSync('src/index.html', 'dist/index.html');
fs.copyFileSync('src/style.css', 'dist/style.css');
// The app icon goes into the .app's Resources (build-mac.sh) and the website, not the page.
for (const f of fs.readdirSync('assets'))
  if (!f.startsWith('AppIcon.')) fs.copyFileSync('assets/' + f, 'dist/' + f);
console.log('Built offline renderer in dist/');
