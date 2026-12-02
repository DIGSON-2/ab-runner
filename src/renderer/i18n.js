// Minimal RU/EN localization for navigation, Runner and status bar.
// Content (collection names, request data) is intentionally not translated.

export const LOCALES = {
  ru: {
    'status.env': 'ENV: {name}',
    'status.collection': 'Коллекция: {name}',
    'status.runnerReady': 'Runner: готов',
    'status.runnerRunning': 'Runner: выполняется',
    'status.last': 'Последний: {text}',
    'status.counts': 'Коллекций: {collections} · Запросов: {steps}',
    'status.runSummary': '{count} запросов за {time}',
    'status.requestResult': '{status} · {ms} мс',
    'status.errorRun': 'ошибка выполнения',
    'runner.run': '▶ Запустить',
    'runner.stop': '⏹ Остановить',
    'runner.results': 'Результаты',
    'runner.data': 'Данные раннера',
    'runner.delay': '⏱ Задержка (мс):',
    'runner.parallel': '⚡ Параллельно:',
    'runner.stopOnError': 'Стоп при ошибке',
    'runner.tab': 'Раннер',
    'runner.historyTab': 'История',
    'runner.runResults': 'Результаты запуска',
    'runner.reportJson': 'Отчёт JSON',
    'runner.reportCsv': 'CSV',
    'runner.failed': '↻ Упавшие',
    'runner.showResultsTitle': 'Показать результаты последнего запуска',
    'runner.reportJsonTitle': 'Скачать отчёт в JSON',
    'runner.reportCsvTitle': 'Скачать отчёт в CSV',
    'runner.failedTitle': 'Повторить только элементы с ошибками',
    'sidebar.newRequest': 'Новый запрос (Ctrl+N)',
    'sidebar.newFolder': 'Новая папка',
    'sidebar.more': 'Ещё',
    'sidebar.search': 'Поиск коллекций',
    'common.language': 'Язык',
    'common.languageChanged': 'Язык: {language}',
  },
  en: {
    'status.env': 'ENV: {name}',
    'status.collection': 'Collection: {name}',
    'status.runnerReady': 'Runner: ready',
    'status.runnerRunning': 'Runner: running',
    'status.last': 'Last: {text}',
    'status.counts': 'Collections: {collections} · Requests: {steps}',
    'status.runSummary': '{count} requests in {time}',
    'status.requestResult': '{status} · {ms} ms',
    'status.errorRun': 'run error',
    'runner.run': '▶ Run',
    'runner.stop': '⏹ Stop',
    'runner.results': 'Results',
    'runner.data': 'Runner data',
    'runner.delay': '⏱ Delay (ms):',
    'runner.parallel': '⚡ Parallel:',
    'runner.stopOnError': 'Stop on error',
    'runner.tab': 'Runner',
    'runner.historyTab': 'History',
    'runner.runResults': 'Run results',
    'runner.reportJson': 'Report JSON',
    'runner.reportCsv': 'CSV',
    'runner.failed': '↻ Failed',
    'runner.showResultsTitle': 'Show results of the last run',
    'runner.reportJsonTitle': 'Download report as JSON',
    'runner.reportCsvTitle': 'Download report as CSV',
    'runner.failedTitle': 'Rerun failed items only',
    'sidebar.newRequest': 'New request (Ctrl+N)',
    'sidebar.newFolder': 'New folder',
    'sidebar.more': 'More',
    'sidebar.search': 'Search collections',
    'common.language': 'Language',
    'common.languageChanged': 'Language: {language}',
  },
};

let currentLocale = 'ru';

export function getLocale() {
  return currentLocale;
}

export function translate(key, locale = currentLocale, vars = {}) {
  const dictionary = LOCALES[locale] || LOCALES.ru;
  const fallback = LOCALES.ru;
  let text = dictionary[key] ?? fallback[key] ?? key;
  Object.keys(vars).forEach((name) => {
    text = text.replace(new RegExp(`\\{${name}\\}`, 'g'), String(vars[name]));
  });
  return text;
}

export function t(key, vars = {}) {
  return translate(key, currentLocale, vars);
}

function updateLanguageButton() {
  const button = document.getElementById('languageToggleBtn');
  if (!button) return;
  const label = currentLocale === 'ru' ? 'RU' : 'EN';
  button.textContent = label;
  const title = translate('common.language');
  button.title = title;
  button.setAttribute('aria-label', title);
}

export function applyTranslations(root = typeof document === 'undefined' ? null : document) {
  if (!root) return;
  root.querySelectorAll('[data-i18n]').forEach((element) => {
    element.textContent = translate(element.dataset.i18n);
  });
  root.querySelectorAll('[data-i18n-title]').forEach((element) => {
    const title = translate(element.dataset.i18nTitle);
    element.title = title;
    element.setAttribute('aria-label', title);
  });
  root.querySelectorAll('[data-i18n-placeholder]').forEach((element) => {
    element.placeholder = translate(element.dataset.i18nPlaceholder);
  });
  updateLanguageButton();
}

export function setLocale(locale, options = {}) {
  if (!LOCALES[locale]) return false;
  currentLocale = locale;
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale;
    if (options.apply !== false) applyTranslations();
  }
  if (options.persist !== false) {
    try {
      localStorage.setItem('abRunnerLocale', locale);
    } catch {
      /* storage can be unavailable */
    }
  }
  return true;
}

export function initI18n() {
  let saved = 'ru';
  try {
    saved = localStorage.getItem('abRunnerLocale') || 'ru';
  } catch {
    saved = 'ru';
  }
  if (!LOCALES[saved]) saved = 'ru';
  currentLocale = saved;
  if (typeof document !== 'undefined') document.documentElement.lang = saved;
  applyTranslations();
}
