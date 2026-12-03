// test_svg_parser.js
const fs = require('fs');
const path = require('path');

// Locate kanjiVG directory
const kanjivgDir = fs.existsSync(path.join(__dirname, 'db', 'kanjiVG'))
  ? path.join(__dirname, 'db', 'kanjiVG')
  : (fs.existsSync(path.join(__dirname, 'db', 'kanjivg')) ? path.join(__dirname, 'db', 'kanjivg') : null);

if (!kanjivgDir) {
  console.error('kanjiVG directory not found in db/');
  process.exit(1);
}

// 05f15.svg corresponds to 引 (hex 5f15)
const testFile = path.join(kanjivgDir, '05f15.svg');

if (!fs.existsSync(testFile)) {
  console.log('Test SVG file 05f15.svg not found. Checking first available SVG file...');
  const files = fs.readdirSync(kanjivgDir).filter(f => f.endsWith('.svg') && !f.includes('-'));
  if (files.length === 0) {
    console.error('No primary SVG files found!');
    process.exit(1);
  }
  testSVG(path.join(kanjivgDir, files[0]));
} else {
  testSVG(testFile);
}

function testSVG(filePath) {
  console.log('Testing SVG File:', filePath);
  const content = fs.readFileSync(filePath, 'utf8');
  console.log('\n--- Raw SVG Content Sample ---');
  console.log(content.substring(0, 500));

  // Extract all element attributes matching kvg:element="..." or element="..."
  const matches = [...content.matchAll(/(?:kvg:)?element="([^"]+)"/g)].map(m => m[1]);
  console.log('\n--- All Extracted Elements ---', matches);
}