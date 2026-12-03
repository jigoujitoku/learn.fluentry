class BoardManager {
  constructor() {
    this.gridElement = document.getElementById('board-grid');
    this.japaneseWordEl = document.getElementById('japanska-rijec');
    this.readingWordEl = document.getElementById('citanje');
    this.englishMeaningEl = document.getElementById('engleska-rijec');
    this.prevWordsEl = document.getElementById('prev-words-container');
    this.foundCountBadge = document.getElementById('found-count-badge');
    this.statusEl = document.getElementById('input-status');
    this.btnExportAnki = document.getElementById('btn-export-anki');

    this.scoreEl = document.getElementById('score-display');
    this.comboBadgeEl = document.getElementById('combo-badge');

    this.selectedTiles = [];
    this.currentTiles = [];
    this.currentLanguage = 0;

    this.score = 0;
    this.streak = 0;
    this.bestCombo = 1.0;

    if (this.btnExportAnki) {
      this.btnExportAnki.addEventListener('click', () => this.exportToAnki());
    }
  }

  renderBoard(tiles) {
    this.currentTiles = tiles;
    this.selectedTiles = [];
    this.gridElement.innerHTML = '';

    tiles.forEach((letter, index) => {
      const tileBtn = document.createElement('button');
      tileBtn.className = 'tile-btn';
      tileBtn.textContent = letter;
      tileBtn.dataset.index = index;
      tileBtn.dataset.letter = letter;

      tileBtn.addEventListener('click', () => this.toggleTile(tileBtn));
      this.gridElement.appendChild(tileBtn);
    });

    this.updateCurrentWordDisplay();
  }

  toggleTile(tileBtn) {
    const idx = this.selectedTiles.indexOf(tileBtn);
    if (idx === -1) {
      this.selectedTiles.push(tileBtn);
      tileBtn.classList.add('selected');
    } else {
      this.selectedTiles.splice(idx, 1);
      tileBtn.classList.remove('selected');
    }
    this.updateCurrentWordDisplay();
  }

  getCurrentWord() {
    return this.selectedTiles.map(btn => btn.dataset.letter).join('');
  }

  clearSelection() {
    this.selectedTiles.forEach(btn => btn.classList.remove('selected'));
    this.selectedTiles = [];
    this.updateCurrentWordDisplay();
  }

  updateCurrentWordDisplay() {
    const word = this.getCurrentWord();
    if (this.japaneseWordEl) {
      this.japaneseWordEl.textContent = word;
    }
  }

  showStatus(message, isSuccess = true) {
    if (!this.statusEl) return;
    this.statusEl.textContent = message;
    this.statusEl.className = `status-badge ${isSuccess ? 'success' : 'error'}`;
  }

  calculateWordPoints(word) {
    const basePoints = word.length * 100;

    let lengthMultiplier = 1;
    if (word.length === 3) lengthMultiplier = 1.5;
    else if (word.length >= 4) lengthMultiplier = 2;

    let streakMultiplier = 1;
    if (this.streak >= 5) streakMultiplier = 2;
    else if (this.streak >= 3) streakMultiplier = 1.5;
    else if (this.streak >= 2) streakMultiplier = 1.2;

    let timerMultiplier = 1;
    if (window.gameTimer && window.gameTimer.isRunning && !window.gameTimer.isPaused) {
      const timeRatio = window.gameTimer.remainingTime / window.gameTimer.duration;
      timerMultiplier = 1 + (timeRatio * 0.5);
    }

    const currentMultiplier = lengthMultiplier * streakMultiplier * timerMultiplier;
    if (currentMultiplier > this.bestCombo) {
      this.bestCombo = parseFloat(currentMultiplier.toFixed(1));
    }

    return Math.round(basePoints * currentMultiplier);
  }

  updateScoreDisplay() {
    if (this.scoreEl) this.scoreEl.textContent = this.score;

    if (this.comboBadgeEl) {
      if (this.streak >= 2) {
        let multText = "1.2x";
        if (this.streak >= 5) multText = "2x";
        else if (this.streak >= 3) multText = "1.5x";

        this.comboBadgeEl.textContent = `Combo ${multText}`;
        this.comboBadgeEl.classList.remove('hidden');
      } else {
        this.comboBadgeEl.classList.add('hidden');
      }
    }
  }

  async submitWord() {
    const word = this.getCurrentWord();
    if (!word) {
      this.showStatus(window.currentUiLang === 'hr' ? "Nema odabrane riječi." : "No word selected.", false);
      return;
    }

    if (window.gameTimer && (!window.gameTimer.isRunning || window.gameTimer.isPaused)) {
      this.showStatus(window.currentUiLang === 'hr' ? "Pokrenite tajmer za igru." : "Start timer to play.", false);
      return;
    }

    this.showStatus(window.currentUiLang === 'hr' ? "Provjera..." : "Checking...", true);

    let isLocalMatch = window.dictionaryManager.checkWord(word);
    let jishoData = await window.jishoGetter.fetchJishoData(word);

    const parsedMeaning = jishoData ? window.jishoGetter.parseMeaning(jishoData) : null;
    const reading = jishoData ? window.jishoGetter.parseReading(jishoData, word) : "";
    const jpWord = (jishoData ? window.jishoGetter.parseJapanese(jishoData, word) : "") || word;

    const isValidWord = parsedMeaning !== null || isLocalMatch;

    if (isValidWord && parsedMeaning) {
      this.streak++;
      const points = this.calculateWordPoints(word);
      this.score += points;
      this.updateScoreDisplay();

      this.showStatus(
        window.currentUiLang === 'hr' 
          ? `Pronađena riječ (+${points} bodova)` 
          : `Word found (+${points} pts)`, 
        true
      );

      if (this.japaneseWordEl) this.japaneseWordEl.textContent = jpWord;
      if (this.readingWordEl) this.readingWordEl.textContent = reading ? `【 ${reading} 】` : '';
      if (this.englishMeaningEl) this.englishMeaningEl.textContent = parsedMeaning;

      window.dictionaryManager.addGuessedWordFirst({
        input: word,
        word: jpWord,
        reading: reading,
        meaning: parsedMeaning
      });

      this.updateGuessedWordsDisplay();
    } else {
      this.streak = 0;
      this.updateScoreDisplay();

      const notFoundText = (window.I18N && window.I18N[window.currentUiLang]) 
        ? window.I18N[window.currentUiLang].dictNotFound 
        : "Meaning not found in Jisho dictionary.";

      if (this.japaneseWordEl) this.japaneseWordEl.textContent = word;
      if (this.readingWordEl) this.readingWordEl.textContent = '';
      if (this.englishMeaningEl) this.englishMeaningEl.textContent = notFoundText;

      this.showStatus(
        window.currentUiLang === 'hr' 
          ? `"${word}" nije u rječniku ili nema značenja.` 
          : `"${word}" not found in dictionary.`, 
        false
      );
    }

    this.clearSelection();
  }

  updateGuessedWordsDisplay() {
    const words = window.dictionaryManager.guessedWords;

    if (this.foundCountBadge) {
      this.foundCountBadge.textContent = words.length;
    }

    if (this.prevWordsEl) {
      if (words.length === 0) {
        const emptyMsg = (window.I18N && window.I18N[window.currentUiLang]) 
          ? window.I18N[window.currentUiLang].emptyWords 
          : "No words found yet. Combine tiles on the board and submit.";
        this.prevWordsEl.innerHTML = `<div class="empty-words-msg" data-i18n="emptyWords">${emptyMsg}</div>`;
      } else {
        this.prevWordsEl.innerHTML = words
          .map((item, index) => {
            const jishoUrl = `https://jisho.org/search/${encodeURIComponent(item.word)}`;
            return `
              <div class="vocab-card" onclick="window.boardManager.focusWordDetails(${index})">
                <div class="vocab-header">
                  <span class="vocab-kanji">${item.word}</span>
                  ${item.reading ? `<span class="vocab-reading">【 ${item.reading} 】</span>` : ''}
                  <a href="${jishoUrl}" target="_blank" rel="noopener noreferrer" class="jisho-link-icon" onclick="event.stopPropagation();" title="View on Jisho.org">🔗</a>
                </div>
                <div class="vocab-meaning">${item.meaning}</div>
              </div>
            `;
          })
          .join('');
      }
    }
  }

  findMissedWords() {
    const dict = window.dictionaryManager.checkDictionary || [];
    const foundSet = new Set(window.dictionaryManager.guessedWords.map(w => w.input.toLowerCase()));
    const validMissed = [];

    const tiles = this.currentTiles.map(t => t.toLowerCase());

    for (const entry of dict) {
      const lowerWord = entry.trim().toLowerCase();
      if (lowerWord.length < 2 || foundSet.has(lowerWord)) continue;

      let tempTiles = [...tiles];
      let canForm = true;

      for (const char of Array.from(lowerWord)) {
        const idx = tempTiles.indexOf(char);
        if (idx !== -1) {
          tempTiles.splice(idx, 1);
        } else {
          canForm = false;
          break;
        }
      }

      if (canForm) {
        validMissed.push(entry.trim());
      }
    }

    return validMissed.sort((a, b) => b.length - a.length).slice(0, 10);
  }

  async showGameOverSummary() {
    const modal = document.getElementById('gameover-modal');
    if (!modal) return;

    const storageKey = `kk_highscore_mode_${this.currentLanguage}`;
    const previousHigh = parseInt(localStorage.getItem(storageKey) || '0', 10);
    const newHigh = Math.max(previousHigh, this.score);
    localStorage.setItem(storageKey, newHigh.toString());

    const scoreEl = document.getElementById('summary-score');
    const countEl = document.getElementById('summary-count');
    const comboEl = document.getElementById('summary-combo');
    const highscoreEl = document.getElementById('summary-highscore');
    const missedContainer = document.getElementById('summary-missed-words');

    if (scoreEl) scoreEl.textContent = this.score;
    if (countEl) countEl.textContent = window.dictionaryManager.guessedWords.length;
    if (comboEl) comboEl.textContent = `${this.bestCombo}x`;
    if (highscoreEl) highscoreEl.textContent = newHigh;

    if (missedContainer) {
      missedContainer.innerHTML = `<span class="loading-msg">Analyzing board...</span>`;
    }

    modal.classList.remove('hidden');

    const candidateWords = this.findMissedWords();
    const verifiedMissedRows = [];

    for (const word of candidateWords) {
      if (verifiedMissedRows.length >= 5) break;

      const jishoData = await window.jishoGetter.fetchJishoData(word);
      const meaning = jishoData ? window.jishoGetter.parseMeaning(jishoData) : null;

      if (meaning) {
        const reading = window.jishoGetter.parseReading(jishoData, word);
        const jpWord = window.jishoGetter.parseJapanese(jishoData, word) || word;
        const jishoUrl = `https://jisho.org/search/${encodeURIComponent(jpWord)}`;

        verifiedMissedRows.push(`
          <div class="missed-word-row">
            <div class="missed-word-header">
              <span class="missed-kanji">${jpWord}</span>
              ${reading ? `<span class="missed-reading">【 ${reading} 】</span>` : ''}
              <a href="${jishoUrl}" target="_blank" rel="noopener noreferrer" class="jisho-link-icon" title="View on Jisho.org">🔗</a>
            </div>
            <div class="missed-word-meaning">${meaning}</div>
          </div>
        `);
      }
    }

    if (missedContainer) {
      if (verifiedMissedRows.length === 0) {
        missedContainer.innerHTML = `<span class="empty-msg">No additional dictionary matches found on this board.</span>`;
      } else {
        missedContainer.innerHTML = verifiedMissedRows.join('');
      }
    }
  }

  focusWordDetails(index) {
    const item = window.dictionaryManager.guessedWords[index];
    if (!item) return;

    if (this.japaneseWordEl) this.japaneseWordEl.textContent = item.word;
    if (this.readingWordEl) this.readingWordEl.textContent = item.reading ? `【 ${item.reading} 】` : '';
    if (this.englishMeaningEl) this.englishMeaningEl.textContent = item.meaning;
  }

  exportToAnki() {
    const words = window.dictionaryManager.guessedWords;
    if (words.length === 0) {
      alert(window.currentUiLang === 'hr' ? "Nema pronađenih riječi za izvoz." : "No found words to export.");
      return;
    }

    const csvContent = words.map(w => `"${w.word}","${w.reading}","${w.meaning.replace(/"/g, '""')}"`).join('\n');

    navigator.clipboard.writeText(csvContent).then(() => {
      alert(window.currentUiLang === 'hr' 
        ? `Kopirano ${words.length} riječi u međuspremnik (za Anki import).` 
        : `Copied ${words.length} words to clipboard (for Anki import).`);
    }).catch(err => {
      console.error('Export error:', err);
    });
  }

  resetUI() {
    this.clearSelection();
    this.score = 0;
    this.streak = 0;
    this.bestCombo = 1.0;
    this.updateScoreDisplay();

    if (this.japaneseWordEl) this.japaneseWordEl.textContent = '';
    if (this.readingWordEl) this.readingWordEl.textContent = '';
    if (this.englishMeaningEl) {
      const defaultText = (window.I18N && window.I18N[window.currentUiLang]) 
        ? window.I18N[window.currentUiLang].dictDefault 
        : "Press Space or tap the timer to start, select tiles to form words, and press Enter to submit.";
      this.englishMeaningEl.textContent = defaultText;
    }
    if (this.statusEl) {
      this.statusEl.textContent = '';
      this.statusEl.className = 'status-badge';
    }
    this.updateGuessedWordsDisplay();
  }
}

window.boardManager = new BoardManager();