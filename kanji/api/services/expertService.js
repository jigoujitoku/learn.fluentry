// api/services/expertService.js
const db = require('./db');

function isKanjiLiteral(char) {
  if (!char || typeof char !== 'string' || char.trim().length !== 1) return false;
  const code = char.charCodeAt(0);
  return code >= 0x4E00 && code <= 0x9FAF;
}

async function generateAdaptiveSequence(options = {}) {
  const knownSet = new Set();

  if (options.knownLevel) {
    const val = String(options.knownLevel);
    let targetLevels = [];

    if (val === 'n5') targetLevels = [5];
    else if (val === 'n4') targetLevels = [5, 4];
    else if (val === 'n3') targetLevels = [5, 4, 3];
    else if (val.startsWith('exact_')) {
      targetLevels = [parseInt(val.replace('exact_', ''), 10)];
    }

    if (targetLevels.length > 0) {
      const placeholders = targetLevels.map(() => '?').join(',');
      const knownRows = db.query(
        `SELECT literal FROM kanji WHERE jlpt IN (${placeholders})`,
        targetLevels
      ).rows;
      knownRows.forEach(r => knownSet.add(r.literal));
    }
  }

  if (options.excludeTextbook) {
    let query = `SELECT kanji_literal FROM textbook_kanji WHERE textbook_name = ?`;
    let params = [options.excludeTextbook];

    if (options.excludeChapter) {
      const chapters = Array.isArray(options.excludeChapter)
        ? options.excludeChapter.filter(Boolean)
        : [options.excludeChapter].filter(Boolean);

      if (chapters.length > 0) {
        const placeholders = chapters.map(() => '?').join(',');
        query += ` AND chapter IN (${placeholders})`;
        params.push(...chapters);
      }
    }

    const tbRows = db.query(query, params).rows;
    tbRows.forEach(r => knownSet.add(r.kanji_literal));
  }

  if (options.knownKanji && typeof options.knownKanji === 'string') {
    for (const char of options.knownKanji) {
      if (isKanjiLiteral(char)) {
        knownSet.add(char);
      }
    }
  }

  let whereClauses = ["k.literal GLOB '*[\u4e00-\u9faf]*'"];
  let queryParams = [];

  if (options.jlpt) {
    const val = String(options.jlpt);
    if (val.startsWith('exact_')) {
      const exactLevel = parseInt(val.replace('exact_', ''), 10);
      whereClauses.push('k.jlpt IS NOT NULL AND k.jlpt = ?');
      queryParams.push(exactLevel);
    } else if (val.startsWith('cum_')) {
      const minLevel = parseInt(val.replace('cum_', ''), 10);
      whereClauses.push('k.jlpt IS NOT NULL AND k.jlpt >= ?');
      queryParams.push(minLevel);
    } else {
      const targetJlpt = parseInt(val, 10);
      if (!isNaN(targetJlpt)) {
        whereClauses.push('k.jlpt IS NOT NULL AND k.jlpt >= ?');
        queryParams.push(targetJlpt);
      }
    }
  }

  let joinSQL = '';
  if (options.textbook) {
    joinSQL = 'INNER JOIN textbook_kanji tk ON k.id = tk.kanji_id';
    whereClauses.push('tk.textbook_name = ?');
    queryParams.push(options.textbook);
  }

  const sql = `
    SELECT 
      k.literal AS kanji, 
      COALESCE(k.strokes, 1) AS strokes,
      k.grade,
      k.jlpt,
      CASE 
        WHEN k.freq_with_proper_nouns IS NULL OR k.freq_with_proper_nouns <= 0 THEN 999999 
        ELSE k.freq_with_proper_nouns 
      END AS freq_rank,
      GROUP_CONCAT(DISTINCT c.literal) AS components_str
    FROM kanji k
    ${joinSQL}
    LEFT JOIN components c ON k.id = c.kanji_id
    WHERE ${whereClauses.join(' AND ')}
    GROUP BY k.id, k.literal;
  `;

  const { rows: kanjiRows } = db.query(sql, queryParams);

  const wStruct = parseFloat(options.wStruct) || 1.0;
  const wCog = parseFloat(options.wCog) || 1.0;
  const wUtil = parseFloat(options.wUtil) || 1.0;

  const graph = new Map();
  const effectiveRankMap = new Map();
  const validLearnableSet = new Set();

  kanjiRows.forEach(({ kanji, strokes, grade, jlpt, freq_rank, components_str }) => {
    if (!isKanjiLiteral(kanji) || knownSet.has(kanji)) return;

    const rank = Number(freq_rank) > 0 && Number(freq_rank) < 999999 ? Number(freq_rank) : 999999;
    const isStandardKanji = (grade !== null && grade > 0) || (jlpt !== null && jlpt > 0) || (rank <= 2500);
    if (!isStandardKanji) return;

    validLearnableSet.add(kanji);
    if (!graph.has(kanji)) graph.set(kanji, new Set());

    const components = components_str ? components_str.split(',').map(s => s.trim()).filter(isKanjiLiteral) : [];
    const compCount = components.length;

    const structCost = ((strokes * 0.4) + (compCount * 0.8)) * wStruct;
    const cogLoad = (compCount * 0.5 + 1.0) * wCog;
    const effectiveRank = rank + (structCost * 5) + (cogLoad * 3) - (wUtil * 20);

    effectiveRankMap.set(kanji, effectiveRank);

    components.forEach((c) => {
      if (c === kanji || knownSet.has(c)) return;
      if (!graph.has(c)) graph.set(c, new Set());
      graph.get(kanji).add(c);
    });
  });

  const visited = new Set();
  const addedToOrder = new Set();
  const order = [];

  function visit(node) {

    if (!node || !isKanjiLiteral(node) || visited.has(node) || knownSet.has(node)) return;
    visited.add(node);

    const prereqs = graph.get(node);
    if (prereqs) {
      const sortedPrereqs = [...prereqs].sort((a, b) => {
        const ra = effectiveRankMap.get(a) ?? 999999;
        const rb = effectiveRankMap.get(b) ?? 999999;
        return ra - rb;
      });
      sortedPrereqs.forEach(visit);
    }

    if (!addedToOrder.has(node)) {
      addedToOrder.add(node);
      order.push(node);
    }
  }

  const nodes = [...graph.keys()].sort((a, b) => {
    const ra = effectiveRankMap.get(a) ?? 999999;
    const rb = effectiveRankMap.get(b) ?? 999999;
    return ra - rb;
  });

  nodes.forEach(visit);

  return order.filter(k => isKanjiLiteral(k) && !knownSet.has(k) && validLearnableSet.has(k));
}

