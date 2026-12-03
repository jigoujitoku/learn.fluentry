// api/engine/costCalculator.js

/**
 * Computes multi-factor learning cost and simplicity metrics for a kanji entry.
 * 
 * @param {Object} kanjiData - Kanji metadata record
 * @param {Object} weights - User/Pedagogical preference weights
 * @returns {Object} Calculated metrics and normalized simplicity score
 */
function computeKanjiCost(kanjiData, weights = {}) {
    const w = {
      readings: weights.readings || 2.0,
      meanings: weights.meanings || 1.0,
      components: weights.components || 1.5,
      strokes: weights.strokes || 0.5,
      vocab: weights.vocab || 1.2
    };
  
    const strokes = Number(kanjiData.strokes) || 1;
    const readingCount = Number(kanjiData.reading_count) || 1;
    const meaningCount = Number(kanjiData.meaning_count) || 1;
    const componentCount = Number(kanjiData.component_count) || 0;
    const freq = Number(kanjiData.freqwithpropernouns) || 1;
    const vocabCount = Number(kanjiData.vocab_count) || 0;
  
    // 1. Cognitive Load (Readings + Meanings + Component Overhead)
    const cognitiveLoad = (readingCount * w.readings) + 
                          (meaningCount * w.meanings) + 
                          (componentCount * w.components);
  
    // 2. Structural Complexity
    const structuralCost = (strokes * w.strokes) + (componentCount * 0.8);
  
    // 3. Lexical Utility & Frequency Bonus (Zipf-logarithmic scaling)
    const frequencyUtility = Math.log(freq + 1);
    const vocabUtility = Math.log(vocabCount + 1) * w.vocab;
    const lexicalUtility = Math.max(frequencyUtility + vocabUtility, 1);
  
    // 4. Raw Simplicity / Cost Tradeoff Score
    const rawSimplicity = lexicalUtility / (cognitiveLoad + structuralCost);
  
    return {
      kanji: kanjiData.literal,
      rawSimplicity: Number(rawSimplicity.toFixed(6)),
      cognitiveLoad: Number(cognitiveLoad.toFixed(2)),
      structuralCost: Number(structuralCost.toFixed(2)),
      lexicalUtility: Number(lexicalUtility.toFixed(2)),
      metrics: {
        strokes,
        readings: readingCount,
        meanings: meaningCount,
        components: componentCount,
        frequencyRank: freq,
        vocabCount
      }
    };
  }
  
  module.exports = { computeKanjiCost };