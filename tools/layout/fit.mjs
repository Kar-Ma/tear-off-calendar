// The fit check: measures every piece of text the sheet can show (tools/layout/cases.js) in
// its block of the layout (src/layout.js), with the real fonts in headless WebKit, and writes
// content/fit-report.json. tests/layout.test.mjs fails if that report is out of date or lists
// anything that doesn't fit, so run this after changing content, labels or the layout:
//
//   npm run fit          (macOS with Xcode's Swift; takes about ten seconds)
//
// A block fits if it is not cut off and not shrunk below MIN_SCALE of its design size.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { build } from 'esbuild';
import { fitCases } from './cases.js';
import { fitsWell } from '../../src/layout.js';
import { fitDigest } from './digest.js';

const here = path.dirname(new URL(import.meta.url).pathname);
const cases = fitCases();
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dayleaf-fit-'));
try {
  await build({
    entryPoints: [path.join(here, 'fit-page.js')],
    bundle: true,
    outfile: path.join(dir, 'fit.js'),
    format: 'iife',
    target: 'safari16',
    logLevel: 'warning',
  });
  fs.copyFileSync('assets/date.ttf', path.join(dir, 'date.ttf'));
  fs.writeFileSync(
    path.join(dir, 'index.html'),
    `<!doctype html><meta charset="utf-8">
<style>@font-face { font-family: DatePrint; src: url(date.ttf); }</style>
<script>window.CASES = ${JSON.stringify(cases).replace(/</g, '\\u003c')};</script>
<script src="fit.js"></script>`,
  );
  const out = execFileSync(
    'swift',
    [path.join(here, 'webkit.swift'), path.join(dir, 'index.html'), '300'],
    { encoding: 'utf8', maxBuffer: 64 << 20 },
  );
  const results = JSON.parse(out);

  const blocks = {};
  const failures = [];
  results.forEach((r, i) => {
    const c = cases[i];
    const key = `${c.block}.${c.lang}`;
    const b = (blocks[key] ??= { cases: 0, shrunk: 0, smallest: 1 });
    b.cases++;
    if (r.size < r.base) b.shrunk++;
    b.smallest = Math.min(b.smallest, Math.round((r.size / r.base) * 100) / 100);
    if (!fitsWell(r)) failures.push({ ...c, size: r.size, base: r.base, truncated: r.truncated });
  });
  const report = {
    note: 'Written by `npm run fit` (tools/layout/fit.mjs). Do not edit by hand.',
    digest: fitDigest(cases),
    engine: 'WebKit, headless',
    cases: cases.length,
    failures,
    blocks,
  };
  fs.writeFileSync('content/fit-report.json', JSON.stringify(report, null, 2) + '\n');
  const shrunk = Object.values(blocks).reduce((n, b) => n + b.shrunk, 0);
  console.log(
    `${cases.length} texts measured: ${failures.length} don't fit, ${shrunk} shrunk a little.`,
  );
  for (const f of failures.slice(0, 20))
    console.log(
      `  ${f.block} (${f.lang}) ${f.from}: ${f.size}/${f.base}${f.truncated ? ', cut off' : ''}`,
    );
  if (failures.length) process.exitCode = 1;
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
