// The offset-print look (owner, 22 Dec 2026, after the approved Soft Offset app icon): warm
// brown-black ink with fine pale speckle on cream paper, and a second, orange plate printed
// slightly out of register under the big date. Measured from the icon's own pixels.
//
// Ink is drawn on a transparent layer of its own, thinned with a speckle tile where it
// "didn't take", then multiplied onto the paper so the grain shows through. That happens once
// per sheet, when it is rendered (src/sheet.js caches the result): nothing runs at rest.

export const PAPER = '#f7e2c8';
export const INK = '#2c1f16';
export const HOLIDAY_INK = '#b3261c'; // Saturdays and Sundays
export const PLATE = '#f4761b';
export const PLATE_SHIFT = [5, 5.5]; // sheet units, right and down
export const INK_SPREAD = 5; // how far the big date's ink swells, rounding its corners

const TILE = 512;
const TILE_SCALE = 1 / 1.1; // sheet units per tile pixel: one device pixel at the usual size

export function rng(seed) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

let tile = null;
// How much ink is missing at each point: a trace everywhere, soft blotches, and pinholes.
function speckle() {
  if (tile) return tile;
  tile = document.createElement('canvas');
  tile.width = tile.height = TILE;
  const g = tile.getContext('2d');
  const r = rng(4243);
  const cell = 32;
  const n = TILE / cell;
  const lattice = Array.from({ length: n * n }, r);
  const at = (x, y) => lattice[(y % n) * n + (x % n)];
  const smooth = t => t * t * (3 - 2 * t);
  const mix = (a, b, t) => a + (b - a) * t;
  const image = g.createImageData(TILE, TILE);
  for (let y = 0; y < TILE; y++) {
    const cy = Math.floor(y / cell);
    const v = smooth((y % cell) / cell);
    for (let x = 0; x < TILE; x++) {
      const cx = Math.floor(x / cell);
      const u = smooth((x % cell) / cell);
      const blotch = mix(
        mix(at(cx, cy), at(cx + 1, cy), u),
        mix(at(cx, cy + 1), at(cx + 1, cy + 1), u),
        v,
      );
      const f = r();
      const pinhole = f > 0.972 - 0.03 * blotch ? 0.1 + 0.24 * r() : 0;
      image.data[(y * TILE + x) * 4 + 3] = (0.05 * f + 0.05 * blotch + pinhole) * 255;
    }
  }
  g.putImageData(image, 0, 0);
  return tile;
}

// The same wear for type set in the page (the back of the board, src/style.css): a tile to
// mask it with, opaque where the ink took. One tile pixel is one tile pixel of the sheet's.
export function wearMask() {
  const c = document.createElement('canvas');
  c.width = c.height = TILE;
  const g = c.getContext('2d');
  g.fillRect(0, 0, TILE, TILE);
  g.globalCompositeOperation = 'destination-out';
  g.drawImage(speckle(), 0, 0);
  const url = c.toDataURL();
  c.width = c.height = 0;
  return url;
}

// Print one plate onto `g`: `draw(q)` draws its ink on a clear layer the size of g's canvas,
// in sheet units (w x h). `wear` is how strongly the speckle shows (0 to 1).
export function printPlate(g, w, h, scale, wear, draw) {
  const layer = document.createElement('canvas');
  layer.width = g.canvas.width;
  layer.height = g.canvas.height;
  const q = layer.getContext('2d');
  q.scale(scale, scale);
  q.save();
  draw(q);
  q.restore();
  q.globalCompositeOperation = 'destination-out';
  q.globalAlpha = wear;
  q.scale(TILE_SCALE, TILE_SCALE);
  q.fillStyle = q.createPattern(speckle(), 'repeat');
  q.fillRect(0, 0, w / TILE_SCALE, h / TILE_SCALE);
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'multiply';
  g.drawImage(layer, 0, 0);
  g.restore();
  layer.width = layer.height = 0; // hand the memory back now rather than at the next GC
}
