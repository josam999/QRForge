// Draws icon-512.png and icon-192.png from the same shapes as the inline SVG
// mark in index.html, so the home-screen icon matches the header.
//   node make-icons.mjs

import { writeFileSync } from 'node:fs';
import { encodePNG } from './png-encode.js';

const BLUE = [27, 92, 255];
const WHITE = [255, 255, 255];

function canvas(size) {
  return { size, data: new Uint8ClampedArray(size * size * 4) };
}

function blend(c, x, y, rgb, a = 1) {
  if (x < 0 || y < 0 || x >= c.size || y >= c.size) return;
  const o = (y * c.size + x) * 4;
  for (let i = 0; i < 3; i++) c.data[o + i] = c.data[o + i] + (rgb[i] - c.data[o + i]) * a;
  c.data[o + 3] = 255;
}

function roundRect(c, x0, y0, w, h, r, rgb) {
  for (let y = Math.floor(y0); y < Math.ceil(y0 + h); y++) {
    for (let x = Math.floor(x0); x < Math.ceil(x0 + w); x++) {
      const dx = Math.max(x0 + r - x, 0, x - (x0 + w - r - 1));
      const dy = Math.max(y0 + r - y, 0, y - (y0 + h - r - 1));
      const inside = (x >= x0 && x < x0 + w && y >= y0 && y < y0 + h) &&
        (dx * dx + dy * dy <= r * r || (dx === 0 || dy === 0));
      if (inside) blend(c, x, y, rgb);
    }
  }
}

function circle(c, cx, cy, r, rgb) {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) blend(c, x, y, rgb);
    }
  }
}

function draw(size) {
  const c = canvas(size);
  const u = size / 32; // the SVG mark is drawn on a 32x32 grid
  roundRect(c, 1 * u, 1 * u, 30 * u, 30 * u, 8 * u, BLUE);
  const sq = (x, y, s) => roundRect(c, x * u, y * u, s * u, s * u, 1.6 * u, WHITE);
  sq(7, 7, 7);
  sq(18, 7, 7);
  sq(7, 18, 7);
  sq(18, 18, 3);
  sq(22, 22, 3);
  sq(18, 22, 3);
  sq(22, 18, 3);
  circle(c, 10.5 * u, 10.5 * u, 1.8 * u, BLUE);
  circle(c, 21.5 * u, 10.5 * u, 1.8 * u, BLUE);
  circle(c, 10.5 * u, 21.5 * u, 1.8 * u, BLUE);
  return encodePNG(size, size, c.data);
}

writeFileSync('icon-512.png', draw(512));
writeFileSync('icon-192.png', draw(192));
console.log('icons written');
