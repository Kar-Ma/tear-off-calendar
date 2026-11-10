// A fingerprint of everything the fit check measured: the texts, the layout and the code
// that lays text out. tests/layout.test.mjs recomputes it to tell whether
// content/fit-report.json is current.
import crypto from 'node:crypto';
import fs from 'node:fs';

const SOURCES = ['src/layout.js', 'src/sheet.js', 'assets/date.ttf'];

export function fitDigest(cases) {
  const h = crypto.createHash('sha256');
  h.update(JSON.stringify(cases.map(c => [c.block, c.lang, c.label ?? '', c.text])));
  for (const f of SOURCES) h.update(fs.readFileSync(new URL(`../../${f}`, import.meta.url)));
  return h.digest('hex').slice(0, 16);
}
