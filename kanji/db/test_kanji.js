// db/test_kanji.js
const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, 'kanji.db'));

const literal = '曜';

// 1. Get Kanji Table Entry
const kanjiRow = db.prepare(`SELECT * FROM kanji WHERE literal = ?`).get(literal);
console.log('--- Kanji Table Record ---');
console.log(kanjiRow);

if (kanjiRow) {
  // 2. Query Components by kanji_id
  const compsById = db.prepare(`SELECT * FROM components WHERE kanji_id = ?`).all(kanjiRow.id);
  console.log('\n--- Components linked by kanji_id ---');
  console.log(compsById);
}

// 3. Search components table directly for any literal match
const allComps = db.prepare(`
  SELECT c.*, k.literal as parent_literal 
  FROM components c 
  JOIN kanji k ON c.kanji_id = k.id 
  WHERE k.literal = ?
`).all(literal);

console.log('\n--- Components linked via JOIN ---');
console.log(allComps);