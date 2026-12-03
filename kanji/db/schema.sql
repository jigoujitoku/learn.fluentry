-- db/schema.sql

DROP TABLE IF EXISTS textbook_kanji;
DROP TABLE IF EXISTS vocabulary;
DROP TABLE IF EXISTS meanings;
DROP TABLE IF EXISTS readings;
DROP TABLE IF EXISTS components;
DROP TABLE IF EXISTS kanji;

CREATE TABLE kanji (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    literal TEXT UNIQUE NOT NULL,
    codepoint TEXT,
    strokes INTEGER,
    grade INTEGER,
    jlpt INTEGER,
    freq_with_proper_nouns INTEGER,
    overall_freq_estimate REAL
);

CREATE TABLE components (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kanji_id INTEGER NOT NULL,
    literal TEXT NOT NULL,
    position TEXT,
    radical_type TEXT,
    original TEXT,
    FOREIGN KEY (kanji_id) REFERENCES kanji(id) ON DELETE CASCADE
);

CREATE TABLE readings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kanji_id INTEGER NOT NULL,
    reading_type TEXT NOT NULL, -- 'on', 'kun', 'nanori', 'beyondJoyo'
    reading TEXT NOT NULL,
    FOREIGN KEY (kanji_id) REFERENCES kanji(id) ON DELETE CASCADE
);

CREATE TABLE meanings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kanji_id INTEGER NOT NULL,
    meaning_type TEXT, -- 'on', 'kun', 'all'
    meaning TEXT NOT NULL,
    FOREIGN KEY (kanji_id) REFERENCES kanji(id) ON DELETE CASCADE
);

CREATE TABLE vocabulary (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    word TEXT NOT NULL,
    reading TEXT,
    meaning TEXT,
    usage_type TEXT,
    frequency_rank INTEGER,
    source_kanji TEXT NOT NULL,
    FOREIGN KEY (source_kanji) REFERENCES kanji(literal) ON DELETE CASCADE
);

CREATE TABLE textbook_kanji (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    textbook_name TEXT NOT NULL,
    chapter TEXT,
    lesson_number INTEGER,
    kanji_literal TEXT NOT NULL,
    kanji_id INTEGER,
    FOREIGN KEY (kanji_id) REFERENCES kanji(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_components_kanji_id ON components(kanji_id);
CREATE INDEX IF NOT EXISTS idx_components_literal ON components(literal);
CREATE INDEX IF NOT EXISTS idx_kanji_literal ON kanji(literal);
CREATE INDEX IF NOT EXISTS idx_kanji_jlpt ON kanji(jlpt);
CREATE INDEX IF NOT EXISTS idx_textbook_kanji_name_chap ON textbook_kanji(textbook_name, chapter);
