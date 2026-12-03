// db/seed_sqlite.js
const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, 'kanji.db');
if (fs.existsSync(dbPath)) {
  fs.unlinkSync(dbPath);
  console.log('Removed existing kanji.db file.');
}

const db = new Database(dbPath);

console.log('Initializing database schema...');
const schemaSQL = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
db.exec(schemaSQL);

// Performance speed indexes
db.exec(`
  CREATE INDEX IF NOT EXISTS idx_kanji_literal ON kanji(literal);
  CREATE INDEX IF NOT EXISTS idx_kanji_jlpt ON kanji(jlpt);
  CREATE INDEX IF NOT EXISTS idx_components_kanji_id ON components(kanji_id);
  CREATE INDEX IF NOT EXISTS idx_components_literal ON components(literal);
  CREATE INDEX IF NOT EXISTS idx_textbook_kanji_name ON textbook_kanji(textbook_name);
  CREATE INDEX IF NOT EXISTS idx_textbook_kanji_chap ON textbook_kanji(textbook_name, chapter);
`);

// Prepared statements initialized at top level
const insertMissingKanji = db.prepare(`INSERT OR IGNORE INTO kanji (literal, codepoint, strokes) VALUES (?, '', 1)`);
const getKanjiId = db.prepare(`SELECT id FROM kanji WHERE literal = ?`);
const insertComponent = db.prepare(`INSERT OR IGNORE INTO components (kanji_id, literal) VALUES (?, ?)`);
const updateKanjiMeta = db.prepare(`
  UPDATE kanji SET
    codepoint = COALESCE(?, codepoint),
    strokes = COALESCE(?, strokes),
    grade = COALESCE(?, grade),
    jlpt = COALESCE(?, jlpt),
    freq_with_proper_nouns = COALESCE(?, freq_with_proper_nouns),
    overall_freq_estimate = COALESCE(?, overall_freq_estimate)
  WHERE literal = ?
`);
const insertReading = db.prepare(`INSERT INTO readings (kanji_id, reading_type, reading) VALUES (?, ?, ?)`);
const insertMeaning = db.prepare(`INSERT INTO meanings (kanji_id, meaning_type, meaning) VALUES (?, ?, ?)`);

