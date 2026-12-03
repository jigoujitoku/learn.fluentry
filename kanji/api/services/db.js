// api/services/db.js
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

// Resolve path for both local execution and Netlify Serverless environment
let dbPath = path.join(__dirname, '../../db/kanji.db');

if (!fs.existsSync(dbPath)) {
  // Check fallback paths for Netlify Lambda bundled location
  const altPath = path.join(process.cwd(), 'db/kanji.db');
  const altPath2 = path.join(process.cwd(), 'kanji/db/kanji.db');
  if (fs.existsSync(altPath)) dbPath = altPath;
  else if (fs.existsSync(altPath2)) dbPath = altPath2;
}

const db = new Database(dbPath, { readonly: true });

module.exports = {
  query: (sql, params = []) => {
    const stmt = db.prepare(sql);
    const trimmed = sql.trim().toUpperCase();
    if (trimmed.startsWith('SELECT') || trimmed.startsWith('WITH')) {
      return { rows: stmt.all(...params) };
    }
    return stmt.run(...params);
  }
};