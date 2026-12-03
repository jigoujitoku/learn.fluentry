// api/services/graphService.js
const db = require('./db');

function isKanji(char) {
  if (!char || typeof char !== 'string' || char.trim().length !== 1) return false;
  const code = char.charCodeAt(0);
  return code >= 0x4E00 && code <= 0x9FAF;
}

async function getLearningSequence() {
  const { rows: kanjiRows } = db.query(`
    SELECT 
      k.literal AS kanji, 
      COALESCE(k.freq_with_proper_nouns, 999999) AS freq_rank,
      GROUP_CONCAT(DISTINCT c.literal) AS components_str
    FROM kanji k
    LEFT JOIN components c ON k.id = c.kanji_id
    WHERE k.literal GLOB '*[\u4e00-\u9faf]*'
    GROUP BY k.id, k.literal;
  `);

  const graph = new Map();
  const costRank = new Map();

  kanjiRows.forEach(({ kanji, freq_rank, components_str }) => {
    if (!isKanji(kanji)) return;
    if (!graph.has(kanji)) graph.set(kanji, new Set());

    const rank = Number(freq_rank) > 0 ? Number(freq_rank) : Infinity;
    costRank.set(kanji, rank);

    if (components_str) {
      const components = components_str.split(',').map(s => s.trim()).filter(isKanji);
      components.forEach((c) => {
        if (c === kanji) return;
        if (!graph.has(c)) graph.set(c, new Set());
        graph.get(kanji).add(c);
      });
    }
  });

  const visited = new Set();
  const order = [];

  function visit(node) {
    if (!node || !isKanji(node) || visited.has(node)) return;
    visited.add(node);

    const prereqs = graph.get(node);
    if (prereqs) {
      const sortedPrereqs = [...prereqs].sort((a, b) => {
        const ra = costRank.get(a) ?? Infinity;
        const rb = costRank.get(b) ?? Infinity;
        return ra - rb;
      });
      sortedPrereqs.forEach(visit);
    }

    if (!order.includes(node)) {
      order.push(node);
    }
  }

  const nodes = [...graph.keys()].sort((a, b) => {
    const ra = costRank.get(a) ?? Infinity;
    const rb = costRank.get(b) ?? Infinity;
    return ra - rb;
  });

  nodes.forEach(visit);

  return order.filter(isKanji);
}

module.exports = { getLearningSequence };