// src/app.js

const API_BASE_URL = ''; // Set to 'https://fluentry-kanji-api.onrender.com' to bypass Netlify proxy timeouts

let currentLessonsData = [];
let textbookMetadataMap = {};

async function fetchApi(endpointPath) {
  const url = `${API_BASE_URL}${endpointPath}`;
  const res = await fetch(url);
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status} from ${endpointPath}${text ? `: ${text.slice(0, 120)}` : ''}`);
  }
  return res.json();
}

document.addEventListener('DOMContentLoaded', () => {
  loadTextbooks();
  loadLessons();

  document.getElementById('btn-apply')?.addEventListener('click', () => {
    loadLessons();
  });

  // Attach slider live value updates and auto-refresh
  ['weightStruct', 'weightCog', 'weightUtil'].forEach(id => {
    const slider = document.getElementById(id);
    const valDisplay = document.getElementById(`val-${id}`);
    if (slider && valDisplay) {
      slider.addEventListener('input', () => {
        valDisplay.textContent = parseFloat(slider.value).toFixed(1);
      });
      slider.addEventListener('change', () => {
        loadLessons();
      });
    }
  });

  document.getElementById('btn-export-anki')?.addEventListener('click', exportToAnki);
  document.getElementById('btn-copy-list')?.addEventListener('click', copySequenceToClipboard);
});

async function loadTextbooks() {
  try {
    const data = await fetchApi('/api/textbooks');
    if (data.success && data.textbooks) {
      textbookMetadataMap = data.textbooks;
      const select = document.getElementById('textbookSelect');
      const excludeSelect = document.getElementById('excludeTextbookSelect');
      const excludeChapterSelect = document.getElementById('excludeChapterSelect');
      const chapterContainer = document.getElementById('chapterFieldContainer');

      const textbookNames = Object.keys(data.textbooks);

      if (select) {
        select.innerHTML = '<option value="">Full Dataset (No Textbook)</option>';
        textbookNames.forEach(tb => {
          const opt = document.createElement('option');
          opt.value = tb;
          opt.textContent = tb;
          select.appendChild(opt);
        });
      }

      if (excludeSelect) {
        excludeSelect.innerHTML = '<option value="">None</option>';
        textbookNames.forEach(tb => {
          const opt = document.createElement('option');
          opt.value = tb;
          opt.textContent = tb;
          excludeSelect.appendChild(opt);
        });

        // Dynamic listener: whenever an exclusion textbook is chosen, populate chapter options
        excludeSelect.addEventListener('change', () => {
          const selectedTb = excludeSelect.value;
          if (!selectedTb || !textbookMetadataMap[selectedTb]) {
            if (chapterContainer) chapterContainer.style.display = 'none';
            if (excludeChapterSelect) excludeChapterSelect.innerHTML = '';
            return;
          }

          const meta = textbookMetadataMap[selectedTb];
          if (chapterContainer) chapterContainer.style.display = 'flex';
          if (excludeChapterSelect) {
            excludeChapterSelect.innerHTML = '';
            if (meta.chapters && meta.chapters.length > 0) {
              meta.chapters.forEach(ch => {
                const opt = document.createElement('option');
                opt.value = ch;
                opt.textContent = `${ch}`;
                excludeChapterSelect.appendChild(opt);
              });
            }
          }
        });
      }
    }
  } catch (err) {
    console.error('Failed to load textbooks:', err);
  }
}

async function loadLessons() {
  const container = document.getElementById('lessons-list');
  if (!container) return;

  container.innerHTML = '<div class="empty-msg">Calculating topological sequence & lesson pacing...</div>';

  const lessonSize = document.getElementById('lessonSize')?.value || 12;
  const jlpt = document.getElementById('jlptSelect')?.value || '';
  const textbook = document.getElementById('textbookSelect')?.value || '';

  // Retrieve prior knowledge filters
  const knownLevel = document.getElementById('knownSelect')?.value || '';
  const excludeTextbook = document.getElementById('excludeTextbookSelect')?.value || '';
  const customKnown = document.getElementById('customKnownInput')?.value || '';

  // Retrieve dynamic weights
  const wStruct = document.getElementById('weightStruct')?.value || '1.0';
  const wCog = document.getElementById('weightCog')?.value || '1.0';
  const wUtil = document.getElementById('weightUtil')?.value || '1.0';

  const params = new URLSearchParams();
  if (lessonSize) params.append('lessonSize', lessonSize);
  if (jlpt) params.append('jlpt', jlpt);
  if (textbook) params.append('textbook', textbook);
  if (knownLevel) params.append('knownLevel', knownLevel);
  if (excludeTextbook) params.append('excludeTextbook', excludeTextbook);

  // Gather all selected chapters from the multi-select dropdown
  const excludeChapterSelect = document.getElementById('excludeChapterSelect');
  if (excludeChapterSelect) {
    const selectedChapters = Array.from(excludeChapterSelect.selectedOptions)
      .map(opt => opt.value)
      .filter(Boolean);
    selectedChapters.forEach(ch => {
      params.append('excludeChapter', ch);
    });
  }

  if (customKnown.trim()) params.append('knownKanji', customKnown.trim());

  params.append('wStruct', wStruct);
  params.append('wCog', wCog);
  params.append('wUtil', wUtil);

  try {
    const data = await fetchApi(`/api/lessons?${params.toString()}`);

    if (!data.success) throw new Error(data.error);

    currentLessonsData = data.lessons || [];
    const countDisplay = document.getElementById('stat-lessons');
    if (countDisplay) countDisplay.textContent = data.lessonCount;

    renderLessons(data.lessons, container);
  } catch (err) {
    container.innerHTML = `<div style="color: red; padding: 1rem;">Error: ${err.message}</div>`;
  }
}

function renderLessons(lessons, container) {
  container.innerHTML = '';

  if (lessons.length === 0) {
    container.innerHTML = '<div class="empty-msg">No kanji match the selected filters.</div>';
    return;
  }

  lessons.forEach(lesson => {
    const block = document.createElement('div');
    block.className = 'lesson-box';

    const header = document.createElement('div');
    header.className = 'lesson-header';
    header.style.cssText = 'display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.5rem; margin-bottom: 0.5rem;';

    const title = document.createElement('div');
    title.className = 'lesson-title';
    title.textContent = `${lesson.title} (${lesson.kanjiCount} Kanji)`;

    const metricsBadge = document.createElement('div');
    metricsBadge.style.cssText = 'font-size: 0.75rem; color: #475569; background: #e2e8f0; padding: 0.25rem 0.6rem; border-radius: 6px; font-weight: 600; display: flex; gap: 0.75rem;';

    if (lesson.metrics) {
      metricsBadge.innerHTML = `
        <span title="Average Cognitive Load index (1-100) per kanji in this lesson">🧠 Avg Cog: <strong>${lesson.metrics.avgCognitiveLoad}/100</strong></span>
        <span title="Average Structural Cost index (1-100) per kanji in this lesson">📐 Avg Struct: <strong>${lesson.metrics.avgStructuralCost}/100</strong></span>
        <span title="Average Lexical Utility index (1-100) per kanji in this lesson">⚡ Avg Util: <strong>${lesson.metrics.avgLexicalUtility}/100</strong></span>
      `;
    }

    header.appendChild(title);
    header.appendChild(metricsBadge);

    const grid = document.createElement('div');
    grid.className = 'kanji-grid';

    lesson.items.forEach(kanji => {
      const badge = document.createElement('div');
      badge.className = 'badge';
      badge.textContent = kanji;

      badge.addEventListener('click', () => {
        document.querySelectorAll('.badge').forEach(b => b.classList.remove('active'));
        badge.classList.add('active');
        inspectKanji(kanji);
      });

      grid.appendChild(badge);
    });

    block.appendChild(header);
    block.appendChild(grid);
    container.appendChild(block);
  });
}

async function inspectKanji(kanji) {
  const display = document.getElementById('selected-display');
  if (display) display.textContent = kanji;

  const body = document.getElementById('inspector-body');
  if (!body) return;

  body.innerHTML = '<div class="empty-msg">Loading character details...</div>';

  try {
    const data = await fetchApi(`/api/difficulty/${encodeURIComponent(kanji)}`);

    if (!data.success || !data.data) {
      body.innerHTML = `<div class="empty-msg">No metadata found for ${kanji}.</div>`;
      renderComponentGraph(kanji, []);
      return;
    }

    const { difficultyScore, componentList, rawMetrics, formulaBreakdown, details } = data.data;
    const validComponents = (componentList || []).filter(c => typeof c === 'string' && isNaN(Number(c)) && c.trim().length > 0);

    let compsHTML = 'None (Foundational Primitive)';
    if (validComponents.length > 0) {
      compsHTML = validComponents.map(comp =>
        `<span class="badge interactive-comp" title="Click to inspect ${comp}">${comp}</span>`
      ).join('');
    }

    // Categorize readings
    const groupedReadings = { on: [], kun: [], beyondJoyo: [], nanori: [] };

    (details?.readingsList || []).forEach(r => {
      if (groupedReadings[r.reading_type]) {
        groupedReadings[r.reading_type].push(r.reading);
      }
    });

    const readingBadge = (reading, bg, fg) =>
      `<span style="background:${bg}; color:${fg}; padding:2px 8px; border-radius:4px; font-weight:600; margin-right:4px; margin-bottom:4px; display:inline-block; font-size:0.85rem;">${reading}</span>`;

    let readingsFormatted = '';

    if (groupedReadings.on.length > 0) {
      readingsFormatted += `<div style="margin-bottom:0.4rem;"><strong style="color:#4f46e5; font-size:0.75rem; text-transform:uppercase; display:block; margin-bottom:2px;">On Readings:</strong>` +
        groupedReadings.on.map(r => readingBadge(r, '#e0e7ff', '#3730a3')).join('') + `</div>`;
    }

    if (groupedReadings.kun.length > 0) {
      readingsFormatted += `<div style="margin-bottom:0.4rem;"><strong style="color:#059669; font-size:0.75rem; text-transform:uppercase; display:block; margin-bottom:2px;">Kun Readings:</strong>` +
        groupedReadings.kun.map(r => readingBadge(r, '#d1fae5', '#065f46')).join('') + `</div>`;
    }

    if (groupedReadings.beyondJoyo.length > 0) {
      readingsFormatted += `<div style="margin-bottom:0.4rem;"><strong style="color:#d97706; font-size:0.75rem; text-transform:uppercase; display:block; margin-bottom:2px;">Beyond Jōyō:</strong>` +
        groupedReadings.beyondJoyo.map(r => readingBadge(r, '#fef3c7', '#92400e')).join('') + `</div>`;
    }

    if (groupedReadings.nanori.length > 0) {
      readingsFormatted += `<div><strong style="color:#6b7280; font-size:0.75rem; text-transform:uppercase; display:block; margin-bottom:2px;">Nanori (Name Readings):</strong>` +
        groupedReadings.nanori.map(r => readingBadge(r, '#f3f4f6', '#374151')).join('') + `</div>`;
    }

    if (!readingsFormatted) readingsFormatted = '<div style="color:#94a3b8;">No readings found</div>';

    const meaningsFormatted = (details?.meaningsList || []).join(', ') || 'None listed';

    const vocabFormatted = (details?.vocabList || []).length > 0
      ? details.vocabList.map(v => `<div style="padding:2px 0;"><strong>${v.word}</strong> [${v.reading || ''}] — ${v.meaning || ''}</div>`).join('')
      : 'No compound words found';

    // Status Tags & Labels
    const joyoTag = rawMetrics.isJoyo
      ? `<span style="background:#dcfce7; color:#166534; padding:2px 8px; border-radius:4px; font-weight:bold; font-size:0.8rem;">Official Jōyō (常用)</span>`
      : `<span style="background:#fee2e2; color:#991b1b; padding:2px 8px; border-radius:4px; font-weight:bold; font-size:0.8rem;">Non-Jōyō (表外)</span>`;

    const jlptLabel = rawMetrics.jlpt ? `N${rawMetrics.jlpt}` : 'N/A';

    let gradeLabel = 'N/A';
    if (rawMetrics.grade >= 1 && rawMetrics.grade <= 6) {
      gradeLabel = `Elementary Grade ${rawMetrics.grade}`;
    } else if (rawMetrics.grade === 8) {
      gradeLabel = `Secondary School (Grade 8)`;
    }

    body.innerHTML = `
      <div class="metric-row">
        <strong>Difficulty Rating:</strong>
        <span style="color:#4f46e5; font-weight:bold;">${difficultyScore} / 100</span>
      </div>

      <div class="metric-row">
        <span>Jōyō Status:</span>
        <span>${joyoTag}</span>
      </div>

      <div class="metric-row">
        <span>JLPT Level:</span>
        <span><strong>${jlptLabel}</strong></span>
      </div>

      <div class="metric-row">
        <span>School Grade Level:</span>
        <span><strong>${gradeLabel}</strong></span>
      </div>

      <div class="metric-row">
        <span>Strokes:</span>
        <span>${rawMetrics.strokes}</span>
      </div>

      <div class="metric-row interactive-row" id="row-readings" style="cursor:pointer;" title="Click to view all readings">
        <span>Readings (On/Kun): 🔍</span>
        <span><strong>${rawMetrics.readings}</strong></span>
      </div>
      <div id="details-readings" style="display:none; padding:0.5rem; background:#fafafa; border-radius:6px; font-size:0.8rem; margin-bottom:0.5rem; border:1px solid #e2e8f0;">
        ${readingsFormatted}
      </div>

      <div class="metric-row interactive-row" id="row-meanings" style="cursor:pointer;" title="Click to view meanings">
        <span>Meanings: 🔍</span>
        <span><strong>${rawMetrics.meanings}</strong></span>
      </div>
      <div id="details-meanings" style="display:none; padding:0.5rem; background:#fafafa; border-radius:6px; font-size:0.8rem; margin-bottom:0.5rem; border:1px solid #e2e8f0;">
        ${meaningsFormatted}
      </div>

      <div class="metric-row interactive-row" id="row-vocab" style="cursor:pointer;" title="Click to view compound vocabulary">
        <span>Vocab Yield: 🔍</span>
        <span><strong>${rawMetrics.vocabCount} words</strong></span>
      </div>
      <div id="details-vocab" style="display:none; padding:0.5rem; background:#fafafa; border-radius:6px; font-size:0.8rem; margin-bottom:0.5rem; border:1px solid #e2e8f0; max-height:150px; overflow-y:auto;">
        ${vocabFormatted}
      </div>

      <div class="metric-row">
        <span class="tooltip-container">
          Frequency Rank:
          <span class="tooltip-text">Calculated by normalizing frequency of appearance across 3 major Japanese corpora: Aozora literary works, Wikipedia entries, and news publications.</span>
        </span>
        <span><strong>#${rawMetrics.frequencyRank.toLocaleString()}</strong></span>
      </div>

      <h4 style="font-size:0.85rem; margin-top:1rem; margin-bottom:0.35rem; color:#64748b;">Prerequisite Sub-components (Click to inspect):</h4>
      <div id="comps-container">${compsHTML}</div>

      <h4 style="font-size:0.85rem; margin-top:1rem; margin-bottom:0.35rem; color:#64748b;">Formula Breakdown (Hover for info):</h4>
      <div class="metric-row">
        <span class="tooltip-container">
          Structural Cost:
          <span class="tooltip-text">Calculated from stroke count (0.6x) and sub-primitives (1.2x). Measures visual/writing effort.</span>
        </span>
        <span>${formulaBreakdown.structuralCost}</span>
      </div>
      <div class="metric-row">
        <span class="tooltip-container">
          Cognitive Load:
          <span class="tooltip-text">Calculated from On/Kun readings (2.0x), meanings (1.0x), and sub-components (0.5x). Measures memory burden.</span>
        </span>
        <span>${formulaBreakdown.cognitiveLoad}</span>
      </div>
      <div class="metric-row">
        <span class="tooltip-container">
          Lexical Utility:
          <span class="tooltip-text">Logarithmic score derived from frequency rank and compound word yield. Higher scores reflect greater daily usefulness.</span>
        </span>
        <span>${formulaBreakdown.lexicalUtility}</span>
      </div>
    `;

    setupToggle('row-readings', 'details-readings');
    setupToggle('row-meanings', 'details-meanings');
    setupToggle('row-vocab', 'details-vocab');

    document.querySelectorAll('.interactive-comp').forEach(elem => {
      elem.addEventListener('click', () => {
        const char = elem.textContent.trim();
        inspectKanji(char);
      });
    });

    renderComponentGraph(kanji, validComponents);
  } catch (err) {
    body.innerHTML = `<div style="color:red;">Error: ${err.message}</div>`;
    renderComponentGraph(kanji, []);
  }
}

function setupToggle(rowId, detailsId) {
  const row = document.getElementById(rowId);
  const details = document.getElementById(detailsId);
  if (row && details) {
    row.addEventListener('click', () => {
      details.style.display = details.style.display === 'none' ? 'block' : 'none';
    });
  }
}

function renderComponentGraph(targetKanji, componentList) {
  const container = document.getElementById('component-graph-container');
  if (!container) return;

  if (typeof vis === 'undefined') {
    container.innerHTML = '<div class="empty-msg" style="padding:1rem;">Vis.js library loading...</div>';
    return;
  }

  const validComponents = (componentList || []).filter(c => typeof c === 'string' && isNaN(Number(c)) && c.trim().length > 0);

  if (validComponents.length === 0) {
    container.innerHTML = '<div class="empty-msg" style="padding:1rem;">Foundational Primitive (No Sub-components)</div>';
    return;
  }

  container.innerHTML = '';

  const nodes = [
    { id: targetKanji, label: targetKanji, color: '#4f46e5', font: { color: '#ffffff', size: 22 } }
  ];
  const edges = [];

  validComponents.forEach((comp) => {
    nodes.push({ id: comp, label: comp, color: '#e2e8f0', font: { color: '#0f172a', size: 16 } });
    edges.push({ from: comp, to: targetKanji, arrows: 'to', color: { color: '#94a3b8' } });
  });

  const data = {
    nodes: new vis.DataSet(nodes),
    edges: new vis.DataSet(edges)
  };

  const options = {
    nodes: { shape: 'box', margin: 10, borderRadius: 6 },
    edges: { smooth: { type: 'cubicBezier' } },
    physics: { enabled: true, solver: 'forceAtlas2Based' },
    interaction: { zoomView: true, dragNodes: true }
  };

  const network = new vis.Network(container, data, options);

  network.on('click', (params) => {
    if (params.nodes.length > 0) {
      const selectedNodeId = params.nodes[0];
      inspectKanji(selectedNodeId);
    }
  });
}

function getSelectedLessonSubset() {
  if (!currentLessonsData || currentLessonsData.length === 0) return [];

  const rangeVal = document.getElementById('exportRangeSelect')?.value || 'all';
  if (rangeVal === 'all') return currentLessonsData;

  const limit = parseInt(rangeVal, 10);
  return currentLessonsData.slice(0, limit);
}

function exportToAnki() {
  const selectedLessons = getSelectedLessonSubset();
  if (selectedLessons.length === 0) {
    alert('No active lessons to export. Apply filters first.');
    return;
  }

  let totalCount = 0;
  let tsvContent = '#separator:Tab\n#html:true\n#tags:FluentryKanji\nKanji\tLesson\n';

  selectedLessons.forEach(lesson => {
    lesson.items.forEach(kanji => {
      tsvContent += `${kanji}\t${lesson.title}\n`;
      totalCount++;
    });
  });

  const blob = new Blob([tsvContent], { type: 'text/tab-separated-values;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `kanji_curriculum_${selectedLessons.length}_lessons.tsv`;
  link.click();
}

function copySequenceToClipboard() {
  const selectedLessons = getSelectedLessonSubset();
  if (selectedLessons.length === 0) {
    alert('No sequence to copy.');
    return;
  }

  let formattedText = `Fluentry Kanji Sequence (${selectedLessons.length} Lessons):\n\n`;
  let totalCount = 0;

  selectedLessons.forEach(l => {
    formattedText += `${l.title}: ${l.items.join(' ')}\n`;
    totalCount += l.items.length;
  });

  navigator.clipboard.writeText(formattedText).then(() => {
    alert(`Copied ${totalCount} kanji across ${selectedLessons.length} lessons to clipboard!`);
  }).catch(err => {
    console.error('Failed to copy: ', err);
  });
}