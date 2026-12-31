export const activeEditors = new Map();

// CodeMirror 5 is great for normal requests, but a multi-megabyte body in one
// line makes wrap/fold/tokenization block the UI. Above this limit the editor
// falls back to a native textarea (fast browser implementation).
export const LARGE_TEXT_LIMIT = 300_000;
// Above this size even a plain CodeMirror line is expensive to lay out when it
// is one huge line. Such bodies are shown as a file-backed preview by default
// and can still be edited explicitly or in the OS editor.
export const HUGE_TEXT_LIMIT = 1_000_000;
const LONG_LINE_LIMIT = 12_000;
const HUGE_LINE_LIMIT = 60_000;

export function isLargeEditorText(value) {
  return String(value == null ? '' : value).length > LARGE_TEXT_LIMIT;
}

export function getEditorFeatureOptions(value, mode = 'text') {
  const text = String(value == null ? '' : value);
  let longestLine = 0;
  let lineStart = 0;
  for (let i = 0; i <= text.length; i += 1) {
    if (i === text.length || text.charCodeAt(i) === 10) {
      const lineLength = i - lineStart;
      if (lineLength > longestLine) longestLine = lineLength;
      lineStart = i + 1;
    }
  }
  const longLine = longestLine > LONG_LINE_LIMIT;
  const hugeLine = longestLine > HUGE_LINE_LIMIT;
  const large = text.length > LARGE_TEXT_LIMIT;
  return {
    lineWrapping: !large && !longLine,
    foldGutter: !large && !longLine,
    matchBrackets: !large && !hugeLine,
    styleActiveLine: !large && !longLine,
    autoCloseBrackets: !hugeLine,
    lineNumbers: !large,
    mode: hugeLine ? 'text' : mode,
  };
}

function createPlainTextEditor(textarea, initialValue, height) {
  const wrapper = document.createElement('div');
  wrapper.className = 'cm-wrapper cm-plain-large';
  textarea.value = initialValue;
  textarea.style.display = '';
  textarea.style.width = '100%';
  textarea.style.height = height;
  textarea.style.minHeight = height;
  textarea.style.resize = 'vertical';
  textarea.style.whiteSpace = 'pre';
  textarea.style.overflow = 'auto';
  textarea.wrap = 'off';
  textarea.spellcheck = false;
  wrapper.appendChild(textarea);
  return { wrapper, editor: null, textarea, large: true };
}

function createLargeCodeMirror(textarea, initialValue, height) {
  const wrapper = document.createElement('div');
  wrapper.className = 'cm-wrapper cm-large';
  const currentTheme = localStorage.getItem('ab-runner-theme') || 'dark';
  // Plain mode is intentionally used here: tokenization of a multi-megabyte
  // single line made CodeMirror take 10x longer on every keystroke.
  const editor = CodeMirror(wrapper, {
    value: initialValue,
    mode: 'text',
    theme: 'default',
    lineNumbers: false,
    lineWrapping: false,
    autoCloseBrackets: false,
    matchBrackets: false,
    styleActiveLine: false,
    foldGutter: false,
    gutters: [],
    tabSize: 2,
    indentUnit: 2,
    indentWithTabs: false,
    viewportMargin: 30,
  });
  editor.setSize('100%', height);
  textarea.style.display = 'none';
  wrapper.appendChild(textarea);
  wrapper.classList.add('theme-' + currentTheme);
  editor.on('change', () => {
    textarea.value = editor.getValue();
  });
  return { wrapper, editor, textarea, large: true };
}

