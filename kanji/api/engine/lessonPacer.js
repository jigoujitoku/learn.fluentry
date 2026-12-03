// api/engine/lessonPacer.js

/**
 * Groups a topologically sorted kanji sequence into balanced learning lessons.
 * 
 * @param {Array} sequence - Output from sortKanjiByDependency
 * @param {Object} options - Pacing parameters (lessonSize, targetCognitiveLoad)
 * @returns {Array} List of lesson objects containing kanji items and lesson-level metrics
 */
function createBalancedLessons(sequence, options = {}) {
    const lessonSize = options.lessonSize || 12;
    const lessons = [];
  
    let currentLessonItems = [];
    let currentCognitiveLoad = 0;
    let currentStructuralCost = 0;
    let lessonNumber = 1;
  
    sequence.forEach((item) => {
      const cost = item.costDetails || {};
      const cogLoad = cost.cognitiveLoad || 1.0;
      const structCost = cost.structuralCost || 1.0;
  
      currentLessonItems.push({
        kanji: item.kanji,
        costDetails: item.costDetails
      });
  
      currentCognitiveLoad += cogLoad;
      currentStructuralCost += structCost;
  
      if (currentLessonItems.length >= lessonSize) {
        lessons.push({
          lessonNumber,
          title: `Lesson ${lessonNumber}`,
          kanjiCount: currentLessonItems.length,
          metrics: {
            totalCognitiveLoad: Number(currentCognitiveLoad.toFixed(2)),
            averageCognitiveLoad: Number((currentCognitiveLoad / currentLessonItems.length).toFixed(2)),
            totalStructuralCost: Number(currentStructuralCost.toFixed(2)),
            averageStrokes: Number((currentStructuralCost / currentLessonItems.length).toFixed(2))
          },
          items: currentLessonItems
        });
  
        lessonNumber++;
        currentLessonItems = [];
        currentCognitiveLoad = 0;
        currentStructuralCost = 0;
      }
    });
  
    // Push any remaining kanji into the final lesson
    if (currentLessonItems.length > 0) {
      lessons.push({
        lessonNumber,
        title: `Lesson ${lessonNumber}`,
        kanjiCount: currentLessonItems.length,
        metrics: {
          totalCognitiveLoad: Number(currentCognitiveLoad.toFixed(2)),
          averageCognitiveLoad: Number((currentCognitiveLoad / currentLessonItems.length).toFixed(2)),
          totalStructuralCost: Number(currentStructuralCost.toFixed(2)),
          averageStrokes: Number((currentStructuralCost / currentLessonItems.length).toFixed(2))
        },
        items: currentLessonItems
      });
    }
  
    return lessons;
  }
  
  module.exports = { createBalancedLessons };