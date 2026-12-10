// Builds the website into _site/ for GitHub Pages: site/ as the page, and the browser build
// of the calendar (dist/) under try/, which the page embeds with `?embed` so visitors can
// tear a real sheet. Run `npm run build` first (npm run site does both).
import fs from 'node:fs';

fs.rmSync('_site', { recursive: true, force: true });
fs.cpSync('site', '_site', { recursive: true });
fs.cpSync('dist', '_site/try', { recursive: true });
fs.copyFileSync('assets/AppIcon.png', '_site/icon.png');
fs.writeFileSync('_site/.nojekyll', '');
console.log('Built the website in _site/');