async function generatePacedLessons(options = {}) {
  const sequence = await generateAdaptiveSequence(options);
  const lessonSize = parseInt(options.lessonSize, 10) || 12;

  const wStruct = parseFloat(options.wStruct) || 1.0;
  const wCog = parseFloat(options.wCog) || 1.0;
  const wUtil = parseFloat(options.wUtil) || 1.0;

  const metricsQuery = `
    SELECT 
      k.literal,
      COALESCE(k.strokes, 1) AS strokes,
      COALESCE(k.freq_with_proper_nouns, 999999) AS freq_rank,
      COALESCE(r.total_readings, 0) AS total_readings,
      COALESCE(m.total_meanings, 0) AS total_meanings,
      COALESCE(c.total_components, 0) AS total_components,
      COALESCE(v.vocab_count, 0) AS vocab_count
    FROM kanji k
    LEFT JOIN (
      SELECT kanji_id, COUNT(DISTINCT id) AS total_readings
      FROM readings WHERE reading_type IN ('on', 'kun') GROUP BY kanji_id
    ) r ON r.kanji_id = k.id
    LEFT JOIN (
      SELECT kanji_id, COUNT(DISTINCT meaning) AS total_meanings
      FROM meanings GROUP BY kanji_id
    ) m ON m.kanji_id = k.id
    LEFT JOIN (
      SELECT kanji_id, COUNT(DISTINCT literal) AS total_components
      FROM components WHERE literal != '' GROUP BY kanji_id
    ) c ON c.kanji_id = k.id
    LEFT JOIN (
      SELECT source_kanji, COUNT(*) AS vocab_count
      FROM vocabulary GROUP BY source_kanji
    ) v ON v.source_kanji = k.literal
    WHERE k.literal GLOB '*[\u4e00-\u9faf]*';
  `;

  const { rows: metricsRows } = db.query(metricsQuery);
  const metricsMap = new Map();

  metricsRows.forEach(r => {
    const strokes = Number(r.strokes) || 1;
    const readings = Number(r.total_readings) || 1;
    const meanings = Number(r.total_meanings) || 1;
    const components = Number(r.total_components) || 0;
    const vocabCount = Number(r.vocab_count) || 0;
    const freqRank = Number(r.freq_rank) || 999999;

    const rawStructCost = ((strokes * 0.5) + (components * 0.8)) * wStruct;
    const rawCogLoad = ((readings * 2.0) + (meanings * 1.0) + (components * 1.5)) * wCog;
    const frequencyUtility = Math.log(3000 / Math.max(1, Math.min(freqRank, 3000)));
    const vocabUtility = Math.log(vocabCount + 1) * 1.2;
    const rawLexUtility = Math.max(frequencyUtility + vocabUtility, 1) * wUtil;

    const normStructCost = Math.min(100, Math.max(1, Math.round((rawStructCost / 22.0) * 100)));
    const normCogLoad = Math.min(100, Math.max(1, Math.round((rawCogLoad / 35.0) * 100)));
    const normLexUtility = Math.min(100, Math.max(1, Math.round((rawLexUtility / 15.0) * 100)));

    metricsMap.set(r.literal, {
      structuralCost: normStructCost,
      cognitiveLoad: normCogLoad,
      lexicalUtility: normLexUtility
    });
  });

  const lessons = [];
  for (let i = 0; i < sequence.length; i += lessonSize) {
    const batch = sequence.slice(i, i + lessonSize);

    let totalCognitiveLoad = 0;
    let totalStructuralCost = 0;
    let totalLexicalUtility = 0;

    for (const kanji of batch) {
      const m = metricsMap.get(kanji) || { structuralCost: 10, cognitiveLoad: 10, lexicalUtility: 10 };
      totalCognitiveLoad += m.cognitiveLoad;
      totalStructuralCost += m.structuralCost;
      totalLexicalUtility += m.lexicalUtility;
    }

    const lessonNum = Math.floor(i / lessonSize) + 1;
    lessons.push({
      lessonNumber: lessonNum,
      title: `Lesson ${lessonNum}`,
      kanjiCount: batch.length,
      metrics: {
        totalCognitiveLoad: Number(totalCognitiveLoad.toFixed(0)),
        avgCognitiveLoad: Number((totalCognitiveLoad / batch.length).toFixed(1)),
        totalStructuralCost: Number(totalStructuralCost.toFixed(0)),
        avgStructuralCost: Number((totalStructuralCost / batch.length).toFixed(1)),
        totalLexicalUtility: Number(totalLexicalUtility.toFixed(0)),
        avgLexicalUtility: Number((totalLexicalUtility / batch.length).toFixed(1))
      },
      items: batch
    });
  }

  return {
    totalKanji: sequence.length,
    lessonCount: lessons.length,
    lessons
  };
}

function getAvailableTextbooks() {
  const { rows } = db.query(`SELECT DISTINCT textbook_name, chapter FROM textbook_kanji WHERE chapter IS NOT NULL AND chapter != '' ORDER BY textbook_name ASC`);
  const textbookMap = new Map();

  rows.forEach(r => {
    if (!textbookMap.has(r.textbook_name)) textbookMap.set(r.textbook_name, []);
    const list = textbookMap.get(r.textbook_name);
    if (!list.includes(r.chapter)) list.push(r.chapter);
  });

  const result = {};
  textbookMap.forEach((chapters, name) => { result[name] = { chapters }; });
  return result;
}

module.exports = {
  generateAdaptiveSequence,
  generatePacedLessons,
  getAvailableTextbooks
};