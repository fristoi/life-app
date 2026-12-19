const STORAGE_PREFIX = 'per_exam_base_';
const STORAGE_LAST_BASE = 'per_exam_last_base';
const STORAGE_INDEX_KEY = 'per_exam_bases_index';
const MAIN_BASES = ['ПТБ', 'ППБ', 'ПТЭ', 'ПЭП', 'ГО ЧС'];

let currentBase = '';
let allBases = [];
let allQuestions = [];
let currentFilter = 'all';

document.addEventListener('DOMContentLoaded', function () {
    setupEventListeners();
    loadBases();
});

function setupEventListeners() {
    document.querySelectorAll('.top-btn').forEach((btn) => {
        btn.addEventListener('click', function () {
            switchBase(this.dataset.base);
        });
    });

    const baseSelect = document.getElementById('baseSelect');
    if (baseSelect) {
        baseSelect.addEventListener('change', (e) => {
            if (e.target.value) {
                switchBase(e.target.value);
            }
        });
    }

    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
        searchInput.addEventListener('input', renderQuestions);
    }

    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
            window.location.href = 'https://google.com';
        }
    });

    let lastTap = 0;
    document.addEventListener('touchend', function (e) {
        const now = Date.now();
        const tapLength = now - lastTap;
        if (tapLength < 300 && tapLength > 0) {
            window.location.href = 'https://google.com';
            e.preventDefault();
        }
        lastTap = now;
    });
}

function getCachedBasesFromStorage() {
    try {
        const rawIndex = localStorage.getItem(STORAGE_INDEX_KEY);
        const indexed = rawIndex ? JSON.parse(rawIndex) : [];
        const found = new Set(Array.isArray(indexed) ? indexed : []);

        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key && key.startsWith(STORAGE_PREFIX)) {
                found.add(key.slice(STORAGE_PREFIX.length));
            }
        }

        return Array.from(found).filter((name) => {
            return Boolean(localStorage.getItem(STORAGE_PREFIX + name));
        });
    } catch (e) {
        return [];
    }
}

async function loadBases() {
    let loadedNames = [];

    try {
        const indexResponse = await fetch('bases/index.json', { cache: 'no-store' });
        if (!indexResponse.ok) throw new Error('HTTP ' + indexResponse.status);
        const indexData = await indexResponse.json();
        const candidateNames = Array.isArray(indexData.bases) ? indexData.bases : [];

        for (const baseName of candidateNames) {
            try {
                const res = await fetch(`bases/${encodeURIComponent(baseName)}.json`, { cache: 'no-store' });
                if (!res.ok) throw new Error('HTTP ' + res.status);
                const questions = await res.json();
                if (Array.isArray(questions)) {
                    const normalized = questions.map((q) => ({
                        ...q,
                        source: q && q.source ? String(q.source).trim() : baseName
                    }));
                    localStorage.setItem(STORAGE_PREFIX + baseName, JSON.stringify(normalized));
                    loadedNames.push(baseName);
                }
            } catch (err) {
                if (localStorage.getItem(STORAGE_PREFIX + baseName)) {
                    loadedNames.push(baseName);
                }
            }
        }

        if (loadedNames.length > 0) {
            localStorage.setItem(STORAGE_INDEX_KEY, JSON.stringify(loadedNames));
        }
    } catch (err) {
        loadedNames = getCachedBasesFromStorage();
    }

    const combined = new Set([...MAIN_BASES, ...loadedNames]);
    allBases = Array.from(combined).sort((a, b) => a.localeCompare(b, 'ru'));

    const savedBase = localStorage.getItem(STORAGE_LAST_BASE);
    if (savedBase && allBases.includes(savedBase)) {
        currentBase = savedBase;
    } else {
        const defaultMain = MAIN_BASES.find((b) => allBases.includes(b));
        currentBase = defaultMain || allBases[0] || '';
    }

    renderExtraBasesSelect();
    updateTopButtons();

    if (currentBase) {
        loadBaseQuestions(currentBase);
    } else {
        allQuestions = [];
        renderSourceFilter();
        renderQuestions();
    }
}

