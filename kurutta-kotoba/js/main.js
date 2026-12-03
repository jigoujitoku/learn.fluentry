document.addEventListener('DOMContentLoaded', () => {
  const I18N = {
    en: {
      navHelp: "How to Play",
      navAbout: "About",
      navDaily: "Daily Challenge",
      selectionLabel: "Current Selection",
      btnSubmit: "Submit Word",
      btnReset: "Clear",
      timerTitle: "Time Remaining",
      timerHint: "Click tile board or press Space to Start/Pause",
      timerPaused: "PAUSED",
      timerRunning: "RUNNING",
      timerFinished: "FINISHED",
      dictTitle: "Jisho Definition",
      dictDefault: "Press Space or tap the timer to start, select tiles to form words, and press Enter to submit.",
      dictNotFound: "Meaning not found in Jisho dictionary.",
      foundTitle: "Found Vocabulary",
      btnAnki: "Copy for Anki",
      emptyWords: "No words found yet. Combine tiles on the board and submit.",
      helpTitle: "How to Play | Kurutta Kotoba",
      helpBody: "1. Press Space or tap the timer/board to start the 3-minute game clock.\n\n" +
                "2. Select letter tiles to form words and press Enter or 'Submit Word'.\n\n" +
                "3. SCORING SYSTEM:\n" +
                "   • Base: Word Length × 100 pts\n" +
                "   • Length Bonus: 3 tiles = 1.5× | 4+ tiles = 2.0×\n" +
                "   • Streak Multiplier: 2 words = 1.2× | 3 words = 1.5× | 5+ words = 2.0×\n" +
                "   • Speed Bonus: Up to 1.5× based on remaining time on the clock!\n\n" +
                "4. Click 'Copy for Anki' to export discovered words directly to clipboard.\n\n" +
                "5. Click 'Daily Challenge' for a deterministic daily board seed shared by all players today.",
      aboutTitle: "About Kurutta Kotoba | Fluentry Learn Hub",
      aboutBody: "Kurutta Kotoba (狂った言葉 - 'Crazy Words') is an interactive Japanese vocabulary puzzle game originally created in 2016 by Memazija.\n\n" +
                 "Re-engineered as part of the Fluentry Learn Hub (learn.fluentry.co.uk), this web app helps learners build Japanese kanji intuition, expand active vocabulary, and study effectively through instant Jisho dictionary definitions and Anki flashcard exports.\n\n" +
                 "Powered by the Jisho.org API. Dedicated to language learners worldwide."
    },
    hr: {
      navHelp: "Uputa za igru",
      navAbout: "O aplikaciji",
      navDaily: "Dnevni Izazov",
      selectionLabel: "Trenutni odabir",
      btnSubmit: "Predaj riječ",
      btnReset: "Poništi",
      timerTitle: "Preostalo vrijeme",
      timerHint: "Klikni na ploču ili pritisni Razmak za pokretanje/pauzu",
      timerPaused: "PAUZIRANO",
      timerRunning: "U TIJEKU",
      timerFinished: "ISTEKLO",
      dictTitle: "Jisho Definicija",
      dictDefault: "Pritisnite Razmak ili tajmer za početak, odaberite slova na ploči i pritisnite Enter za predaju.",
      dictNotFound: "Značenje nije pronađeno u Jisho rječniku.",
      foundTitle: "Pronađeni vokabular",
      btnAnki: "Kopiraj za Anki",
      emptyWords: "Još nema pronađenih riječi. Složite riječ na ploči i predajte je.",
      helpTitle: "Uputa za igru | Kurutta Kotoba",
      helpBody: "1. Pokrenite mjerač vremena (3 min) pritiskom na razmak ili klikom na mjerač.\n\n" +
                "2. Odaberite slova ili kanjije klikom i složite što više riječi.\n\n" +
                "3. BODOVANJE:\n" +
                "   • Osnova: Duljina × 100 bodova\n" +
                "   • Bonus na duljinu: 3 slova = 1.5× | 4+ slova = 2.0×\n" +
                "   • Množitelj niza: 2 riječi = 1.2× | 3 riječi = 1.5× | 5+ riječi = 2.0×\n" +
                "   • Bonus na brzinu: Do 1.5× ovisno o preostalom vremenu!\n\n" +
                "4. Kliknite 'Kopiraj za Anki' za izvoz svih pronađenih riječi sa značenjima.\n\n" +
                "5. Kliknite 'Dnevni Izazov' za dnevnu ploču koju danas dijele svi igrači.",
      aboutTitle: "O aplikaciji Kurutta Kotoba | Fluentry Learn Hub",
      aboutBody: "Kurutta Kotoba (狂った言葉 - 'Lude riječi') je igra slaganja riječi iz kanjija i slova, originalno nastala 2016. godine (autor Memazija).\n\n" +
                 "Danas je dio Fluentry Learn Hub platforme (learn.fluentry.co.uk), moderna web aplikacija razvijena za jačanje intuicije o kanjijima, širenje vokabulara i lagan izvoz kartica u Anki.\n\n" +
                 "Aplikacija koristi Jisho.org API. Besplatno za sve učenje japanskog."
    }
  };

  window.I18N = I18N;
  window.currentUiLang = 'en';

  const LANG_CONFIG = {
    0: { dicName: 'resources/letters_kanji', checkDicName: 'resources/dictionary_jap.txt' },
    1: { dicName: 'resources/letters_eng', checkDicName: 'resources/dictionary_eng.txt' },
    2: { dicName: 'resources/letters_hira', checkDicName: 'resources/dictionary_jap.txt' }
  };

  let currentMode = 0;
  let isDailyMode = false;

  const btnSubmit = document.getElementById('btn-submit');
  const btnReset = document.getElementById('btn-reset');
  const langKanji = document.getElementById('lang-kanji');
  const langHira = document.getElementById('lang-hira');
  const langEng = document.getElementById('lang-eng');
  const btnHelpUputa = document.getElementById('btn-help-uputa');
  const btnHelpAbout = document.getElementById('btn-help-about');
  const btnDaily = document.getElementById('btn-daily');
  const btnGiveUp = document.getElementById('btn-give-up');
  const helpModal = document.getElementById('help-modal');
  const modalClose = document.getElementById('modal-close');
  const modalTitle = document.getElementById('modal-title');
  const modalBody = document.getElementById('modal-body');
  const timerPanel = document.getElementById('timer-panel');
  const timerStateBadge = document.getElementById('timer-status-badge');
  const uiLangEn = document.getElementById('ui-lang-en');
  const uiLangHr = document.getElementById('ui-lang-hr');

  const timer = new window.CountdownTimer('timer-display', {
    onPauseToggle: (isPaused) => {
      const dict = I18N[window.currentUiLang];
      if (isPaused) {
        if (timerPanel) timerPanel.classList.remove('running');
        if (timerStateBadge) timerStateBadge.textContent = dict.timerPaused;
      } else {
        if (timerPanel) timerPanel.classList.add('running');
        if (timerStateBadge) timerStateBadge.textContent = dict.timerRunning;
      }
    },
    onComplete: () => {
      const dict = I18N[window.currentUiLang];
      if (timerPanel) timerPanel.classList.remove('running');
      if (timerStateBadge) timerStateBadge.textContent = dict.timerFinished;
      
      if (window.boardManager) {
        window.boardManager.showGameOverSummary();
      }
    }
  });

  window.gameTimer = timer;

  function setUiLanguage(lang) {
    window.currentUiLang = lang;
    const dict = I18N[lang];

    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (dict[key]) {
        el.textContent = dict[key];
      }
    });

    if (uiLangEn) uiLangEn.classList.toggle('active', lang === 'en');
    if (uiLangHr) uiLangHr.classList.toggle('active', lang === 'hr');

    if (timerStateBadge) {
      if (timer.isRunning && !timer.isPaused) {
        timerStateBadge.textContent = dict.timerRunning;
      } else {
        timerStateBadge.textContent = dict.timerPaused;
      }
    }

    if (window.boardManager) {
      window.boardManager.updateGuessedWordsDisplay();
    }
  }

  if (uiLangEn) uiLangEn.addEventListener('click', () => setUiLanguage('en'));
  if (uiLangHr) uiLangHr.addEventListener('click', () => setUiLanguage('hr'));

  async function startGame(modeCode = 0, daily = false) {
    currentMode = modeCode;
    isDailyMode = daily;

    window.boardManager.currentLanguage = modeCode;
    window.dictionaryManager.resetState();
    window.jishoGetter.resetState();
    window.boardManager.resetUI();

    [langKanji, langHira, langEng].forEach((btn, idx) => {
      const targetMode = idx === 0 ? 0 : idx === 1 ? 2 : 1;
      if (btn) btn.classList.toggle('active', targetMode === modeCode);
    });

    if (btnDaily) btnDaily.classList.toggle('active', isDailyMode);

    const config = LANG_CONFIG[modeCode] || LANG_CONFIG[0];
    await window.dictionaryManager.setCheckDictionary(config.checkDicName);

    let diceLines = await window.dictionaryManager.loadFile(config.dicName);
    if (diceLines.length === 0 && !config.dicName.endsWith('.txt')) {
      diceLines = await window.dictionaryManager.loadFile(config.dicName + '.txt');
    }

    if (diceLines.length > 0) {
      const tiles = window.dictionaryManager.generateBoardTiles(diceLines, 4, isDailyMode, modeCode);
      window.boardManager.renderBoard(tiles);
    }

    timer.reset();
    if (timerStateBadge) timerStateBadge.textContent = I18N[window.currentUiLang].timerPaused;
  }

  if (btnSubmit) btnSubmit.addEventListener('click', () => window.boardManager.submitWord());
  if (btnReset) btnReset.addEventListener('click', () => window.boardManager.clearSelection());

  if (langKanji) langKanji.addEventListener('click', () => startGame(0, false));
  if (langHira) langHira.addEventListener('click', () => startGame(2, false));
  if (langEng) langEng.addEventListener('click', () => startGame(1, false));

  if (btnDaily) {
    btnDaily.addEventListener('click', () => startGame(currentMode, true));
  }

  if (btnGiveUp) {
    btnGiveUp.addEventListener('click', (e) => {
      e.stopPropagation();
      if (confirm(window.currentUiLang === 'hr' ? 'Želite li završiti igru i vidjeti sažetak?' : 'End game now and view your summary?')) {
        timer.pause();
        if (timerStateBadge) timerStateBadge.textContent = I18N[window.currentUiLang].timerFinished;
        if (window.boardManager) {
          window.boardManager.showGameOverSummary();
        }
      }
    });
  }

  if (btnHelpUputa) {
    btnHelpUputa.addEventListener('click', () => {
      const dict = I18N[window.currentUiLang];
      showModal(dict.helpTitle, dict.helpBody);
    });
  }

  if (btnHelpAbout) {
    btnHelpAbout.addEventListener('click', () => {
      const dict = I18N[window.currentUiLang];
      showModal(dict.aboutTitle, dict.aboutBody);
    });
  }

  function showModal(title, bodyText) {
    if (modalTitle) modalTitle.textContent = title;
    if (modalBody) modalBody.textContent = bodyText;
    if (helpModal) helpModal.classList.remove('hidden');
  }

  if (modalClose) {
    modalClose.addEventListener('click', () => {
      if (helpModal) helpModal.classList.add('hidden');
    });
  }

  const gameoverModal = document.getElementById('gameover-modal');
  const gameoverClose = document.getElementById('gameover-close');
  const btnPlayAgain = document.getElementById('btn-play-again');

  if (gameoverClose) {
    gameoverClose.addEventListener('click', () => {
      if (gameoverModal) gameoverModal.classList.add('hidden');
    });
  }

  if (btnPlayAgain) {
    btnPlayAgain.addEventListener('click', () => {
      if (gameoverModal) gameoverModal.classList.add('hidden');
      startGame(currentMode, isDailyMode);
    });
  }

  if (timerPanel) {
    timerPanel.addEventListener('click', () => timer.togglePause());
  }

  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && e.target === document.body) {
      e.preventDefault();
      timer.togglePause();
    }

    if (e.code === 'Enter') {
      e.preventDefault();
      window.boardManager.submitWord();
    }

    if (e.code === 'Escape' || (e.altKey && e.code === 'KeyR')) {
      e.preventDefault();
      window.boardManager.clearSelection();
    }

    if (e.code === 'F5') {
      e.preventDefault();
      startGame(currentMode, false);
    }
  });

  setUiLanguage('en');
  startGame(0, false);
});
