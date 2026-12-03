class DictionaryManager {
  constructor() {
    this.checkDictionary = [];
    this.guessedWords = [];
    this.wordMap = new Map();
    this.pw = "";
    this.counter = 0;
  }

  async loadFile(path) {
    try {
      let response = await fetch(path);

      if (!response.ok) {
        const altPath = path.endsWith('.txt') 
          ? path.slice(0, -4) 
          : path + '.txt';
        response = await fetch(altPath);
      }

      if (!response.ok) {
        throw new Error(`Failed to load asset from ${path}`);
      }

      const text = await response.text();
      return text
        .split(/\r?\n/)
        .map(line => line.trim())
        .filter(line => line.length > 0);
    } catch (error) {
      console.error(`Dictionary import error [${path}]:`, error);
      return [];
    }
  }

  async setCheckDictionary(path) {
    this.checkDictionary = await this.loadFile(path);
  }

  createPRNG(seed) {
    return function() {
      let t = (seed += 0x6D2B79F5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  getDailySeed(modeCode = 0) {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;
    
    const combinedStr = `daily_${dateStr}_mode_${modeCode}`;
    let hash = 0;
    for (let i = 0; i < combinedStr.length; i++) {
      hash = Math.imul(31, hash) + combinedStr.charCodeAt(i) | 0;
    }
    return Math.abs(hash);
  }

  generateBoardTiles(diceLines, boardSize = 4, isDaily = false, modeCode = 0) {
    const totalTiles = boardSize * boardSize;
    const tiles = [];
    const usedLineIndices = new Set();
    const usedCharacters = new Set();
    
    // Strictly use seeded PRNG only when isDaily is true; use Math.random otherwise
    const rng = isDaily ? this.createPRNG(this.getDailySeed(modeCode)) : Math.random;

    for (let i = 0; i < totalTiles; i++) {
      let randIndex;
      let selectedChar = null;
      let lineAttempts = 0;

      while (lineAttempts < 200 && selectedChar === null) {
        lineAttempts++;
        randIndex = Math.floor(rng() * diceLines.length);

        if (usedLineIndices.has(randIndex) && usedLineIndices.size < diceLines.length) {
          continue;
        }

        const line = diceLines[randIndex];
        const chars = Array.from(line);

        // Find a character on this dice line that hasn't been placed on the board yet
        const charOffset = Math.floor(rng() * chars.length);
        for (let c = 0; c < chars.length; c++) {
          const candidate = chars[(charOffset + c) % chars.length];
          if (!usedCharacters.has(candidate)) {
            selectedChar = candidate;
            usedLineIndices.add(randIndex);
            usedCharacters.add(candidate);
            break;
          }
        }
      }

      // Fallback if unique character constraints cannot be satisfied after attempts
      if (selectedChar === null) {
        randIndex = Math.floor(rng() * diceLines.length);
        const line = diceLines[randIndex];
        const chars = Array.from(line);
        selectedChar = chars[Math.floor(rng() * chars.length)] || chars[0];
      }

      tiles.push(selectedChar);
    }

    return tiles;
  }

  checkWord(word) {
    if (!word) return false;
    const lowerWord = word.toLowerCase();
    for (const entry of this.checkDictionary) {
      if (entry.toLowerCase() === lowerWord) {
        return true;
      }
    }
    return false;
  }

  addGuessedWord(wordEntry) {
    const exists = this.guessedWords.some(
      item => item.input.toLowerCase() === wordEntry.input.toLowerCase() || item.word === wordEntry.word
    );
    if (!exists) {
      this.guessedWords.push(wordEntry);
    }
  }

  addGuessedWordFirst(wordEntry) {
    const exists = this.guessedWords.some(
      item => item.input.toLowerCase() === wordEntry.input.toLowerCase() || item.word === wordEntry.word
    );
    if (!exists) {
      this.guessedWords.unshift(wordEntry);
    }
  }

  resetState() {
    this.guessedWords = [];
    this.wordMap.clear();
    this.pw = "";
    this.counter = 0;
  }
}

window.dictionaryManager = new DictionaryManager();