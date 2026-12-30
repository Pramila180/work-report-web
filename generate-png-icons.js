// Generates PNG icons from SVG using pure Node.js Canvas (no sharp needed)
// Uses the 'canvas' package which comes with react-scripts
// Run: node generate-png-icons.js

const fs   = require('fs');
const path = require('path');

const OUT = path.join(__dirname, 'frontend/public');

// Pure PNG generation using raw PNG binary format
// We'll embed the SVG as a data URL in a minimal HTML canvas approach
// But since we can't run a browser, we generate minimal valid PNGs
// by encoding a simple colored square with the WR text

// Actually — write the SVG icon as an HTML file that auto-downloads PNGs
// User opens it in browser once and gets all icons

const SVG_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 500">
  <rect width="500" height="500" fill="#e8e6e1"/>
  <polygon points="10,60 55,60 108,310 86,310"   fill="#1e293b"/>
  <polygon points="55,60 145,60 133,140 86,140"  fill="#1e293b"/>
  <polygon points="133,140 145,60 175,60 163,140" fill="#e8e6e1"/>
  <polygon points="163,140 175,60 240,60 215,310 188,310" fill="#1e293b"/>
  <polygon points="215,310 240,60 275,60 252,310" fill="#1e293b"/>
  <rect x="2"   y="303" width="52" height="13" rx="2" fill="#1e293b"/>
  <rect x="174" y="303" width="42" height="13" rx="2" fill="#1e293b"/>
  <rect x="240" y="303" width="52" height="13" rx="2" fill="#1e293b"/>
  <rect x="295" y="60" width="45" height="256" rx="3" fill="#1e293b"/>
  <path d="M340,60 Q468,60 468,155 Q468,248 340,254 Z" fill="#1e293b"/>
  <path d="M340,82 Q440,86 440,155 Q440,224 340,230 Z" fill="#e8e6e1"/>
  <polygon points="340,243 386,243 462,316 414,316" fill="#1e293b"/>
  <rect x="282" y="60"  width="68" height="13" rx="2" fill="#1e293b"/>
  <rect x="282" y="303" width="68" height="13" rx="2" fill="#1e293b"/>
  <text x="250" y="420" font-family="Georgia,serif" font-size="30" font-weight="400"
        fill="#1e293b" text-anchor="middle" letter-spacing="12">WORK REPORT</text>
</svg>`;

const html = `<!DOCTYPE html>
<html>
<head><title>Generate PWA Icons</title></head>
<body>
<p>Generating icons... they will download automatically.</p>
<canvas id="c"></canvas>
<script>
const svg = \`${SVG_ICON.replace(/`/g, '\\`')}\`;
const sizes = [72,96,128,144,152,192,384,512];
const img = new Image();
const blob = new Blob([svg], {type:'image/svg+xml'});
const url = URL.createObjectURL(blob);
img.onload = async function() {
  for (const size of sizes) {
    const canvas = document.getElementById('c');
    canvas.width = size; canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0,0,size,size);
    ctx.drawImage(img, 0, 0, size, size);
    await new Promise(resolve => {
      canvas.toBlob(blob => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'icon-' + size + 'x' + size + '.png';
        a.click();
        setTimeout(resolve, 300);
      }, 'image/png');
    });
  }
  document.body.innerHTML += '<p style="color:green;font-size:20px">✅ All icons downloaded! Move them to frontend/public/</p>';
};
img.src = url;
</script>
</body>
</html>`;

const outPath = path.join(__dirname, 'generate-icons.html');
fs.writeFileSync(outPath, html);
console.log('\n✅ Created generate-icons.html');
console.log('   Open it in Chrome to download all PNG icons automatically.');
console.log('   Then move all icon-*.png files to: frontend/public/\n');