function cleanToken(str) {
  if (!str || typeof str !== 'string') return '';
  return str.replace(/^\uFEFF/, '').trim().replace(/^["'\[\]]+|["'\[\]]+$/g, '');
}

function isValidComponentToken(str) {
  const cleaned = cleanToken(str);
  return cleaned.length > 0 && cleaned !== 'null' && cleaned !== 'None' && isNaN(Number(cleaned));
}

// Radical Variant Normalization Map
const variantMap = {
  '飠': '食', '𩵋': '魚', '⺘': '手', '扌': '手', 
  '⺡': '水', '氵': '水', '⺣': '火', '灬': '火', '⺅': '人', 
  '亻': '人', '⺤': '爪', '⺨': '犬', '犭': '犬', '⺾': '草', 
  '艹': '草', '⻌': '道', '辶': '道', '⻏': '邑', '阝': '阜'
};

function normalizeChar(char) {
  const cleaned = cleanToken(char);
  if (!cleaned) return null;
  return variantMap[cleaned] || cleaned;
}

// Basic single strokes & structural wrappers to exclude to prevent stroke bloat
const EXCLUDED_COMPONENTS = new Set([
  '一', '丨', '丶', '丿', '乙', '亅', '乚', '乛',
  '勹', '匚', '冂', '匸', '囗'
]);

function extractComponentsFromSVG(svgText, mainKanji) {
  const elements = new Set();
  const searchAttr = 'kvg:element="';
  let pos = 0;

  while ((pos = svgText.indexOf(searchAttr, pos)) !== -1) {
    pos += searchAttr.length;
    const endPos = svgText.indexOf('"', pos);
    if (endPos === -1) break;
    const rawComp = svgText.substring(pos, endPos).trim();
    pos = endPos + 1;

    const comp = normalizeChar(rawComp);
    if (!comp || comp === mainKanji || EXCLUDED_COMPONENTS.has(comp)) continue;
    if (isValidComponentToken(comp) && comp.length === 1) {
      elements.add(comp);
    }
  }

  return Array.from(elements);
}

// -------------------------------------------------------------
// 1. Ingest Main Kanji Metadata (kanjiForDatabaseClean.json - SOLE FREQUENCY SOURCE)
// -------------------------------------------------------------
const jsonPath = path.join(__dirname, 'kanjiForDatabaseClean.json');
if (fs.existsSync(jsonPath)) {
  console.log('Ingesting kanjiForDatabaseClean.json metadata...');
  let rawJson = fs.readFileSync(jsonPath, 'utf8');
  if (rawJson.startsWith('\uFEFF')) rawJson = rawJson.slice(1);
  const kanjiData = JSON.parse(rawJson);

  db.transaction((data) => {
    for (const k of data) {
      const lit = cleanToken(k.literal);
      if (!lit) continue;
      const fr = k.frequencyRaw || {};

      insertMissingKanji.run(lit);
      const row = getKanjiId.get(lit);
      if (!row) continue;

      updateKanjiMeta.run(
        k.codepoint || null,
        k.strokes ?? null,
        k.grade ?? null,
        k.jlpt ?? null,
        k.freqWithProperNouns ?? null,
        fr.overallFreqEstimate ?? null,
        lit
      );

      const kanjiId = row.id;

      (k.onWithinJoyo || []).forEach(r => insertReading.run(kanjiId, 'on', r));
      (k.kunWithinJoyo || []).forEach(r => insertReading.run(kanjiId, 'kun', r));
      (k.readingsBeyondJoyo || []).forEach(r => insertReading.run(kanjiId, 'beyondJoyo', r));
      (k.nanori || []).forEach(r => insertReading.run(kanjiId, 'nanori', r));

      (k.meaningOn || []).forEach(m => insertMeaning.run(kanjiId, 'on', m));
      (k.meaningsKun || []).forEach(m => insertMeaning.run(kanjiId, 'kun', m));
      (k.meanings || []).forEach(m => insertMeaning.run(kanjiId, 'all', m));
    }
  })(kanjiData);
  console.log(`Loaded metadata for ${kanjiData.length} kanji.`);
}

// -------------------------------------------------------------
// 2. Ingest Components directly from KanjiVG SVG Directory
// -------------------------------------------------------------
const kanjivgDir = fs.existsSync(path.join(__dirname, 'kanjiVG'))
  ? path.join(__dirname, 'kanjiVG')
  : (fs.existsSync(path.join(__dirname, 'kanjivg')) ? path.join(__dirname, 'kanjivg') : null);

if (kanjivgDir) {
  console.log(`Ingesting KanjiVG SVG components from ${kanjivgDir}...`);
  const files = fs.readdirSync(kanjivgDir).filter(f => f.endsWith('.svg') && !f.includes('-'));
  console.log(`Processing ${files.length} primary KanjiVG files...`);

  const buf = Buffer.alloc(65536);

  const insertBatch = db.transaction((fileList) => {
    let count = 0;
    for (const file of fileList) {
      const hexCode = file.replace('.svg', '');
      const codePoint = parseInt(hexCode, 16);
      if (isNaN(codePoint)) continue;

      const mainKanji = String.fromCodePoint(codePoint);
      const filePath = path.join(kanjivgDir, file);

      let bytesRead = 0;
      try {
        const fd = fs.openSync(filePath, 'r');
        bytesRead = fs.readSync(fd, buf, 0, buf.length, 0);
        fs.closeSync(fd);
      } catch (e) {
        continue;
      }

      const svgContent = buf.toString('utf8', 0, bytesRead);
      const components = extractComponentsFromSVG(svgContent, mainKanji);

      if (components.length > 0) {
        insertMissingKanji.run(mainKanji);
        const parentRow = getKanjiId.get(mainKanji);
        if (parentRow) {
          for (const comp of components) {
            insertMissingKanji.run(comp);
            insertComponent.run(parentRow.id, comp);
          }
          count++;
        }
      }
    }
    return count;
  });

  const processedCount = insertBatch(files);
  console.log(`Successfully ingested components for ${processedCount} KanjiVG characters.`);
} else {
  console.warn('KanjiVG directory not found in db/kanjiVG or db/kanjivg!');
}

// -------------------------------------------------------------
// 3. Ingest Textbook Curricula (textbooks.json)
// -------------------------------------------------------------
const textbooksJsonPath = path.join(__dirname, 'textbooks.json');
if (fs.existsSync(textbooksJsonPath)) {
  console.log('Ingesting textbooks.json...');
  let rawTextbooks = fs.readFileSync(textbooksJsonPath, 'utf8');
  if (rawTextbooks.startsWith('\uFEFF')) rawTextbooks = rawTextbooks.slice(1);
  const textbookData = JSON.parse(rawTextbooks);

  const insertTextbook = db.prepare(`
    INSERT INTO textbook_kanji (textbook_name, chapter, lesson_number, kanji_literal, kanji_id)
    VALUES (?, ?, ?, ?, ?)
  `);

  db.transaction((data) => {
    for (const [bookName, chapters] of Object.entries(data)) {
      chapters.forEach((ch, idx) => {
        const chapterTitle = ch.chapter || `Lesson ${idx + 1}`;
        (ch.kanji || []).forEach(char => {
          const lit = cleanToken(char);
          if (!lit) return;
          insertMissingKanji.run(lit);
          const row = getKanjiId.get(lit);
          insertTextbook.run(bookName, chapterTitle, idx + 1, lit, row ? row.id : null);
        });
      });
    }
  })(textbookData);
}

// -------------------------------------------------------------
// 4. Ingest Vocabulary (kanjiVocabClean.json)
// -------------------------------------------------------------
const vocabPath = path.join(__dirname, 'kanjiVocabClean.json');
if (fs.existsSync(vocabPath)) {
  console.log('Ingesting kanjiVocabClean.json...');
  let rawVocab = fs.readFileSync(vocabPath, 'utf8');
  if (rawVocab.startsWith('\uFEFF')) rawVocab = rawVocab.slice(1);
  const vocabData = JSON.parse(rawVocab);

  const insertVocab = db.prepare(`
    INSERT INTO vocabulary (word, reading, meaning, usage_type, frequency_rank, source_kanji)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  db.transaction((items) => {
    for (const v of items) {
      const source = cleanToken(v.sourceKanji);
      if (!v.word || !source) continue;
      insertMissingKanji.run(source);
      insertVocab.run(
        v.word,
        v.reading || null,
        v.meaning || null,
        v.usageType || null,
        v.frequencyRank || null,
        source
      );
    }
  })(vocabData);
}

// -------------------------------------------------------------
// 5. Compute True Frequency Rank (1-N) Across All Kanji
// -------------------------------------------------------------
console.log('Calculating true frequency ranks...');
db.exec(`
  WITH ranked AS (
    SELECT id, ROW_NUMBER() OVER (
      ORDER BY 
        CASE WHEN freq_with_proper_nouns > 50000 THEN freq_with_proper_nouns ELSE 0 END DESC,
        overall_freq_estimate DESC,
        id ASC
    ) AS calculated_rank
    FROM kanji
  )
  UPDATE kanji 
  SET freq_with_proper_nouns = (
    SELECT calculated_rank FROM ranked WHERE ranked.id = kanji.id
  );
`);

console.log('\n=========================================');
console.log('Fluentry Database Seeding Complete!');
console.table({
  totalKanji: db.prepare('SELECT COUNT(*) AS count FROM kanji').get().count,
  totalComponents: db.prepare('SELECT COUNT(*) AS count FROM components').get().count,
  totalReadings: db.prepare('SELECT COUNT(*) AS count FROM readings').get().count,
  totalMeanings: db.prepare('SELECT COUNT(*) AS count FROM meanings').get().count,
  totalVocab: db.prepare('SELECT COUNT(*) AS count FROM vocabulary').get().count,
  textbookMappings: db.prepare('SELECT COUNT(*) AS count FROM textbook_kanji').get().count
});
console.log('=========================================\n');