export function formatJavaScriptText(source = '') {
  const text = String(source || '').replace(/\r\n?/g, '\n').trim();
  if (!text) return '';

  const lines = text.split('\n');
  const formatted = [];
  let indent = 0;
  let inString = false;
  let stringQuote = '';
  let inBlockComment = false;
  const unit = '  ';

  const countStructuralTokens = (line) => {
    let opens = 0;
    let closes = 0;
    let localString = inString;
    let localQuote = stringQuote;
    let localBlockComment = inBlockComment;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      const next = line[i + 1];

      if (localBlockComment) {
        if (char === '*' && next === '/') {
          localBlockComment = false;
          i++;
        }
        continue;
      }

      if (localString) {
        if (char === '\\' && i + 1 < line.length) {
          i++;
          continue;
        }
        if (char === localQuote) localString = false;
        continue;
      }

      if (char === '/' && next === '/') break;
      if (char === '/' && next === '*') {
        localBlockComment = true;
        i++;
        continue;
      }
      if (char === '"' || char === "'" || char === '`') {
        localString = true;
        localQuote = char;
        continue;
      }
      if (char === '{' || char === '[') opens++;
      if (char === '}' || char === ']') closes++;
    }

    inString = localString;
    stringQuote = localQuote;
    inBlockComment = localBlockComment;
    return { opens, closes };
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      if (formatted[formatted.length - 1] !== '') formatted.push('');
      continue;
    }

    const startsWithClose = /^[}\]]/.test(trimmed);
    if (startsWithClose) indent = Math.max(0, indent - 1);

    formatted.push(unit.repeat(Math.max(indent, 0)) + trimmed);

    const { opens, closes } = countStructuralTokens(trimmed);
    indent = Math.max(0, indent + opens - closes - (startsWithClose ? -1 : 0));
  }

  return formatted
    .map((line) => line.replace(/[ \t]+$/g, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function formatCodeMirrorEditor(editor, fallbackTextarea = null) {
  const current = editor ? editor.getValue() : fallbackTextarea?.value || '';
  const formatted = formatJavaScriptText(current);
  if (editor) editor.setValue(formatted);
  else if (fallbackTextarea) {
    fallbackTextarea.value = formatted;
    fallbackTextarea.dispatchEvent(new Event('input', { bubbles: true }));
  }
  return formatted;
}

export function createCodeMirrorEditor(textarea, initialValue = '', mode = 'javascript', height = '180px') {
  const editorValue = initialValue == null || initialValue === 'undefined' ? '' : String(initialValue);
  if (isLargeEditorText(editorValue)) {
    if (typeof CodeMirror === 'undefined') return createPlainTextEditor(textarea, editorValue, height);
    return createLargeCodeMirror(textarea, editorValue, height);
  }
  if (typeof CodeMirror === 'undefined') {
    return createPlainTextEditor(textarea, editorValue, height);
  }
  textarea.value = editorValue;
  const wrapper = document.createElement('div');
  wrapper.className = 'cm-wrapper';
  const currentTheme = localStorage.getItem('ab-runner-theme') || 'dark';
  const features = getEditorFeatureOptions(editorValue, mode);
  const editor = CodeMirror(wrapper, {
    value: editorValue,
    mode: features.mode,
    theme: 'default',
    lineNumbers: features.lineNumbers,
    lineWrapping: features.lineWrapping,
    autoCloseBrackets: features.autoCloseBrackets,
    matchBrackets: features.matchBrackets,
    styleActiveLine: features.styleActiveLine,
    tabSize: 2,
    indentUnit: 2,
    indentWithTabs: false,
    foldGutter: features.foldGutter,
    gutters: features.foldGutter
      ? ['CodeMirror-linenumbers', 'CodeMirror-foldgutter']
      : ['CodeMirror-linenumbers'],
    extraKeys: {
      'Ctrl-/': (cm) => {
        cm.toggleComment({ line: '//', block: ['/*', '*/'], indent: false, padding: ' ', fullLines: true });
        return false;
      },
      'Cmd-/': (cm) => {
        cm.toggleComment({ line: '//', block: ['/*', '*/'], indent: false, padding: ' ', fullLines: true });
        return false;
      },
      'Ctrl-F': (cm) => {
        const field = cm.getWrapperElement()?.closest('.field');
        const bodySearch = field?.querySelector('.body-search-input');
        if (bodySearch) {
          bodySearch.focus();
          bodySearch.select();
          return false;
        }
        return CodeMirror.Pass;
      },
      'Cmd-F': (cm) => {
        const field = cm.getWrapperElement()?.closest('.field');
        const bodySearch = field?.querySelector('.body-search-input');
        if (bodySearch) {
          bodySearch.focus();
          bodySearch.select();
          return false;
        }
        return CodeMirror.Pass;
      },
    },
  });
  editor.on('change', () => {
    // Keep the hidden textarea in sync for fallback/save code. The app's own
    // change handlers read the editor; dispatching an extra input event for a
    // multi-megabyte document was pure overhead.
    textarea.value = editor.getValue();
  });
  editor.setSize('100%', height);
  textarea.style.display = 'none';
  wrapper.appendChild(textarea);
  wrapper.classList.add('theme-' + currentTheme);
  return { wrapper, editor };
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getSearchMatches(text, query, matchCase, limit = 500) {
  if (!query) return [];
  const flags = matchCase ? 'g' : 'gi';
  const regex = new RegExp(escapeRegExp(query), flags);
  const matches = [];
  let match;
  while ((match = regex.exec(text)) !== null) {
    matches.push({ from: match.index, to: match.index + match[0].length });
    if (match[0].length === 0) regex.lastIndex++;
    // Thousands of marks are slower than the search itself and make the
    // editor unusable. The replace action still replaces all occurrences.
    if (matches.length >= limit) break;
  }
  return matches;
}

export function createBodySearchPanel(editor, onChange, onToast = () => {}) {
  const state = { marks: [], matches: [], currentIndex: -1 };
  const panel = document.createElement('div');
  panel.className = 'body-search-panel';

  const searchInput = document.createElement('input');
  searchInput.type = 'search';
  searchInput.placeholder = 'Найти в Body';
  searchInput.className = 'body-search-input';

  const counter = document.createElement('span');
  counter.className = 'body-search-count';
  counter.textContent = '0/0';

  const prevBtn = document.createElement('button');
  prevBtn.type = 'button';
  prevBtn.className = 'secondary body-search-nav';
  prevBtn.textContent = '↑';
  prevBtn.title = 'Предыдущее совпадение';

  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className = 'secondary body-search-nav';
  nextBtn.textContent = '↓';
  nextBtn.title = 'Следующее совпадение';

  const matchMode = document.createElement('select');
  matchMode.className = 'body-search-mode';
  matchMode.title = 'Строгость совпадения';
  matchMode.innerHTML = `
    <option value="loose">Без учета регистра</option>
    <option value="case">С учетом регистра</option>
  `;

  const replaceInput = document.createElement('input');
  replaceInput.type = 'text';
  replaceInput.placeholder = 'Заменить на';
  replaceInput.className = 'body-search-input body-search-replace';

  const replaceAllBtn = document.createElement('button');
  replaceAllBtn.type = 'button';
  replaceAllBtn.className = 'secondary body-search-replace-btn';
  replaceAllBtn.textContent = 'Заменить все';

  panel.append(searchInput, counter, prevBtn, nextBtn, matchMode, replaceInput, replaceAllBtn);

  const clearMarks = () => {
    state.marks.forEach((mark) => mark.clear());
    state.marks = [];
  };
  const updateCounter = () => {
    const total = state.matches.length;
    counter.textContent = total ? `${state.currentIndex + 1}/${total}` : '0/0';
    prevBtn.disabled = total === 0;
    nextBtn.disabled = total === 0;
    replaceAllBtn.disabled = total === 0;
  };
  const jumpToCurrent = () => {
    if (!editor || state.currentIndex < 0 || !state.matches[state.currentIndex]) return;
    const match = state.matches[state.currentIndex];
    const from = editor.posFromIndex(match.from);
    const to = editor.posFromIndex(match.to);
    editor.setSelection(from, to);
    editor.scrollIntoView({ from, to }, 80);
    editor.focus();
  };
  const refresh = (keepIndex = false) => {
    if (!editor) return;
    clearMarks();
    const query = searchInput.value;
    const matchCase = matchMode.value === 'case';
    state.matches = getSearchMatches(editor.getValue(), query, matchCase);
    state.currentIndex = keepIndex && state.matches.length ? Math.min(state.currentIndex, state.matches.length - 1) : state.matches.length ? 0 : -1;
    state.matches.forEach((match, index) => {
      const markClass = index === state.currentIndex ? 'body-search-match current' : 'body-search-match';
      state.marks.push(editor.markText(editor.posFromIndex(match.from), editor.posFromIndex(match.to), { className: markClass }));
    });
    updateCounter();
  };
  const go = (direction) => {
    if (!state.matches.length) return;
    state.currentIndex = (state.currentIndex + direction + state.matches.length) % state.matches.length;
    refresh(true);
    jumpToCurrent();
  };

  searchInput.addEventListener('input', () => refresh());
  matchMode.addEventListener('change', () => refresh());
  prevBtn.addEventListener('click', () => go(-1));
  nextBtn.addEventListener('click', () => go(1));
  replaceAllBtn.addEventListener('click', () => {
    const query = searchInput.value;
    if (!query) return;
    const replacement = replaceInput.value;
    const matchCase = matchMode.value === 'case';
    const regex = new RegExp(escapeRegExp(query), matchCase ? 'g' : 'gi');
    const before = editor.getValue();
    const next = before.replace(regex, replacement);
    const changed = (before.match(regex) || []).length;
    if (!changed) return;
    editor.setValue(next);
    if (typeof onChange === 'function') onChange(next);
    refresh();
    onToast(`Заменено: ${changed}`, 'success', 1800);
  });
  editor.on('change', debounceChange(() => refresh(true)));
  updateCounter();
  return panel;
}

// Пересканирование всего тела на каждое нажатие клавиши дорого для больших
// JSON, поэтому обновляем подсветку совпадений с небольшой задержкой.
function debounceChange(fn, delay = 350) {
  let timer = null;
  return () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      fn();
    }, delay);
  };
}

export function destroyAllEditors() {
  activeEditors.forEach((entry, id) => {
    // Постоянные редакторы (например, Script Lab в модальном окне) не должны
    // исчезать при перерисовке рабочей области.
    if (!entry || entry.persistent) return;
    const { editor } = entry;
    if (editor && typeof editor.toTextArea === 'function') {
      const wrapper = editor.getWrapperElement();
      if (wrapper && wrapper.parentNode) wrapper.parentNode.removeChild(wrapper);
    }
    activeEditors.delete(id);
  });
}

export function updateEditorsTheme() {
  const currentTheme = localStorage.getItem('ab-runner-theme') || 'dark';
  activeEditors.forEach(({ editor, wrapper }) => {
    if (!editor) return;
    editor.setOption('theme', 'default');
    wrapper.classList.remove('theme-dark', 'theme-light', 'theme-red-white', 'theme-red-black');
    wrapper.classList.add('theme-' + currentTheme);
    editor.refresh();
  });
}