function renderExtraBasesSelect() {
    const select = document.getElementById('baseSelect');
    const wrapper = document.getElementById('extraBasesContainer');
    if (!select) return;

    const extraBases = allBases
        .filter((b) => !MAIN_BASES.includes(b))
        .sort((a, b) => a.localeCompare(b, 'ru'));

    if (extraBases.length === 0) {
        if (wrapper) wrapper.classList.add('hidden');
        select.value = '';
        return;
    }

    if (wrapper) wrapper.classList.remove('hidden');
    select.innerHTML = '<option value="">📁 Дополнительные базы</option>';

    extraBases.forEach((base) => {
        const opt = document.createElement('option');
        opt.value = base;
        opt.textContent = base;
        if (base === currentBase) opt.selected = true;
        select.appendChild(opt);
    });
}

function updateTopButtons() {
    document.querySelectorAll('.top-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.base === currentBase);
    });
}

function loadBaseQuestions(baseName) {
    try {
        const raw = localStorage.getItem(STORAGE_PREFIX + baseName);
        const parsed = raw ? JSON.parse(raw) : [];
        allQuestions = Array.isArray(parsed) ? parsed : [];
    } catch (e) {
        allQuestions = [];
    }
    currentFilter = 'all';
    renderSourceFilter();
    renderQuestions();
}

function switchBase(baseName) {
    if (!baseName) return;

    currentBase = baseName;
    localStorage.setItem(STORAGE_LAST_BASE, currentBase);

    const select = document.getElementById('baseSelect');
    if (select) {
        select.value = MAIN_BASES.includes(baseName) ? '' : baseName;
    }

    updateTopButtons();
    loadBaseQuestions(currentBase);
    window.scrollTo({ top: 0, behavior: 'instant' });
}

function getAllSources() {
    const sources = new Set();
    allQuestions.forEach((q) => {
        if (q && q.source && String(q.source).trim()) {
            sources.add(String(q.source).trim());
        }
    });

    return Array.from(sources).sort((a, b) => {
        const numA = parseInt(a, 10);
        const numB = parseInt(b, 10);
        if (!Number.isNaN(numA) && !Number.isNaN(numB) && numA !== numB) {
            return numA - numB;
        }
        return a.localeCompare(b, 'ru');
    });
}

function renderSourceFilter() {
    const sources = getAllSources();
    const filterBar = document.getElementById('filterBar');
    const sectionDropdown = document.getElementById('sectionDropdown');
    const sectionSelect = document.getElementById('sectionSelect');

    if (!filterBar || !sectionDropdown || !sectionSelect) return;

    if (sources.length === 0) {
        filterBar.style.display = 'none';
        sectionDropdown.classList.add('hidden');
        return;
    }

    if (sources.length <= 6) {
        filterBar.style.display = 'flex';
        sectionDropdown.classList.add('hidden');

        let html = `<button type="button" class="filter-btn ${currentFilter === 'all' ? 'active' : ''}" data-source="all">📋 Все</button>`;
        sources.forEach((source) => {
            const label = source.length > 25 ? source.slice(0, 22) + '...' : source;
            html += `<button type="button" class="filter-btn ${currentFilter === source ? 'active' : ''}" data-source="${escapeAttr(source)}" title="${escapeAttr(source)}">📁 ${escapeHtml(label)}</button>`;
        });

        filterBar.innerHTML = html;
        filterBar.querySelectorAll('.filter-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                currentFilter = btn.dataset.source;
                renderSourceFilter();
                renderQuestions();
            });
        });
    } else {
        filterBar.style.display = 'none';
        sectionDropdown.classList.remove('hidden');

        let options = `<option value="all" ${currentFilter === 'all' ? 'selected' : ''}>📋 Все разделы</option>`;
        sources.forEach((source) => {
            options += `<option value="${escapeAttr(source)}" ${currentFilter === source ? 'selected' : ''}>📁 ${escapeHtml(source)}</option>`;
        });
        sectionSelect.innerHTML = options;

        sectionSelect.onchange = function () {
            currentFilter = this.value || 'all';
            renderQuestions();
        };
    }
}

function escapeHtml(text) {
    if (text === null || text === undefined) return '';
    const div = document.createElement('div');
    div.textContent = String(text);
    return div.innerHTML;
}

