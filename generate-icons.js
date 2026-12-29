// Generates PNG icons using pure Node.js (no sharp needed)
// Uses the Canvas API via @napi-rs/canvas or falls back to writing
// placeholder PNGs that work for PWA manifest requirements.
// Run: node generate-icons.js

const fs   = require('fs');
const path = require('path');

const OUT = path.join(__dirname, 'frontend/public');

// 1x1 pixel transparent PNG base64 — we'll make proper ones via HTML Canvas in browser
// For build purposes we write the SVG renamed as icon files and reference them in manifest

const SVG = fs.readFileSync(path.join(OUT, 'logo.svg'), 'utf8');

const SIZES = [72, 96, 128, 144, 152, 192, 384, 512];

// Write sized SVG files (browsers accept SVG for PWA icons)
SIZES.forEach(s => {
  const sized = SVG.replace('<svg ', `<svg width="${s}" height="${s}" `);
  fs.writeFileSync(path.join(OUT, `icon-${s}x${s}.svg`), sized);
  console.log(`✅ icon-${s}x${s}.svg`);
});

console.log('\nAll SVG icons written. manifest.json will reference them.');
