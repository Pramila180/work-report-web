/**
 * Pure Node.js PNG icon generator — zero dependencies.
 * Writes solid-color PNG files with the WR initials drawn pixel by pixel.
 * Run: node make-icons.js
 */
const fs   = require('fs');
const path = require('path');
const zlib = require('zlib');

const OUT   = path.join(__dirname, 'frontend', 'public');
const SIZES = [72, 96, 128, 144, 152, 192, 384, 512];

// Colors (match the brand)
const BG   = [232, 230, 225]; // #e8e6e1
const FG   = [ 30,  41,  59]; // #1e293b (dark slate)

/* ── Minimal PNG writer ──────────────────────────────────────────────────── */
function crc32(buf) {
  let crc = 0xFFFFFFFF;
  const table = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let j = 0; j < 8; j++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      t[i] = c;
    }
    return t;
  })();
  for (let i = 0; i < buf.length; i++) crc = table[(crc ^ buf[i]) & 0xFF] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const t   = Buffer.from(type);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, crc]);
}

function makePNG(pixels, w, h) {
  // IHDR
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 2; // 8-bit depth, RGB

  // Raw scanlines with filter byte 0
  const raw = Buffer.alloc(h * (1 + w * 3));
  for (let y = 0; y < h; y++) {
    raw[y * (1 + w * 3)] = 0; // filter none
    for (let x = 0; x < w; x++) {
      const pi = (y * w + x) * 3;
      const ri = y * (1 + w * 3) + 1 + x * 3;
      raw[ri]     = pixels[pi];
      raw[ri + 1] = pixels[pi + 1];
      raw[ri + 2] = pixels[pi + 2];
    }
  }
  const idat = zlib.deflateSync(raw, { level: 9 });

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), // PNG signature
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/* ── Draw WR logo into pixel buffer ─────────────────────────────────────── */
function drawIcon(size) {
  const pixels = new Uint8Array(size * size * 3);

  // Fill background
  for (let i = 0; i < size * size; i++) {
    pixels[i * 3]     = BG[0];
    pixels[i * 3 + 1] = BG[1];
    pixels[i * 3 + 2] = BG[2];
  }

  const setPixel = (x, y, col) => {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || x >= size || y < 0 || y >= size) return;
    pixels[(y * size + x) * 3]     = col[0];
    pixels[(y * size + x) * 3 + 1] = col[1];
    pixels[(y * size + x) * 3 + 2] = col[2];
  };

  // Anti-aliased filled rectangle helper
  const fillRect = (x1, y1, x2, y2, col) => {
    for (let y = Math.floor(y1); y <= Math.ceil(y2); y++)
      for (let x = Math.floor(x1); x <= Math.ceil(x2); x++)
        setPixel(x, y, col);
  };

  // Filled triangle helper (scanline)
  const fillTri = (pts, col) => {
    const xs = pts.map(p => p[0] * size);
    const ys = pts.map(p => p[1] * size);
    const minY = Math.floor(Math.min(...ys));
    const maxY = Math.ceil(Math.max(...ys));
    for (let y = minY; y <= maxY; y++) {
      let xmin = Infinity, xmax = -Infinity;
      for (let i = 0; i < 3; i++) {
        const j = (i + 1) % 3;
        const y0 = ys[i], y1 = ys[j], x0 = xs[i], x1 = xs[j];
        if ((y0 <= y && y < y1) || (y1 <= y && y < y0)) {
          const x = x0 + (y - y0) * (x1 - x0) / (y1 - y0);
          xmin = Math.min(xmin, x); xmax = Math.max(xmax, x);
        }
      }
      if (xmin <= xmax)
        for (let x = Math.floor(xmin); x <= Math.ceil(xmax); x++)
          setPixel(x, y, col);
    }
  };

  // Scale factors (design coords are 0..1)
  const S = size;

  // ── W ──────────────────────────────────────────────────────────────────
  // Normalize design: W occupies x: 0.02-0.55, y: 0.12-0.65
  const wx = (v) => v * S;
  const wy = (v) => v * S;

  // Left leg
  fillTri([[0.03,0.12],[0.11,0.12],[0.21,0.65],[0.17,0.65]], FG);
  // Left-mid
  fillTri([[0.11,0.12],[0.29,0.12],[0.27,0.30],[0.17,0.30]], FG);
  // Right-mid
  fillTri([[0.33,0.30],[0.35,0.12],[0.48,0.12],[0.43,0.65],[0.38,0.65]], FG);
  // Right leg
  fillTri([[0.43,0.65],[0.48,0.12],[0.55,0.12],[0.50,0.65]], FG);

  // W serif feet
  fillRect(wx(0.01), wy(0.63), wx(0.12), wy(0.66), FG);
  fillRect(wx(0.34), wy(0.63), wx(0.44), wy(0.66), FG);
  fillRect(wx(0.47), wy(0.63), wx(0.58), wy(0.66), FG);

  // ── R ──────────────────────────────────────────────────────────────────
  // Stem
  fillRect(wx(0.59), wy(0.12), wx(0.68), wy(0.65), FG);

  // Bowl — draw as filled arc using circles
  const bx = wx(0.635), by = wy(0.30), br1 = wx(0.145), br2 = wx(0.11);
  for (let y = wy(0.12); y <= wy(0.52); y++) {
    const dy = y - by;
    const dx1 = Math.sqrt(Math.max(0, br1 * br1 - dy * dy));
    const dx2 = Math.sqrt(Math.max(0, br2 * br2 - dy * dy));
    // fill between outer and inner radius (right half only)
    for (let x = Math.round(bx); x <= Math.round(bx + dx1); x++) setPixel(x, y, FG);
    for (let x = Math.round(bx); x <= Math.round(bx + dx2); x++) setPixel(x, y, BG);
  }

  // R leg
  fillTri([[0.68,0.50],[0.76,0.50],[0.93,0.65],[0.83,0.65]], FG);

  // R serif feet
  fillRect(wx(0.57), wy(0.12), wx(0.70), wy(0.15), FG);
  fillRect(wx(0.57), wy(0.63), wx(0.70), wy(0.66), FG);

  // ── WORK REPORT text (bottom) — only on larger icons ───────────────────
  // Skip for sizes < 128 (too small to render text meaningfully)

  return makePNG(Buffer.from(pixels), size, size);
}

/* ── Write all sizes ─────────────────────────────────────────────────────── */
for (const size of SIZES) {
  const buf  = drawIcon(size);
  const file = path.join(OUT, `icon-${size}x${size}.png`);
  fs.writeFileSync(file, buf);
  console.log(`✅ ${file} (${buf.length} bytes)`);
}

// Also write favicon.ico as a 32x32 PNG (browsers accept PNG favicon)
const fav = drawIcon(32);
fs.writeFileSync(path.join(OUT, 'favicon.png'), fav);
console.log(`✅ favicon.png`);

console.log('\n✅ All PNG icons generated successfully!\n');
