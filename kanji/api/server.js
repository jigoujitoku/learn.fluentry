const express = require('express');
const cors = require('cors');
const path = require('path');
const serverless = require('serverless-http'); // <--- 1. Add this import
const { generateAdaptiveSequence, generatePacedLessons, getAvailableTextbooks } = require('./services/expertService');
const { calculateKanjiDifficulty } = require('./services/scoreService');

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../src')));

// Endpoint 1: Sequence Endpoint
app.get('/api/sequence', async (req, res) => {
  try {
    const { jlpt, maxStrokes, textbook, knownLevel, excludeTextbook, excludeChapter, knownKanji, wStruct, wCog, wUtil } = req.query;
    const sequence = await generateAdaptiveSequence({ 
      jlpt, maxStrokes, textbook, knownLevel, excludeTextbook, excludeChapter, knownKanji, wStruct, wCog, wUtil 
    });
    res.json({ success: true, count: sequence.length, sequence });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message || String(err) });
  }
});

// Endpoint 2: Paced Lessons Endpoint
app.get('/api/lessons', async (req, res) => {
  try {
    const { lessonSize, jlpt, maxStrokes, textbook, knownLevel, excludeTextbook, excludeChapter, knownKanji, wStruct, wCog, wUtil } = req.query;
    const result = await generatePacedLessons({ 
      lessonSize, jlpt, maxStrokes, textbook, knownLevel, excludeTextbook, excludeChapter, knownKanji, wStruct, wCog, wUtil 
    });
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message || String(err) });
  }
});

// Endpoint 3: Dynamic Textbook List
app.get('/api/textbooks', (req, res) => {
  try {
    const textbooks = getAvailableTextbooks();
    res.json({ success: true, textbooks });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Endpoint 4: Kanji Inspector
app.get('/api/difficulty/:kanji', async (req, res) => {
  try {
    const data = await calculateKanjiDifficulty(req.params.kanji);
    if (!data) return res.status(404).json({ success: false, message: 'Kanji not found' });
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Keep local listening if executed directly, but export serverless handler for Netlify
if (process.env.NODE_ENV !== 'production') {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`Fluentry Expert Engine running locally at http://localhost:${PORT}`);
  });
}

module.exports.handler = serverless(app); // <--- 2. Add this export