function escapeAttr(text) {
    return escapeHtml(text).replace(/"/g, '&quot;');
}

function highlightText(text, words) {
    const safeText = escapeHtml(text);
    if (!safeText || !words || words.length === 0) return safeText;

    const sortedWords = [...words].sort((a, b) => b.length - a.length);
    let result = safeText;

    for (const word of sortedWords) {
        if (!word) continue;
        const escapedWord = escapeHtml(word).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(`(${escapedWord})`, 'gi');
        result = result.replace(regex, '<span class="highlight">$1</span>');
    }

    return result;
}

function formatAnswer(question, searchWords) {
    if (!question) return '';
    let html = '';

    if (Array.isArray(question.all_answers) && question.all_answers.length > 0) {
        question.all_answers.forEach((a) => {
            const isCorrect = Boolean(a && a.correct);
            const cls = isCorrect ? 'answer-correct' : 'answer-wrong';
            const mark = isCorrect ? '✅' : '❌';
            html += `<div class="${cls}">${mark} ${highlightText(a.text || '', searchWords)}</div>`;
        });
    } else if (question.answer) {
        const rawAnswer = String(question.answer);
        if (rawAnswer.includes('++')) {
            rawAnswer.split('\n').forEach((line) => {
                const trimmed = line.trim();
                if (trimmed.startsWith('++')) {
                    const clean = trimmed.replace(/^\+\+\s*/, '');
                    html += `<div class="answer-correct">✅ ${highlightText(clean, searchWords)}</div>`;
                }
            });
        } else {
            html += `<div class="answer-correct">✅ ${highlightText(rawAnswer, searchWords)}</div>`;
        }
    }

    return html;
}

function getDeclension(count) {
    if (count % 10 === 1 && count % 100 !== 11) return 'вопрос';
    if (count % 10 >= 2 && count % 10 <= 4 && (count % 100 < 10 || count % 100 >= 20)) return 'вопроса';
    return 'вопросов';
}

function toggleSource(element) {
    const fullText = element.getAttribute('data-full') || '';
    const indexNum = element.getAttribute('data-index') || '1';

    if (element.classList.contains('short-source')) {
        element.textContent = `[${fullText}]`;
        element.classList.remove('short-source');
    } else {
        element.textContent = `[Источник ${indexNum} ↩]`;
        element.classList.add('short-source');
    }
}

function renderQuestions() {
    const searchRaw = (document.getElementById('searchInput')?.value || '').toLowerCase().trim();
    const searchWords = searchRaw ? searchRaw.split(/\s+/).filter(Boolean) : [];

    let filtered = currentFilter === 'all'
        ? allQuestions
        : allQuestions.filter((q) => q && q.source && String(q.source).trim() === currentFilter);

    if (searchWords.length > 0) {
        filtered = filtered.filter((q) => {
            let answersText = '';
            if (Array.isArray(q.all_answers)) {
                answersText = q.all_answers.map((a) => (a && a.text) || '').join(' ');
            } else if (q.answer) {
                answersText = String(q.answer);
            }

            const haystack = [
                q.punkt || '',
                q.question || '',
                q.source || '',
                answersText
            ].join(' ').toLowerCase();

            return searchWords.every((word) => haystack.includes(word));
        });
    }

    const countEl = document.getElementById('countBadge');
    if (countEl) {
        countEl.textContent = `${filtered.length} ${getDeclension(filtered.length)}`;
    }

    const container = document.getElementById('questionsContainer');
    if (!container) return;

    if (filtered.length === 0) {
        container.innerHTML = '<div class="no-results">📭 Вопросы не найдены</div>';
        return;
    }

    let html = '';
    const shownSources = {};
    let sourceIndex = 0;

    filtered.forEach((q) => {
        const punktHtml = highlightText(q.punkt || '', searchWords);
        const questionHtml = highlightText(q.question || '', searchWords);

        let sourceHtml = '';
        if (q.source && String(q.source).trim()) {
            const cleanSource = String(q.source).trim();
            if (!shownSources[cleanSource]) {
                sourceIndex++;
                shownSources[cleanSource] = sourceIndex;
                sourceHtml = `<span class="source">[${escapeHtml(cleanSource)}]</span>`;
            } else {
                sourceHtml = `<span class="source short-source" data-full="${escapeAttr(cleanSource)}" data-index="${shownSources[cleanSource]}" onclick="toggleSource(this)">[Источник ${shownSources[cleanSource]} ↩]</span>`;
            }
        }

        html += '<article class="question-item">';
        html += `<div class="punkt">📌 ${punktHtml} ${sourceHtml}</div>`;
        html += `<div class="question">❓ ${questionHtml}</div>`;
        html += `<div class="answers">${formatAnswer(q, searchWords)}</div>`;
        html += '</article>';
    });

    container.innerHTML = html;
}
