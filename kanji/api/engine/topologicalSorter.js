// api/engine/topologicalSorter.js
const { computeKanjiCost } = require('./costCalculator');

/**
 * Topologically sorts kanji by component dependencies while breaking ties
 * using multi-factor learning simplicity and user preference weights.
 */
function sortKanjiByDependency(kanjiList, userPreferences = {}) {
  const inDegree = new Map();     // kanji -> number of unlearned prerequisites
  const dependents = new Map();   // component -> Set of kanji that depend on it
  const costMap = new Map();      // literal -> calculated simplicity score

  // 1. Initialize Graph Data Structures
  kanjiList.forEach((item) => {
    const literal = item.literal;
    
    const costDetails = computeKanjiCost(item, userPreferences);
    costMap.set(literal, costDetails);

    if (!inDegree.has(literal)) inDegree.set(literal, 0);
    if (!dependents.has(literal)) dependents.set(literal, new Set());
  });

  // 2. Build Dependency Edges (Strict Component Prerequisites)
  kanjiList.forEach((item) => {
    const kanji = item.literal;
    const components = item.components || [];

    components.forEach((comp) => {
      if (!comp || comp === kanji) return; // Skip self-dependencies

      if (!inDegree.has(comp)) inDegree.set(comp, 0);
      if (!dependents.has(comp)) dependents.set(comp, new Set());

      // 'comp' MUST be learned before 'kanji'
      dependents.get(comp).add(kanji);
      inDegree.set(kanji, (inDegree.get(kanji) || 0) + 1);
    });
  });

  // 3. Ready Queue: Primitives & Characters with ZERO remaining prerequisites
  const readyQueue = [];
  for (const [literal, count] of inDegree.entries()) {
    if (count === 0) {
      readyQueue.push(literal);
    }
  }

  const sortedOrder = [];

  // 4. Process Ready Queue with Simplicity Tie-Breaking
  while (readyQueue.length > 0) {
    // Tie-breaker: sort available zero-dependency kanji by simplicity score
    readyQueue.sort((a, b) => {
      const scoreA = costMap.get(a)?.rawSimplicity || 0;
      const scoreB = costMap.get(b)?.rawSimplicity || 0;
      return scoreB - scoreA; // Higher simplicity comes first
    });

    const current = readyQueue.shift();
    sortedOrder.push({
      kanji: current,
      costDetails: costMap.get(current) || null
    });

    // Unlock dependent kanji whose components have now been learned
    const nextDependents = dependents.get(current);
    if (nextDependents) {
      nextDependents.forEach((dep) => {
        const updatedDegree = inDegree.get(dep) - 1;
        inDegree.set(dep, updatedDegree);
        if (updatedDegree === 0) {
          readyQueue.push(dep);
        }
      });
    }
  }

  return sortedOrder;
}

module.exports = { sortKanjiByDependency };