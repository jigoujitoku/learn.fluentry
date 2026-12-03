// api/services/db.js
const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, '../../db/kanji.db');
const db = new Database(dbPath);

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