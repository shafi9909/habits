// Erzeugt die PWA-Icons (grünes Quadrat mit weißem Haken) als PNG – ohne externe Bibliotheken.
// Aufruf: node scripts/generate-icons.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const OUT = new URL("../public/icons/", import.meta.url);
mkdirSync(OUT, { recursive: true });

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, rgba) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // Bit-Tiefe
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/**
 * @param size   Kantenlänge in px
 * @param radius Eckenradius relativ (0 = volle Fläche, z. B. für maskable/iOS)
 * @param scale  Größe des Hakens relativ zur Fläche (kleiner = mehr Rand)
 */
function render(size, radius, scale) {
  const SS = 4; // Supersampling für glatte Kanten
  const out = Buffer.alloc(size * size * 4);
  const top = [52, 211, 153]; // #34d399
  const bottom = [5, 150, 105]; // #059669
  const check = [
    [0.3, 0.53],
    [0.44, 0.67],
    [0.72, 0.37],
  ].map(([x, y]) => [0.5 + (x - 0.5) * scale, 0.5 + (y - 0.5) * scale]);
  const stroke = 0.085 * scale;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let bg = 0, fg = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const u = (x + (sx + 0.5) / SS) / size;
          const v = (y + (sy + 0.5) / SS) / size;
          // abgerundetes Quadrat
          const r = radius;
          const cx = Math.min(Math.max(u, r), 1 - r);
          const cy = Math.min(Math.max(v, r), 1 - r);
          const inside = r === 0 || Math.hypot(u - cx, v - cy) <= r;
          if (!inside) continue;
          bg++;
          const d = Math.min(
            distToSegment(u, v, ...check[0], ...check[1]),
            distToSegment(u, v, ...check[1], ...check[2]),
          );
          if (d <= stroke / 2) fg++;
        }
      }
      const n = SS * SS;
      const t = y / size;
      const base = top.map((c, i) => c + (bottom[i] - c) * t);
      const f = bg ? fg / bg : 0;
      const i = (y * size + x) * 4;
      out[i] = Math.round(base[0] + (255 - base[0]) * f);
      out[i + 1] = Math.round(base[1] + (255 - base[1]) * f);
      out[i + 2] = Math.round(base[2] + (255 - base[2]) * f);
      out[i + 3] = Math.round((bg / n) * 255);
    }
  }
  return png(size, out);
}

const icons = [
  ["icon-192.png", 192, 0.22, 1],
  ["icon-512.png", 512, 0.22, 1],
  ["maskable-512.png", 512, 0, 0.72], // Inhalt innerhalb der sicheren Zone
  ["apple-touch-icon.png", 180, 0, 0.9], // iOS rundet selbst ab
];
for (const [name, size, radius, scale] of icons) {
  writeFileSync(new URL(name, OUT), render(size, radius, scale));
  console.log("✓", name);
}
