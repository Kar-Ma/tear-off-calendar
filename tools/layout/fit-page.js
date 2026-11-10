// Runs inside headless WebKit (tools/layout/webkit.swift): measures every case in
// window.CASES in its block with the sheet's own layout code and the real fonts.
import { LAYOUT } from '../../src/layout.js';
import { measureElement } from '../../src/sheet.js';

const byBlock = new Map(LAYOUT.filter(el => el.block).map(el => [el.block, el]));

window.run = async () => {
  await document.fonts.load('200px DatePrint');
  const g = document.createElement('canvas').getContext('2d');
  const results = window.CASES.map(c => {
    const r = measureElement(g, byBlock.get(c.block), c.text, c.lang, c.label);
    return { size: r.size, base: r.base, truncated: r.truncated, lines: r.lines.length };
  });
  return JSON.stringify(results);
};
