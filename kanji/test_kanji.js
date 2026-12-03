// test_kanji.js
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

// Search for kanji.db in root db/ or relative folders
let dbPath = path.join(__dirname, 'db', 'kanji.db');
if (!fs.existsSync(dbPath)) {
  dbPath = path.join(__dirname, '..', 'db', 'kanji.db');
}
if (!fs.existsSync(dbPath)) {
  dbPath = path.join(__dirname, '..', '..', 'db', 'kanji.db');
}

console.log(`Using Database at: ${dbPath}`);

if (!fs.existsSync(dbPath)) {
  console.error('ERROR: kanji.db file does not exist on disk!');
  process.exit(1);
}

const db = new Database(dbPath);

console.log('\n--- Checking Kanji Database for 引 ---');

// 1. Look up main row for 引
const kanjiRow = db.prepare("SELECT * FROM kanji WHERE literal = '引'").get();
console.log('Kanji Table Row:', kanjiRow);

if (kanjiRow) {
  // 2. Look up components attached to 引's ID
  const components = db.prepare("SELECT * FROM components WHERE kanji_id = ?").all(kanjiRow.id);
  console.log(`Components linked to ID ${kanjiRow.id}:`, components);
} else {
  console.log("Kanji '引' not found in kanji table.");
}

// 3. Check total count of component records
const totalComponents = db.prepare("SELECT COUNT(*) AS count FROM components").get().count;
console.log(`\nTotal Component Rows in Database: ${totalComponents}`);

// 4. Sample 5 component rows
const sampleComponents = db.prepare("SELECT * FROM components LIMIT 5").all();
console.log('Sample Components in DB:', sampleComponents);