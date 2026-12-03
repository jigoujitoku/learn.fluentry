// api/services/scoreService.js
const db = require('./db');

async function calculateKanjiDifficulty(kanjiLiteral, weights = {}) {
  const query = `
    WITH agg_readings AS (
      SELECT kanji_id, COUNT(DISTINCT id) AS total_readings
      FROM readings
      WHERE reading_type IN ('on', 'kun')
      GROUP BY kanji_id
    ),
    agg_meanings AS (
      SELECT kanji_id, COUNT(DISTINCT meaning) AS total_meanings
      FROM meanings
      GROUP BY kanji_id
    ),
    agg_vocab AS (
      SELECT source_kanji, COUNT(*) AS vocab_count
      FROM vocabulary
      GROUP BY source_kanji
    )
    SELECT 
      k.id AS kanji_db_id,
      k.literal,
      k.strokes,
      k.grade,
      k.jlpt,
      k.freq_with_proper_nouns,
      k.overall_freq_estimate,
      COALESCE(ar.total_readings, 0) AS total_readings,
      COALESCE(am.total_meanings, 0) AS total_meanings,
      COALESCE(av.vocab_count, 0) AS vocab_count
    FROM kanji k
    LEFT JOIN agg_readings ar ON k.id = ar.kanji_id
    LEFT JOIN agg_meanings am ON k.id = am.kanji_id
    LEFT JOIN agg_vocab av ON k.literal = av.source_kanji
    WHERE k.literal = ?;
  `;

  const { rows } = db.query(query, [kanjiLiteral]);
  if (!rows || rows.length === 0) return null;

  const row = rows[0];

  // Fetch detailed lists
  const readingsRows = db.query(`SELECT reading, reading_type FROM readings WHERE kanji_id = ?;`, [row.kanji_db_id]).rows;
  const meaningsRows = db.query(`SELECT DISTINCT meaning FROM meanings WHERE kanji_id = ?;`, [row.kanji_db_id]).rows;
  const vocabRows = db.query(`SELECT word, reading, meaning FROM vocabulary WHERE source_kanji = ? LIMIT 15;`, [row.literal]).rows;

  const compRows = db.query(`
    SELECT DISTINCT c.literal 
    FROM components c 
    WHERE c.kanji_id = ? AND c.literal IS NOT NULL AND c.literal != '' AND c.literal != ?;
  `, [row.kanji_db_id, kanjiLiteral]).rows;

  const componentList = compRows
    .map(r => (r.literal ? r.literal.trim() : ''))
    .filter(c => c.length > 0 && isNaN(Number(c)) && c !== 'null' && c !== 'None');

  const w = {
    readings: weights.readings || 2.0,
    meanings: weights.meanings || 1.0,
    components: weights.components || 1.5,
    strokes: weights.strokes || 0.5,
    vocab: weights.vocab || 1.2
  };

  const strokes = Number(row.strokes) || 1;
  const readingCount = Number(row.total_readings) || 1;
  const meaningCount = Number(row.total_meanings) || 1;
  const componentCount = componentList.length;
  const freqRank = Number(row.freq_with_proper_nouns) || 1;
  const vocabCount = Number(row.vocab_count) || 0;

  // 1. Raw Metrics
  const rawCognitiveLoad = (readingCount * w.readings) + (meaningCount * w.meanings) + (componentCount * w.components);
  const rawStructuralCost = (strokes * w.strokes) + (componentCount * 0.8);
  const frequencyUtility = Math.log(3000 / Math.max(1, Math.min(freqRank, 3000)));
  const vocabUtility = Math.log(vocabCount + 1) * w.vocab;
  const rawLexicalUtility = Math.max(frequencyUtility + vocabUtility, 1);

  // 2. Normalized 1-100 Scales for Students
  // Structural Cost: Max expected raw ~22.0
  const normStructuralCost = Math.min(100, Math.max(1, Math.round((rawStructuralCost / 22.0) * 100)));
  
  // Cognitive Load: Max expected raw ~35.0
  const normCognitiveLoad = Math.min(100, Math.max(1, Math.round((rawCognitiveLoad / 35.0) * 100)));
  
  // Lexical Utility: Max expected raw ~15.0
  const normLexicalUtility = Math.min(100, Math.max(1, Math.round((rawLexicalUtility / 15.0) * 100)));

  // Overall Composite Difficulty Score (1-100)
  const rawDifficulty = (rawStructuralCost + rawCognitiveLoad) / Math.max(0.5, rawLexicalUtility);
  const normalizedDifficulty = Math.min(100, Math.max(1, Math.round(Math.log(rawCognitiveLoad + rawStructuralCost + 1) * 20)));

  return {
    kanji: row.literal,
    difficultyScore: normalizedDifficulty,
    componentList,
    details: {
      readingsList: readingsRows,
      meaningsList: meaningsRows.map(m => m.meaning),
      vocabList: vocabRows
    },
    rawMetrics: {
      strokes,
      grade: Number(row.grade) || null,
      jlpt: Number(row.jlpt) || null,
      isJoyo: Number(row.grade) >= 1 && Number(row.grade) <= 8,
      readings: readingCount,
      meanings: meaningCount,
      components: componentCount,
      vocabCount,
      frequencyRank: freqRank
    },
    formulaBreakdown: {
      structuralCost: normStructuralCost,
      cognitiveLoad: normCognitiveLoad,
      lexicalUtility: normLexicalUtility
    }
  };
}

module.exports = { calculateKanjiDifficulty };