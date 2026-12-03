class JishoGetter {
  constructor() {
    this.meaningList = [];
    this.wordList = [];
    this.wordMap = new Map();
  }

  async fetchJishoData(word) {
    if (!word) return null;
    const cleanWord = word.trim().toLowerCase();

    const primaryUrl = `/kurutta-kotoba/api/jisho?keyword=${encodeURIComponent(cleanWord)}`;
    const targetApi = `https://jisho.org/api/v1/search/words?keyword=${encodeURIComponent(cleanWord)}`;
    const proxyUrl = `https://api.allorigins.win/get?url=${encodeURIComponent(targetApi)}`;

    try {
      const response = await fetch(primaryUrl);
      const contentType = response.headers.get("content-type") || "";

      if (response.ok && contentType.includes("application/json")) {
        return await response.json();
      }

      const proxyRes = await fetch(proxyUrl);
      if (proxyRes.ok) {
        const proxyData = await proxyRes.json();
        if (proxyData && proxyData.contents) {
          return JSON.parse(proxyData.contents);
        }
      }
      return null;
    } catch (error) {
      try {
        const proxyRes = await fetch(proxyUrl);
        if (proxyRes.ok) {
          const proxyData = await proxyRes.json();
          if (proxyData && proxyData.contents) {
            return JSON.parse(proxyData.contents);
          }
        }
      } catch (fallbackErr) {
        console.error("Jisho fetch error:", fallbackErr);
      }
      return null;
    }
  }

  parseMeaning(data) {
    if (!data || !data.data || data.data.length === 0) return null;

    const meanings = [];
    for (const entry of data.data) {
      if (!entry.senses) continue;
      for (const sense of entry.senses) {
        if (sense.english_definitions && sense.english_definitions.length > 0) {
          const defStr = sense.english_definitions.join(", ");
          if (!meanings.includes(defStr)) {
            meanings.push(defStr);
          }
        }
      }
      if (meanings.length > 0) break;
    }

    return meanings.length > 0 ? meanings.slice(0, 3).join(" | ") : null;
  }

  parseReading(data, inputWord = "") {
    if (!data || !data.data || data.data.length === 0) return "";

    // Prefer entry matching submitted input length/word
    let matchedJp = null;
    if (inputWord) {
      for (const entry of data.data) {
        if (!entry.japanese) continue;
        const match = entry.japanese.find(jp => jp.word === inputWord || jp.reading === inputWord);
        if (match) {
          matchedJp = match;
          break;
        }
      }
    }

    const japanese = matchedJp || data.data[0]?.japanese?.[0];
    const word = japanese?.word || "";
    const reading = japanese?.reading || "";

    if (!word || word === reading) return "";
    return reading;
  }

  parseJapanese(data, inputWord = "") {
    if (!data || !data.data || data.data.length === 0) return inputWord;

    // Prefer entry matching submitted input length/word
    if (inputWord) {
      for (const entry of data.data) {
        if (!entry.japanese) continue;
        const match = entry.japanese.find(jp => jp.word === inputWord || jp.reading === inputWord);
        if (match) {
          return match.word || match.reading || inputWord;
        }
      }
    }

    const japanese = data.data[0]?.japanese?.[0];
    return japanese?.word || japanese?.reading || inputWord;
  }

  resetState() {
    this.meaningList = [];
    this.wordList = [];
    this.wordMap.clear();
  }
}

window.jishoGetter = new JishoGetter();