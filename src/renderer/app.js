import {
  escapeHtml,
  txt,
  debounce,
  clampInt,
  clampDelay,
  clampScriptTimeout,
  clampRequestTimeout,
  clampRequestRetries,
  MAX_DELAY_MS,
} from './utils.js';
import {
  formatBytes,
  formatDuration,
  responseToText,
  prettyResponseText,
  parseJsonData,
  isJsonData,
  countMatches,
  highlightText,
  buildJsonNodes,
  responseFileName,
  pluralizeMatches,
} from './responseViewer.js';
import { collectionRelevance } from './search.js';
import { parseUrlParams, applyUrlParams, paramsEqual } from './urlParams.js';
import { findPathParamNames } from './pathParams.js';
import { maskHeaders, maskUrl } from './redact.js';
import { buildPostmanCollection, postmanFileName } from './postmanExport.js';
import { buildCollectionFromOpenApi } from './openapiImport.js';
import { createWebSocketClient, normalizeWebSocketUrl } from './websocketClient.js';
import { initI18n, setLocale, getLocale, t } from './i18n.js';
import { HELP_SECTIONS, sectionPlainText } from './helpContent.js';
import { TUTORIALS } from './tutorials.js';
import { parseDataText } from './dataImport.js';
import { filterCommandItems, clampContextMenuPosition, movePaletteSelection } from './palette.js';
import { summarizeResults, summarizeTests, buildRunnerReport, reportToCsv, selectFailedItems, reportFileName } from './runnerReport.js';
import { formatJSON, parseJsonValue, repairJsonText, stripJsonCommentsForFormat, maskJsonPlaceholders, hasJsonPlaceholders } from './jsonFormat.js';
import { buildValueList, listLineCount } from './jsonList.js';
import {
  rememberRequestData,
  getRequestMemory,
  clearRequestMemory,
  formatMemoryData,
  formatMemoryPreview,
} from './requestMemory.js';
import { parseCurl } from './curlParser.js';
import { countPostmanRequests } from './postman.js';
import * as dom from './dom.js';
import { generatePresetId, normalizeScriptPresets as normalizePresetList } from './scriptPresets.js';
import { initRunnerDataDrawer } from './runnerDataDrawer.js';
import { moveTab } from './tabs.js';
import {
  comboFromEvent,
  comboToTabIndex,
  findHotkey,
  formatCombo,
  isMacPlatform,
} from './hotkeys.js';
import {
  activeEditors,
  createBodySearchPanel,
  createCodeMirrorEditor,
  destroyAllEditors,
  formatCodeMirrorEditor,
  formatJavaScriptText,
  HUGE_TEXT_LIMIT,
  LARGE_TEXT_LIMIT,
  updateEditorsTheme,
} from './editorManager.js';

let data = { folders: [], collections: [], environments: [], platforms: [], scriptPresets: [] };
let activeCollectionId = null;
let activeCollection = null;
const forceInlineBodyIds = new Set();
let openTabs = []; // Array of { id, name }
// id вкладки, которую сейчас перетаскивают (null, если drag не активен).
let draggingTabId = null;
let searchQuery = '';
let searchExpandedFolders = new Set();
let currentStepForSend = null;
let sidebarWidth = 260;
let scriptLabEditor = null;
const OPEN_TABS_LIMIT_KEY = 'ab-runner-open-tabs-limit';
const DEFAULT_OPEN_TABS_LIMIT = 10;
const MIN_OPEN_TABS_LIMIT = 1;
const MAX_OPEN_TABS_LIMIT = 30;
let openTabsLimit = readOpenTabsLimit();
// ================== DOM Elements ==================
const {
  treeContainer,
  collectionsCount,
  workspaceTabsBar,
  workspaceTabsTitle,
  workspaceTabsLimitInput,
  collectionTabsEl,
  searchInput,
  emptyStateEl,
  collectionEditorEl,
  collectionNameInput,
  stepsContainer,
  dataFileInput,
  runnerJsonInput,
  runnerDataInputMount,
  openRunnerDataDrawerBtn,
  runnerDataDrawer,
  closeRunnerDataDrawerBtn,
  applyRunnerJsonBtn,
  clearRunnerJsonBtn,
  runnerJsonStatus,
  selectedFileName,
  delayInput,
  progressEl,
  runnerResultsBody,
  historyTableBody,
  hideRunnerResultsBtn,
  openHistoryFromRunnerBtn,
  themeToggleBtn,
  themeNameEl,
  tabBtns,
  runnerTab,
  historyTab,
  historyFilter,
  detailModal,
  detailContent,
  detailModalTitle,
  closeDetailModalBtn,
  sendRequestModal,
  testDataInput,
  sendSingleBtn,
  closeSendModalBtn,
  newFolderBtn,
  newRootCollectionBtn,
  addStepBtn,
  runCollectionBtn,
  stopCollectionBtn,
  refreshHistoryBtn,
  clearHistoryBtn,
  clearHistoryFilterBtn,
  importCurlBtn,
  inputModal,
  inputModalField,
  inputModalTitle,
  inputModalOkBtn,
  inputModalCancelBtn,
  scriptPresetModal,
  scriptPresetManagerSelect,
  scriptPresetNameInput,
  scriptPresetDescriptionInput,
  scriptPresetPreInput,
  scriptPresetPostInput,
  formatScriptPresetPreBtn,
  formatScriptPresetPostBtn,
  newScriptPresetBtn,
  saveScriptPresetBtn,
  deleteScriptPresetBtn,
  closeScriptPresetModalBtn,
  sidebar,
  resizer,
  toggleSidebarBtn,
  sidebarToggleBtn,
  appVersionBadge,
  updateStatusEl,
  updateBanner,
  dismissUpdateBtn,
  checkUpdateBtn,
  installUpdateBtn,
  downloadUpdateBtn,
  environmentSelect,
  platformSelect,
  addPlatformBtn,
  deletePlatformBtn,
  manageEnvBtnGlobal,
  envManagerModal,
  envListContainer,
  newEnvNameInput,
  envSearchInput,
  createEnvBtn,
  closeEnvManagerBtn,
  rightPanel,
  envVarsContainer,
  closeRightPanelBtn,
  toggleRightPanelBtn,
  globalHistoryBtn,
  globalHistoryModal,
  globalHistoryTableBody,
  globalHistoryFilter,
  refreshGlobalHistoryBtn,
  clearGlobalHistoryBtn,
  clearGlobalHistoryFilterBtn,
  closeGlobalHistoryBtn,
  clearHistoryModal,
  clearHistoryTimeFilter,
  clearHistoryTypeFilter,
  clearHistoryMethodFilter,
  clearHistoryStatusFilter,
  clearHistoryPreview,
  closeClearHistoryModalBtn,
  applyClearHistoryBtn,
  jsonModal,
  fieldsContainer,
  addFieldBtn,
  generateJsonBtn,
  saveJsonBtn,
  sendJsonToRunnerBtn,
  closeModalBtn,
  jsonPreview,
  jsonPreviewContent,
  copyJsonBtn,
  curlModal,
  curlInput,
  closeCurlModalBtn,
  parseCurlBtn,
  globalImportBtn,
  importDropdownMenu,
  importFilesBtn,
  importFolderBtn,
  scriptLabBtn,
  scriptLabModal,
  closeScriptLabBtn,
  hotkeysBtn,
  hotkeysModal,
  hotkeysList,
  closeHotkeysModalBtn,
  scriptLabCode,
  scriptLabData,
  scriptLabTimeout,
  runScriptLabBtn,
  formatScriptLabBtn,
  scriptLabOutput,
  sidebarFunctionsBtn,
  sidebarFunctionsMenu,
  appDataBtn,
  appDataMenu,
  exportAppDataBtn,
  importAppDataBtn,
} = dom;

const { updateRunnerJsonStatus } = initRunnerDataDrawer({
  runnerJsonInput,
  runnerDataInputMount,
  runnerJsonStatus,
  runnerDataDrawer,
  openRunnerDataDrawerBtn,
  closeRunnerDataDrawerBtn,
  applyRunnerJsonBtn,
  clearRunnerJsonBtn,
  selectedFileName,
  dataFileInput,
});

if (workspaceTabsLimitInput) {
  workspaceTabsLimitInput.value = String(openTabsLimit);
  workspaceTabsLimitInput.addEventListener('change', () => setOpenTabsLimit(workspaceTabsLimitInput.value));
  workspaceTabsLimitInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      workspaceTabsLimitInput.blur();
    }
  });
}
if (collectionTabsEl) {
  collectionTabsEl.addEventListener(
    'wheel',
    (e) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      collectionTabsEl.scrollLeft += e.deltaY;
    },
    { passive: false },
  );
}

// ================== JSON Formatter ==================

function formatCurrentEditor(editorId) {
  const info = activeEditors.get(editorId);
  if (!info || (!info.editor && !info.textarea)) {
    toast('Редактор не найден', 'error');
    return;
  }

  const text = info.editor ? info.editor.getValue() : info.textarea.value;
  if (!text.trim()) {
    toast('Нечего форматировать', 'warning');
    return;
  }

  // Форматирование десятков мегабайт JSON синхронно блокирует окно.
  // Для больших body безопаснее поправить формат вручную или во внешнем редакторе.
  if (text.length > 2_000_000) {
    toast('Body больше 2 МБ: форматирование может заморозить интерфейс', 'warning', 5000);
    return;
  }

  try {
    const formatted = formatJSON(text);

    // Проверяем, что форматтер не сломал данные
    if (!formatted || formatted.trim().length === 0) {
      toast('Форматирование вернуло пустой результат', 'error');
      return;
    }

    if (info.editor) {
      info.editor.setValue(formatted);
    } else {
      info.textarea.value = formatted;
      info.textarea.dispatchEvent(new Event('input', { bubbles: true }));
    }

    // Сохраняем в step.body. id редактора выглядит как cm-raw-<idx>-<timestamp>,
    // поэтому индекс нужно вырезать целиком: префиксное сравнение путало шаг 1 и шаг 10.
    const indexMatch = /^cm-raw-(\d+)-/.exec(editorId);
    const step = indexMatch ? activeCollection?.steps?.[Number(indexMatch[1])] : null;
    if (step) {
      step.body = formatted;
      debouncedSave();
    }

    toast('JSON отформатирован', 'success');
  } catch (e) {
    toast('Ошибка форматирования: ' + e.message, 'error');
  }
}

// ================== Utilities ==================
function toast(msg, type = 'info', dur = 3000) {
  let c = document.querySelector('.toast-container');
  if (!c) {
    c = document.createElement('div');
    c.className = 'toast-container';
    document.body.appendChild(c);
  }
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.textContent = msg;
  c.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 300);
  }, dur);
}
function confirmDialog(title, msg) {
  return new Promise((res) => {
    const d = document.createElement('div');
    d.className = 'confirm-dialog';
    d.innerHTML = `<div class="confirm-dialog-content"><h3>${escapeHtml(title)}</h3><p>${escapeHtml(msg)}</p><div class="confirm-dialog-actions"><button class="secondary cancel-btn">Отмена</button><button class="danger ok-btn">OK</button></div></div>`;
    document.body.appendChild(d);
    let settled = false;
    const onKey = (e) => {
      if (e.key === 'Escape') cleanup(false);
    };
    const cleanup = (r) => {
      if (settled) return;
      settled = true;
      document.removeEventListener('keydown', onKey, true);
      d.classList.remove('show');
      setTimeout(() => d.remove(), 200);
      res(r);
    };
    d.querySelector('.ok-btn').onclick = () => cleanup(true);
    d.querySelector('.cancel-btn').onclick = () => cleanup(false);
    d.onclick = (e) => {
      if (e.target === d) cleanup(false);
    };
    document.addEventListener('keydown', onKey, true);
    requestAnimationFrame(() => d.classList.add('show'));
  });
}

function normalizeScriptPresets() {
  normalizePresetList(data);
}

function showInputModal(title, def, placeholder = '') {
  return new Promise((res) => {
    inputModalTitle.textContent = title;
    inputModalField.value = def || '';
    inputModalField.placeholder = placeholder;
    inputModalField.style.display = 'block';
    inputModal.classList.add('active');
    inputModalField.focus();
    let settled = false;
    const cleanup = () => {
      if (settled) return;
      settled = true;
      document.removeEventListener('keydown', onEsc, true);
      inputModal.classList.remove('active');
      inputModalField.placeholder = '';
      inputModalOkBtn.removeEventListener('click', onOk);
      inputModalCancelBtn.removeEventListener('click', onCancel);
      inputModalField.removeEventListener('keydown', onKey);
    };
    const onOk = () => {
      const value = inputModalField.value.trim();
      cleanup();
      res(value);
    };
    const onCancel = () => {
      cleanup();
      res(null);
    };
    const onKey = (e) => {
      if (e.key === 'Enter') onOk();
      if (e.key === 'Escape') onCancel();
    };
    // Escape должен именно завершать промис (иначе ожидающий вызов зависает
    // навсегда), поэтому слушаем на документе в фазе перехвата.
    const onEsc = (e) => {
      if (e.key === 'Escape') onCancel();
    };
    document.addEventListener('keydown', onEsc, true);
    inputModalOkBtn.addEventListener('click', onOk);
    inputModalCancelBtn.addEventListener('click', onCancel);
    inputModalField.addEventListener('keydown', onKey);
  });
}

function getScriptPresetById(id) {
  normalizeScriptPresets();
  return data.scriptPresets.find((preset) => preset.id === id) || data.scriptPresets[0] || null;
}

function fillScriptPresetManager(presetId) {
  if (!scriptPresetManagerSelect) return;
  normalizeScriptPresets();
  const selectedId = presetId || scriptPresetManagerSelect.value || data.scriptPresets[0]?.id || '';
  scriptPresetManagerSelect.innerHTML = '';
  data.scriptPresets.forEach((preset) => {
    const option = document.createElement('option');
    option.value = preset.id;
    option.textContent = preset.title;
    scriptPresetManagerSelect.appendChild(option);
  });
  scriptPresetManagerSelect.value = selectedId;
  const preset = getScriptPresetById(scriptPresetManagerSelect.value);
  if (!preset) return;
  scriptPresetNameInput.value = preset.title;
  scriptPresetDescriptionInput.value = preset.description || '';
  scriptPresetPreInput.value = preset.prerequest || '';
  scriptPresetPostInput.value = preset.postresponse || '';
}

function openScriptPresetManager(presetId) {
  fillScriptPresetManager(presetId);
  scriptPresetModal?.classList.add('active');
  scriptPresetNameInput?.focus();
}

function formatScriptTextarea(textarea) {
  if (!textarea) return;
  textarea.value = formatJavaScriptText(textarea.value);
  textarea.dispatchEvent(new Event('input', { bubbles: true }));
  toast('Script отформатирован', 'success', 1200);
}

function ensureScriptLabEditor() {
  if (!scriptLabCode || scriptLabEditor || !scriptLabCode.parentNode) return;
  const parent = scriptLabCode.parentNode;
  const nextSibling = scriptLabCode.nextSibling;
  const created = createCodeMirrorEditor(scriptLabCode, scriptLabCode.value, 'javascript', '52vh');
  scriptLabEditor = created.editor;
  parent.insertBefore(created.wrapper, nextSibling);
  // persistent: редактор живёт в модальном окне и не должен удаляться при
  // перерисовке рабочей области коллекции.
  activeEditors.set('cm-script-lab', { editor: created.editor, wrapper: created.wrapper, persistent: true });
  setTimeout(() => {
    scriptLabEditor?.refresh();
    scriptLabEditor?.focus();
  }, 60);
}

function getScriptLabCode() {
  return scriptLabEditor ? scriptLabEditor.getValue() : scriptLabCode?.value || '';
}

function formatScriptLabCode() {
  if (!scriptLabCode) return;
  ensureScriptLabEditor();
  formatCodeMirrorEditor(scriptLabEditor, scriptLabCode);
  scriptLabEditor?.focus();
  toast('Script Lab отформатирован', 'success', 1200);
}

function refreshScriptPresetControls() {
  if (activeCollection) renderCollectionEditor();
}

if (scriptPresetManagerSelect) {
  scriptPresetManagerSelect.addEventListener('change', () => fillScriptPresetManager(scriptPresetManagerSelect.value));
}

if (formatScriptPresetPreBtn) {
  formatScriptPresetPreBtn.addEventListener('click', () => formatScriptTextarea(scriptPresetPreInput));
}

if (formatScriptPresetPostBtn) {
  formatScriptPresetPostBtn.addEventListener('click', () => formatScriptTextarea(scriptPresetPostInput));
}

if (newScriptPresetBtn) {
  newScriptPresetBtn.addEventListener('click', () => {
    normalizeScriptPresets();
    const preset = {
      id: generatePresetId(),
      title: 'Новый пресет',
      description: '',
      prerequest: '',
      postresponse: '',
    };
    data.scriptPresets.push(preset);
    fillScriptPresetManager(preset.id);
    scriptPresetNameInput?.focus();
  });
}

if (saveScriptPresetBtn) {
  saveScriptPresetBtn.addEventListener('click', async () => {
    normalizeScriptPresets();
    const preset = getScriptPresetById(scriptPresetManagerSelect?.value);
    if (!preset) return;
    const title = scriptPresetNameInput.value.trim();
    if (!title) {
      toast('Название пресета не может быть пустым', 'warning');
      return;
    }
    preset.title = title;
    preset.description = scriptPresetDescriptionInput.value.trim();
    preset.prerequest = scriptPresetPreInput.value;
    preset.postresponse = scriptPresetPostInput.value;
    await saveData();
    fillScriptPresetManager(preset.id);
    refreshScriptPresetControls();
    toast('Пресет сохранен', 'success');
  });
}

if (deleteScriptPresetBtn) {
  deleteScriptPresetBtn.addEventListener('click', async () => {
    normalizeScriptPresets();
    const preset = getScriptPresetById(scriptPresetManagerSelect?.value);
    if (!preset) return;
    if (data.scriptPresets.length <= 1) {
      toast('Нельзя удалить последний пресет', 'warning');
      return;
    }
    if (!(await confirmDialog('Удалить пресет', `Удалить "${preset.title}"?`))) return;
    data.scriptPresets = data.scriptPresets.filter((item) => item.id !== preset.id);
    await saveData();
    fillScriptPresetManager(data.scriptPresets[0]?.id);
    refreshScriptPresetControls();
    toast('Пресет удален', 'success');
  });
}

if (closeScriptPresetModalBtn) {
  closeScriptPresetModalBtn.addEventListener('click', () => scriptPresetModal?.classList.remove('active'));
}

function truncateName(name, maxLength = 32) {
  const value = name || 'Без названия';
  return value.length > maxLength ? value.slice(0, maxLength - 3).trimEnd() + '...' : value;
}

function normalizeStepScripts(step) {
  const normalizeScriptConfig = (script) => {
    if (!script || typeof script !== 'object' || Array.isArray(script)) return { code: '', timeout: 5000 };
    const rawCode = script.code;
    const code = rawCode == null || rawCode === 'undefined' ? '' : String(rawCode);
    return { ...script, code, timeout: clampScriptTimeout(script.timeout) };
  };

  step.scripts = {
    prerequest: normalizeScriptConfig(step.scripts?.prerequest),
    postresponse: normalizeScriptConfig(step.scripts?.postresponse),
  };

  if (step.documentation == null) step.documentation = '';
  if (step.enabled === undefined) step.enabled = true;
  step.retries = clampRequestRetries(step.retries);
  if (step.timeout != null && step.timeout !== '') step.timeout = clampRequestTimeout(step.timeout);
  else delete step.timeout;
  step.insecure = step.insecure === true;
  if (!step.pathParams || typeof step.pathParams !== 'object' || Array.isArray(step.pathParams)) step.pathParams = {};
  step.followRedirects = step.followRedirects !== false;
  step.proxyUrl = typeof step.proxyUrl === 'string' ? step.proxyUrl : '';
  step.clientCertPath = typeof step.clientCertPath === 'string' ? step.clientCertPath : '';
  step.clientKeyPath = typeof step.clientKeyPath === 'string' ? step.clientKeyPath : '';
  step.caPath = typeof step.caPath === 'string' ? step.caPath : '';
  if (!['params', 'headers', 'auth', 'body', 'scripts', 'documentation', 'settings'].includes(step.activeTab)) {
    step.activeTab = 'body';
  }
}

function applyRuntimeEnvironmentValues(values = {}) {
  const env = getActiveEnvironmentRecord();
  if (!env || !values || typeof values !== 'object') return;
  ensureEnvironmentShape(env);
  let changed = false;
  Object.entries(values).forEach(([key, value]) => {
    if (!key) return;
    const nextValue = value == null ? '' : String(value);
    const existing = env.variables.find((item) => item.key === key);
    if (existing) {
      if (existing.value !== nextValue) {
        existing.value = nextValue;
        changed = true;
      }
      if (existing.enabled === false) {
        existing.enabled = true;
        changed = true;
      }
    } else {
      env.variables.push({ key, value: nextValue, enabled: true });
      changed = true;
    }
  });
  // Прогресс запуска присылает окружение на каждый запрос: без этой проверки
  // панель переменных перерисовывалась и данные сохранялись сотни раз впустую.
  if (!changed) return;
  updateEnvironmentSelector();
  renderRightPanel();
  debouncedSave();
}

async function renderAppVersion() {
  if (!appVersionBadge || !window.api.getAppVersion) return;
  try {
    const version = await window.api.getAppVersion();
    appVersionBadge.textContent = `v${version}`;
  } catch (e) {
    console.error('Version load error:', e);
  }
}

let updateBannerDismissed = false;
const UPDATE_BANNER_TYPES = new Set(['available', 'available-manual', 'downloading', 'downloaded']);

function setUpdateStatus(message, type = 'idle', detail = '') {
  if (!updateStatusEl) return;
  updateStatusEl.textContent = message;
  updateStatusEl.dataset.status = type;
  // Подробная причина (например, 429 от GitHub) — в подсказке, чтобы не раздувать строку.
  updateStatusEl.title = detail || '';
  // «Проверка...» — временный статус, к нему не возвращаемся после cooldown.
  if (type !== 'checking') lastStableUpdateStatus = { message, type };
  // Новая проверка снова показывает баннер, если обновление найдено.
  if (type === 'checking') updateBannerDismissed = false;
  if (updateBanner) {
    if (UPDATE_BANNER_TYPES.has(type) && !updateBannerDismissed) updateBanner.hidden = false;
    else if (!UPDATE_BANNER_TYPES.has(type)) updateBanner.hidden = true;
  }
  if (installUpdateBtn && type !== 'downloaded') installUpdateBtn.style.display = 'none';
}

let lastStableUpdateStatus = { message: 'Обновления: не проверялись', type: 'idle' };

const RELEASES_PAGE = 'https://github.com/DIGSON-2/ab-runner/releases/latest';
let manualUpdateUrl = null;

function showUpdateDownloadButton(url) {
  manualUpdateUrl = url || RELEASES_PAGE;
  if (downloadUpdateBtn) downloadUpdateBtn.style.display = 'inline-flex';
}

function hideUpdateDownloadButton() {
  manualUpdateUrl = null;
  if (downloadUpdateBtn) downloadUpdateBtn.style.display = 'none';
}

function showManualUpdate(fallback = {}) {
  const version = fallback.version ? ` ${fallback.version}` : '';
  setUpdateStatus(`Доступно обновление${version}. Скачайте установщик вручную.`, 'available-manual');
  showUpdateDownloadButton(fallback.downloadUrl || fallback.pageUrl || RELEASES_PAGE);
}

function formatUpdateStatus(data = {}) {
  switch (data.status) {
    case 'checking':
      return 'Проверка обновлений...';
    case 'available':
      return `Доступно обновление${data.version ? ` ${data.version}` : ''}. Скачиваю...`;
    case 'available-manual':
      return data.version
        ? `Доступно обновление ${data.version}. Скачайте установщик вручную.`
        : 'Доступно обновление. Скачайте установщик вручную.';
    case 'current':
      return data.version ? `Установлена последняя версия (v${data.version})` : 'Установлена последняя версия';
    case 'downloading':
      return `Загрузка обновления: ${data.percent || 0}%`;
    case 'downloaded':
      return 'Обновление загружено. Можно установить.';
    case 'disabled':
      return 'Автообновления работают только в установленной версии';
    case 'error':
      return `Ошибка обновления: ${data.message || 'неизвестная ошибка'}`;
    default:
      return data.message || 'Обновления: статус неизвестен';
  }
}

// Показывает результат ручной/автоматической проверки.
function applyUpdateCheckResult(result) {
  if (!result) return;
  if (result.busy) {
    toast(result.error || 'Проверка уже выполняется', 'warning', 2500);
    return;
  }
  if (result.cooldown) {
    // Просто защита кнопки от спама: возвращаем предыдущий статус,
    // чтобы «Проверка обновлений...» не осталась висеть навсегда.
    setUpdateStatus(lastStableUpdateStatus.message, lastStableUpdateStatus.type);
    toast(result.error || 'Проверка уже выполнялась только что', 'warning', 2500);
    return;
  }
  if (result.upToDate) {
    hideUpdateDownloadButton();
    setUpdateStatus(`Установлена последняя версия (v${result.version})`, 'current');
    return;
  }
  if (result.manualUpdate) {
    showManualUpdate(result.manualUpdate);
    toast(`Доступно обновление ${result.manualUpdate.version || ''}`.trim(), 'info', 5000);
    return;
  }
  if (!result.success) {
    const message =
      result.error === 'Auto updates work only in packaged builds'
        ? 'Автообновления работают только в установленной версии'
        : result.error || 'Не удалось проверить обновления';
    const kind = result.error === 'Auto updates work only in packaged builds' ? 'disabled' : result.rateLimited ? 'available-manual' : 'error';
    setUpdateStatus(message, kind);
    toast(message, result.rateLimited ? 'warning' : 'error', result.rateLimited ? 6500 : 5000);
    if (result.fallback) {
      showUpdateDownloadButton(result.fallback.downloadUrl || result.fallback.pageUrl);
      if (kind === 'error') {
        updateBannerDismissed = false;
        setUpdateStatus(message, 'available-manual', result.error || '');
      }
    }
  }
}

async function runUpdateCheck() {
  if (!window.api.checkForUpdates) return;
  updateBannerDismissed = false;
  if (checkUpdateBtn) checkUpdateBtn.disabled = true;
  setUpdateStatus('Проверка обновлений...', 'checking');
  try {
    const result = await window.api.checkForUpdates({ manual: true });
    if (result?.upToDate) toast(`Установлена последняя версия (v${result.version})`, 'success', 3000);
    applyUpdateCheckResult(result);
  } catch (e) {
    setUpdateStatus('Ошибка проверки обновлений', 'error');
    toast('Ошибка проверки обновлений: ' + e.message, 'error');
  } finally {
    if (checkUpdateBtn) checkUpdateBtn.disabled = false;
  }
}

function initUpdateUi() {
  if (checkUpdateBtn) checkUpdateBtn.addEventListener('click', runUpdateCheck);

  if (window.api.onMenuCheckUpdates) window.api.onMenuCheckUpdates(() => runUpdateCheck());

  if (updateBanner && dismissUpdateBtn) {
    dismissUpdateBtn.addEventListener('click', () => {
      updateBannerDismissed = true;
      updateBanner.hidden = true;
    });
  }

  if (downloadUpdateBtn) {
    downloadUpdateBtn.addEventListener('click', async () => {
      const url = manualUpdateUrl || RELEASES_PAGE;
      try {
        if (window.api.openExternal) {
          const res = await window.api.openExternal(url);
          if (res && res.success === false) throw new Error(res.error || 'не удалось открыть ссылку');
        } else {
          window.open(url, '_blank');
        }
        toast('Открыта страница загрузки', 'info', 2500);
      } catch (e) {
        toast('Не удалось открыть ссылку: ' + e.message, 'error');
      }
    });
  }

  if (installUpdateBtn) {
    installUpdateBtn.addEventListener('click', async () => {
      if (!window.api.quitAndInstall) return;
      setUpdateStatus('Перезапуск для установки...', 'downloaded');
      try {
        const res = await window.api.quitAndInstall();
        if (res && res.success === false) {
          setUpdateStatus('Не удалось запустить установку: ' + (res.error || 'неизвестная ошибка'), 'error');
          toast('Не удалось запустить установку обновления', 'error');
        }
      } catch (e) {
        setUpdateStatus('Ошибка установки обновления', 'error');
        toast('Ошибка установки: ' + e.message, 'error');
      }
    });
  }

  if (!window.updater) return;

  window.updater.onUpdateStatus?.((data = {}) => {
    setUpdateStatus(formatUpdateStatus(data), data.status || 'idle', data.message || '');
    if (data.fallback) {
      showUpdateDownloadButton(data.fallback.downloadUrl || data.fallback.pageUrl);
      if (data.status === 'error') {
        updateBannerDismissed = false;
        setUpdateStatus(formatUpdateStatus(data), 'available-manual', data.message || '');
      }
    } else if (['available', 'downloading', 'downloaded', 'current', 'checking'].includes(data.status)) {
      hideUpdateDownloadButton();
    }
  });

  window.updater.onUpdateAvailable?.((event, info) => {
    const version = info?.version ? ` ${info.version}` : '';
    updateBannerDismissed = false;
    hideUpdateDownloadButton();
    setUpdateStatus(`Доступно обновление${version}. Скачиваю...`, 'available');
    toast(`Доступно обновление${version}`, 'info', 4000);
  });

  window.updater.onDownloadProgress?.((data) => {
    setUpdateStatus(`Загрузка обновления: ${data.percent || 0}%`, 'downloading');
  });

  window.updater.onUpdateDownloaded?.(() => {
    hideUpdateDownloadButton();
    setUpdateStatus('Обновление загружено', 'downloaded');
    if (installUpdateBtn) installUpdateBtn.style.display = 'inline-flex';
    toast('Обновление загружено — нажмите «Установить» в баннере справа снизу', 'success', 6000);
  });

  window.updater.onUpdateNotAvailable?.(() => {
    hideUpdateDownloadButton();
    setUpdateStatus('Установлена последняя версия', 'current');
  });

  window.updater.onUpdateError?.((data) => {
    // Не затираем подсказку «скачайте вручную», если она уже показана.
    if (manualUpdateUrl) {
      setUpdateStatus(`Ошибка обновления: ${data?.message || 'неизвестная ошибка'}. Скачайте установщик вручную.`, 'available-manual');
      return;
    }
    setUpdateStatus(data?.message || 'Ошибка обновления', 'error');
  });

  // Синхронизация с главным процессом: события обновлений, отправленные до
  // готовности интерфейса, в renderer не попадают.
  if (window.api.getUpdateStatus) {
    window.api
      .getUpdateStatus()
      .then((status) => {
        if (!status) return;
        setUpdateStatus(formatUpdateStatus(status), status.status || 'idle', status.message || '');
        if (status.fallback) showUpdateDownloadButton(status.fallback.downloadUrl || status.fallback.pageUrl);
        if (status.status === 'downloaded' && installUpdateBtn) installUpdateBtn.style.display = 'inline-flex';
      })
      .catch(() => {});
  }
}

// ================== Умное сохранение ==================
let saveTimeout = null;
let saveDirty = false;
let saveInFlight = false;
let lastSavedJson = ''; // Для проверки реальных изменений
const bodyFileSaveTimers = new Map();

// Данные, которые реально уходят на диск. Результаты последнего запуска
// (activeCollection.results) после перезапуска нигде не показываются, но
// занимали больше половины файла, поэтому на диск они не попадают.
// Большие тела (bodyFile) в основной JSON не пишутся: они лежат отдельными
// файлами в userData/bodies, поэтому autosave не гоняет десятки мегабайт.
function buildPersistedData() {
  const persisted = {};
  Object.keys(data).forEach((key) => {
    if (key.startsWith('__')) return;
    persisted[key] = data[key];
  });
  persisted.collections = (data.collections || []).map((collection) => {
    if (!collection || typeof collection !== 'object') return collection;
    const copy = { ...collection };
    delete copy.results;
    if (Array.isArray(collection.steps) && collection.steps.some((step) => step && step.bodyFile)) {
      copy.steps = collection.steps.map((step) => {
        if (!step || !step.bodyFile) return step;
        return { ...step, body: '' };
      });
    }
    return copy;
  });
  return persisted;
}

const debouncedSave = () => {
  saveDirty = true;
  // Сбрасываем таймер на каждом изменении: раньше сохранение срабатывало
  // через 0-2 секунды после ПЕРВОГО нажатия и могло заморозить ввод.
  if (saveTimeout) clearTimeout(saveTimeout);
  saveTimeout = setTimeout(() => {
    saveTimeout = null;
    if (saveInFlight) return;
    if ('requestIdleCallback' in window) {
      requestIdleCallback(() => void doSave(), { timeout: 800 });
    } else {
      void doSave();
    }
  }, 700);
};

const doSave = async () => {
  if (saveInFlight || !saveDirty) return;
  saveDirty = false;
  try {
    ensurePlatformsShape();
    normalizeScriptPresets();
    const persisted = buildPersistedData();
    // Проверяем, изменились ли данные, и сериализуем только один раз.
    const currentJson = JSON.stringify(persisted);
    if (currentJson === lastSavedJson) return;
    saveInFlight = true;
    await saveData(persisted);
  } catch (e) {
    console.error('Save error:', e);
    toast('Ошибка сохранения: ' + e.message, 'error');
  } finally {
    saveInFlight = false;
    if (saveDirty && !saveTimeout) {
      saveTimeout = setTimeout(() => {
        saveTimeout = null;
        void doSave();
      }, 250);
    }
  }
};

// Принудительное сохранение (для важных действий)
const forceSave = async () => {
  if (saveTimeout) clearTimeout(saveTimeout);
  saveTimeout = null;
  saveDirty = false;
  try {
    await saveData();
  } catch (e) {
    toast('Ошибка сохранения: ' + e.message, 'error');
  }
};

function applyBodyFileMarkers(result) {
  const markers = result?.bodyFiles;
  if (!Array.isArray(markers) || markers.length === 0) return;
  const collections = new Map((data.collections || []).map((collection) => [collection.id, collection]));
  markers.forEach((marker) => {
    const collection = collections.get(marker.collectionId);
    const step = collection?.steps?.find((item) => item.id === marker.stepId);
    if (step && marker.bodyFile) step.bodyFile = marker.bodyFile;
  });
}

function flushBodyFileSave(step, collectionId) {
  if (!step || !window.api?.saveStepBody) return;
  const body = typeof step.body === 'string' ? step.body : '';
  if (!step.bodyFile && body.length <= LARGE_TEXT_LIMIT) return;
  const key = `${collectionId || ''}:${step.id || step.name || ''}`;
  const pending = bodyFileSaveTimers.get(key);
  if (pending?.timer) clearTimeout(pending.timer);
  bodyFileSaveTimers.delete(key);
  const savePromise = window.api
    .saveStepBody({ collectionId, stepId: step.id, body })
    .then((result) => {
      if (result?.bodyFile && step.bodyFile !== result.bodyFile) {
        step.bodyFile = result.bodyFile;
        debouncedSave();
      }
    })
    .catch((error) => console.warn('Large body save failed:', error));
  return savePromise;
}

function scheduleBodyFileSave(step, collectionId) {
  if (!step || !window.api?.saveStepBody) return;
  const body = typeof step.body === 'string' ? step.body : '';
  if (!step.bodyFile && body.length <= LARGE_TEXT_LIMIT) return;
  const key = `${collectionId || ''}:${step.id || step.name || ''}`;
  const previous = bodyFileSaveTimers.get(key);
  if (previous?.timer) clearTimeout(previous.timer);
  const timer = setTimeout(() => {
    bodyFileSaveTimers.delete(key);
    void flushBodyFileSave(step, collectionId);
  }, 500);
  bodyFileSaveTimers.set(key, { timer, step, collectionId });
}
// ================== Sidebar & Resize ==================
let isResizing = false,
  startX,
  startWidth;
resizer.addEventListener('mousedown', (e) => {
  if (sidebar.style.display === 'none') return;
  isResizing = true;
  startX = e.clientX;
  startWidth = sidebar.offsetWidth;
  document.body.style.cursor = 'col-resize';
  document.body.style.userSelect = 'none';
});
document.addEventListener('mousemove', (e) => {
  if (!isResizing) return;
  const maxSidebarWidth = Math.min(460, Math.floor(window.innerWidth * 0.32));
  const w = Math.max(240, Math.min(maxSidebarWidth, startWidth + (e.clientX - startX)));
  sidebar.style.width = w + 'px';
  sidebarWidth = w;
});
document.addEventListener('mouseup', () => {
  if (isResizing) {
    isResizing = false;
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
  }
});
function setSidebarCollapseButton(visible) {
  const label = visible ? 'Скрыть панель' : 'Показать панель';
  toggleSidebarBtn.textContent = visible ? '«' : '»';
  toggleSidebarBtn.title = label;
  toggleSidebarBtn.setAttribute('aria-label', label);
}

toggleSidebarBtn.addEventListener('click', () => {
  if (sidebar.style.display === 'none') {
    sidebar.style.display = '';
    resizer.classList.remove('hidden');
    sidebar.style.width = sidebarWidth + 'px';
    sidebarToggleBtn.style.display = 'none';
    setSidebarCollapseButton(true);
    toggleSidebarBtn.classList.remove('show');
  } else {
    sidebar.style.display = 'none';
    resizer.classList.add('hidden');
    sidebarToggleBtn.style.display = 'block';
    setSidebarCollapseButton(false);
    toggleSidebarBtn.classList.add('show');
  }
});
sidebarToggleBtn.addEventListener('click', () => {
  sidebar.style.display = '';
  resizer.classList.remove('hidden');
  sidebar.style.width = sidebarWidth + 'px';
  sidebarToggleBtn.style.display = 'none';
  setSidebarCollapseButton(true);
});

// ================== Modals ==================
closeDetailModalBtn.addEventListener('click', () => {
  detailModal.classList.remove('active');
  detailModal.style.zIndex = '';
  largeDetailPayloads.clear();
});
closeSendModalBtn.addEventListener('click', () => {
  sendRequestModal.classList.remove('active');
  currentStepForSend = null;
});
if (closeEnvManagerBtn) closeEnvManagerBtn.addEventListener('click', () => envManagerModal.classList.remove('active'));
if (closeRightPanelBtn) closeRightPanelBtn.addEventListener('click', () => rightPanel.classList.add('hidden'));
if (closeGlobalHistoryBtn)
  closeGlobalHistoryBtn.addEventListener('click', () => {
    globalHistoryModal.classList.remove('active');
    globalHistoryModal.style.zIndex = '';
  });
if (closeClearHistoryModalBtn)
  closeClearHistoryModalBtn.addEventListener('click', () => clearHistoryModal.classList.remove('active'));
if (closeModalBtn) closeModalBtn.addEventListener('click', () => jsonModal.classList.remove('active'));
if (closeCurlModalBtn) closeCurlModalBtn.addEventListener('click', () => curlModal.classList.remove('active'));

// ================== Search ==================
const SEARCH_THRESHOLD = 0.15;
function matchesCollection(col) {
  if (!searchQuery) return true;
  return collectionRelevance(col, searchQuery) > SEARCH_THRESHOLD;
}
searchInput.addEventListener('input', () => {
  searchQuery = searchInput.value.trim().toLowerCase();
  debouncedTreeRender();
});

function prepareSearchState() {
  searchExpandedFolders.clear();
  if (!searchQuery) return;
  const folders = data.folders || [];
  data.collections.forEach((col) => {
    if (matchesCollection(col)) {
      let fid = col.folderId;
      while (fid) {
        searchExpandedFolders.add(fid);
        const f = folders.find((x) => x.id === fid);
        fid = f ? f.parentId : null;
      }
    }
  });
  folders.forEach((f) => {
    if (f.name && f.name.toLowerCase().includes(searchQuery)) {
      let fid = f.id;
      while (fid) {
        searchExpandedFolders.add(fid);
        const pf = folders.find((x) => x.id === fid);
        fid = pf ? pf.parentId : null;
      }
    }
  });
}
function isFolderVisibleInSearch(fid) {
  return !searchQuery || searchExpandedFolders.has(fid);
}

// ================== Environments ==================
function ensureEnvironmentShape(env) {
  if (!env.variables) env.variables = [];
  env.variables.forEach((v) => {
    if (v.enabled === undefined) v.enabled = true;
    if (v.key === undefined) v.key = '';
    if (v.value === undefined) v.value = '';
    if (!Array.isArray(v.options)) v.options = [];
    v.options = v.options.map((option) => String(option || '').trim()).filter(Boolean);
  });
  if (!Array.isArray(env.platforms)) env.platforms = [];
  env.platforms = env.platforms
    .map((platform) => {
      if (typeof platform === 'string') return { id: generateUniqueId(), name: platform, value: platform };
      return {
        id: platform.id || generateUniqueId(),
        name: platform.name || platform.value || '',
        value: platform.value || platform.name || '',
      };
    })
    .filter((platform) => platform.value);
  if (env.activePlatformId && !env.platforms.some((platform) => platform.id === env.activePlatformId)) {
    env.activePlatformId = '';
  }
  if (env.platforms.length > 0) {
    const activePlatform = env.platforms.find((platform) => platform.id === env.activePlatformId) || env.platforms[0];
    const values = [...new Set(env.platforms.map((platform) => platform.value).filter(Boolean))];
    let platformVar = env.variables.find((variable) => variable.key === 'platform');
    if (!platformVar) {
      platformVar = { key: 'platform', value: activePlatform?.value || values[0] || '', enabled: true, options: [] };
      env.variables.push(platformVar);
    }
    platformVar.enabled = platformVar.enabled !== false;
    platformVar.options = [...new Set([...(platformVar.options || []), ...values])];
    if (!platformVar.value && activePlatform?.value) platformVar.value = activePlatform.value;
    env.platforms = [];
    env.activePlatformId = '';
  }
  return env;
}

function ensurePlatformsShape() {
  if (!Array.isArray(data.platforms)) data.platforms = [];
  data.platforms = data.platforms
    .map((platform) => {
      if (typeof platform === 'string') return { id: generateUniqueId(), name: platform, value: platform };
      return {
        id: platform.id || generateUniqueId(),
        name: platform.name || platform.value || '',
        value: platform.value || platform.name || '',
      };
    })
    .filter((platform) => platform.value);

  if (!Array.isArray(data.environments)) data.environments = [];
  data.environments.forEach(ensureEnvironmentShape);

  const activeEnv = getActiveEnvironmentRecord();
  if (activeEnv && data.platforms.length > 0) {
    if (activeEnv.platforms.length === 0) {
      activeEnv.platforms = data.platforms.map((platform) => ({ ...platform }));
      if (data.activePlatformId && activeEnv.platforms.some((platform) => platform.id === data.activePlatformId)) {
        activeEnv.activePlatformId = data.activePlatformId;
      }
    }
    data.platforms = [];
    data.activePlatformId = '';
  }
}

function getActiveEnvironmentRecord() {
  if (!data.activeEnvironmentId || !Array.isArray(data.environments)) return null;
  const env = data.environments.find((e) => e.id === data.activeEnvironmentId) || null;
  if (env) ensureEnvironmentShape(env);
  return env;
}

function getActivePlatform() {
  ensurePlatformsShape();
  const env = getActiveEnvironmentRecord();
  if (!env || !env.activePlatformId) return null;
  return env.platforms.find((platform) => platform.id === env.activePlatformId) || null;
}

function getActiveEnvironment() {
  const res = {};
  const platform = getActivePlatform();
  const env = getActiveEnvironmentRecord();
  if (env) {
    env.variables.forEach((v) => {
      if (v.enabled !== false && v.key) res[v.key] = v.value;
    });
  }
  if (platform) res.platform = platform.value;
  return res;
}

function getEnvironmentStats(env) {
  ensureEnvironmentShape(env);
  const total = env.variables.length;
  const enabled = env.variables.filter((v) => v.enabled !== false && v.key).length;
  const selectable = env.variables.filter((v) => Array.isArray(v.options) && v.options.length > 0).length;
  return { total, enabled, selectable };
}

function isSecretEnvKey(key) {
  return /(token|secret|password|passwd|pwd|api[_-]?key|authorization|bearer)/i.test(key || '');
}

async function copyToClipboard(text, label = 'Скопировано') {
  try {
    await navigator.clipboard.writeText(text);
    toast(label, 'success', 1200);
  } catch {
    toast('Не удалось скопировать', 'error');
  }
}

function makeEnvActionButton(text, title, onClick, className = 'secondary') {
  const btn = document.createElement('button');
  btn.className = className;
  btn.type = 'button';
  btn.textContent = text;
  btn.title = title;
  btn.onclick = onClick;
  return btn;
}

function updateEnvironmentSelector() {
  if (!data.environments) data.environments = [];
  data.environments.forEach(ensureEnvironmentShape);
  const selectedId = data.activeEnvironmentId || '';
  environmentSelect.innerHTML = '<option value="">No Environment</option>';
  data.environments.forEach((env) => {
    const stats = getEnvironmentStats(env);
    const o = document.createElement('option');
    o.value = env.id;
    o.textContent = `${env.name} (${stats.enabled}/${stats.total})`;
    environmentSelect.appendChild(o);
  });
  environmentSelect.value = data.environments.some((e) => e.id === selectedId) ? selectedId : '';
}

function refreshActiveEnvironmentStats() {
  const env = getActiveEnvironmentRecord();
  if (!env) return;
  const stats = getEnvironmentStats(env);
  const summary = envVarsContainer?.querySelector('.env-panel-title span');
  if (summary) summary.textContent = `${stats.enabled} активных из ${stats.total} · ${stats.selectable} списков`;
  updateEnvironmentSelector();
}

// {{platform}} хранится как обычная ENV-переменная со списком допустимых значений.
// Селектор платформы показывает именно её, иначе кнопки Add/Del писали в
// legacy-массив platforms, который тут же мигрировал и исчезал из выпадающего списка.
function getPlatformEnvVariable(env, options = {}) {
  if (!env) return null;
  ensureEnvironmentShape(env);
  let variable = env.variables.find((item) => item.key === 'platform');
  // Новое окружение не содержит platform-переменной, пока пользователь сам её
  // не добавит; для кнопки Add создаём её на месте.
  if (!variable && options.create) {
    variable = { key: 'platform', value: '', enabled: true, options: [] };
    env.variables.push(variable);
  }
  return variable || null;
}

function updatePlatformSelector() {
  if (!platformSelect) return;
  const env = getActiveEnvironmentRecord();
  const platformVar = getPlatformEnvVariable(env);
  const values = platformVar
    ? [...new Set([platformVar.value, ...(platformVar.options || [])].map((v) => (v == null ? '' : String(v))).filter(Boolean))]
    : [];

  platformSelect.innerHTML = env ? '<option value="">No Platform</option>' : '<option value="">Select environment first</option>';
  platformSelect.disabled = !env;
  if (addPlatformBtn) addPlatformBtn.disabled = !env;
  if (deletePlatformBtn) deletePlatformBtn.disabled = !env || !platformVar?.value;
  if (!env) return;

  values.forEach((value) => {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = value;
    platformSelect.appendChild(option);
  });
  platformSelect.value = platformVar?.value || '';
}

environmentSelect.addEventListener('change', () => {
  data.activeEnvironmentId = environmentSelect.value || null;
  updatePlatformSelector();
  updateStatusBar();
  debouncedSave();
  renderRightPanel();
});

if (platformSelect)
  platformSelect.addEventListener('change', () => {
    const env = getActiveEnvironmentRecord();
    if (!env) return;
    const platformVar = getPlatformEnvVariable(env);
    if (!platformVar) return;
    platformVar.value = platformSelect.value || '';
    debouncedSave();
    refreshActiveEnvironmentStats();
    toast(platformVar.value ? `Platform: ${platformVar.value}` : 'Platform disabled', 'info', 1500);
  });

if (addPlatformBtn)
  addPlatformBtn.addEventListener('click', async () => {
    const env = getActiveEnvironmentRecord();
    if (!env) {
      toast('Select environment first', 'warning');
      return;
    }
    const value = await showInputModal('Platform host prefix', '', 'ekb, msk, spb...');
    const platformValue = (value || '').trim();
    if (!platformValue) return;

    const platformVar = getPlatformEnvVariable(env, { create: true });
    if (!platformVar) {
      toast('Не удалось создать переменную platform', 'error');
      return;
    }
    const options = Array.isArray(platformVar.options) ? platformVar.options : [];
    const existingOption = options.find((option) => String(option).toLowerCase() === platformValue.toLowerCase());
    if (!existingOption) platformVar.options = [...options, platformValue];
    platformVar.value = existingOption || platformValue;
    platformVar.enabled = true;
    updatePlatformSelector();
    renderRightPanel();
    debouncedSave();
    toast(`Added platform: ${platformVar.value}`, 'success');
  });

if (deletePlatformBtn)
  deletePlatformBtn.addEventListener('click', async () => {
    const env = getActiveEnvironmentRecord();
    const platformVar = getPlatformEnvVariable(env);
    if (!env || !platformVar || !platformVar.value) {
      toast('Select platform first', 'warning');
      return;
    }
    const value = platformVar.value;
    if (!(await confirmDialog('Delete platform', `Delete platform "${value}" from "${env.name}"?`))) return;
    const options = (platformVar.options || []).filter((option) => String(option) !== String(value));
    platformVar.options = options;
    platformVar.value = options[0] || '';
    updatePlatformSelector();
    renderRightPanel();
    debouncedSave();
    toast(`Deleted platform: ${value}`, 'success');
  });

// Right Panel
if (toggleRightPanelBtn) toggleRightPanelBtn.addEventListener('click', () => rightPanel.classList.toggle('hidden'));
function renderRightPanel() {
  if (!envVarsContainer) return;
  envVarsContainer.innerHTML = '';
  const envId = data.activeEnvironmentId;
  if (!envId || !data.environments) {
    const empty = document.createElement('div');
    empty.className = 'empty-env-msg';
    empty.innerHTML = '<strong>Окружение не выбрано</strong><span>Выберите его слева или создайте новое.</span>';
    empty.appendChild(
      makeEnvActionButton('+ Создать окружение', 'Создать окружение', () => {
        envManagerModal.classList.add('active');
        newEnvNameInput?.focus();
      }),
    );
    envVarsContainer.appendChild(empty);
    return;
  }
  const env = data.environments.find((e) => e.id === envId);
  if (!env) {
    envVarsContainer.innerHTML = '<div class="empty-env-msg">Окружение не найдено</div>';
    return;
  }
  ensureEnvironmentShape(env);

  const stats = getEnvironmentStats(env);
  const head = document.createElement('div');
  head.className = 'env-panel-summary';
  const title = document.createElement('div');
  title.className = 'env-panel-title';
  title.append(txt('strong', env.name));
  title.append(txt('span', `${stats.enabled} активных из ${stats.total} · ${stats.selectable} списков`));
  const actions = document.createElement('div');
  actions.className = 'env-panel-actions';
  actions.append(
    makeEnvActionButton('+', 'Добавить переменную', () => addEnvironmentVariable(env)),
    makeEnvActionButton('⚙', 'Открыть менеджер окружений', () => {
      renderEnvList();
      envManagerModal.classList.add('active');
    }),
  );
  head.append(title, actions);
  envVarsContainer.appendChild(head);

  if (!env.variables.length) {
    const empty = document.createElement('div');
    empty.className = 'empty-env-msg compact';
    empty.textContent = 'В этом окружении пока нет переменных.';
    envVarsContainer.appendChild(empty);
  }

  // Обращаемся к самому объекту переменной, а не к индексу: панель
  // перерисовывается, и сохранённые индексы устаревают (правка уезжала
  // в чужую переменную или падала после удаления строки).
  env.variables.forEach((v) => {
    const row = document.createElement('div');
    row.className = `env-var-row${v.enabled === false ? ' disabled' : ''}`;
    const enabled = document.createElement('input');
    enabled.type = 'checkbox';
    enabled.className = 'env-var-enabled';
    enabled.checked = v.enabled !== false;
    enabled.title = 'Включить переменную';
    enabled.onchange = () => {
      v.enabled = enabled.checked;
      debouncedSave();
      renderRightPanel();
      updateEnvironmentSelector();
    };
    const kIn = document.createElement('input');
    kIn.className = 'env-var-key';
    kIn.placeholder = 'Ключ';
    kIn.value = v.key || '';
    // Значение пишем в данные сразу, а сохраняем с задержкой: иначе при
    // перерисовке панели (например, при удалении другой переменной) поле
    // показывало старое значение, хотя на диск уже ушло новое.
    const persistKey = debounce(() => {
      debouncedSave();
      refreshActiveEnvironmentStats();
    }, 300);
    kIn.addEventListener('input', () => {
      v.key = kIn.value.trim();
      persistKey();
    });
    let vIn;
    const options = Array.isArray(v.options) ? v.options : [];
    if (options.length) {
      vIn = document.createElement('select');
      const values = [...new Set([v.value, ...options].filter(Boolean))];
      values.forEach((value) => {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = value;
        vIn.appendChild(option);
      });
    } else {
      vIn = document.createElement('input');
      vIn.type = isSecretEnvKey(v.key) ? 'password' : 'text';
    }
    vIn.className = 'env-var-value';
    vIn.placeholder = 'Значение';
    vIn.value = v.value || '';
    const persistValue = debounce(() => {
      debouncedSave();
      if (options.length) refreshActiveEnvironmentStats();
    }, 300);
    vIn.addEventListener(options.length ? 'change' : 'input', () => {
      v.value = vIn.value;
      persistValue();
    });
    const copy = makeEnvActionButton('Copy', `Скопировать {{${v.key || 'key'}}}`, () => {
      if (!v.key) {
        toast('Сначала заполните ключ', 'warning');
        return;
      }
      copyToClipboard(`{{${v.key}}}`, 'Плейсхолдер скопирован');
    });
    copy.className = 'env-var-copy';
    const list = makeEnvActionButton('Options', 'Allowed values', async () => {
      const current = (v.options || []).join(', ');
      const raw = await showInputModal('Allowed values', current, 'ekb, msk, spb');
      if (raw === null) return;
      const nextOptions = raw
        .split(/[,\n]/)
        .map((value) => value.trim())
        .filter(Boolean);
      v.options = [...new Set(nextOptions)];
      if (v.options.length && !v.options.includes(v.value)) {
        v.value = v.options[0];
      }
      debouncedSave();
      renderRightPanel();
      refreshActiveEnvironmentStats();
    });
    list.className = 'env-var-copy';
    const reveal = makeEnvActionButton('Show', 'Показать/скрыть значение', () => {
      if (vIn.tagName === 'SELECT') return;
      vIn.type = vIn.type === 'password' ? 'text' : 'password';
    });
    reveal.className = 'env-var-copy';
    const rm = document.createElement('button');
    rm.className = 'env-var-remove';
    rm.textContent = 'Del';
    rm.title = 'Удалить переменную';
    rm.onclick = async () => {
      const key = v.key || 'без названия';
      if (!(await confirmDialog('Удалить переменную', `Удалить переменную "${key}" из окружения "${env.name}"?`))) return;
      const pos = env.variables.indexOf(v);
      if (pos !== -1) env.variables.splice(pos, 1);
      saveData();
      renderRightPanel();
      updateEnvironmentSelector();
    };
    const rowActions = document.createElement('div');
    rowActions.className = 'env-var-actions';
    rowActions.appendChild(copy);
    rowActions.appendChild(list);
    if (isSecretEnvKey(v.key) && vIn.tagName !== 'SELECT') rowActions.appendChild(reveal);
    rowActions.appendChild(rm);
    row.append(enabled, kIn, vIn, rowActions);
    envVarsContainer.appendChild(row);
  });
  const add = document.createElement('button');
  add.className = 'add-env-var-btn';
  add.textContent = '+ Добавить переменную';
  add.onclick = () => addEnvironmentVariable(env);
  envVarsContainer.appendChild(add);
}

function addEnvironmentVariable(env) {
  env.variables.push({ key: '', value: '', enabled: true });
  saveData();
  renderRightPanel();
  updateEnvironmentSelector();
  requestAnimationFrame(() => {
    const inputs = envVarsContainer.querySelectorAll('.env-var-key');
    inputs[inputs.length - 1]?.focus();
  });
}

// Env Manager Modal
if (manageEnvBtnGlobal)
  manageEnvBtnGlobal.addEventListener('click', () => {
    renderEnvList();
    envManagerModal.classList.add('active');
    envSearchInput?.focus();
  });
if (envSearchInput) envSearchInput.addEventListener('input', () => renderEnvList());
if (createEnvBtn) createEnvBtn.addEventListener('click', () => createEnvironmentFromInput());
if (newEnvNameInput)
  newEnvNameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') createEnvironmentFromInput();
  });

function createEnvironmentFromInput() {
  const name = newEnvNameInput.value.trim();
  if (!name) {
    toast('Введите название', 'warning');
    return;
  }
  if ((data.environments || []).some((e) => e.name.toLowerCase() === name.toLowerCase())) {
    toast('Окружение с таким названием уже есть', 'warning');
    return;
  }
  const newEnv = { id: generateUniqueId(), name, variables: [{ key: '', value: '', enabled: true }], platforms: [] };
  data.environments.push(newEnv);
  data.activeEnvironmentId = newEnv.id;
  saveData().then(() => {
    newEnvNameInput.value = '';
    renderEnvList();
    updateEnvironmentSelector();
    updatePlatformSelector();
    renderRightPanel();
    envManagerModal.classList.remove('active');
    rightPanel.classList.remove('hidden');
    toast(`Создано: ${name}`, 'success');
  });
}

function renderEnvList() {
  if (!envListContainer) return;
  envListContainer.innerHTML = '';
  const q = (envSearchInput?.value || '').trim().toLowerCase();
  const envs = (data.environments || []).filter((env) => {
    ensureEnvironmentShape(env);
    if (!q) return true;
    return (
      (env.name || '').toLowerCase().includes(q) ||
      env.variables.some((v) => (v.key || '').toLowerCase().includes(q) || (v.value || '').toLowerCase().includes(q))
    );
  });
  if (!envs.length) {
    envListContainer.innerHTML = '<div class="empty-env-msg">Окружения не найдены</div>';
    return;
  }
  envs.forEach((env) => {
    const stats = getEnvironmentStats(env);
    const div = document.createElement('div');
    div.className = `env-manager-item${env.id === data.activeEnvironmentId ? ' active' : ''}`;
    const hdr = document.createElement('div');
    hdr.className = 'env-manager-header';
    const ttl = document.createElement('div');
    ttl.className = 'env-manager-title';
    ttl.append(txt('strong', env.name));
    ttl.append(txt('span', `${stats.enabled}/${stats.total} переменных · ${stats.selectable} списков`));
    const acts = document.createElement('div');
    const selectBtn = makeEnvActionButton('Открыть', 'Выбрать и открыть переменные', () => {
      data.activeEnvironmentId = env.id;
      environmentSelect.value = env.id;
      saveData().then(() => {
        renderRightPanel();
        updateEnvironmentSelector();
        updatePlatformSelector();
        renderEnvList();
        rightPanel.classList.remove('hidden');
        toast(`Выбрано: ${env.name}`, 'success');
      });
    });
    const rename = makeEnvActionButton('Переименовать', 'Переименовать окружение', async () => {
      const next = await showInputModal('Новое название окружения', env.name);
      if (!next || next === env.name) return;
      if ((data.environments || []).some((e) => e.id !== env.id && e.name.toLowerCase() === next.toLowerCase())) {
        toast('Окружение с таким названием уже есть', 'warning');
        return;
      }
      env.name = next;
      saveData().then(() => {
        updateEnvironmentSelector();
        renderEnvList();
        renderRightPanel();
        toast('Окружение переименовано', 'success');
      });
    });
    const duplicate = makeEnvActionButton('Дублировать', 'Создать копию окружения', () => {
      const copy = {
        id: generateUniqueId(),
        name: `${env.name} copy`,
        variables: env.variables.map((v) => ({ ...v })),
        platforms: (env.platforms || []).map((platform) => ({ ...platform, id: generateUniqueId() })),
        activePlatformId: '',
      };
      data.environments.push(copy);
      data.activeEnvironmentId = copy.id;
      saveData().then(() => {
        updateEnvironmentSelector();
        updatePlatformSelector();
        renderEnvList();
        renderRightPanel();
        rightPanel.classList.remove('hidden');
        toast('Копия окружения создана', 'success');
      });
    });
    const copyAll = makeEnvActionButton('Copy JSON', 'Скопировать переменные как JSON', () => {
      const vars = {};
      env.variables.forEach((v) => {
        if (v.key) vars[v.key] = v.value || '';
      });
      copyToClipboard(JSON.stringify(vars, null, 2), 'JSON окружения скопирован');
    });
    const del = makeEnvActionButton(
      'Удалить',
      'Удалить окружение',
      async () => {
        if (await confirmDialog('Удалить окружение', `Удалить "${env.name}"?`)) {
          data.environments = data.environments.filter((e) => e.id !== env.id);
          if (data.activeEnvironmentId === env.id) {
            data.activeEnvironmentId = null;
            environmentSelect.value = '';
          }
          saveData().then(() => {
            renderEnvList();
            updateEnvironmentSelector();
            updatePlatformSelector();
            renderRightPanel();
          });
        }
      },
      'danger',
    );
    acts.append(selectBtn, rename, duplicate, copyAll, del);
    hdr.append(ttl, acts);
    div.appendChild(hdr);
    const preview = document.createElement('div');
    preview.className = 'env-manager-preview';
    const keys = env.variables
      .filter((v) => v.key)
      .slice(0, 6)
      .map((v) => `{{${v.key}}}`);
    preview.textContent = keys.length ? keys.join('  ') : 'Нет переменных';
    div.appendChild(preview);
    envListContainer.appendChild(div);
  });
}

// ================== Postman Import ==================
async function processPostmanFiles(files) {
  let cols = 0,
    folds = 0;
  files.forEach((fObj) => {
    if (!fObj || !fObj.data) return;
    let json = fObj.data;
    const cleanKeys = (obj) => {
      if (!obj || typeof obj !== 'object') return obj;
      const n = {};
      for (const k in obj) if (obj.hasOwnProperty(k)) n[k.trim()] = cleanKeys(obj[k]);
      return n;
    };
    if (Object.keys(json).some((k) => k !== k.trim())) json = cleanKeys(json);
    if (json.info && json.info.schema && json.item) {
      const rootName = json.info.name || 'Imported Collection';
      let root = data.folders.find((f) => f.name === rootName && f.parentId === null);
      let rootId;
      if (root) rootId = root.id;
      else {
        const nf = { id: generateUniqueId(), name: rootName, parentId: null, collapsed: true };
        data.folders.push(nf);
        rootId = nf.id;
        folds++;
      }
      parsePostmanItems(json.item, rootId);
      cols += countPostmanRequests(json.item);
      if (json.variable?.length) {
        const envN = `${rootName} (Env)`;
        if (!data.environments.some((e) => e.name === envN))
          data.environments.push({
            id: generateUniqueId(),
            name: envN,
            variables: json.variable.map((v) => ({ key: v.key, value: v.value, enabled: true })),
          });
      }
    } else if (json.values && json.name) {
      data.environments.push({
        id: generateUniqueId(),
        name: typeof json.name === 'string' ? json.name.trim() : json.name,
        variables: json.values.map((v) => ({
          key: typeof v.key === 'string' ? v.key.trim() : v.key || '',
          value: typeof v.value === 'string' ? v.value.trim() : v.value || '',
          enabled: v.enabled !== false,
        })),
      });
      toast(`Окружение "${json.name}" импортировано`, 'success');
    } else toast(`Файл "${fObj.fileName}" не распознан`, 'error');
  });
  saveData();
  renderTree();
  updateEnvironmentSelector();
  if (cols || folds) toast(`Импорт: ${folds} папок, ${cols} запросов`, 'success');
}
function parsePostmanItems(items, pId) {
  if (!Array.isArray(items)) return;

  // Вспомогательная функция очистки невидимых символов
  const cleanInvisibleChars = (str) => {
    if (typeof str !== 'string') return str;
    return str
      .replace(/^\uFEFF/, '')
      .replace(/[\u200B-\u200F\u2028-\u202F\uFEFF]/g, '')
      .replace(/[\u0000-\u001F\u007F-\u009F]/g, '')
      .replace(/[\u200C\u200D\u2060\u2061\u2062\u2063\u2064]/g, '')
      .replace(/[\uFFF0-\uFFFF]/g, '')
      .replace(/[\u00AD]/g, '')
      .replace(/[\u180E]/g, '');
  };

  items.forEach((it) => {
    if (it.item && Array.isArray(it.item)) {
      const nf = { id: generateUniqueId(), name: it.name || 'Folder', parentId: pId, collapsed: true };
      data.folders.push(nf);
      parsePostmanItems(it.item, nf.id);
    } else if (it.request) {
      const req = it.request;
      const step = {
        id: generateStepId(),
        name: cleanInvisibleChars(it.name || ''),
        method: (typeof req.method === 'string' ? req.method : 'GET').toUpperCase(),
        url: '',
        auth: '',
        body: '',
        documentation: '',
        activeTab: 'body',
        contentType: 'application/json',
        customHeaders: [],
      };

      // Очищаем URL
      if (typeof req.url === 'string') {
        step.url = cleanInvisibleChars(req.url);
      } else if (req.url?.raw) {
        step.url = cleanInvisibleChars(req.url.raw);
      }

      // Очищаем заголовки
      if (Array.isArray(req.header)) {
        req.header.forEach((h) => {
          if (h.disabled) return;
          const kl = h.key.toLowerCase();
          const cleanKey = cleanInvisibleChars(h.key);
          const cleanValue = cleanInvisibleChars(h.value);

          if (kl === 'authorization') {
            step.auth = cleanValue;
          } else if (kl === 'content-type') {
            step.contentType = cleanValue;
          } else {
            step.customHeaders.push({
              key: cleanKey,
              value: cleanValue,
              enabled: true,
            });
          }
        });
      }

      // Очищаем тело запроса
      if (req.body) {
        if (req.body.mode === 'raw' && req.body.raw) {
          step.body = cleanInvisibleChars(req.body.raw);
        } else if (req.body.mode === 'urlencoded' && Array.isArray(req.body.urlencoded)) {
          const o = {};
          req.body.urlencoded.forEach((u) => {
            if (!u.disabled) {
              o[cleanInvisibleChars(u.key)] = cleanInvisibleChars(u.value);
            }
          });
          step.body = JSON.stringify(o, null, 2);
        } else if (req.body.mode === 'formdata' && Array.isArray(req.body.formdata)) {
          const o = {};
          req.body.formdata.forEach((u) => {
            if (!u.disabled && u.type === 'text') {
              o[cleanInvisibleChars(u.key)] = cleanInvisibleChars(u.value);
            }
          });
          step.body = JSON.stringify(o, null, 2);
        }
      }

      data.collections.push({
        id: generateUniqueId(),
        name: step.name || 'Request',
        steps: [step],
        folderId: pId,
      });
    }
  });
}

// ================== Import Dropdown ==================
function closeSidebarFunctionMenus() {
  sidebarFunctionsMenu?.classList.remove('show');
  importDropdownMenu?.classList.remove('show');
  appDataMenu?.classList.remove('show');
}

if (sidebarFunctionsBtn) {
  sidebarFunctionsBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    sidebarFunctionsMenu?.classList.toggle('show');
    importDropdownMenu?.classList.remove('show');
    appDataMenu?.classList.remove('show');
  });
}
if (sidebarFunctionsMenu) {
  sidebarFunctionsMenu.addEventListener('click', (e) => e.stopPropagation());
}
if (globalImportBtn) {
  globalImportBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    importDropdownMenu.classList.toggle('show');
    appDataMenu?.classList.remove('show');
  });
}
if (appDataBtn) {
  appDataBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    appDataMenu.classList.toggle('show');
    importDropdownMenu?.classList.remove('show');
  });
}
document.addEventListener('click', (e) => {
  if (sidebarFunctionsMenu && !sidebarFunctionsMenu.contains(e.target) && e.target !== sidebarFunctionsBtn) {
    sidebarFunctionsMenu.classList.remove('show');
  }
  if (importDropdownMenu && !importDropdownMenu.contains(e.target) && e.target !== globalImportBtn) {
    importDropdownMenu.classList.remove('show');
  }
  if (appDataMenu && !appDataMenu.contains(e.target) && e.target !== appDataBtn) {
    appDataMenu.classList.remove('show');
  }
});
if (importFilesBtn) {
  importFilesBtn.addEventListener('click', async () => {
    closeSidebarFunctionMenus();
    const files = await window.api.openPostmanDialog();
    if (files && files.length > 0) await processPostmanFiles(files);
  });
}
if (importFolderBtn) {
  importFolderBtn.addEventListener('click', async () => {
    closeSidebarFunctionMenus();
    const files = await window.api.openPostmanFolderDialog();
    if (files && files.length > 0) await processPostmanFiles(files);
  });
}

if (scriptLabBtn) {
  scriptLabBtn.addEventListener('click', async () => {
    closeSidebarFunctionMenus();
    const nc = {
      id: generateUniqueId(),
      type: 'script',
      name: 'Новый script',
      folderId: null,
      steps: [],
      script: {
        code: `const response = await pm.sendRequest({
  method: 'GET',
  url: pm.env.get('baseUrl')
});

pm.log('Status:', response.status);
return response.data;`,
        data: '{}',
        timeout: 10000,
      },
    };
    data.collections.push(nc);
    await saveData();
    selectCollection(nc.id);
    renderTree();
  });
}

if (closeScriptLabBtn) {
  closeScriptLabBtn.addEventListener('click', () => scriptLabModal?.classList.remove('active'));
}

if (formatScriptLabBtn) {
  formatScriptLabBtn.addEventListener('click', formatScriptLabCode);
}

if (runScriptLabBtn) {
  runScriptLabBtn.addEventListener('click', async () => {
    if (!window.api.runScriptLab) return;
    runScriptLabBtn.disabled = true;
    scriptLabOutput.textContent = 'Выполнение...';
    try {
      const result = await window.api.runScriptLab(
        getScriptLabCode(),
        scriptLabData.value,
        getActiveEnvironment(),
        clampScriptTimeout(scriptLabTimeout.value, 10000),
      );
      if (result.environment) applyRuntimeEnvironmentValues(result.environment);
      const output = {
        success: result.success,
        error: result.error || null,
        logs: result.logs || [],
        result: result.result,
      };
      scriptLabOutput.textContent = JSON.stringify(output, null, 2);
      toast(result.success ? 'Script выполнен' : 'Script завершился ошибкой', result.success ? 'success' : 'error');
    } catch (e) {
      scriptLabOutput.textContent = e.stack || e.message;
      toast('Ошибка Script Lab: ' + e.message, 'error');
    } finally {
      runScriptLabBtn.disabled = false;
    }
  });
}

if (exportAppDataBtn) {
  exportAppDataBtn.addEventListener('click', async () => {
    closeSidebarFunctionMenus();
    try {
      await saveData();
      const res = await window.api.exportAppBackup({
        theme: localStorage.getItem('ab-runner-theme') || 'dark',
        openTabsLimit,
      });
      if (res?.success) {
        toast('Backup сохранён', 'success');
      } else if (!res?.cancelled) {
        toast('Ошибка экспорта: ' + (res?.error || 'неизвестная ошибка'), 'error');
      }
    } catch (e) {
      toast('Ошибка экспорта: ' + e.message, 'error');
    }
  });
}

if (importAppDataBtn) {
  importAppDataBtn.addEventListener('click', async () => {
    closeSidebarFunctionMenus();
    const ok = await confirmDialog(
      'Восстановить backup',
      'Текущие коллекции, окружения и история будут заменены данными из backup-файла. Продолжить?'
    );
    if (!ok) return;

    try {
      const res = await window.api.importAppBackup();
      if (!res?.success) {
        if (!res?.cancelled) toast('Ошибка импорта: ' + (res?.error || 'неизвестная ошибка'), 'error');
        return;
      }

      if (res.settings?.theme) localStorage.setItem('ab-runner-theme', res.settings.theme);
      if (res.settings?.openTabsLimit) setOpenTabsLimit(res.settings.openTabsLimit);
      activeCollectionId = null;
      activeCollection = null;
      openTabs = [];
      syncOpenTabsState();
      collectionEditorEl.style.display = 'none';
      emptyStateEl.style.display = 'block';
      renderTabs();
      await loadData();
      const c = res.counts || {};
      toast(
        `Backup восстановлен: ${c.collections || 0} коллекций, ${c.environments || 0} окружений, ${c.scriptPresets || 0} пресетов`,
        'success',
      );
    } catch (e) {
      toast('Ошибка импорта: ' + e.message, 'error');
    }
  });
}

// ================== Tree Rendering ==================
function renderFolderChildren(folderId, container, level) {
  const folders = data.folders || [],
    collections = data.collections || [];
  folders
    .filter((f) => f.parentId === folderId)
    .forEach((folder) => {
      if (!isFolderVisibleInSearch(folder.id)) return;
      const isExp = searchQuery && searchExpandedFolders.has(folder.id);
      const isCol = isExp ? false : folder.collapsed;
      const div = document.createElement('div');
      div.className = 'folder-item' + (isCol ? ' collapsed' : '');
      div.dataset.folderId = folder.id;
      div.draggable = true;
      div.style.paddingLeft = level * 16 + 'px';
      const nm = txt('span', folder.name || 'Без названия', 'folder-name');
      const acts = document.createElement('div');
      acts.className = 'folder-actions';
      const addB = document.createElement('button');
      addB.className = 'folder-add-collection-btn';
      addB.title = 'Добавить коллекцию';
      addB.textContent = '+';
      const delB = document.createElement('button');
      delB.className = 'delete-folder-btn';
      delB.textContent = '✕';
      acts.append(addB, delB);
      div.append(nm, acts);
      div.addEventListener('contextmenu', (e) => showFolderContextMenu(e, folder));
      const child = document.createElement('div');
      child.className = 'folder-children' + (isCol ? ' collapsed' : '');
      child.dataset.folderId = folder.id;
      container.append(div, child);
      if (isCol) {
        // Свёрнутые папки не строят DOM детей: дерево с сотнями коллекций
        // остаётся лёгким, содержимое создаётся при первом раскрытии.
        child.dataset.lazy = '1';
      } else {
        renderFolderContents(folder.id, child, level + 1);
        child.dataset.rendered = '1';
      }
      div.addEventListener('click', (e) => {
        if (
          e.target.classList.contains('delete-folder-btn') ||
          e.target.classList.contains('folder-add-collection-btn')
        )
          return;

        // При поиске не трогаем папки
        if (searchQuery && searchExpandedFolders.has(folder.id)) return;

        // ОПТИМИЗАЦИЯ: toggle БЕЗ ререндера всего дерева
        folder.collapsed = !folder.collapsed;

        // Toggle классов напрямую (быстро)
        div.classList.toggle('collapsed', folder.collapsed);
        const childEl = div.nextElementSibling; // folder-children
        if (childEl && childEl.classList.contains('folder-children')) {
          childEl.classList.toggle('collapsed', folder.collapsed);
          if (!folder.collapsed && childEl.dataset.lazy === '1') {
            renderFolderContents(folder.id, childEl, level + 1);
            childEl.dataset.lazy = '';
            childEl.dataset.rendered = '1';
          }
        }

        // Сохраняем в фоне через requestIdleCallback
        if ('requestIdleCallback' in window) {
          requestIdleCallback(() => saveData());
        } else {
          setTimeout(() => saveData(), 100);
        }
      });
      div.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/plain', 'folder:' + folder.id);
        e.dataTransfer.effectAllowed = 'move';
        div.classList.add('dragging');
      });
      div.addEventListener('dragend', () => div.classList.remove('dragging'));
      div.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!e.dataTransfer.types.includes('text/plain')) return;
        div.classList.add('drag-over');
        e.dataTransfer.dropEffect = 'move';
      });
      div.addEventListener('dragleave', (e) => {
        if (!div.contains(e.relatedTarget)) div.classList.remove('drag-over');
      });
      div.addEventListener('drop', (e) => {
        e.preventDefault();
        e.stopPropagation();
        div.classList.remove('drag-over');
        const d = e.dataTransfer.getData('text/plain');
        if (d === 'folder:' + folder.id) return;
        handleDropOnFolder(d, folder.id);
      });
      child.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!e.dataTransfer.types.includes('text/plain')) return;
        child.classList.add('drag-over');
        div.classList.add('drag-over');
        e.dataTransfer.dropEffect = 'move';
      });
      child.addEventListener('dragleave', (e) => {
        if (!child.contains(e.relatedTarget)) {
          child.classList.remove('drag-over');
          div.classList.remove('drag-over');
        }
      });
      child.addEventListener('drop', (e) => {
        e.preventDefault();
        e.stopPropagation();
        child.classList.remove('drag-over');
        div.classList.remove('drag-over');
        const d = e.dataTransfer.getData('text/plain');
        if (d === 'folder:' + folder.id) return;
        handleDropOnFolder(d, folder.id);
      });
      delB.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (await confirmDialog('Удалить папку', `Удалить "${folder.name}" и всё содержимое?`)) {
          const toDel = [];
          const collect = (pid) => {
            data.folders
              .filter((f) => f.parentId === pid)
              .forEach((f) => {
                toDel.push(f.id);
                collect(f.id);
              });
          };
          collect(folder.id);
          const ids = [folder.id, ...toDel];

          const collectionsInFolders = data.collections.filter((c) => ids.includes(c.folderId));
          const collectionIdsInFolders = collectionsInFolders.map((c) => c.id);

          data.collections = data.collections.filter((c) => !ids.includes(c.folderId));
          data.folders = data.folders.filter((f) => !ids.includes(f.id));

          // Remove closed collections from tabs
          openTabs = openTabs.filter((t) => !collectionIdsInFolders.includes(t.id));
          syncOpenTabsState();
          renderTabs();

          if (activeCollectionId && collectionIdsInFolders.includes(activeCollectionId)) {
            if (openTabs.length > 0) {
              selectCollection(openTabs[0].id);
            } else {
              activeCollectionId = null;
              activeCollection = null;
              syncOpenTabsState();
              showEmptyState();
            }
          }
          await saveData();
          renderTree();
          toast('Папка удалена', 'success');
        }
      });
      addB.addEventListener('click', async (e) => {
        e.stopPropagation();
        const nc = { id: generateUniqueId(), name: 'Новая коллекция', steps: [], folderId: folder.id };
        data.collections.push(nc);
        await saveData();
        selectCollection(nc.id);
        renderTree();
      });
    });
  const filteredCollections = collections
    .filter((c) => c.folderId === folderId && matchesCollection(c))
    .map((col) => ({ col, score: collectionRelevance(col, searchQuery) }))
    .sort((a, b) => b.score - a.score)
    .map((item) => item.col);
  filteredCollections.forEach((col) => renderCollectionItem(col, container, level + 1));
}
function handleDropOnFolder(d, target) {
  if (!d) return;
  if (d.startsWith('col:')) moveCollectionToFolder(d.slice(4), target);
  else if (d.startsWith('folder:')) {
    const fid = d.slice(7);
    if (fid !== target && !isDescendant(target, fid)) moveFolderToFolder(fid, target);
  }
}
function isDescendant(fid, anc) {
  const f = data.folders.find((x) => x.id === fid);
  if (!f) return false;
  if (f.parentId === anc) return true;
  if (!f.parentId) return false;
  return isDescendant(f.parentId, anc);
}
function renderFolderContents(fid, c, l) {
  renderFolderChildren(fid, c, l);
}

let treeListeners = false;
let lastStatusBarText = '—';

function updateStatusBar() {
  const env = getActiveEnvironmentRecord();
  const envEl = document.getElementById('statusBarEnv');
  const collectionEl = document.getElementById('statusBarCollection');
  const countsEl = document.getElementById('statusBarCounts');
  if (envEl) envEl.textContent = t('status.env', { name: env?.name || 'No Environment' });
  if (collectionEl) collectionEl.textContent = t('status.collection', { name: activeCollection?.name || '—' });
  if (countsEl) {
    const collections = (data.collections || []).length;
    const steps = (data.collections || []).reduce((sum, collection) => sum + (collection.steps?.length || 0), 0);
    countsEl.textContent = t('status.counts', { collections, steps });
  }
}

function setStatusBarRunner(text) {
  const el = document.getElementById('statusBarRunner');
  if (el) el.textContent = text;
}

function setStatusBarLast(text) {
  lastStatusBarText = text;
  const el = document.getElementById('statusBarLast');
  if (el) el.textContent = t('status.last', { text });
}

function renderTree() {
  prepareSearchState();
  if (collectionsCount) collectionsCount.textContent = String((data.collections || []).length);
  treeContainer.innerHTML = '';
  if (searchQuery) {
    renderSearchResults();
  } else {
    renderFolderChildren(null, treeContainer, 0);
  }
  if (!treeListeners) {
    treeListeners = true;
    treeContainer.addEventListener('dragover', (e) => {
      e.preventDefault();
      treeContainer.classList.add('drag-over-root');
      e.dataTransfer.dropEffect = 'move';
    });
    treeContainer.addEventListener('dragleave', (e) => {
      if (!treeContainer.contains(e.relatedTarget)) treeContainer.classList.remove('drag-over-root');
    });
    treeContainer.addEventListener('drop', (e) => {
      if (e.target === treeContainer) {
        e.preventDefault();
        treeContainer.classList.remove('drag-over-root');
        const d = e.dataTransfer.getData('text/plain');
        if (d.startsWith('col:')) moveCollectionToFolder(d.slice(4), null);
        else if (d.startsWith('folder:')) moveFolderToFolder(d.slice(7), null);
      }
    });
  }
  updateStatusBar();
}
// Перерисовка дерева — самая дорогая операция в интерфейсе (сотни узлов),
// поэтому из обработчиков ввода её вызываем с задержкой.
const debouncedTreeRender = debounce(() => renderTree(), 250);

function renderSearchResults() {
  const allCollections = data.collections || [];
  const folders = data.folders || [];
  const results = allCollections
    .filter((col) => matchesCollection(col))
    .map((col) => {
      let folderPath = '';
      let currentFolderId = col.folderId;
      const pathParts = [];
      while (currentFolderId) {
        const folder = folders.find((f) => f.id === currentFolderId);
        if (folder) {
          pathParts.unshift(folder.name);
          currentFolderId = folder.parentId;
        } else break;
      }
      folderPath = pathParts.join(' / ');
      return { col, score: collectionRelevance(col, searchQuery), folderPath };
    })
    .sort((a, b) => b.score - a.score);
  results.forEach((result) => renderCollectionItemWithFolder(result.col, treeContainer, result.folderPath));
}
function duplicateStep(step, idx) {
  if (!activeCollection || !step) return;
  const copy = JSON.parse(JSON.stringify(step));
  copy.id = generateStepId();
  copy.name = `${step.name || `Шаг ${idx + 1}`} (копия)`;
  activeCollection.steps.splice(idx + 1, 0, copy);
  saveData();
  renderSteps();
  toast('Шаг скопирован', 'success');
}

function duplicateCollection(collection) {
  if (!collection) return;
  const copy = JSON.parse(JSON.stringify(collection));
  copy.id = generateUniqueId();
  copy.name = `${collection.name || 'Без названия'} (копия)`;
  copy.steps = Array.isArray(copy.steps) ? copy.steps.map((s) => ({ ...s, id: generateStepId() })) : [];
  delete copy.results;
  const index = data.collections.findIndex((c) => c.id === collection.id);
  data.collections.splice(index >= 0 ? index + 1 : data.collections.length, 0, copy);
  if (searchQuery) {
    searchQuery = '';
    searchInput.value = '';
  }
  saveData();
  renderTree();
  selectCollection(copy.id);
  toast('Коллекция скопирована', 'success');
}
// ================== Undo, context menus and command palette ==================
let undoTimer = null;
let pendingUndo = null;
let activeContextMenu = null;

const undoBar = document.getElementById('undoBar');
const undoBarText = document.getElementById('undoBarText');
const undoBarBtn = document.getElementById('undoBarBtn');
const undoBarCloseBtn = document.getElementById('undoBarCloseBtn');
const commandPalette = document.getElementById('commandPalette');
const commandPaletteInput = document.getElementById('commandPaletteInput');
const commandPaletteList = document.getElementById('commandPaletteList');

let allPaletteItems = [];
let paletteItems = [];
let paletteIndex = 0;

function hideUndoBar() {
  if (undoTimer) clearTimeout(undoTimer);
  undoTimer = null;
  pendingUndo = null;
  if (undoBar) undoBar.hidden = true;
}

function showUndoBar(message, action) {
  if (!undoBar || !undoBarBtn) return;
  if (undoTimer) clearTimeout(undoTimer);
  pendingUndo = action;
  undoBarText.textContent = message;
  undoBar.hidden = false;
  undoTimer = setTimeout(hideUndoBar, 9000);
}

if (undoBarBtn) {
  undoBarBtn.addEventListener('click', () => {
    const action = pendingUndo;
    hideUndoBar();
    if (action) action();
  });
}
if (undoBarCloseBtn) undoBarCloseBtn.addEventListener('click', hideUndoBar);

function closeContextMenu() {
  if (activeContextMenu) {
    activeContextMenu.remove();
    activeContextMenu = null;
  }
  document.removeEventListener('mousedown', onContextMenuOutside, true);
  document.removeEventListener('keydown', onContextMenuKey, true);
}

function onContextMenuOutside(event) {
  if (activeContextMenu && !activeContextMenu.contains(event.target)) closeContextMenu();
}

function onContextMenuKey(event) {
  if (event.key === 'Escape') {
    event.preventDefault();
    event.stopPropagation();
    closeContextMenu();
  }
}

function showContextMenu(event, items) {
  event.preventDefault();
  event.stopPropagation();
  closeContextMenu();
  const menu = document.createElement('div');
  menu.className = 'context-menu';
  items.forEach((item) => {
    if (item.separator) {
      const separator = document.createElement('div');
      separator.className = 'context-menu-separator';
      menu.appendChild(separator);
      return;
    }
    const row = document.createElement('div');
    row.className = 'context-menu-item' + (item.danger ? ' danger' : '');
    row.textContent = item.label;
    row.addEventListener('click', (clickEvent) => {
      clickEvent.stopPropagation();
      closeContextMenu();
      if (typeof item.run === 'function') item.run();
    });
    menu.appendChild(row);
  });
  document.body.appendChild(menu);
  const rect = menu.getBoundingClientRect();
  const position = clampContextMenuPosition({
    x: event.clientX,
    y: event.clientY,
    width: rect.width,
    height: rect.height,
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
  });
  menu.style.left = `${position.left}px`;
  menu.style.top = `${position.top}px`;
  activeContextMenu = menu;
  setTimeout(() => {
    document.addEventListener('mousedown', onContextMenuOutside, true);
    document.addEventListener('keydown', onContextMenuKey, true);
  }, 0);
}

function selectorValue(value) {
  return window.CSS?.escape ? CSS.escape(String(value)) : String(value).replace(/["\\]/g, '\\$&');
}

function clickElement(selector) {
  const element = document.querySelector(selector);
  if (element) element.click();
}

async function renameCollection(collection) {
  const name = await showInputModal('Новое название', collection.name || '');
  if (!name || name === collection.name) return;
  collection.name = name;
  updateOpenTabName(collection);
  await saveData();
  renderTree();
  if (activeCollectionId === collection.id) collectionNameInput.value = collection.name;
  toast('Переименовано', 'success');
}

async function renameFolder(folder) {
  const name = await showInputModal('Новое название папки', folder.name || '');
  if (!name || name === folder.name) return;
  folder.name = name;
  await saveData();
  renderTree();
  toast('Папка переименована', 'success');
}

async function deleteCollection(collection) {
  if (!(await confirmDialog('Удалить коллекцию', 'Удалить эту коллекцию?'))) return;
  const index = data.collections.findIndex((item) => item.id === collection.id);
  if (index === -1) return;
  const removed = data.collections[index];
  const removedTabs = openTabs.filter((tab) => tab.id === removed.id).map((tab) => ({ ...tab }));
  const wasActive = activeCollectionId === removed.id;
  const tabIndex = openTabs.findIndex((tab) => tab.id === removed.id);
  data.collections.splice(index, 1);
  if (tabIndex !== -1) openTabs.splice(tabIndex, 1);
  if (wasActive) {
    if (openTabs.length > 0) {
      const nextIndex = tabIndex >= 0 ? Math.min(tabIndex, openTabs.length - 1) : 0;
      selectCollection(openTabs[nextIndex].id);
    } else {
      activeCollectionId = null;
      activeCollection = null;
      syncOpenTabsState();
      showEmptyState();
    }
  }
  syncOpenTabsState();
  renderTabs();
  saveData();
  renderTree();
  toast('Коллекция удалена', 'success');
  showUndoBar(`Коллекция «${removed.name || 'Без названия'}» удалена`, () => {
    if (!data.collections.some((item) => item.id === removed.id)) {
      data.collections.splice(Math.min(index, data.collections.length), 0, removed);
    }
    removedTabs.forEach((tab) => {
      if (!openTabs.some((item) => item.id === tab.id)) openTabs.push(tab);
    });
    syncOpenTabsState();
    renderTabs();
    saveData();
    renderTree();
    selectCollection(removed.id);
    toast('Коллекция восстановлена', 'success');
  });
}

async function deleteStep(step, index) {
  if (!activeCollection) return;
  if (!(await confirmDialog('Удалить шаг', 'Удалить этот шаг?'))) return;
  const collectionId = activeCollection.id;
  const removed = activeCollection.steps.splice(index, 1)[0];
  saveData();
  renderSteps();
  toast('Шаг удалён', 'success');
  showUndoBar(`Шаг «${removed?.name || 'Без названия'}» удалён`, () => {
    const target = data.collections.find((item) => item.id === collectionId);
    if (!target || !removed) return;
    target.steps.splice(Math.min(index, target.steps.length), 0, removed);
    saveData();
    renderTree();
    if (activeCollectionId === collectionId) renderSteps();
    toast('Шаг восстановлен', 'success');
  });
}

function showCollectionContextMenu(event, collection) {
  showContextMenu(event, [
    { label: 'Открыть', run: () => selectCollection(collection.id) },
    { label: 'Переименовать', run: () => renameCollection(collection) },
    { label: 'Дублировать', run: () => duplicateCollection(collection) },
    { label: 'Экспорт в Postman', run: () => exportPostmanCollection(collection) },
    { separator: true },
    { label: 'Удалить', danger: true, run: () => deleteCollection(collection) },
  ]);
}

function showFolderContextMenu(event, folder) {
  showContextMenu(event, [
    {
      label: 'Новая коллекция',
      run: () =>
        clickElement(`.folder-item[data-folder-id="${selectorValue(folder.id)}"] .folder-add-collection-btn`),
    },
    { label: 'Переименовать', run: () => renameFolder(folder) },
    { separator: true },
    {
      label: 'Удалить папку',
      danger: true,
      run: () => clickElement(`.folder-item[data-folder-id="${selectorValue(folder.id)}"] .delete-folder-btn`),
    },
  ]);
}

function showStepContextMenu(event, step, index, card) {
  showContextMenu(event, [
    {
      label: step.enabled === false ? 'Включить в Runner' : 'Отключить в Runner',
      run: () => card.querySelector('.step-enabled-toggle')?.click(),
    },
    { label: 'Дублировать', run: () => duplicateStep(step, index) },
    { separator: true },
    { label: 'Удалить', danger: true, run: () => deleteStep(step, index) },
  ]);
}

function uniqueCollectionName(name) {
  const base = String(name || 'OpenAPI').trim() || 'OpenAPI';
  if (!data.collections.some((collection) => collection.name === base)) return base;
  let index = 2;
  while (data.collections.some((collection) => collection.name === `${base} (${index})`)) index += 1;
  return `${base} (${index})`;
}

function importOpenApi() {
  const input = document.getElementById('openApiFileInput');
  if (!input) {
    toast('Поле выбора OpenAPI-файла недоступно', 'error');
    return;
  }
  input.value = '';
  input.click();
}

let openApiImportRunning = false;

async function handleOpenApiFiles(files) {
  if (!files || files.length === 0 || openApiImportRunning) return;
  openApiImportRunning = true;
  try {
    let collectionsAdded = 0;
    let stepsAdded = 0;
    let firstCollectionId = null;
    for (const file of files) {
      try {
        const text = await file.text();
        const parsed = await window.api.parseOpenApi(text);
        if (!parsed?.success) {
          toast(`${file.name}: ${parsed?.error || 'не удалось разобрать документ'}`, 'error', 6000);
          continue;
        }
        const built = buildCollectionFromOpenApi(parsed.data, {
          fallbackName: file.name.replace(/\.(json|ya?ml)$/i, ''),
        });
        if (built.steps.length === 0) {
          toast(`${file.name}: в документе нет операций`, 'warning', 5000);
          continue;
        }
        const collection = {
          id: generateUniqueId(),
          name: uniqueCollectionName(built.name),
          folderId: null,
          steps: built.steps.map((step) => ({ ...step, id: generateStepId() })),
          results: [],
        };
        data.collections.push(collection);
        collectionsAdded += 1;
        stepsAdded += collection.steps.length;
        if (!firstCollectionId) firstCollectionId = collection.id;
      } catch (e) {
        toast(`${file.name}: ${e.message}`, 'error', 6000);
      }
    }
    if (collectionsAdded === 0) {
      toast('OpenAPI: ничего не импортировано', 'warning', 4000);
      return;
    }
    await saveData();
    renderTree();
    selectCollection(firstCollectionId);
    toast(`Импорт OpenAPI: коллекций ${collectionsAdded}, шагов ${stepsAdded}`, 'success', 4000);
  } finally {
    openApiImportRunning = false;
    const input = document.getElementById('openApiFileInput');
    if (input) input.value = '';
  }
}

const openApiFileInput = document.getElementById('openApiFileInput');
if (openApiFileInput) {
  openApiFileInput.addEventListener('change', () => {
    void handleOpenApiFiles([...openApiFileInput.files]);
  });
}
const importOpenApiBtn = document.getElementById('importOpenApiBtn');
if (importOpenApiBtn) importOpenApiBtn.addEventListener('click', () => importOpenApi());

let wsClient = null;

function appendWebSocketLog(kind, text) {
  const log = document.getElementById('webSocketLog');
  if (!log) return;
  const row = document.createElement('div');
  row.className = `ws-log-row ws-${kind}`;
  const time = new Date().toLocaleTimeString();
  const arrow = kind === 'in' ? '←' : kind === 'out' ? '→' : '·';
  row.textContent = `[${time}] ${arrow} ${String(text)}`;
  log.appendChild(row);
  while (log.children.length > 500) log.firstElementChild.remove();
  log.scrollTop = log.scrollHeight;
}

function setWebSocketStatus(text, cls = '') {
  const status = document.getElementById('webSocketStatus');
  if (!status) return;
  status.textContent = text;
  status.className = `ws-status${cls ? ' ' + cls : ''}`;
}

function updateWebSocketButtons(state) {
  const connect = document.getElementById('webSocketConnectBtn');
  const disconnect = document.getElementById('webSocketDisconnectBtn');
  const send = document.getElementById('webSocketSendBtn');
  if (connect) connect.disabled = state === 'connecting' || state === 'open';
  if (disconnect) disconnect.disabled = !(state === 'connecting' || state === 'open');
  if (send) send.disabled = state !== 'open';
}

function openWebSocketModal() {
  const modal = document.getElementById('webSocketModal');
  if (!modal) return;
  modal.classList.add('active');
  const urlInput = document.getElementById('webSocketUrlInput');
  if (urlInput && !urlInput.value) {
    urlInput.value = localStorage.getItem('abRunnerWsUrl') || '';
  }
  updateWebSocketButtons(wsClient ? wsClient.state : 'closed');
  urlInput?.focus();
}

function closeWebSocketModal() {
  const modal = document.getElementById('webSocketModal');
  if (wsClient) {
    const current = wsClient;
    wsClient = null;
    current.close();
  }
  modal?.classList.remove('active');
  setWebSocketStatus('Не подключено');
  updateWebSocketButtons('closed');
}

function connectWebSocket() {
  let url;
  try {
    url = normalizeWebSocketUrl(document.getElementById('webSocketUrlInput')?.value);
  } catch (e) {
    toast(e.message, 'error');
    return;
  }
  if (wsClient) {
    const current = wsClient;
    wsClient = null;
    current.close();
  }
  setWebSocketStatus('Подключение…');
  updateWebSocketButtons('connecting');
  appendWebSocketLog('system', `Подключение к ${url}`);
  try {
    wsClient = createWebSocketClient({
      url,
      onOpen: () => {
        localStorage.setItem('abRunnerWsUrl', url);
        setWebSocketStatus('Подключено', 'connected');
        updateWebSocketButtons('open');
        appendWebSocketLog('system', 'Соединение открыто');
      },
      onMessage: (data) => appendWebSocketLog('in', data),
      onError: () => {
        setWebSocketStatus('Ошибка соединения', 'error');
        appendWebSocketLog('system', 'Ошибка WebSocket');
      },
      onClose: (event, byUser) => {
        wsClient = null;
        appendWebSocketLog(
          'system',
          `Соединение закрыто (${event.code}${event.reason ? ': ' + event.reason : ''})`,
        );
        setWebSocketStatus(byUser ? 'Отключено' : 'Соединение закрыто');
        updateWebSocketButtons('closed');
      },
    });
  } catch (e) {
    setWebSocketStatus('Ошибка соединения', 'error');
    updateWebSocketButtons('closed');
    appendWebSocketLog('system', e.message);
    toast(e.message, 'error');
  }
}

function sendWebSocketMessage() {
  const input = document.getElementById('webSocketMessageInput');
  const text = input?.value ?? '';
  if (!text) return;
  if (!wsClient || wsClient.state !== 'open') {
    toast('Сначала подключитесь к WebSocket', 'warning', 3000);
    return;
  }
  try {
    wsClient.send(text);
    appendWebSocketLog('out', text);
    if (input) input.value = '';
  } catch (e) {
    toast(e.message, 'error');
  }
}

const webSocketBtn = document.getElementById('webSocketBtn');
if (webSocketBtn) webSocketBtn.addEventListener('click', () => openWebSocketModal());
document.getElementById('closeWebSocketModalBtn')?.addEventListener('click', () => closeWebSocketModal());
document.getElementById('webSocketConnectBtn')?.addEventListener('click', () => connectWebSocket());
document.getElementById('webSocketDisconnectBtn')?.addEventListener('click', () => {
  if (wsClient) wsClient.close();
});
document.getElementById('webSocketSendBtn')?.addEventListener('click', () => sendWebSocketMessage());
document.getElementById('webSocketClearBtn')?.addEventListener('click', () => {
  const log = document.getElementById('webSocketLog');
  if (log) log.innerHTML = '';
});
document.getElementById('webSocketMessageInput')?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    sendWebSocketMessage();
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && document.getElementById('webSocketModal')?.classList.contains('active')) {
    closeWebSocketModal();
  }
});

function openGrpcModal() {
  const modal = document.getElementById('grpcModal');
  if (!modal) return;
  modal.classList.add('active');
  const urlInput = document.getElementById('grpcUrlInput');
  const methodInput = document.getElementById('grpcMethodInput');
  if (urlInput && !urlInput.value) urlInput.value = localStorage.getItem('abRunnerGrpcUrl') || '';
  if (methodInput && !methodInput.value) methodInput.value = localStorage.getItem('abRunnerGrpcMethod') || '';
  document.getElementById('grpcStatus').textContent = '';
  document.getElementById('grpcStatus').className = 'grpc-status';
  (urlInput || document.getElementById('grpcProtoInput'))?.focus();
}

function closeGrpcModal() {
  document.getElementById('grpcModal')?.classList.remove('active');
}

async function invokeGrpc() {
  const status = document.getElementById('grpcStatus');
  const response = document.getElementById('grpcResponse');
  const button = document.getElementById('grpcInvokeBtn');
  const url = document.getElementById('grpcUrlInput')?.value || '';
  const method = document.getElementById('grpcMethodInput')?.value || '';
  const protoText = document.getElementById('grpcProtoInput')?.value || '';
  const message = document.getElementById('grpcMessageInput')?.value || '{}';
  const metadata = document.getElementById('grpcMetadataInput')?.value || '';
  const secure = document.getElementById('grpcTlsInput')?.checked === true;
  if (!protoText.trim()) {
    toast('Загрузите .proto файл', 'warning', 3000);
    return;
  }
  if (status) {
    status.textContent = 'Вызов…';
    status.className = 'grpc-status';
  }
  if (response) response.textContent = '';
  if (button) button.disabled = true;
  try {
    const result = await window.api.grpcUnary({
      url,
      method,
      protoText,
      message,
      metadata,
      secure,
      timeout: 30000,
    });
    if (result?.success) {
      localStorage.setItem('abRunnerGrpcUrl', url);
      localStorage.setItem('abRunnerGrpcMethod', method);
      if (status) status.textContent = `OK · ${result.timeMs} мс`;
      if (response) response.textContent = result.response;
    } else {
      if (status) {
        status.textContent = 'Ошибка';
        status.className = 'grpc-status error';
      }
      if (response) {
        response.textContent = [
          result?.error,
          result?.code !== undefined ? `code: ${result.code}` : '',
          result?.details ? `details: ${result.details}` : '',
        ]
          .filter(Boolean)
          .join('\n');
      }
      toast(result?.error || 'Ошибка gRPC', 'error');
    }
  } catch (e) {
    if (status) {
      status.textContent = 'Ошибка';
      status.className = 'grpc-status error';
    }
    if (response) response.textContent = e.message;
    toast(e.message, 'error');
  } finally {
    if (button) button.disabled = false;
  }
}

const grpcBtn = document.getElementById('grpcBtn');
if (grpcBtn) grpcBtn.addEventListener('click', () => openGrpcModal());
document.getElementById('closeGrpcModalBtn')?.addEventListener('click', () => closeGrpcModal());
document.getElementById('grpcInvokeBtn')?.addEventListener('click', () => invokeGrpc());
document.getElementById('grpcLoadProtoBtn')?.addEventListener('click', () => {
  const input = document.getElementById('grpcProtoFileInput');
  if (input) {
    input.value = '';
    input.click();
  }
});
document.getElementById('grpcProtoFileInput')?.addEventListener('change', async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const textarea = document.getElementById('grpcProtoInput');
    if (textarea) textarea.value = text;
    const status = document.getElementById('grpcStatus');
    if (status) {
      status.textContent = file.name;
      status.className = 'grpc-status';
    }
  } catch (e) {
    toast('Не удалось прочитать .proto: ' + e.message, 'error');
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && document.getElementById('grpcModal')?.classList.contains('active')) {
    closeGrpcModal();
  }
});

async function exportPostmanCollection(targetCollection = activeCollection) {
  if (!targetCollection) {
    toast('Откройте коллекцию для экспорта', 'warning', 3000);
    return;
  }
  try {
    const collection = buildPostmanCollection(targetCollection);
    const saved = await window.api.saveResponseFile(
      JSON.stringify(collection, null, 2),
      postmanFileName(targetCollection.name),
    );
    if (saved?.success) toast('Коллекция экспортирована в Postman', 'success', 3000);
    else if (saved?.error) toast('Не удалось сохранить коллекцию: ' + saved.error, 'error');
  } catch (e) {
    toast('Ошибка экспорта: ' + e.message, 'error');
  }
}

async function exportDiagnostics() {
  try {
    const result = await window.api.getDiagnostics?.();
    if (!result?.success) {
      toast('Не удалось собрать диагностику', 'error');
      return;
    }
    const saved = await window.api.saveResponseFile(result.report, 'ab-runner-diagnostics.txt');
    if (saved?.success) toast('Диагностика сохранена', 'success', 3000);
    else if (saved?.error) toast('Не удалось сохранить диагностику: ' + saved.error, 'error');
  } catch (e) {
    toast('Ошибка диагностики: ' + e.message, 'error');
  }
}

function getCommandItems() {
  const actions = [
    { label: 'Новый запрос', hint: 'Ctrl+N', group: 'Действия', run: () => newRootCollectionBtn.click() },
    { label: 'Новая папка', hint: 'Ctrl+Shift+N', group: 'Действия', run: () => newFolderBtn.click() },
    { label: 'Импорт Postman', group: 'Действия', run: () => importFilesBtn.click() },
    { label: 'JSON Generator', group: 'Действия', run: () => globalJsonGeneratorBtn.click() },
    { label: 'История', group: 'Действия', run: () => globalHistoryBtn.click() },
    { label: 'Обучение (видео)', group: 'Помощь', run: () => openHelpModal('videos') },
    { label: 'Справочник', group: 'Помощь', run: () => openHelpModal('reference') },
    { label: 'Горячие клавиши', group: 'Действия', run: () => openHotkeysModal() },
    { label: 'Сменить тему', group: 'Действия', run: () => themeToggleBtn.click() },
    { label: 'Проверить обновления', group: 'Действия', run: () => runUpdateCheck() },
    { label: 'Импорт OpenAPI', group: 'Действия', run: () => importOpenApi() },
    { label: 'WebSocket', group: 'Инструменты', run: () => openWebSocketModal() },
    { label: 'gRPC unary', group: 'Инструменты', run: () => openGrpcModal() },
    { label: 'Экспорт Postman', group: 'Действия', run: () => exportPostmanCollection() },
    { label: 'Экспорт диагностики', group: 'Действия', run: () => exportDiagnostics() },
    {
      label: 'Очистить cookies',
      group: 'Действия',
      run: async () => {
        const result = await window.api.clearCookies?.();
        toast(result?.count ? `Удалено cookies: ${result.count}` : 'Cookies уже пусты', 'info', 2500);
      },
    },
  ];
  const collections = (data.collections || []).map((collection) => ({
    label: `Коллекция: ${collection.name || 'Без названия'}`,
    group: 'Коллекции',
    keywords: collection.name || '',
    run: () => selectCollection(collection.id),
  }));
  return [...actions, ...collections];
}

function renderCommandPalette() {
  if (!commandPaletteList || !commandPaletteInput) return;
  const filtered = filterCommandItems(allPaletteItems, commandPaletteInput.value);
  paletteIndex = 0;
  commandPaletteList.innerHTML = '';
  if (filtered.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'command-palette-empty';
    empty.textContent = 'Ничего не найдено';
    commandPaletteList.appendChild(empty);
    paletteItems = [];
    return;
  }
  paletteItems = filtered;
  let lastGroup = '';
  filtered.forEach((item, index) => {
    if (item.group && item.group !== lastGroup) {
      const header = document.createElement('div');
      header.className = 'command-palette-group';
      header.textContent = item.group;
      commandPaletteList.appendChild(header);
      lastGroup = item.group;
    }
    const row = document.createElement('div');
    row.className = 'command-palette-item' + (index === 0 ? ' selected' : '');
    const label = document.createElement('span');
    label.textContent = item.label;
    row.appendChild(label);
    if (item.hint) {
      const hint = document.createElement('span');
      hint.className = 'command-palette-hint';
      hint.textContent = item.hint;
      row.appendChild(hint);
    }
    row.addEventListener('click', () => runPaletteItem(index));
    commandPaletteList.appendChild(row);
  });
}

function selectPaletteIndex(nextIndex) {
  const rows = commandPaletteList?.querySelectorAll('.command-palette-item');
  if (!rows || rows.length === 0) return;
  paletteIndex = movePaletteSelection(nextIndex, 0, rows.length);
  rows.forEach((row, index) => row.classList.toggle('selected', index === paletteIndex));
  rows[paletteIndex]?.scrollIntoView({ block: 'nearest' });
}

function runPaletteItem(index) {
  const item = paletteItems[index];
  closeCommandPalette();
  if (item && typeof item.run === 'function') item.run();
}

function openCommandPalette() {
  if (!commandPalette || !commandPaletteInput) return;
  allPaletteItems = getCommandItems();
  commandPaletteInput.value = '';
  commandPalette.classList.add('active');
  commandPalette.setAttribute('aria-hidden', 'false');
  renderCommandPalette();
  requestAnimationFrame(() => commandPaletteInput.focus());
}

function closeCommandPalette() {
  if (!commandPalette) return;
  commandPalette.classList.remove('active');
  commandPalette.setAttribute('aria-hidden', 'true');
  paletteItems = [];
}

function toggleCommandPalette() {
  if (commandPalette?.classList.contains('active')) closeCommandPalette();
  else openCommandPalette();
}

if (commandPaletteInput) {
  commandPaletteInput.addEventListener('input', renderCommandPalette);
  commandPaletteInput.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      selectPaletteIndex(paletteIndex + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      selectPaletteIndex(paletteIndex - 1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      runPaletteItem(paletteIndex);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeCommandPalette();
    }
  });
}
commandPalette?.querySelector('.command-palette-backdrop')?.addEventListener('click', closeCommandPalette);

function renderCollectionItemWithFolder(col, container, folderPath) {
  const div = document.createElement('div');
  div.className = `collection-item search-result${activeCollectionId === col.id ? ' active' : ''}`;
  div.dataset.collectionId = col.id;
  div.draggable = true;
  const nm = document.createElement('span');
  nm.className = 'collection-name';
  nm.title = col.name || 'Без названия';
  const badge = getCollectionMethodBadge(col);
  if (badge) {
    const b = document.createElement('span');
    b.className = 'method-badge';
    b.dataset.method = badge === 'MIX' ? '' : badge;
    b.textContent = badge;
    nm.append(b, document.createTextNode(' '));
  }
  const icon = getCollectionIcon(col);
  if (icon) nm.appendChild(document.createTextNode(icon + ' '));
  nm.appendChild(document.createTextNode(truncateName(col.name)));
  const del = document.createElement('button');
  del.className = 'delete-collection-btn';
  del.textContent = '✕';
  const dup = document.createElement('button');
  dup.className = 'duplicate-collection-btn';
  dup.textContent = '⧉';
  dup.title = 'Дублировать коллекцию';
  dup.addEventListener('click', (e) => {
    e.stopPropagation();
    duplicateCollection(col);
  });
  div.append(nm, dup, del);
  if (folderPath) {
    const pathLabel = document.createElement('div');
    pathLabel.className = 'search-folder-path';
    pathLabel.textContent = folderPath;
    div.appendChild(pathLabel);
  }
  div.addEventListener('click', (e) => {
    if (e.target.classList.contains('delete-collection-btn') || e.target.classList.contains('duplicate-collection-btn')) return;
    if (div.classList.contains('search-result')) {
      searchQuery = '';
      searchInput.value = '';
      expandParentsOf(col.id);
      // После сброса поиска нужно снова показать полное дерево, иначе в нём
      // остаются только результаты поиска, а подсветка не находит элемент.
      renderTree();
      saveData().then(() => {
        selectCollection(col.id);
        setTimeout(() => {
          const activeItem = document.querySelector(`.collection-item[data-collection-id="${col.id}"]`);
          if (activeItem) {
            activeItem.scrollIntoView({ behavior: 'smooth', block: 'center' });
            activeItem.classList.add('highlight-pulse');
            setTimeout(() => activeItem.classList.remove('highlight-pulse'), 1500);
          }
        }, 50);
      });
    } else {
      selectCollection(col.id);
    }
  });
  del.addEventListener('click', (e) => {
    e.stopPropagation();
    deleteCollection(col);
  });
  div.addEventListener('contextmenu', (e) => showCollectionContextMenu(e, col));
  nm.addEventListener('dblclick', async (e) => {
    e.stopPropagation();
    const n = await showInputModal('Новое название', col.name);
    if (n) {
      col.name = n;
      updateOpenTabName(col);
      await saveData();
      renderTree();
      if (activeCollectionId === col.id) collectionNameInput.value = col.name;
      toast('Переименовано', 'success');
    }
  });
  div.addEventListener('dragstart', (e) => {
    e.dataTransfer.setData('text/plain', 'col:' + col.id);
    e.dataTransfer.effectAllowed = 'move';
    div.classList.add('dragging');
  });
  div.addEventListener('dragend', () => div.classList.remove('dragging'));
  container.appendChild(div);
}
function renderCollectionItem(col, container, lvl) {
  const div = document.createElement('div');
  div.className = `collection-item${activeCollectionId === col.id ? ' active' : ''}`;
  div.dataset.collectionId = col.id;
  div.draggable = true;
  div.style.paddingLeft = lvl * 16 + 'px';
  const nm = document.createElement('span');
  nm.className = 'collection-name';
  nm.title = col.name || 'Без названия';
  const badge = getCollectionMethodBadge(col);
  if (badge) {
    const b = document.createElement('span');
    b.className = 'method-badge';
    b.dataset.method = badge === 'MIX' ? '' : badge;
    b.textContent = badge;
    nm.append(b, document.createTextNode(' '));
  }
  const icon = getCollectionIcon(col);
  if (icon) nm.appendChild(document.createTextNode(icon + ' '));
  nm.appendChild(document.createTextNode(truncateName(col.name)));
  const del = document.createElement('button');
  del.className = 'delete-collection-btn';
  del.textContent = '✕';
  const dup = document.createElement('button');
  dup.className = 'duplicate-collection-btn';
  dup.textContent = '⧉';
  dup.title = 'Дублировать коллекцию';
  dup.addEventListener('click', (e) => {
    e.stopPropagation();
    duplicateCollection(col);
  });
  div.append(nm, dup, del);
  div.addEventListener('click', (e) => {
    if (e.target.classList.contains('delete-collection-btn') || e.target.classList.contains('duplicate-collection-btn')) return;
    selectCollection(col.id);
  });
  del.addEventListener('click', (e) => {
    e.stopPropagation();
    deleteCollection(col);
  });
  div.addEventListener('contextmenu', (e) => showCollectionContextMenu(e, col));
  nm.addEventListener('dblclick', async (e) => {
    e.stopPropagation();
    const n = await showInputModal('Новое название', col.name);
    if (n) {
      col.name = n;
      updateOpenTabName(col);
      await saveData();
      renderTree();
      if (activeCollectionId === col.id) collectionNameInput.value = col.name;
      toast('Переименовано', 'success');
    }
  });
  div.addEventListener('dragstart', (e) => {
    e.dataTransfer.setData('text/plain', 'col:' + col.id);
    e.dataTransfer.effectAllowed = 'move';
    div.classList.add('dragging');
  });
  div.addEventListener('dragend', () => div.classList.remove('dragging'));
  container.appendChild(div);
}
async function moveCollectionToFolder(cid, fid) {
  const c = data.collections.find((x) => x.id === cid);
  if (c) {
    c.folderId = fid;
    await saveData();
    renderTree();
  }
}
async function moveFolderToFolder(fid, pid) {
  const f = data.folders.find((x) => x.id === fid);
  if (f && fid !== pid) {
    f.parentId = pid;
    await saveData();
    renderTree();
  }
}
function cleanupEmptyCollection(cid) {
  const c = data.collections.find((x) => x.id === cid);
  if (!c) return false;
  if (!c.steps?.length && (!c.name || c.name === 'Новая коллекция') && !c.results?.length) {
    data.collections = data.collections.filter((x) => x.id !== cid);
    saveData();
    return true;
  }
  return false;
}

// Переключение вкладки не должно перестраивать всё дерево (сотни DOM-узлов
// с обработчиками): достаточно переключить подсветку активного элемента.
function updateActiveTreeHighlight() {
  treeContainer.querySelectorAll('.collection-item').forEach((el) => {
    el.classList.toggle('active', el.dataset.collectionId === activeCollectionId);
  });
}
function expandParentsOf(collectionId) {
  const col = data.collections.find((c) => c.id === collectionId);
  if (!col) return;
  let currentFolderId = col.folderId;
  const folders = data.folders || [];
  while (currentFolderId) {
    const folder = folders.find((f) => f.id === currentFolderId);
    if (folder) {
      folder.collapsed = false;
      currentFolderId = folder.parentId;
    } else break;
  }
}

function clampOpenTabsLimit(value) {
  return clampInt(value, MIN_OPEN_TABS_LIMIT, MAX_OPEN_TABS_LIMIT, DEFAULT_OPEN_TABS_LIMIT);
}

function readOpenTabsLimit() {
  return clampOpenTabsLimit(localStorage.getItem(OPEN_TABS_LIMIT_KEY));
}

function setOpenTabsLimit(value) {
  openTabsLimit = clampOpenTabsLimit(value);
  localStorage.setItem(OPEN_TABS_LIMIT_KEY, String(openTabsLimit));
  if (workspaceTabsLimitInput) workspaceTabsLimitInput.value = String(openTabsLimit);
  limitOpenTabs();
  // limitOpenTabs меняет только массив вкладок — синхронизируем сохранённое состояние,
  // иначе на диск уходил список длиннее нового лимита.
  syncOpenTabsState();
  renderTabs();
  debouncedSave();
}

function limitOpenTabs() {
  while (openTabs.length > openTabsLimit) {
    const removableIndex = openTabs.findIndex((tab) => tab.id !== activeCollectionId);
    openTabs.splice(removableIndex === -1 ? 0 : removableIndex, 1);
  }
}

function syncOpenTabsState() {
  data.openTabs = openTabs.map((tab) => ({ id: tab.id, name: tab.name }));
  data.activeCollectionId = activeCollectionId || '';
}

function restoreOpenTabsState() {
  const collectionsById = new Map((data.collections || []).map((collection) => [collection.id, collection]));
  openTabs = (Array.isArray(data.openTabs) ? data.openTabs : [])
    .filter((tab) => tab && collectionsById.has(tab.id))
    .map((tab) => {
      const collection = collectionsById.get(tab.id);
      return { id: collection.id, name: collection.name || tab.name || 'Без названия' };
    });
  limitOpenTabs();
  const restoredActiveId =
    data.activeCollectionId && openTabs.some((tab) => tab.id === data.activeCollectionId)
      ? data.activeCollectionId
      : openTabs[0]?.id;
  if (restoredActiveId) {
    activeCollectionId = restoredActiveId;
    activeCollection = collectionsById.get(restoredActiveId) || null;
  } else {
    activeCollectionId = null;
    activeCollection = null;
  }
  syncOpenTabsState();
}

// Переименование коллекции в дереве должно обновлять и её вкладку.
function updateOpenTabName(collection) {
  const tab = openTabs.find((item) => item.id === collection.id);
  if (!tab) return;
  tab.name = collection.name;
  syncOpenTabsState();
  renderTabs();
}

function trackCollectionUsage(collection) {
  if (!collection) return;
  collection.usageCount = (Number(collection.usageCount) || 0) + 1;
  collection.lastUsedAt = Date.now();
}

function selectCollection(id) {
  const prev = activeCollectionId;
  const removedPrevious = prev && prev !== id ? cleanupEmptyCollection(prev) : false;
  activeCollectionId = id;
  activeCollection = data.collections.find((c) => c.id === id);
  if (!activeCollection) return;
  if (prev !== id) trackCollectionUsage(activeCollection);

  // Add to tabs if not already there
  if (!openTabs.find((t) => t.id === id)) {
    openTabs.push({ id: activeCollection.id, name: activeCollection.name });
  }
  limitOpenTabs();
  syncOpenTabsState();

  // Track collection view (ошибки трекинга не должны ломать открытие)
  try {
    Promise.resolve(window.api.updateRecentCollection(activeCollection.id, 'viewed')).catch(() => {});
  } catch {
    /* трекинг не критичен */
  }

  renderCollectionEditor();
  renderTabs();
  if (removedPrevious) renderTree();
  else updateActiveTreeHighlight();
  debouncedSave();
}

// ================== Drag & drop вкладок ==================
// Вкладку можно перетащить влево/вправо: порядок сохраняется вместе с открытыми
// запросами (data.openTabs) и восстанавливается при следующем запуске.
function isBeforeTabCenter(event, element) {
  const rect = element.getBoundingClientRect();
  if (!rect.width) return true;
  return event.clientX < rect.left + rect.width / 2;
}

function setTabDropIndicator(target, before) {
  collectionTabsEl.querySelectorAll('.tab-item').forEach((el) => {
    el.classList.toggle('drag-before', el === target && before);
    el.classList.toggle('drag-after', el === target && !before);
  });
}

function clearTabDragStyles() {
  draggingTabId = null;
  collectionTabsEl.querySelectorAll('.tab-item').forEach((el) => {
    el.classList.remove('dragging', 'drag-before', 'drag-after');
  });
}

function reorderTabs(id, targetId, insertBefore) {
  const next = moveTab(openTabs, id, targetId, insertBefore);
  if (next === openTabs) return;
  openTabs = next;
  syncOpenTabsState();
  renderTabs();
  debouncedSave();
}

if (collectionTabsEl) {
  // Бросок на пустое место полосы — вкладка уезжает в конец.
  collectionTabsEl.addEventListener('dragover', (e) => {
    if (!draggingTabId) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
  });
  collectionTabsEl.addEventListener('drop', (e) => {
    if (!draggingTabId) return;
    e.preventDefault();
    const draggedId = draggingTabId;
    clearTabDragStyles();
    reorderTabs(draggedId, null, false);
  });
}

function renderTabs() {
  if (!collectionTabsEl) return;
  collectionTabsEl.innerHTML = '';
  limitOpenTabs();

  if (workspaceTabsTitle) {
    workspaceTabsTitle.textContent = `Открытые ${openTabs.length}/${openTabsLimit}`;
  }

  if (openTabs.length === 0) {
    if (workspaceTabsBar) workspaceTabsBar.style.display = 'none';
    return;
  }
  if (workspaceTabsBar) workspaceTabsBar.style.display = 'flex';
  collectionTabsEl.style.display = 'flex';

  openTabs.forEach((tab) => {
    const tabEl = document.createElement('div');
    tabEl.className = `tab-item${activeCollectionId === tab.id ? ' active' : ''}`;
    tabEl.dataset.tabId = tab.id;
    tabEl.draggable = true;
    tabEl.title = `${tab.name || 'Без названия'} (перетащите, чтобы изменить порядок)`;
    tabEl.addEventListener('click', () => selectCollection(tab.id));
    tabEl.addEventListener('mousedown', (e) => {
      if (e.button === 1) e.preventDefault();
    });
    tabEl.addEventListener('auxclick', (e) => {
      if (e.button === 1) {
        e.preventDefault();
        closeTab(tab.id);
      }
    });
    tabEl.addEventListener('dragstart', (e) => {
      draggingTabId = tab.id;
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', 'tab:' + tab.id);
      }
      tabEl.classList.add('dragging');
    });
    tabEl.addEventListener('dragover', (e) => {
      if (!draggingTabId || draggingTabId === tab.id) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      setTabDropIndicator(tabEl, isBeforeTabCenter(e, tabEl));
    });
    tabEl.addEventListener('dragleave', () => {
      tabEl.classList.remove('drag-before', 'drag-after');
    });
    tabEl.addEventListener('drop', (e) => {
      if (!draggingTabId) return;
      e.preventDefault();
      e.stopPropagation();
      const draggedId = draggingTabId;
      const insertBefore = isBeforeTabCenter(e, tabEl);
      clearTabDragStyles();
      reorderTabs(draggedId, tab.id, insertBefore);
    });
    tabEl.addEventListener('dragend', clearTabDragStyles);

    const nameEl = document.createElement('span');
    nameEl.className = 'tab-name';
    nameEl.textContent = truncateName(tab.name);

    const closeEl = document.createElement('span');
    closeEl.className = 'tab-close';
    closeEl.textContent = '✕';
    closeEl.onclick = (e) => {
      e.stopPropagation();
      closeTab(tab.id);
    };

    tabEl.append(nameEl, closeEl);
    collectionTabsEl.appendChild(tabEl);
  });

  collectionTabsEl.querySelector('.tab-item.active')?.scrollIntoView({
    behavior: 'smooth',
    block: 'nearest',
    inline: 'nearest',
  });
}

function closeTab(id) {
  const index = openTabs.findIndex((t) => t.id === id);
  if (index === -1) return;

  openTabs.splice(index, 1);

  if (activeCollectionId === id) {
    if (openTabs.length > 0) {
      const nextTab = openTabs[Math.min(index, openTabs.length - 1)];
      selectCollection(nextTab.id);
    } else {
      activeCollectionId = null;
      activeCollection = null;
      syncOpenTabsState();
      showEmptyState();
      renderTabs();
      renderTree();
      debouncedSave();
    }
  } else {
    syncOpenTabsState();
    renderTabs();
    debouncedSave();
  }
}
function showEmptyState() {
  collectionEditorEl.style.display = 'none';
  emptyStateEl.style.display = 'block';
}

function isScriptCollection(collection) {
  return collection?.type === 'script';
}

function ensureScriptCollectionState(collection) {
  if (!collection.script || typeof collection.script !== 'object' || Array.isArray(collection.script)) {
    collection.script = {};
  }
  collection.script.code =
    collection.script.code == null || collection.script.code === 'undefined'
      ? `const response = await pm.sendRequest({
  method: 'GET',
  url: pm.env.get('baseUrl')
});

pm.log('Status:', response.status);
return response.data;`
      : String(collection.script.code);
  collection.script.data =
    collection.script.data == null || collection.script.data === 'undefined' ? '{}' : String(collection.script.data);
  collection.script.timeout = clampScriptTimeout(collection.script.timeout, 10000);
  return collection.script;
}

function setCollectionWorkMode(mode) {
  const isScriptMode = mode === 'script';
  const stepsHeader = collectionEditorEl.querySelector('.steps-header');
  const runBar = collectionEditorEl.querySelector('.run-bar');
  const localTabs = collectionEditorEl.querySelector('.local-history-tabs');
  if (stepsHeader) stepsHeader.style.display = isScriptMode ? 'none' : '';
  if (runBar) runBar.style.display = isScriptMode ? 'none' : '';
  if (localTabs) localTabs.style.display = 'none';
  if (runnerTab) runnerTab.style.display = 'none';
  if (historyTab) historyTab.style.display = 'none';
}

function renderScriptCollectionEditor() {
  destroyAllEditors();
  setCollectionWorkMode('script');
  runnerResultsBody.innerHTML = '';
  progressEl.innerHTML = '';
  stepsContainer.innerHTML = '';

  const script = ensureScriptCollectionState(activeCollection);
  const shell = document.createElement('div');
  shell.className = 'script-workspace';

  const head = document.createElement('div');
  head.className = 'script-workspace-head';
  const title = document.createElement('div');
  title.append(txt('strong', 'Script'));
  title.append(txt('span', 'Пишите JavaScript и отправляйте запросы через pm.sendRequest без обычных шагов.'));
  const actions = document.createElement('div');
  actions.className = 'script-workspace-actions';
  const formatBtn = document.createElement('button');
  formatBtn.type = 'button';
  formatBtn.className = 'secondary';
  formatBtn.textContent = 'Форматировать';
  const runBtn = document.createElement('button');
  runBtn.type = 'button';
  runBtn.textContent = '▶ Run';
  actions.append(formatBtn, runBtn);
  head.append(title, actions);

  const grid = document.createElement('div');
  grid.className = 'script-workspace-grid';

  const codeField = document.createElement('div');
  codeField.className = 'field script-code-field';
  codeField.appendChild(txt('label', 'Script'));
  const codeTextarea = document.createElement('textarea');
  codeTextarea.spellcheck = false;
  const { wrapper: codeWrapper, editor: codeEditor } = createCodeMirrorEditor(codeTextarea, script.code, 'javascript', '58vh');
  activeEditors.set(`cm-script-collection-${activeCollection.id}`, { editor: codeEditor, wrapper: codeWrapper });
  codeField.appendChild(codeWrapper);

  const side = document.createElement('div');
  side.className = 'script-side-panel';
  const dataField = document.createElement('div');
  dataField.className = 'field';
  dataField.appendChild(txt('label', 'Data JSON'));
  const dataTextarea = document.createElement('textarea');
  dataTextarea.className = 'script-data-input';
  dataTextarea.spellcheck = false;
  dataTextarea.value = script.data;
  dataField.appendChild(dataTextarea);

  const timeoutField = document.createElement('div');
  timeoutField.className = 'field script-timeout-field';
  timeoutField.appendChild(txt('label', 'Timeout (ms)'));
  const timeoutInput = document.createElement('input');
  timeoutInput.type = 'number';
  timeoutInput.min = '1000';
  timeoutInput.value = String(script.timeout);
  timeoutField.appendChild(timeoutInput);

  const output = document.createElement('pre');
  output.className = 'script-workspace-output';
  output.textContent = 'Результат появится здесь.';

  side.append(dataField, timeoutField, output);
  grid.append(codeField, side);
  shell.append(head, grid);
  stepsContainer.appendChild(shell);

  const persistScript = debounce(() => {
    script.code = codeEditor ? codeEditor.getValue() : codeTextarea.value;
    script.data = dataTextarea.value;
    script.timeout = clampScriptTimeout(timeoutInput.value, 10000);
    debouncedSave();
  }, 250);

  if (codeEditor) codeEditor.on('change', persistScript);
  else codeTextarea.addEventListener('input', persistScript);
  dataTextarea.addEventListener('input', persistScript);
  timeoutInput.addEventListener('input', persistScript);

  formatBtn.onclick = () => {
    const formatted = formatCodeMirrorEditor(codeEditor, codeTextarea);
    script.code = formatted;
    debouncedSave();
    codeEditor?.focus();
    toast('Script отформатирован', 'success', 1200);
  };

  runBtn.onclick = async () => {
    if (!window.api.runScriptLab) return;
    script.code = codeEditor ? codeEditor.getValue() : codeTextarea.value;
    script.data = dataTextarea.value;
    script.timeout = clampScriptTimeout(timeoutInput.value, 10000);
    await saveData();
    runBtn.disabled = true;
    output.textContent = 'Выполнение...';
    try {
      const result = await window.api.runScriptLab(script.code, script.data, getActiveEnvironment(), script.timeout);
      if (result.environment) applyRuntimeEnvironmentValues(result.environment);
      output.textContent = JSON.stringify(
        {
          success: result.success,
          error: result.error || null,
          logs: result.logs || [],
          result: result.result,
        },
        null,
        2,
      );
      toast(result.success ? 'Script выполнен' : 'Script завершился ошибкой', result.success ? 'success' : 'error');
    } catch (e) {
      output.textContent = e.stack || e.message;
      toast('Ошибка Script: ' + e.message, 'error');
    } finally {
      runBtn.disabled = false;
    }
  };

  requestAnimationFrame(() => codeEditor?.refresh());
}

function renderCollectionEditor() {
  emptyStateEl.style.display = 'none';
  collectionEditorEl.style.display = 'block';
  collectionNameInput.value = activeCollection.name || '';
  collectionNameInput.oninput = () => {
    activeCollection.name = collectionNameInput.value.trim() || 'Без названия';
    // Update tab name if open
    const tab = openTabs.find((t) => t.id === activeCollection.id);
    if (tab) tab.name = activeCollection.name;
    syncOpenTabsState();
    renderTabs();

    debouncedSave();
    debouncedTreeRender();
  };
  runnerResultsBody.innerHTML = '';
  progressEl.innerHTML = '';
  if (isScriptCollection(activeCollection)) {
    renderScriptCollectionEditor();
    return;
  }
  setCollectionWorkMode('collection');
  renderSteps();
}
function getCollectionIcon(c) {
  return isScriptCollection(c) ? '⚙' : '';
}
function getCollectionMethodBadge(c) {
  if (isScriptCollection(c)) return 'SCRIPT';
  if (!c.steps || !c.steps.length) return null;
  const m = [...new Set(c.steps.map((s) => s.method).filter(Boolean))];
  return m.length === 1 ? m[0] : m.length > 1 ? 'MIX' : null;
}
function generateUniqueId() {
  let id = Date.now().toString();
  while (data.collections.some((c) => c.id === id) || data.folders.some((f) => f.id === id))
    id += '-' + Math.random().toString(36).slice(2, 7);
  return id;
}
// Step ids must be unique across every collection's steps (used to reference a
// login step for pre-request token chaining).
function generateStepId() {
  const used = new Set();
  (data.collections || []).forEach((c) => (c.steps || []).forEach((s) => s.id && used.add(s.id)));
  let id = 's-' + Date.now().toString(36);
  while (used.has(id)) id += Math.random().toString(36).slice(2, 5);
  return id;
}

// ================== Steps ==================
function renderSteps() {
  destroyAllEditors();

  stepsContainer.innerHTML = '';
  if (!activeCollection) return;
  if (!activeCollection.steps) activeCollection.steps = [];

  // Используем DocumentFragment для батч-вставки (быстрее)
  const fragment = document.createDocumentFragment();
  activeCollection.steps.forEach((s, i) => {
    fragment.appendChild(createStepCard(s, i));
  });
  stepsContainer.appendChild(fragment);

  // Refresh всех редакторов одним батчем
  requestAnimationFrame(() => {
    activeEditors.forEach(({ editor }) => {
      if (editor) editor.refresh();
    });
  });
}
function createStepCard(step, idx) {
  const card = document.createElement('div');
  card.className = 'step-card';
  card.dataset.index = idx;

  // ================== Header ==================
  const hdr = document.createElement('div');
  hdr.className = 'step-header';
  const stepTitle = step.name || `Шаг ${idx + 1}`;
  const enabledCb = document.createElement('input');
  enabledCb.type = 'checkbox';
  enabledCb.className = 'step-enabled-toggle';
  enabledCb.checked = step.enabled !== false;
  enabledCb.title = 'Выполнять в Runner';
  enabledCb.onchange = () => {
    step.enabled = enabledCb.checked;
    card.classList.toggle('step-disabled', !enabledCb.checked);
    debouncedSave();
  };
  const nm = txt('span', truncateName(stepTitle, 48), 'step-name');
  nm.title = stepTitle;
  const acts = document.createElement('div');
  acts.className = 'step-actions';

  const sendB = document.createElement('button');
  sendB.className = 'send-btn';
  sendB.textContent = '▶ Send';
  sendB.onclick = () => openSendModal(step);

  const memoryB = document.createElement('button');
  memoryB.className = 'step-icon-btn memory-btn';
  const memoryCount = getRequestMemory(step).length;
  memoryB.textContent = memoryCount > 0 ? `🕘 ${memoryCount}` : '🕘';
  memoryB.title = 'Прошлые данные (память запроса)';
  memoryB.onclick = () => openRequestMemory(step);
  const dupB = document.createElement('button');
  dupB.className = 'step-icon-btn';
  dupB.textContent = '⧉';
  dupB.title = 'Дублировать шаг';
  dupB.onclick = () => duplicateStep(step, idx);

  const curlB = document.createElement('button');
  curlB.className = 'curl-import-btn';
  curlB.textContent = '📋 cURL';
  curlB.title = 'Импорт cURL';
  curlB.onclick = () => importStepFromCurl(step, idx);

  const copyCurlB = document.createElement('button');
  copyCurlB.className = 'step-icon-btn';
  copyCurlB.textContent = '📤';
  copyCurlB.title = 'Скопировать как cURL';
  copyCurlB.onclick = async () => {
    if (!window.api.buildCurl) return;
    try {
      const res = await window.api.buildCurl(step, getActiveEnvironment());
      if (res && res.success) copyToClipboard(res.command, 'cURL скопирован');
      else toast('Не удалось собрать cURL: ' + (res?.error || 'ошибка'), 'error');
    } catch (e) {
      toast('Ошибка cURL: ' + e.message, 'error');
    }
  };

  const delB = document.createElement('button');
  delB.className = 'danger';
  delB.style.cssText = 'padding:2px 8px;font-size:12px;';
  delB.textContent = 'Удалить';
  delB.onclick = () => deleteStep(step, idx);

  acts.append(sendB, memoryB, dupB, curlB, copyCurlB, delB);
  hdr.append(enabledCb, nm, acts);
  card.appendChild(hdr);
  card.classList.toggle('step-disabled', step.enabled === false);
  card.addEventListener('contextmenu', (event) => {
    if (event.target.closest('input, textarea, select, button, .CodeMirror')) return;
    showStepContextMenu(event, step, idx, card);
  });

  // ================== Name ==================
  const nf = document.createElement('div');
  nf.className = 'field';
  nf.appendChild(txt('label', 'Название шага'));
  const ni = document.createElement('input');
  ni.type = 'text';
  ni.className = 'step-name-input';
  ni.value = step.name || '';
  ni.placeholder = 'Например: Логин';
  nf.appendChild(ni);
  card.appendChild(nf);

  // ================== URL + Method ==================
  const umr = document.createElement('div');
  umr.className = 'url-method-row';

  const mf = document.createElement('div');
  mf.className = 'field';
  mf.appendChild(txt('label', 'Метод'));
  const md = document.createElement('div');
  md.className = 'method-dropdown';
  md.dataset.method = step.method || 'GET';
  const ms = document.createElement('div');
  ms.className = 'method-selected';
  ms.textContent = step.method || 'GET';
  const mo = document.createElement('div');
  mo.className = 'method-options';
  ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].forEach((m) => {
    const o = document.createElement('div');
    o.className = 'method-option';
    o.dataset.method = m;
    o.textContent = m;
    if (m === step.method) o.classList.add('selected');
    o.onclick = () => {
      ms.textContent = m;
      md.dataset.method = m;
      mo.querySelectorAll('.method-option').forEach((x) => x.classList.remove('selected'));
      o.classList.add('selected');
      md.classList.remove('open');
      md.dispatchEvent(new Event('input', { bubbles: true }));
    };
    mo.appendChild(o);
  });
  ms.onclick = (e) => {
    e.stopPropagation();
    document.querySelectorAll('.method-dropdown.open').forEach((d) => {
      if (d !== md) d.classList.remove('open');
    });
    md.classList.toggle('open');
  };
  md.append(ms, mo);
  Object.defineProperty(md, 'value', { get: () => md.dataset.method });
  mf.appendChild(md);
  umr.appendChild(mf);

  const uf = document.createElement('div');
  uf.className = 'field';
  uf.appendChild(txt('label', 'URL'));
  const ui = document.createElement('input');
  ui.type = 'text';
  ui.className = 'step-url';
  ui.value = step.url || '';
  ui.placeholder = 'http://api.example.com/{{id}}';
  uf.appendChild(ui);
  umr.appendChild(uf);
  card.appendChild(umr);

  // ================== Tabs ==================
  const tc = document.createElement('div');
  tc.className = 'step-tabs';
  const tb = {},
    tbc = {};
  const crt = (id, lbl) => {
    const b = document.createElement('button');
    b.className = 'step-tab-btn';
    b.textContent = lbl;
    b.dataset.tab = id;
    const c = document.createElement('div');
    c.className = 'step-tab-content';
    c.dataset.tab = id;
    tb[id] = b;
    tbc[id] = c;
    tc.appendChild(b);
    return { b, c };
  };
  crt('params', 'Params');
  crt('headers', 'Headers');
  crt('auth', 'Authorization');
  crt('body', 'Body');
  crt('scripts', 'Scripts');
  crt('documentation', '\u0414\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u044f');
  crt('settings', '\u041d\u0430\u0441\u0442\u0440\u043e\u0439\u043a\u0438');
  card.appendChild(tc);

  const validStepTabs = new Set(Object.keys(tb));
  if (!validStepTabs.has(step.activeTab)) step.activeTab = 'body';

  Object.keys(tb).forEach((id) => {
    tb[id].onclick = () => {
      Object.values(tb).forEach((x) => x.classList.remove('active'));
      Object.values(tbc).forEach((x) => x.classList.remove('active'));
      tb[id].classList.add('active');
      tbc[id].classList.add('active');
      step.activeTab = id;
      debouncedSave();
      if (id === 'body' || id === 'scripts' || id === 'documentation') {
        requestAnimationFrame(() => {
          activeEditors.forEach(({ editor }) => {
            if (editor) editor.refresh();
          });
          setTimeout(() => {
            activeEditors.forEach(({ editor }) => {
              if (editor) editor.refresh();
            });
          }, 60);
        });
      }
    };
  });
  tb[step.activeTab].classList.add('active');
  tbc[step.activeTab].classList.add('active');

  // ================== Params Tab ==================
  if (!Array.isArray(step.params)) step.params = parseUrlParams(ui.value || step.url);
  const paramsTable = document.createElement('table');
  paramsTable.className = 'headers-table params-table';
  paramsTable.innerHTML = '<thead><tr><th class="header-enabled"></th><th>Ключ</th><th>Значение</th><th class="header-actions"></th></tr></thead>';
  const paramsBody = document.createElement('tbody');
  paramsTable.appendChild(paramsBody);

  const syncUrlFromParams = () => {
    const next = applyUrlParams(step.url || '', step.params);
    step.url = next;
    ui.value = next;
    debouncedSave();
  };

  const renderParams = () => {
    paramsBody.innerHTML = '';
    step.params.forEach((param, index) => {
      const tr = document.createElement('tr');
      const tdEnabled = document.createElement('td');
      tdEnabled.className = 'header-enabled';
      const enabledCb = document.createElement('input');
      enabledCb.type = 'checkbox';
      enabledCb.checked = param.enabled !== false;
      enabledCb.title = 'Отправлять параметр';
      enabledCb.addEventListener('change', () => {
        param.enabled = enabledCb.checked;
        syncUrlFromParams();
      });
      tdEnabled.appendChild(enabledCb);

      const tdKey = document.createElement('td');
      const keyInput = document.createElement('input');
      keyInput.type = 'text';
      keyInput.value = param.key || '';
      keyInput.placeholder = 'Ключ';
      keyInput.addEventListener('input', () => {
        param.key = keyInput.value;
        syncUrlFromParams();
      });
      tdKey.appendChild(keyInput);

      const tdValue = document.createElement('td');
      const valueInput = document.createElement('input');
      valueInput.type = 'text';
      valueInput.value = param.value || '';
      valueInput.placeholder = 'Значение';
      valueInput.addEventListener('input', () => {
        param.value = valueInput.value;
        syncUrlFromParams();
      });
      tdValue.appendChild(valueInput);

      const tdActions = document.createElement('td');
      tdActions.className = 'header-actions';
      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'secondary';
      removeBtn.textContent = '✕';
      removeBtn.title = 'Удалить параметр';
      removeBtn.addEventListener('click', () => {
        step.params.splice(index, 1);
        renderParams();
        syncUrlFromParams();
      });
      tdActions.appendChild(removeBtn);

      tr.append(tdEnabled, tdKey, tdValue, tdActions);
      paramsBody.appendChild(tr);
    });
  };

  const addParamBtn = document.createElement('button');
  addParamBtn.type = 'button';
  addParamBtn.className = 'secondary params-add-btn';
  addParamBtn.textContent = '+ Параметр';
  addParamBtn.addEventListener('click', () => {
    step.params.push({ key: '', value: '', enabled: true });
    renderParams();
    const rows = paramsBody.querySelectorAll('tr');
    const lastRow = rows[rows.length - 1];
    if (lastRow) lastRow.querySelector('input[type="text"]')?.focus();
  });

  const pathParamsContainer = document.createElement('div');
  pathParamsContainer.className = 'path-params-container';

  const renderPathParams = () => {
    pathParamsContainer.innerHTML = '';
    const title = document.createElement('div');
    title.className = 'path-params-title';
    title.textContent = 'Path-переменные';
    pathParamsContainer.appendChild(title);
    const names = findPathParamNames(ui.value || step.url || '');
    if (names.length === 0) {
      const hint = document.createElement('div');
      hint.className = 'step-settings-hint';
      hint.textContent = 'Добавьте в URL сегмент вида :id, чтобы задать path-переменную.';
      pathParamsContainer.appendChild(hint);
      return;
    }
    names.forEach((name) => {
      const field = document.createElement('div');
      field.className = 'path-param-field';
      const label = document.createElement('label');
      label.textContent = `:${name}`;
      const input = document.createElement('input');
      input.type = 'text';
      input.placeholder = 'Значение';
      input.value = step.pathParams?.[name] || '';
      input.addEventListener('input', () => {
        if (!step.pathParams || typeof step.pathParams !== 'object') step.pathParams = {};
        step.pathParams[name] = input.value;
        debouncedSave();
      });
      field.append(label, input);
      pathParamsContainer.appendChild(field);
    });
  };

  const paramsContainer = document.createElement('div');
  paramsContainer.className = 'params-container';
  paramsContainer.append(paramsTable, addParamBtn, pathParamsContainer);
  tbc.params.appendChild(paramsContainer);
  renderParams();
  renderPathParams();

  ui.addEventListener('blur', () => {
    const parsed = parseUrlParams(ui.value);
    if (!paramsEqual(step.params, parsed)) {
      step.params = parsed;
      renderParams();
    }
    renderPathParams();
  });
  // ================== Headers Tab ==================
  let hArr = step.customHeaders;
  if (!Array.isArray(hArr)) {
    hArr =
      hArr && typeof hArr === 'object'
        ? Object.entries(hArr).map(([k, v]) => ({ key: k, value: String(v), enabled: true }))
        : [];
  }
  step.customHeaders = hArr;

  const ht = document.createElement('table');
  ht.className = 'headers-table';
  ht.innerHTML = `<thead><tr><th class="header-enabled"></th><th class="header-key">Ключ</th><th class="header-value">Значение</th><th class="header-actions"></th></tr></thead>`;
  const tbody = document.createElement('tbody');
  ht.appendChild(tbody);

  const dlId = 'hl-' + idx + '-' + Date.now();
  const dl = document.createElement('datalist');
  dl.id = dlId;
  ['Content-Type', 'Accept', 'Authorization', 'X-API-Key', 'User-Agent', 'Cache-Control', 'X-Request-ID'].forEach(
    (h) => {
      const o = document.createElement('option');
      o.value = h;
      dl.appendChild(o);
    },
  );
  tbc.headers.appendChild(dl);

  const renderHR = (hd) => {
    const tr = document.createElement('tr');
    tr.className = 'header-row' + (hd.enabled ? '' : ' disabled');

    const tdE = document.createElement('td');
    tdE.className = 'header-enabled';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = hd.enabled !== false;
    cb.onchange = () => {
      hd.enabled = cb.checked;
      tr.classList.toggle('disabled', !cb.checked);
      debouncedSave();
    };
    tdE.appendChild(cb);
    tr.appendChild(tdE);

    const tdK = document.createElement('td');
    tdK.className = 'header-key';
    const ki = document.createElement('input');
    ki.type = 'text';
    ki.setAttribute('list', dlId);
    ki.value = hd.key || '';
    ki.placeholder = 'Название';
    ki.autocomplete = 'off';
    ki.oninput = () => {
      hd.key = ki.value.trim();
      debouncedSave();
    };
    tdK.appendChild(ki);
    tr.appendChild(tdK);

    const tdV = document.createElement('td');
    tdV.className = 'header-value';
    const vi = document.createElement('input');
    vi.type = 'text';
    vi.value = hd.value || '';
    vi.placeholder = 'Значение';
    vi.oninput = () => {
      hd.value = vi.value;
      debouncedSave();
    };
    tdV.appendChild(vi);
    tr.appendChild(tdV);

    const tdA = document.createElement('td');
    tdA.className = 'header-actions';
    const rm = document.createElement('button');
    rm.className = 'header-remove-btn';
    rm.textContent = '✕';
    rm.title = 'Удалить';
    rm.onclick = () => {
      // Ищем по объекту, а не по сохранённому индексу: после удаления
      // предыдущих строк индексы в замыканиях устаревают.
      const pos = step.customHeaders.indexOf(hd);
      if (pos !== -1) step.customHeaders.splice(pos, 1);
      tr.style.opacity = '0';
      tr.style.transform = 'translateX(10px)';
      tr.style.transition = 'all 0.2s';
      setTimeout(() => {
        tr.remove();
        debouncedSave();
      }, 180);
    };
    tdA.appendChild(rm);
    tr.appendChild(tdA);
    tbody.appendChild(tr);
  };

  step.customHeaders.forEach((h) => renderHR(h));

  const addH = document.createElement('button');
  addH.className = 'add-header-btn';
  addH.textContent = 'Добавить заголовок';
  addH.onclick = () => {
    const nh = { key: '', value: '', enabled: true };
    step.customHeaders.push(nh);
    renderHR(nh);
    debouncedSave();
  };
  tbc.headers.append(ht, addH);

  // ================== Authorization Tab ==================
  const authContainer = document.createElement('div');
  authContainer.className = 'auth-container';

  const authTypeRow = document.createElement('div');
  authTypeRow.className = 'auth-type-row';
  authTypeRow.appendChild(txt('label', 'Тип аутентификации'));

  const authTypeSelect = document.createElement('select');
  authTypeSelect.className = 'auth-type-select';
  const authTypes = [
    { value: 'noauth', label: 'No Auth' },
    { value: 'apikey', label: 'API Key' },
    { value: 'bearer', label: 'Bearer Token' },
    { value: 'jwt', label: 'JWT Bearer' },
    { value: 'basic', label: 'Basic Auth' },
    { value: 'digest', label: 'Digest Auth' },
    { value: 'oauth2', label: 'OAuth 2.0' },
    { value: 'oauth1', label: 'OAuth 1.0' },
    { value: 'hawk', label: 'Hawk Authentication' },
  ];
  authTypes.forEach((t) => {
    const opt = document.createElement('option');
    opt.value = t.value;
    opt.textContent = t.label;
    authTypeSelect.appendChild(opt);
  });

  // Миграция старых данных
  if (!step.authData) step.authData = {};
  if (!step.authType) {
    step.authType = step.auth && step.auth.trim() ? 'bearer' : 'noauth';
    if (step.authType === 'bearer') {
      step.authData.token = step.auth.trim();
    }
  }
  authTypeSelect.value = step.authType;
  authTypeRow.appendChild(authTypeSelect);
  authContainer.appendChild(authTypeRow);

  const authFormContainer = document.createElement('div');
  authFormContainer.className = 'auth-form-container';
  authContainer.appendChild(authFormContainer);

  const createAuthField = (label, key, placeholder = '', type = 'text', isPassword = false) => {
    const field = document.createElement('div');
    field.className = 'auth-field';
    field.appendChild(txt('label', label));
    const input = document.createElement('input');
    input.type = isPassword ? 'password' : type;
    input.value = step.authData[key] || '';
    input.placeholder = placeholder;
    input.addEventListener('input', () => {
      step.authData[key] = input.value;
      debouncedSave();
    });
    field.appendChild(input);
    return field;
  };

  const createAuthSelect = (label, key, options, defaultValue) => {
    const field = document.createElement('div');
    field.className = 'auth-field';
    field.appendChild(txt('label', label));
    const select = document.createElement('select');
    options.forEach((opt) => {
      const o = document.createElement('option');
      o.value = opt.value;
      o.textContent = opt.label;
      select.appendChild(o);
    });
    select.value = step.authData[key] || defaultValue;
    select.addEventListener('change', () => {
      step.authData[key] = select.value;
      debouncedSave();
    });
    field.appendChild(select);
    return field;
  };

  const renderAuthForm = () => {
    authFormContainer.innerHTML = '';
    const type = authTypeSelect.value;
    step.authType = type;

    switch (type) {
      case 'noauth': {
        const msg = document.createElement('div');
        msg.className = 'auth-info-msg';
        msg.innerHTML = 'ℹ️ Этот запрос не будет использовать аутентификацию.';
        authFormContainer.appendChild(msg);
        break;
      }
      case 'apikey':
        authFormContainer.appendChild(createAuthField('Key', 'key', 'api-key'));
        authFormContainer.appendChild(createAuthField('Value', 'value', 'your-api-key-value'));
        authFormContainer.appendChild(
          createAuthSelect(
            'Add to',
            'addTo',
            [
              { value: 'header', label: 'Header' },
              { value: 'query', label: 'Query Params' },
            ],
            'header',
          ),
        );
        break;
      case 'bearer':
        authFormContainer.appendChild(createAuthField('Token', 'token', 'Enter bearer token'));
        const bearerHint = document.createElement('div');
        bearerHint.className = 'auth-hint';
        bearerHint.textContent = 'Будет отправлен как: Authorization: Bearer <token>';
        authFormContainer.appendChild(bearerHint);
        break;
      case 'jwt':
        authFormContainer.appendChild(createAuthField('Token', 'token', 'Enter JWT token'));
        authFormContainer.appendChild(createAuthField('Header Prefix', 'prefix', 'Bearer'));
        const jwtHint = document.createElement('div');
        jwtHint.className = 'auth-hint';
        jwtHint.textContent = 'Отправится как: Authorization: <prefix> <token>';
        authFormContainer.appendChild(jwtHint);
        break;
      case 'basic':
        authFormContainer.appendChild(createAuthField('Username', 'username', 'Enter username'));
        authFormContainer.appendChild(createAuthField('Password', 'password', 'Enter password', 'text', true));
        const basicHint = document.createElement('div');
        basicHint.className = 'auth-hint';
        basicHint.textContent = 'Credentials будут закодированы в Base64.';
        authFormContainer.appendChild(basicHint);
        break;
      case 'digest':
        authFormContainer.appendChild(createAuthField('Username', 'username', 'Enter username'));
        authFormContainer.appendChild(createAuthField('Password', 'password', 'Enter password', 'text', true));
        authFormContainer.appendChild(createAuthField('Realm', 'realm', '(optional)'));
        authFormContainer.appendChild(createAuthField('Nonce', 'nonce', '(optional)'));
        authFormContainer.appendChild(createAuthField('Algorithm', 'algorithm', 'MD5'));
        authFormContainer.appendChild(createAuthField('qop', 'qop', 'auth'));
        authFormContainer.appendChild(createAuthField('Nonce Count', 'nonceCount', '00000001'));
        authFormContainer.appendChild(createAuthField('Client Nonce (cnonce)', 'cnonce', '(optional)'));
        authFormContainer.appendChild(createAuthField('Opaque', 'opaque', '(optional)'));
        const digestInfo = document.createElement('div');
        digestInfo.className = 'auth-info-msg';
        digestInfo.textContent =
          '⚠️ Digest Auth требует двусторонний обмен. Если сервер возвращает 401 с WWW-Authenticate, приложение автоматически вычислит ответ.';
        authFormContainer.appendChild(digestInfo);
        break;
      case 'oauth2':
        authFormContainer.appendChild(createAuthField('Access Token', 'accessToken', 'Enter access token'));
        authFormContainer.appendChild(createAuthField('Header Prefix', 'headerPrefix', 'Bearer'));
        authFormContainer.appendChild(
          createAuthSelect(
            'Add to',
            'addTo',
            [
              { value: 'header', label: 'Header' },
              { value: 'query', label: 'Query Params' },
            ],
            'header',
          ),
        );
        break;
      case 'oauth1':
        authFormContainer.appendChild(createAuthField('Consumer Key', 'consumerKey', 'Enter consumer key'));
        authFormContainer.appendChild(
          createAuthField('Consumer Secret', 'consumerSecret', 'Enter consumer secret', 'text', true),
        );
        authFormContainer.appendChild(createAuthField('Access Token', 'token', 'Enter access token'));
        authFormContainer.appendChild(
          createAuthField('Token Secret', 'tokenSecret', 'Enter token secret', 'text', true),
        );
        authFormContainer.appendChild(
          createAuthSelect(
            'Signature Method',
            'signatureMethod',
            [
              { value: 'HMAC-SHA1', label: 'HMAC-SHA1' },
              { value: 'HMAC-SHA256', label: 'HMAC-SHA256' },
              { value: 'RSA-SHA1', label: 'RSA-SHA1' },
              { value: 'PLAINTEXT', label: 'PLAINTEXT' },
            ],
            'HMAC-SHA1',
          ),
        );
        authFormContainer.appendChild(createAuthField('Timestamp', 'timestamp', '(auto-generated if empty)'));
        authFormContainer.appendChild(createAuthField('Nonce', 'nonce', '(auto-generated if empty)'));
        authFormContainer.appendChild(createAuthField('Version', 'version', '1.0'));
        authFormContainer.appendChild(createAuthField('Realm', 'realm', '(optional)'));
        authFormContainer.appendChild(
          createAuthSelect(
            'Add to',
            'addTo',
            [
              { value: 'header', label: 'Header' },
              { value: 'query', label: 'Query Params' },
            ],
            'header',
          ),
        );
        const oauth1Info = document.createElement('div');
        oauth1Info.className = 'auth-info-msg';
        oauth1Info.textContent = '✅ Полная поддержка OAuth 1.0 с HMAC-SHA1/SHA256 подписью.';
        authFormContainer.appendChild(oauth1Info);
        break;
      case 'hawk':
        authFormContainer.appendChild(createAuthField('Hawk ID', 'hawkId', 'Enter hawk ID'));
        authFormContainer.appendChild(createAuthField('Hawk Key', 'hawkKey', 'Enter hawk key', 'text', true));
        authFormContainer.appendChild(
          createAuthSelect(
            'Algorithm',
            'algorithm',
            [
              { value: 'sha256', label: 'sha256' },
              { value: 'sha1', label: 'sha1' },
            ],
            'sha256',
          ),
        );
        authFormContainer.appendChild(createAuthField('User', 'user', '(optional)'));
        authFormContainer.appendChild(createAuthField('Nonce', 'nonce', '(auto-generated if empty)'));
        authFormContainer.appendChild(createAuthField('Extra Data (ext)', 'ext', '(optional)'));
        authFormContainer.appendChild(createAuthField('App', 'app', '(optional)'));
        authFormContainer.appendChild(createAuthField('Delegation (dlg)', 'dlg', '(optional)'));
        authFormContainer.appendChild(createAuthField('Timestamp', 'timestamp', '(auto-generated if empty)'));
        const hawkInfo = document.createElement('div');
        hawkInfo.className = 'auth-info-msg';
        hawkInfo.textContent = '✅ Полная поддержка Hawk с HMAC подписью.';
        authFormContainer.appendChild(hawkInfo);
        break;
    }
  };

  authTypeSelect.addEventListener('change', () => {
    renderAuthForm();
    debouncedSave();
  });
  renderAuthForm();
  tbc.auth.appendChild(authContainer);

  // ================== Scripts Tab ==================
  const scriptsContainer = document.createElement('div');
  scriptsContainer.className = 'scripts-tabs-container';

  const scriptPresetsBar = document.createElement('div');
  scriptPresetsBar.className = 'script-presets-bar';
  const scriptPresetsInfo = document.createElement('div');
  scriptPresetsInfo.className = 'script-presets-info';
  scriptPresetsInfo.innerHTML = '<strong>Пресеты</strong><span>Быстро добавляют готовую логику в scripts</span>';
  const scriptPresetActions = document.createElement('div');
  scriptPresetActions.className = 'script-preset-actions';
  const scriptPresetSelect = document.createElement('select');
  scriptPresetSelect.className = 'script-preset-select';
  normalizeScriptPresets();
  data.scriptPresets.forEach((preset) => {
    const option = document.createElement('option');
    option.value = preset.id;
    option.textContent = preset.title;
    scriptPresetSelect.appendChild(option);
  });
  const applyScriptPresetBtn = txt('button', 'Применить', 'secondary script-preset-btn');
  applyScriptPresetBtn.type = 'button';
  const manageScriptPresetsBtn = txt('button', 'Управление', 'secondary script-preset-btn');
  manageScriptPresetsBtn.type = 'button';
  scriptPresetActions.append(scriptPresetSelect, applyScriptPresetBtn, manageScriptPresetsBtn);
  scriptPresetsBar.append(scriptPresetsInfo, scriptPresetActions);

  const scriptsTabs = document.createElement('div');
  scriptsTabs.className = 'sub-tabs';
  const preBtn = txt('button', 'Pre-request', 'sub-tab-btn active');
  const postBtn = txt('button', 'Post-response', 'sub-tab-btn');
  scriptsTabs.append(preBtn, postBtn);

  const preContent = document.createElement('div');
  preContent.className = 'sub-tab-content active';
  const postContent = document.createElement('div');
  postContent.className = 'sub-tab-content';

  const preHint = txt(
    'div',
    'API: pm.env.get/set, pm.request.headers.set/get/remove, pm.request.body.set/get, await pm.sendRequest({ method, url, headers, body })',
    'body-hint',
  );
  const postHint = txt('div', 'API: pm.response, pm.env.get/set, pm.request, await pm.sendRequest(...)', 'body-hint');
  preContent.appendChild(preHint);
  postContent.appendChild(postHint);

  const normalizeScript = (script) => {
    if (!script || typeof script !== 'object' || Array.isArray(script)) return { code: '', timeout: 5000 };
    const rawCode = script.code;
    const code = rawCode == null || rawCode === 'undefined' ? '' : String(rawCode);
    return { ...script, code, timeout: clampScriptTimeout(script.timeout) };
  };

  step.scripts = {
    prerequest: normalizeScript(step.scripts?.prerequest),
    postresponse: normalizeScript(step.scripts?.postresponse),
  };

  const createScriptEditor = (parent, type) => {
    const editorId = `cm-script-${type}-${idx}-${Date.now()}`;
    const textarea = document.createElement('textarea');
    textarea.value = step.scripts[type].code;
    const { wrapper, editor } = createCodeMirrorEditor(textarea, step.scripts[type].code, 'javascript', '520px');
    activeEditors.set(editorId, { editor, wrapper });
    const toolbar = document.createElement('div');
    toolbar.className = 'script-editor-toolbar';
    const formatBtn = document.createElement('button');
    formatBtn.type = 'button';
    formatBtn.className = 'secondary tiny-btn';
    formatBtn.textContent = 'Форматировать';
    formatBtn.addEventListener('click', () => {
      const formatted = formatCodeMirrorEditor(editor, textarea);
      step.scripts[type].code = formatted;
      debouncedSave();
      toast('Script отформатирован', 'success', 1200);
    });
    toolbar.appendChild(formatBtn);

    if (editor) {
      editor.on('change', () => {
        step.scripts[type].code = editor.getValue();
        debouncedSave();
      });
    }
    parent.appendChild(toolbar);
    parent.appendChild(wrapper);
    return { editor };
  };

  const preEditorInfo = createScriptEditor(preContent, 'prerequest');
  const postEditorInfo = createScriptEditor(postContent, 'postresponse');

  const setScriptEditorValue = (type, editorInfo, code) => {
    step.scripts[type].code = code;
    if (editorInfo.editor) editorInfo.editor.setValue(code);
  };

  applyScriptPresetBtn.onclick = async () => {
    const preset = getScriptPresetById(scriptPresetSelect.value);
    if (!preset) return;
    const hasExistingCode = Boolean(step.scripts.prerequest.code.trim() || step.scripts.postresponse.code.trim());
    if (
      hasExistingCode &&
      !(await confirmDialog(
        'Заменить scripts?',
        'Пресет заменит текущий Pre-request и Post-response код в этом запросе.',
      ))
    )
      return;

    setScriptEditorValue('prerequest', preEditorInfo, preset.prerequest);
    setScriptEditorValue('postresponse', postEditorInfo, preset.postresponse);
    debouncedSave();
    toast(`Пресет "${preset.title}" применен`, 'success', 3500);
  };

  manageScriptPresetsBtn.onclick = () => openScriptPresetManager(scriptPresetSelect.value);

  preBtn.onclick = () => {
    preBtn.classList.add('active');
    postBtn.classList.remove('active');
    preContent.classList.add('active');
    postContent.classList.remove('active');
    if (preEditorInfo.editor) {
      requestAnimationFrame(() => {
        preEditorInfo.editor.refresh();
        setTimeout(() => preEditorInfo.editor.refresh(), 60);
      });
    }
  };
  postBtn.onclick = () => {
    postBtn.classList.add('active');
    preBtn.classList.remove('active');
    postContent.classList.add('active');
    preContent.classList.remove('active');
    if (postEditorInfo.editor) {
      requestAnimationFrame(() => {
        postEditorInfo.editor.refresh();
        setTimeout(() => postEditorInfo.editor.refresh(), 60);
      });
    }
  };

  scriptsContainer.append(scriptPresetsBar, scriptsTabs, preContent, postContent);
  tbc.scripts.appendChild(scriptsContainer);

  // ================== Documentation Tab ==================
  const documentationContainer = document.createElement('div');
  documentationContainer.className = 'documentation-container';

  const documentationHint = txt(
    'div',
    '\u041e\u043f\u0438\u0448\u0438\u0442\u0435, \u0447\u0442\u043e \u0434\u0435\u043b\u0430\u0435\u0442 \u044d\u0442\u043e\u0442 \u0437\u0430\u043f\u0440\u043e\u0441, \u043a\u0430\u043a\u0438\u0435 \u0434\u0430\u043d\u043d\u044b\u0435 \u0435\u043c\u0443 \u043d\u0443\u0436\u043d\u044b \u0438 \u043a\u0430\u043a\u043e\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442 \u043e\u0436\u0438\u0434\u0430\u0435\u0442\u0441\u044f.',
    'body-hint',
  );
  const documentationTextarea = document.createElement('textarea');
  documentationTextarea.className = 'step-documentation';
  documentationTextarea.value = step.documentation || '';
  documentationTextarea.placeholder =
    '\u041d\u0430\u043f\u0440\u0438\u043c\u0435\u0440: \u044d\u0442\u043e\u0442 \u0437\u0430\u043f\u0440\u043e\u0441 \u043c\u0435\u043d\u044f\u0435\u0442 \u0441\u0442\u0430\u0442\u0443\u0441 \u0437\u0430\u043a\u0430\u0437\u0430. \u041d\u0443\u0436\u0435\u043d token \u0438 id \u0437\u0430\u043a\u0430\u0437\u0430.';
  documentationTextarea.addEventListener('input', () => {
    step.documentation = documentationTextarea.value;
    debouncedSave();
  });
  documentationContainer.append(documentationHint, documentationTextarea);
  tbc.documentation.appendChild(documentationContainer);

  // ================== Body Tab ==================
  const bodyContainer = document.createElement('div');
  bodyContainer.className = 'body-container';

  // Миграция старых данных
  if (!step.bodyType) {
    if (step.body && step.body.trim()) {
      step.bodyType = 'raw';
      step.rawType = 'json';
    } else {
      step.bodyType = 'none';
    }
  }
  if (!step.formData) step.formData = [];
  if (!step.urlencoded) step.urlencoded = [];
  if (!step.graphql) step.graphql = { query: '', variables: '' };
  if (!step.rawType) step.rawType = 'json';

  // Радио-кнопки типов
  const bodyTypeRow = document.createElement('div');
  bodyTypeRow.className = 'body-type-row';

  const bodyTypes = [
    { value: 'none', label: 'None', icon: '∅', hint: 'Без тела' },
    { value: 'form-data', label: 'Form-data', icon: '▦', hint: 'Поля и файлы' },
    { value: 'urlencoded', label: 'URL Encoded', icon: '≡', hint: 'HTML form' },
    { value: 'raw', label: 'Raw', icon: '{}', hint: 'JSON, XML, Text' },
    { value: 'binary', label: 'Binary', icon: '⬡', hint: 'Файл' },
    { value: 'graphql', label: 'GraphQL', icon: '◆', hint: 'Query' },
  ];

  const rawEditorId = 'cm-raw-' + idx + '-' + Date.now();
  bodyTypes.forEach((t) => {
    const lbl = document.createElement('label');
    lbl.className = 'body-type-radio';
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = `bodyType-${idx}`;
    radio.value = t.value;
    radio.checked = step.bodyType === t.value;
    radio.addEventListener('change', () => {
      // Сохраняем данные из текущего raw-редактора перед переключением
      const existingEditor = activeEditors.get(rawEditorId);
      if (existingEditor) {
        step.body = existingEditor.editor
          ? existingEditor.editor.getValue()
          : existingEditor.textarea?.value ?? step.body;
      }
      step.bodyType = t.value;
      renderBodyForm();
      debouncedSave();
    });
    const icon = document.createElement('span');
    icon.className = 'body-type-icon';
    icon.textContent = t.icon;
    const text = document.createElement('span');
    text.className = 'body-type-text';
    const name = document.createElement('span');
    name.className = 'body-type-name';
    name.textContent = t.label;
    const hint = document.createElement('span');
    hint.className = 'body-type-hint';
    hint.textContent = t.hint;
    text.append(name, hint);
    lbl.append(radio, icon, text);
    bodyTypeRow.appendChild(lbl);
  });

  bodyContainer.appendChild(bodyTypeRow);

  const bodyFormContainer = document.createElement('div');
  bodyFormContainer.className = 'body-form-container';
  bodyContainer.appendChild(bodyFormContainer);

  // ===== Хелпер: таблица ключ-значение =====
  const renderKeyValueTable = (arr, valuePlaceholder = 'Значение', showType = false) => {
    const wrapper = document.createElement('div');
    wrapper.className = 'key-value-table-wrapper';

    const table = document.createElement('table');
    table.className = 'key-value-table';
    table.innerHTML = `<thead><tr>
            <th class="kv-enabled"></th>
            <th class="kv-key">Ключ</th>
            <th class="kv-value">Значение</th>
            ${showType ? '<th class="kv-type">Тип</th>' : ''}
            <th class="kv-actions"></th>
        </tr></thead>`;
    const tBody = document.createElement('tbody');
    table.appendChild(tBody);

    const renderRow = (item) => {
      const tr = document.createElement('tr');
      tr.className = 'kv-row' + (item.enabled ? '' : ' disabled');

      const tdE = document.createElement('td');
      tdE.className = 'kv-enabled';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = item.enabled !== false;
      cb.onchange = () => {
        item.enabled = cb.checked;
        tr.classList.toggle('disabled', !cb.checked);
        debouncedSave();
      };
      tdE.appendChild(cb);
      tr.appendChild(tdE);

      const tdK = document.createElement('td');
      tdK.className = 'kv-key';
      const ki = document.createElement('input');
      ki.type = 'text';
      ki.value = item.key || '';
      ki.placeholder = 'Ключ';
      ki.oninput = () => {
        item.key = ki.value.trim();
        debouncedSave();
      };
      tdK.appendChild(ki);
      tr.appendChild(tdK);

      const tdV = document.createElement('td');
      tdV.className = 'kv-value';

      if (showType && item.type === 'file') {
        const fileWrap = document.createElement('div');
        fileWrap.className = 'file-input-wrap';
        const fileInput = document.createElement('input');
        fileInput.type = 'file';
        fileInput.className = 'kv-file-input';
        fileInput.onchange = () => {
          if (fileInput.files[0]) {
            item.filePath = fileInput.files[0].path;
            item.fileName = fileInput.files[0].name;
            debouncedSave();
          }
        };
        const fileName = document.createElement('span');
        fileName.className = 'kv-file-name';
        fileName.textContent = item.fileName || 'Выберите файл';
        fileWrap.append(fileInput, fileName);
        tdV.appendChild(fileWrap);
      } else {
        const vi = document.createElement('input');
        vi.type = 'text';
        vi.value = item.value || '';
        vi.placeholder = valuePlaceholder;
        vi.oninput = () => {
          item.value = vi.value;
          debouncedSave();
        };
        tdV.appendChild(vi);
      }
      tr.appendChild(tdV);

      if (showType) {
        const tdT = document.createElement('td');
        tdT.className = 'kv-type';
        const sel = document.createElement('select');
        ['text', 'file'].forEach((opt) => {
          const o = document.createElement('option');
          o.value = opt;
          o.textContent = opt;
          sel.appendChild(o);
        });
        sel.value = item.type || 'text';
        sel.onchange = () => {
          item.type = sel.value;
          debouncedSave();
          tBody.innerHTML = '';
          arr.forEach((it) => renderRow(it));
        };
        tdT.appendChild(sel);
        tr.appendChild(tdT);
      }

      const tdA = document.createElement('td');
      tdA.className = 'kv-actions';
      const rm = document.createElement('button');
      rm.className = 'kv-remove-btn';
      rm.textContent = '✕';
      rm.onclick = () => {
        // Поиск по объекту: индексы, захваченные при рендере, устаревают
        // после удаления предыдущих строк.
        const pos = arr.indexOf(item);
        if (pos !== -1) arr.splice(pos, 1);
        tr.style.opacity = '0';
        setTimeout(() => {
          tr.remove();
          debouncedSave();
        }, 150);
      };
      tdA.appendChild(rm);
      tr.appendChild(tdA);
      tBody.appendChild(tr);
    };

    arr.forEach((item) => renderRow(item));

    const addBtn = document.createElement('button');
    addBtn.className = 'add-kv-btn';
    addBtn.textContent = '+ Добавить';
    addBtn.onclick = () => {
      const newItem = showType
        ? { key: '', value: '', type: 'text', enabled: true }
        : { key: '', value: '', enabled: true };
      arr.push(newItem);
      renderRow(newItem);
      debouncedSave();
    };

    wrapper.append(table, addBtn);
    return wrapper;
  };

  // ===== Рендер формы тела запроса =====
  const renderBodyForm = () => {
    // ВАЖНО: Перед уничтожением формы — сохранить данные из текущего raw-редактора
    const existingEditor = activeEditors.get(rawEditorId);
    if (existingEditor) {
      step.body = existingEditor.editor
        ? existingEditor.editor.getValue()
        : existingEditor.textarea?.value ?? step.body;
      if (existingEditor.editor) {
        try {
          existingEditor.editor.toTextArea();
        } catch {
          /* ignore */
        }
      }
      activeEditors.delete(rawEditorId);
    }

    bodyFormContainer.innerHTML = '';
    const type = step.bodyType;

    switch (type) {
      case 'none': {
        const msg = document.createElement('div');
        msg.className = 'body-info-msg';
        msg.innerHTML = 'ℹ️ Этот запрос не будет иметь тела.';
        bodyFormContainer.appendChild(msg);
        break;
      }

      case 'form-data': {
        const hint = document.createElement('div');
        hint.className = 'body-hint';
        hint.textContent = 'Content-Type: multipart/form-data (устанавливается автоматически с boundary)';
        bodyFormContainer.appendChild(hint);
        bodyFormContainer.appendChild(renderKeyValueTable(step.formData, 'Значение', true));
        break;
      }

      case 'urlencoded': {
        const hint = document.createElement('div');
        hint.className = 'body-hint';
        hint.textContent = 'Content-Type: application/x-www-form-urlencoded';
        bodyFormContainer.appendChild(hint);
        bodyFormContainer.appendChild(renderKeyValueTable(step.urlencoded));
        break;
      }

      case 'raw': {
        // Подвыбор raw типа (JSON/JavaScript/XML/HTML/Text)
        const rawTypeRow = document.createElement('div');
        rawTypeRow.className = 'raw-type-row';
        const rawTypes = [
          { value: 'json', label: 'JSON', icon: '{}', contentType: 'application/json' },
          { value: 'javascript', label: 'JavaScript', icon: 'JS', contentType: 'application/javascript' },
          { value: 'xml', label: 'XML', icon: '<>', contentType: 'application/xml' },
          { value: 'html', label: 'HTML', icon: '</>', contentType: 'text/html' },
          { value: 'text', label: 'Text', icon: 'T', contentType: 'text/plain' },
        ];

        rawTypes.forEach((rt) => {
          const lbl = document.createElement('label');
          lbl.className = 'raw-type-radio';
          const radio = document.createElement('input');
          radio.type = 'radio';
          radio.name = `rawType-${idx}`;
          radio.value = rt.value;
          radio.checked = step.rawType === rt.value;
          radio.addEventListener('change', () => {
            step.rawType = rt.value;
            step.contentType = rt.contentType;

            // Обновляем режим подсветки CodeMirror
            const editorInfo = activeEditors.get(rawEditorId);
            if (editorInfo && editorInfo.editor) {
              const modeMap = {
                json: { name: 'javascript', json: true },
                javascript: 'javascript',
                xml: 'xml',
                html: 'htmlmixed',
                text: 'text',
              };
              editorInfo.editor.setOption('mode', modeMap[rt.value] || 'text');
              editorInfo.editor.refresh();
            }
            debouncedSave();
          });
          const icon = document.createElement('span');
          icon.className = 'raw-type-icon';
          icon.textContent = rt.icon;
          const span = document.createElement('span');
          span.textContent = rt.label;
          lbl.append(radio, icon, span);
          rawTypeRow.appendChild(lbl);
        });
        bodyFormContainer.appendChild(rawTypeRow);

        // CodeMirror editor для raw
        const bf = document.createElement('div');
        bf.className = 'field';
        const blr = document.createElement('div');
        blr.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;';
        blr.appendChild(txt('label', 'Тело запроса (Ctrl+/ для комментариев)'));
        const fmtB = document.createElement('button');
        fmtB.className = 'secondary';
        fmtB.style.cssText = 'padding:2px 10px;font-size:12px;';
        fmtB.textContent = '🎨 Форматировать';
        const itemB = document.createElement('button');
        itemB.type = 'button';
        itemB.className = 'secondary';
        itemB.style.cssText = 'padding:2px 10px;font-size:12px;';
        itemB.textContent = '{{$item}}';
        itemB.title = 'Вставить весь текущий объект Runner';
        blr.append(fmtB, itemB);

        const bta = document.createElement('textarea');
        bta.className = 'step-body';
        bta.value = step.body || '';

        const modeMap = {
          json: { name: 'javascript', json: true },
          javascript: 'javascript',
          xml: 'xml',
          html: 'htmlmixed',
          text: 'text',
        };

        const isHugeBody =
          String(step.body || '').length > HUGE_TEXT_LIMIT && !forceInlineBodyIds.has(step.id);
        if (isHugeBody) {
          fmtB.style.display = 'none';
          itemB.style.display = 'none';
          const panel = document.createElement('div');
          panel.className = 'body-file-mode';
          const megabytes = ((step.body || '').length / 1048576).toFixed(1);
          const lines = (step.body || '').split('\n').length;
          const head = txt(
            'div',
            `Большое тело: ${megabytes} МБ, ${lines.toLocaleString('ru-RU')} строк. Чтобы окно не зависало, оно не загружается в редактор целиком.`,
            'body-file-mode-title',
          );
          const meta = txt(
            'div',
            'Можно открыть файл в системном редакторе (Notepad++/VS Code), отредактировать и нажать «Обновить из файла». Или принудительно открыть здесь — для одной очень длинной строки ввод может быть медленным.',
            'body-file-mode-meta',
          );
          const preview = document.createElement('pre');
          preview.className = 'body-file-mode-preview';
          preview.textContent = (step.body || '').slice(0, 20000);
          const hint = txt(
            'div',
            `Показаны первые 20 000 символов из ${(step.body || '').length.toLocaleString('ru-RU')}.`,
            'body-large-note',
          );
          const actions = document.createElement('div');
          actions.className = 'body-file-mode-actions';
          const openBtn = document.createElement('button');
          openBtn.type = 'button';
          openBtn.className = 'secondary';
          openBtn.textContent = '📄 Открыть в редакторе ОС';
          const refreshBtn = document.createElement('button');
          refreshBtn.type = 'button';
          refreshBtn.className = 'secondary';
          refreshBtn.textContent = '↻ Обновить из файла';
          const inlineBtn = document.createElement('button');
          inlineBtn.type = 'button';
          inlineBtn.className = 'secondary';
          inlineBtn.textContent = '✏️ Редактировать здесь';
          const copyBtn = document.createElement('button');
          copyBtn.type = 'button';
          copyBtn.className = 'secondary';
          copyBtn.textContent = '📋 Копировать';
          actions.append(openBtn, refreshBtn, inlineBtn, copyBtn);

          openBtn.onclick = async () => {
            if (!window.api?.openStepBody) {
              toast('Открытие файла недоступно', 'error');
              return;
            }
            openBtn.disabled = true;
            try {
              const result = await window.api.openStepBody({
                collectionId: activeCollection?.id,
                stepId: step.id,
                bodyFile: step.bodyFile,
                body: step.body,
              });
              if (!result.success) toast(result.error || 'Не удалось открыть файл', 'error', 4000);
            } catch (error) {
              toast(error.message || 'Не удалось открыть файл', 'error', 4000);
            } finally {
              openBtn.disabled = false;
            }
          };
          refreshBtn.onclick = async () => {
            if (!window.api?.readStepBody) return;
            refreshBtn.disabled = true;
            try {
              const result = await window.api.readStepBody({
                collectionId: activeCollection?.id,
                stepId: step.id,
                bodyFile: step.bodyFile,
              });
              if (!result.success) {
                toast(result.error || 'Не удалось прочитать файл', 'error', 4000);
                return;
              }
              step.body = result.body;
              if (result.bodyFile) step.bodyFile = result.bodyFile;
              debouncedSave();
              renderBodyForm();
              toast('Body обновлён из файла', 'success', 2000);
            } catch (error) {
              toast(error.message || 'Не удалось прочитать файл', 'error', 4000);
            } finally {
              refreshBtn.disabled = false;
            }
          };
          inlineBtn.onclick = () => {
            forceInlineBodyIds.add(step.id);
            renderBodyForm();
            toast('Большой редактор открыт. Для многострочного ввода он может быть медленным.', 'info', 3500);
          };
          copyBtn.onclick = async () => {
            try {
              await navigator.clipboard.writeText(step.body || '');
              toast('Body скопирован', 'success', 1500);
            } catch {
              toast('Не удалось скопировать Body', 'error');
            }
          };

          panel.append(head, meta, actions, preview, hint);
          bf.append(blr, panel);
          bodyFormContainer.appendChild(bf);
          activeEditors.set(rawEditorId, { editor: null, textarea: null, wrapper: panel, large: true, fileMode: true });
          const currentRawHuge = rawTypes.find((r) => r.value === step.rawType);
          if (currentRawHuge) step.contentType = currentRawHuge.contentType;
          break;
        }

        const isLargeBody = String(step.body || '').length > LARGE_TEXT_LIMIT;
        const { wrapper: cw, editor: ce } = createCodeMirrorEditor(
          bta,
          step.body || '',
          modeMap[step.rawType] || 'text',
          '540px',
        );
        activeEditors.set(rawEditorId, { editor: ce, wrapper: cw, textarea: bta });
        const itemHint = txt('div', '{{$item}} — весь объект Runner, {{$item.path}} — его поле', 'body-item-hint');
        bf.appendChild(itemHint);
        if (isLargeBody || !ce) {
          const megabytes = ((step.body || '').length / 1048576).toFixed(1);
          bf.appendChild(
            txt(
              'div',
              `Большой текст (${megabytes} МБ): быстрый режим без подсветки, сворачивания и автоформата — ввод не блокирует окно.`,
              'body-large-note',
            ),
          );
        }
        const searchPanel = ce && !isLargeBody
          ? createBodySearchPanel(ce, (nextValue) => {
            step.body = nextValue;
            bta.value = nextValue;
            debouncedSave();
            scheduleBodyFileSave(step, activeCollection?.id);
          }, toast)
          : null;

        // ===== АВТОФОРМАТИРОВАНИЕ JSON ПРИ ПЕРВОМ ОТКРЫТИИ =====
        if (ce) {
          if (
            !step._wasFormatted &&
            step.rawType === 'json' &&
            step.body &&
            step.body.trim() &&
            step.body.length <= LARGE_TEXT_LIMIT
          ) {
            requestAnimationFrame(() => {
              try {
                const currentText = ce.getValue().trim();
                if (currentText) {
                  const parsed = JSON.parse(currentText);
                  const formatted = JSON.stringify(parsed, null, 2);
                  if (formatted !== currentText) {
                    ce.setValue(formatted);
                    step.body = formatted;
                    debouncedSave();
                  }
                }
                step._wasFormatted = true;
              } catch {
                // JSON невалидный — помечаем, чтобы не пытаться снова
                step._wasFormatted = true;
              }
            });
          }

          // Автосохранение step.body при каждом изменении. Manager уже
          // синхронизировал hidden textarea, поэтому не копируем документ
          // второй раз через ce.getValue().
          ce.on('change', () => {
            step.body = bta.value;
            debouncedSave();
            scheduleBodyFileSave(step, activeCollection?.id);
          });
          ce.on('blur', () => {
            if (isLargeBody || step.bodyFile) void flushBodyFileSave(step, activeCollection?.id);
          });
        } else {
          bta.addEventListener('input', () => {
            step.body = bta.value;
            debouncedSave();
            scheduleBodyFileSave(step, activeCollection?.id);
          });
          bta.addEventListener('blur', () => {
            void flushBodyFileSave(step, activeCollection?.id);
          });
        }

        fmtB.onclick = (e) => {
          e.stopPropagation();
          formatCurrentEditor(rawEditorId);
        };
        if (searchPanel) bf.append(blr, searchPanel, cw);
        else bf.append(blr, cw);
        bodyFormContainer.appendChild(bf);

        // Refresh после рендера (убирает баг с "невидимым" текстом)
        requestAnimationFrame(() => {
          if (ce) {
            ce.refresh();
          }
        });

        // Устанавливаем contentType автоматически
        const currentRaw = rawTypes.find((r) => r.value === step.rawType);
        if (currentRaw) step.contentType = currentRaw.contentType;
        break;
      }

      case 'binary': {
        const hint = document.createElement('div');
        hint.className = 'body-hint';
        hint.textContent = 'Отправит файл как бинарные данные (application/octet-stream)';
        bodyFormContainer.appendChild(hint);

        const fileField = document.createElement('div');
        fileField.className = 'binary-file-field';
        fileField.appendChild(txt('label', 'Выберите файл'));

        const fileRow = document.createElement('div');
        fileRow.className = 'binary-file-row';

        const fileInput = document.createElement('input');
        fileInput.type = 'file';
        fileInput.className = 'binary-file-input';
        fileInput.id = `binary-file-${idx}-${Date.now()}`;
        fileInput.onchange = () => {
          if (fileInput.files[0]) {
            step.binaryPath = fileInput.files[0].path;
            step.binaryName = fileInput.files[0].name;
            fileNameSpan.textContent = step.binaryName;
            fileRow.classList.add('has-file');
            debouncedSave();
          }
        };

        const pickBtn = document.createElement('label');
        pickBtn.className = 'binary-file-pick';
        pickBtn.htmlFor = fileInput.id;
        pickBtn.innerHTML = '<span class="binary-file-pick-icon">📎</span><span>Выбрать файл</span>';

        const fileNameSpan = document.createElement('span');
        fileNameSpan.className = 'binary-file-name';
        fileNameSpan.textContent = step.binaryName || 'Файл не выбран';
        if (step.binaryName) fileRow.classList.add('has-file');

        const clearBtn = document.createElement('button');
        clearBtn.className = 'secondary binary-file-clear';
        clearBtn.textContent = 'Очистить';
        clearBtn.onclick = () => {
          step.binaryPath = '';
          step.binaryName = '';
          fileInput.value = '';
          fileNameSpan.textContent = 'Файл не выбран';
          fileRow.classList.remove('has-file');
          debouncedSave();
        };

        fileRow.append(fileInput, pickBtn, fileNameSpan, clearBtn);
        fileField.appendChild(fileRow);
        bodyFormContainer.appendChild(fileField);
        break;
      }

      case 'graphql': {
        const hint = document.createElement('div');
        hint.className = 'body-hint';
        hint.textContent = 'Content-Type: application/json (GraphQL query + variables)';
        bodyFormContainer.appendChild(hint);

        // Query textarea
        const queryField = document.createElement('div');
        queryField.className = 'field';
        queryField.appendChild(txt('label', 'GraphQL Query'));
        const queryTA = document.createElement('textarea');
        queryTA.className = 'graphql-query';
        queryTA.placeholder = 'query {\n  user(id: 1) {\n    name\n    email\n  }\n}';
        queryTA.value = step.graphql.query || '';
        queryTA.style.minHeight = '150px';
        queryTA.oninput = () => {
          step.graphql.query = queryTA.value;
          debouncedSave();
        };
        queryField.appendChild(queryTA);
        bodyFormContainer.appendChild(queryField);

        // Variables textarea (JSON)
        const varsField = document.createElement('div');
        varsField.className = 'field';
        varsField.appendChild(txt('label', 'GraphQL Variables (JSON)'));
        const varsTA = document.createElement('textarea');
        varsTA.className = 'graphql-variables';
        varsTA.placeholder = '{\n  "id": 1\n}';
        varsTA.value = step.graphql.variables || '';
        varsTA.style.minHeight = '80px';
        varsTA.oninput = () => {
          step.graphql.variables = varsTA.value;
          debouncedSave();
        };
        varsField.appendChild(varsTA);
        bodyFormContainer.appendChild(varsField);

        step.contentType = 'application/json';
        break;
      }
    }
  };

  renderBodyForm();
  tbc.body.appendChild(bodyContainer);

  // ================== Settings Tab ==================
  const settingsContainer = document.createElement('div');
  settingsContainer.className = 'step-settings';

  const settingsHint = txt(
    'div',
    'Таймаут, повторы и проверка SSL применяются и к Send, и к Runner. Повторы срабатывают на сетевые ошибки, таймаут, 5xx и 429 (пауза 0.4–5 с).',
    'step-settings-hint',
  );

  const timeoutField = document.createElement('div');
  timeoutField.className = 'field';
  timeoutField.appendChild(txt('label', 'Таймаут запроса, мс'));
  const timeoutInput = document.createElement('input');
  timeoutInput.type = 'number';
  timeoutInput.min = '1000';
  timeoutInput.max = '3600000';
  timeoutInput.step = '1000';
  timeoutInput.placeholder = '1000000 (по умолчанию)';
  timeoutInput.value = step.timeout != null ? String(step.timeout) : '';
  timeoutInput.addEventListener('input', () => {
    const raw = timeoutInput.value.trim();
    if (!raw) delete step.timeout;
    else step.timeout = clampRequestTimeout(raw);
    debouncedSave();
  });
  timeoutInput.addEventListener('blur', () => {
    timeoutInput.value = step.timeout != null ? String(step.timeout) : '';
  });
  timeoutField.appendChild(timeoutInput);

  const retriesField = document.createElement('div');
  retriesField.className = 'field';
  retriesField.appendChild(txt('label', 'Повторов при ошибке'));
  const retriesInput = document.createElement('input');
  retriesInput.type = 'number';
  retriesInput.min = '0';
  retriesInput.max = '10';
  retriesInput.step = '1';
  retriesInput.value = String(step.retries || 0);
  retriesInput.addEventListener('input', () => {
    step.retries = clampRequestRetries(retriesInput.value);
    debouncedSave();
  });
  retriesInput.addEventListener('blur', () => {
    retriesInput.value = String(step.retries || 0);
  });
  retriesField.appendChild(retriesInput);

  const insecureRow = document.createElement('div');
  insecureRow.className = 'step-insecure-row';
  const insecureCb = document.createElement('input');
  insecureCb.type = 'checkbox';
  insecureCb.checked = step.insecure === true;
  insecureCb.addEventListener('change', () => {
    step.insecure = insecureCb.checked;
    debouncedSave();
  });
  const insecureText = document.createElement('span');
  insecureText.textContent = 'Не проверять SSL-сертификат (https)';
  insecureRow.append(insecureCb, insecureText);
  insecureRow.addEventListener('click', (e) => {
    if (e.target === insecureCb) return;
    insecureCb.checked = !insecureCb.checked;
    step.insecure = insecureCb.checked;
    debouncedSave();
  });
  const insecureHint = txt('div', 'Полезно для внутренних API с самоподписанным сертификатом. Включайте осознанно.', 'step-settings-hint');

  const redirectRow = document.createElement('div');
  redirectRow.className = 'step-insecure-row';
  const redirectCb = document.createElement('input');
  redirectCb.type = 'checkbox';
  redirectCb.checked = step.followRedirects !== false;
  redirectCb.addEventListener('change', () => {
    step.followRedirects = redirectCb.checked;
    debouncedSave();
  });
  const redirectText = document.createElement('span');
  redirectText.textContent = 'Следовать редиректам (3xx)';
  redirectRow.append(redirectCb, redirectText);
  redirectRow.addEventListener('click', (e) => {
    if (e.target === redirectCb) return;
    redirectCb.checked = !redirectCb.checked;
    step.followRedirects = redirectCb.checked;
    debouncedSave();
  });

  const networkContainer = document.createElement('div');
  networkContainer.className = 'step-network-settings';
  networkContainer.appendChild(txt('div', 'Прокси и клиентские сертификаты (PEM)', 'step-settings-hint'));

  const proxyField = document.createElement('div');
  proxyField.className = 'field';
  proxyField.appendChild(txt('label', 'Прокси'));
  const proxyInput = document.createElement('input');
  proxyInput.type = 'text';
  proxyInput.placeholder = 'http://proxy:8080';
  proxyInput.value = step.proxyUrl || '';
  proxyInput.addEventListener('input', () => {
    step.proxyUrl = proxyInput.value.trim();
    debouncedSave();
  });
  proxyField.appendChild(proxyInput);
  networkContainer.appendChild(proxyField);

  const createPathField = (labelText, value, onChange) => {
    const field = document.createElement('div');
    field.className = 'field path-field';
    field.appendChild(txt('label', labelText));
    const row = document.createElement('div');
    row.className = 'path-input-row';
    const input = document.createElement('input');
    input.type = 'text';
    input.placeholder = 'Путь к файлу';
    input.value = value || '';
    input.addEventListener('input', () => onChange(input.value.trim()));
    const pickButton = document.createElement('button');
    pickButton.type = 'button';
    pickButton.className = 'secondary path-pick-btn';
    pickButton.textContent = 'Выбрать';
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.pem,.crt,.cer,.key';
    fileInput.style.display = 'none';
    fileInput.addEventListener('change', () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      input.value = file.path;
      onChange(file.path);
    });
    pickButton.addEventListener('click', () => fileInput.click());
    row.append(input, pickButton, fileInput);
    field.appendChild(row);
    return field;
  };

  networkContainer.append(
    createPathField('Клиентский сертификат', step.clientCertPath, (value) => {
      step.clientCertPath = value;
      debouncedSave();
    }),
    createPathField('Ключ клиента', step.clientKeyPath, (value) => {
      step.clientKeyPath = value;
      debouncedSave();
    }),
    createPathField('CA-сертификат (необязательно)', step.caPath, (value) => {
      step.caPath = value;
      debouncedSave();
    }),
    txt('div', 'Сертификат и ключ указываются вместе; файлы читаются только при выполнении запроса.', 'step-settings-hint'),
  );

  settingsContainer.append(settingsHint, timeoutField, retriesField, insecureRow, redirectRow, networkContainer, insecureHint);
  tbc.settings.appendChild(settingsContainer);

  card.append(tbc.params, tbc.headers, tbc.auth, tbc.body, tbc.scripts, tbc.documentation, tbc.settings);

  // ================== Save Logic ==================
  const save = () => {
    step.name = ni.value.trim();
    step.url = ui.value.trim();
    step.method = md.value;
    md.dataset.method = step.method;
    nm.textContent = truncateName(step.name || `Шаг ${idx + 1}`, 48);
    nm.title = step.name || `Шаг ${idx + 1}`;
    debouncedSave();
  };
  [ni, ui, md].forEach((el) => el.addEventListener('input', save));

  return card;
}

// ================== Runner ==================
const formatTime = (ms) => {
  if (ms < 1000) return `${ms}ms`;
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${seconds}с`;
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes}м ${remainingSeconds}с`;
};

let runnerAutoHideTimer = null;
// Прогресс-события идут отдельным каналом IPC и могут прийти уже после ответа
// run-collection — тогда они затирали итоговую сводку.
let runnerRunActive = false;
let runnerScriptErrorShown = false;
let lastRunItems = [];
let lastRunMeta = null;

// Ограничения на объём результатов: раньше они копились без предела и
// раздували data-файл (в реальных данных — половина 48 МБ).
const MAX_STORED_RESULTS = 200;
const MAX_RUNNER_ROWS = 500;

function showContextRunner() {
  if (runnerAutoHideTimer) {
    clearTimeout(runnerAutoHideTimer);
    runnerAutoHideTimer = null;
  }
  if (runnerTab) runnerTab.style.display = 'block';
}

function hideContextRunner() {
  if (runnerAutoHideTimer) {
    clearTimeout(runnerAutoHideTimer);
    runnerAutoHideTimer = null;
  }
  if (runnerTab) runnerTab.style.display = 'none';
  if (progressEl) progressEl.innerHTML = '';
}

function scheduleRunnerAutoHide(delay = 7000) {
  if (runnerAutoHideTimer) clearTimeout(runnerAutoHideTimer);
  runnerAutoHideTimer = setTimeout(() => {
    hideContextRunner();
  }, delay);
}

if (hideRunnerResultsBtn) hideRunnerResultsBtn.addEventListener('click', hideContextRunner);
const showRunnerResultsBtn = document.getElementById('showRunnerResultsBtn');
if (showRunnerResultsBtn) {
  showRunnerResultsBtn.addEventListener('click', () => showContextRunner());
}
if (openHistoryFromRunnerBtn) openHistoryFromRunnerBtn.addEventListener('click', () => globalHistoryBtn?.click());

const exportRunnerReportJsonBtn = document.getElementById('exportRunnerReportJsonBtn');
const exportRunnerReportCsvBtn = document.getElementById('exportRunnerReportCsvBtn');
const rerunFailedBtn = document.getElementById('rerunFailedBtn');

function getCurrentRunnerReport() {
  if (!activeCollection || !Array.isArray(activeCollection.results) || activeCollection.results.length === 0) {
    toast('Сначала выполните коллекцию', 'warning', 3000);
    return null;
  }
  return buildRunnerReport(activeCollection.results, {
    collection: activeCollection.name || '',
    environment: lastRunMeta?.environment || '',
    startedAt: lastRunMeta?.startedAt || '',
    finishedAt: lastRunMeta?.finishedAt || '',
  });
}

async function exportRunnerReport(format) {
  const report = getCurrentRunnerReport();
  if (!report || !window.api.saveResponseFile) return;
  const content = format === 'csv' ? reportToCsv(report) : JSON.stringify(report, null, 2);
  try {
    const result = await window.api.saveResponseFile(content, reportFileName(report.collection, format));
    if (result?.success) toast(`Отчёт ${format.toUpperCase()} сохранён`, 'success', 3000);
    else if (result?.error) toast('Не удалось сохранить отчёт: ' + result.error, 'error');
  } catch (e) {
    toast('Не удалось сохранить отчёт: ' + e.message, 'error');
  }
}

if (exportRunnerReportJsonBtn) exportRunnerReportJsonBtn.addEventListener('click', () => exportRunnerReport('json'));
if (exportRunnerReportCsvBtn) exportRunnerReportCsvBtn.addEventListener('click', () => exportRunnerReport('csv'));

if (rerunFailedBtn) {
  rerunFailedBtn.addEventListener('click', () => {
    if (!activeCollection || !Array.isArray(activeCollection.results) || activeCollection.results.length === 0) {
      toast('Сначала выполните коллекцию', 'warning', 3000);
      return;
    }
    const failed = selectFailedItems(activeCollection.results, lastRunItems);
    if (!failed.length) {
      toast('Упавших запросов нет', 'info', 2500);
      return;
    }
    if (!runnerJsonInput) return;
    runnerJsonInput.value = JSON.stringify(failed);
    runnerJsonInput.dispatchEvent(new Event('input', { bubbles: true }));
    if (typeof updateRunnerJsonStatus === 'function') updateRunnerJsonStatus();
    toast(`Повторный запуск: ${failed.length} элем.`, 'info', 2500);
    runCollectionBtn.click();
  });
}

const concurrencyInput = document.getElementById('concurrencyInput');
const stopOnErrorInput = document.getElementById('stopOnErrorInput');

runCollectionBtn.addEventListener('click', async () => {
  if (!activeCollection || !activeCollection.steps?.length) {
    toast('Добавьте шаги', 'warning');
    return;
  }
  const stepsToRun = activeCollection.steps.filter((step) => step.enabled !== false);
  if (!stepsToRun.length) {
    toast('Все шаги отключены для Runner', 'warning');
    return;
  }
  const concurrency = clampInt(concurrencyInput?.value, 1, 10, 1);
  const stopOnError = stopOnErrorInput?.checked === true;

  const invalidStep = stepsToRun.find((step) => !prepareRawJsonBody(step));
  if (invalidStep) {
    toast(`Проверьте Body в шаге: ${invalidStep.name || 'без названия'}`, 'error', 6000);
    return;
  }
  let items;
  try {
    items = await readDataFile();
  } catch (e) {
    toast('Ошибка файла: ' + e.message, 'error');
    return;
  }
  try {
    stepsToRun.forEach((step) => {
      items.forEach((item) => rememberRequestData(step, JSON.stringify(item), 'Runner'));
      updateStepMemoryButton(step);
    });
    debouncedSave();
  } catch {
    /* memory is best-effort */
  }
  // Проверяем задержку до запуска: иначе опечатка вида 1e21 незаметно
  // превращалась в «зависший» запуск (раньше parseInt вообще давал 1 мс).
  const rawDelay = Number(delayInput.value);
  if (Number.isFinite(rawDelay) && rawDelay > MAX_DELAY_MS) {
    toast(`Слишком большая задержка: максимум ${Math.round(MAX_DELAY_MS / 60000)} мин`, 'error', 5000);
    return;
  }
  const delay = clampDelay(delayInput.value);
  if (String(rawDelay) !== String(delay) && delayInput.value !== '') {
    // Отрицательные и дробные значения приводим к нормальному виду.
    delayInput.value = String(delay);
  }
  lastRunItems = Array.isArray(items) ? items : [];
  lastRunMeta = {
    collection: activeCollection.name || '',
    startedAt: new Date().toISOString(),
    environment: getActiveEnvironment()?.name || '',
  };
  if (stopCollectionBtn) {
    stopCollectionBtn.style.display = 'flex';
    runCollectionBtn.style.display = 'none';
  }
  if (!activeCollection.results) activeCollection.results = [];
  else activeCollection.results.length = 0;
  showContextRunner();
  runnerResultsBody.innerHTML = '';
  progressEl.innerHTML =
    '<div style="color: var(--accent); font-style: italic; padding: 8px 0;">⏳ Запуск и выполнение запросов...</div>';
  let runSucceeded = false;
  runnerRunActive = true;
  runnerScriptErrorShown = false;
  trackCollectionUsage(activeCollection);
  debouncedSave();
  setStatusBarRunner(t('status.runnerRunning'));
  setStatusBarLast('—');
  try {
    const result = await window.api.runCollection(
      stepsToRun,
      items,
      delay,
      activeCollection.name,
      getActiveEnvironment(),
      activeCollection.id,
      { concurrency, stopOnError },
    );
    // Ответ main может обогнать последнее progress-событие: даём очереди
    // доехать, иначе последняя строка терялась, а сводка перезаписывалась.
    await new Promise((resolve) => setTimeout(resolve, 60));
    // Ответ получен — поздние progress-события больше не должны перерисовывать панель.
    runnerRunActive = false;
    setStatusBarRunner(t('status.runnerReady'));
    setStatusBarLast(`${result.totalExecuted ?? 0} запросов за ${formatTime(result.totalTime || 0)}`);
    if (lastRunMeta) lastRunMeta.finishedAt = new Date().toISOString();
    applyRuntimeEnvironmentValues(result.environment);
    if (!result.success) {
      // Запуск прерван script (pm.abort) или ошибкой валидации в главном процессе.
      const reason = result.error || (result.cancelled ? 'Выполнение остановлено' : 'Запуск не выполнен');
      progressEl.innerHTML = `
            <div style="display: flex; flex-direction: column; gap: 8px; font-size: 13px; background: var(--warning); padding: 16px; border-radius: var(--radius-md); border-left: 4px solid var(--warning); margin-top: 12px;">
                <div style="font-weight: 700; color: var(--text-primary); font-size: 15px;">⏹ ${escapeHtml(reason)}</div>
                <div style="color: var(--text-primary);">Выполнено запросов: ${result.totalExecuted ?? 0} за ${formatTime(result.totalTime || 0)}</div>
            </div>
        `;
      toast(reason, 'warning', 5000);
    } else {
      runSucceeded = true;
      const runSummary = summarizeResults(activeCollection.results);
      const testSummary = summarizeTests(activeCollection.results);
      progressEl.innerHTML = `
            <div style="display: flex; flex-direction: column; gap: 8px; font-size: 13px; background: var(--success-bg); padding: 16px; border-radius: var(--radius-md); border-left: 4px solid var(--success); margin-top: 12px;">
                <div style="font-weight: 700; color: var(--success); font-size: 15px; display: flex; align-items: center; gap: 8px;">✅ Выполнение завершено!</div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 4px;">
                    <div style="background: var(--bg-card); padding: 10px; border-radius: var(--radius-sm); border: 1px solid var(--border);">
                        <div style="font-size: 11px; color: var(--text-secondary); text-transform: uppercase; margin-bottom: 4px;">Всего запросов</div>
                        <div style="font-size: 18px; font-weight: 700; color: var(--text-primary);">${result.totalExecuted}</div>
                    </div>
                    <div style="background: var(--bg-card); padding: 10px; border-radius: var(--radius-sm); border: 1px solid var(--border);">
                        <div style="font-size: 11px; color: var(--text-secondary); text-transform: uppercase; margin-bottom: 4px;">Общее время</div>
                        <div style="font-size: 18px; font-weight: 700; color: var(--text-primary);">${formatTime(result.totalTime)}</div>
                    </div>
                    <div style="background: var(--bg-card); padding: 10px; border-radius: var(--radius-sm); border: 1px solid var(--border); grid-column: span 2;">
                        <div style="font-size: 11px; color: var(--text-secondary); text-transform: uppercase; margin-bottom: 4px;">Среднее время запроса</div>
                        <div style="font-size: 18px; font-weight: 700; color: var(--accent);">${formatTime(result.avgTime)}</div>
                    </div>
                </div>
                <div style="font-size: 12px; color: var(--text-secondary);">Успешно: ${runSummary.passed} · Ошибок: ${runSummary.failed} · Успешность: ${runSummary.successRate}%${testSummary.total ? ` · Тесты: ${testSummary.passed}/${testSummary.total}` : ''}</div>
            </div>
        `;
      toast('Коллекция выполнена', 'success');
    }
  } catch (e) {
    runnerRunActive = false;
    setStatusBarRunner(t('status.runnerReady'));
    setStatusBarLast(t('status.errorRun'));
    progressEl.innerHTML = `
            <div style="display: flex; flex-direction: column; gap: 8px; font-size: 13px; background: var(--error-bg); padding: 16px; border-radius: var(--radius-md); border-left: 4px solid var(--danger); margin-top: 12px;">
                <div style="font-weight: 700; color: var(--danger); font-size: 15px;">❌ Критическая ошибка выполнения</div>
                <div style="color: var(--text-primary);">${escapeHtml(e.message)}</div>
            </div>
        `;
    toast('Ошибка: ' + e.message, 'error');
  }
  if (showRunnerResultsBtn) {
    showRunnerResultsBtn.style.display = activeCollection.results?.length ? 'inline-flex' : 'none';
  }
  if (runSucceeded) scheduleRunnerAutoHide();
  if (stopCollectionBtn) {
    stopCollectionBtn.style.display = 'none';
    runCollectionBtn.style.display = 'flex';
  }
  dataFileInput.value = '';
  selectedFileName.textContent = 'Файл не выбран';
});

if (stopCollectionBtn) {
  stopCollectionBtn.addEventListener('click', async () => {
    if (await confirmDialog('Остановить выполнение', 'Прервать выполнение коллекции?')) {
      stopCollectionBtn.disabled = true;
      stopCollectionBtn.textContent = 'Остановка...';
      const result = await window.api.stopCollection();
      if (result.success) {
        progressEl.innerHTML = `
                    <div style="display: flex; flex-direction: column; gap: 8px; font-size: 13px; background: var(--warning); padding: 16px; border-radius: var(--radius-md); border-left: 4px solid var(--warning); margin-top: 12px;">
                        <div style="font-weight: 700; color: var(--warning); font-size: 15px;">⏹ Выполнение остановлено пользователем</div>
                    </div>
                `;
        toast('Выполнение остановлено', 'warning');
      }
      stopCollectionBtn.disabled = false;
      stopCollectionBtn.textContent = '⏹ Остановить';
      stopCollectionBtn.style.display = 'none';
      runCollectionBtn.style.display = 'flex';
    }
  });
}

if (window.api.onStop) {
  window.api.onStop(() => {
    progressEl.innerHTML = `<div style="display: flex; flex-direction: column; gap: 8px; font-size: 13px; background: var(--warning); padding: 16px; border-radius: var(--radius-md); border-left: 4px solid var(--warning); margin-top: 12px;"><div style="font-weight: 700; color: var(--warning); font-size: 15px;">⏹ Выполнение остановлено</div></div>`;
    if (stopCollectionBtn) {
      stopCollectionBtn.style.display = 'none';
      runCollectionBtn.style.display = 'flex';
    }
    toast('Выполнение остановлено', 'warning');
  });
}

window.api.onProgress((progressData) => {
  // Итог запуска уже показан — запоздавшие события прогресса игнорируем,
  // иначе они затирали сводку «Выполнение завершено».
  if (!runnerRunActive) return;
  if (progressData.environment) applyRuntimeEnvironmentValues(progressData.environment);
  const {
    item,
    stepName,
    success,
    status,
    error,
    response,
    requestNumber,
    totalRequests,
    requestDuration,
    elapsedMs,
    etaMs,
    avgRequestTime,
    requestBody,
    requestHeaders,
    scriptError,
  } = progressData;
  if (scriptError && !runnerScriptErrorShown) {
    runnerScriptErrorShown = true;
    toast('Post-response script: ' + scriptError, 'error', 6000);
  }
  const row = document.createElement('tr');
  row.className = success ? 'success' : 'error';
  row.dataset.responseData = response ? JSON.stringify(response) : '';
  row.dataset.error = error || '';
  row.dataset.item = item;
  row.dataset.stepName = stepName;
  row.dataset.requestDuration = requestDuration || '';
  row.dataset.requestBody = requestBody || '';
  row.dataset.requestHeaders = requestHeaders ? JSON.stringify(requestHeaders) : '';
  row.appendChild(txt('td', `${requestNumber}/${totalRequests}`));
  row.appendChild(txt('td', item));
  row.appendChild(txt('td', stepName));
  const td3 = document.createElement('td');
  const badge = txt(
    'span',
    success ? `✓ ${status}` : `✗ ${status || 'ERROR'}`,
    `status-badge ${success ? 'status-success' : 'status-error'}`,
  );
  td3.appendChild(badge);
  row.appendChild(td3);
  const td4 = document.createElement('td');
  td4.textContent = `${requestDuration}ms`;
  td4.style.fontFamily = 'monospace';
  td4.style.fontSize = '12px';
  row.appendChild(td4);
  runnerResultsBody.appendChild(row);
  setStatusBarLast(`${success ? '✓' : '✗'} ${status || 'ERROR'} · ${requestDuration} мс`);
  // Держим в DOM только последние строки, иначе многотысячный запуск
  // превращает таблицу в тормозящую страницу.
  while (runnerResultsBody.children.length > MAX_RUNNER_ROWS) {
    runnerResultsBody.removeChild(runnerResultsBody.firstElementChild);
  }
  if (activeCollection) {
    if (!activeCollection.results) activeCollection.results = [];
    activeCollection.results.push({
      id: generateUniqueId(),
      timestamp: new Date().toISOString(),
      item,
      stepName,
      success,
      status,
      error,
      responseData: row.dataset.responseData,
      requestBody: row.dataset.requestBody,
      requestHeaders: row.dataset.requestHeaders,
      requestDuration,
    });
    if (activeCollection.results.length > MAX_STORED_RESULTS) {
      activeCollection.results.splice(0, activeCollection.results.length - MAX_STORED_RESULTS);
    }
  }
  row.addEventListener('dblclick', () => showResponseDetails(row));
  row.addEventListener('contextmenu', (event) =>
    showContextMenu(event, [{ label: 'Открыть детали', run: () => showResponseDetails(row) }]),
  );
  const progressPercent = Math.round((requestNumber / totalRequests) * 100);
  progressEl.innerHTML = `
        <div style="display: flex; flex-direction: column; gap: 4px; font-size: 12px;">
            <div><strong>Прогресс:</strong> ${requestNumber}/${totalRequests} (${progressPercent}%)</div>
            <div><strong>Текущий:</strong> ${stepName} → ${formatTime(requestDuration)}</div>
            <div><strong>Среднее время:</strong> ${formatTime(avgRequestTime)}</div>
            <div><strong>Прошло:</strong> ${formatTime(elapsedMs)}</div>
            <div><strong>Осталось:</strong> ~${formatTime(etaMs)}</div>
        </div>
    `;
});

function _renderRunnerTable(res) {
  runnerResultsBody.innerHTML = '';
  res.forEach((r, index) => {
    const row = document.createElement('tr');
    row.className = r.success ? 'success' : 'error';
    row.dataset.responseData = r.responseData || '';
    row.dataset.error = r.error || '';
    row.dataset.item = r.item;
    row.dataset.stepName = r.stepName;
    row.dataset.requestDuration = r.requestDuration || '';
    row.dataset.requestBody = r.requestBody || '';
    row.dataset.requestHeaders = r.requestHeaders || '';
    row.appendChild(txt('td', `${index + 1}/${res.length}`));
    row.appendChild(txt('td', r.item || ''));
    row.appendChild(txt('td', r.stepName || ''));
    const td = document.createElement('td');
    td.appendChild(
      txt(
        'span',
        r.success ? `✓ ${r.status}` : `✗ ${r.status || 'ERROR'}`,
        `status-badge ${r.success ? 'status-success' : 'status-error'}`,
      ),
    );
    row.appendChild(td);
    const tdTime = document.createElement('td');
    tdTime.textContent = r.requestDuration ? `${r.requestDuration}ms` : '—';
    row.appendChild(tdTime);
    row.addEventListener('dblclick', () => showResponseDetails(row));
  row.addEventListener('contextmenu', (event) =>
    showContextMenu(event, [{ label: 'Открыть детали', run: () => showResponseDetails(row) }]),
  );
    runnerResultsBody.appendChild(row);
  });
}

// ================== Send ==================
function extractVariables(step) {
  const dataVars = new Set();
  const envVars = new Set();
  const placeholderPath = '[A-Za-z0-9_$-]+(?:\\.[A-Za-z0-9_$-]+)*';
  const envRegex = new RegExp(`\\{\\{\\s*(${placeholderPath})\\s*\\}\\}`, 'g');
  const dataRegex = new RegExp(`(?<!\\{)\\{(${placeholderPath})\\}(?!\\})`, 'g');
  const scanString = (str) => {
    if (!str || typeof str !== 'string') return;
    let m;
    while ((m = envRegex.exec(str)) !== null) envVars.add(m[1].trim());
    envRegex.lastIndex = 0;
    while ((m = dataRegex.exec(str)) !== null) dataVars.add(m[1].trim());
    dataRegex.lastIndex = 0;
  };
  const scanJsonValue = (value) => {
    if (typeof value === 'string') scanString(value);
    else if (Array.isArray(value)) value.forEach(scanJsonValue);
    else if (value && typeof value === 'object') Object.values(value).forEach(scanJsonValue);
  };
  scanString(step.url);
  scanString(step.auth);
  if (Array.isArray(step.customHeaders)) {
    step.customHeaders.forEach((h) => {
      if (h.enabled !== false) {
        scanString(h.key);
        scanString(h.value);
      }
    });
  }
  if (step.body && typeof step.body === 'string') {
    const cleanedBody = stripJsonCommentsForFormat(step.body).trim();
    try {
      const parsed = JSON.parse(cleanedBody);
      scanJsonValue(parsed);
    } catch {
      scanString(step.body);
    }
  }
  return { dataVars: Array.from(dataVars).sort(), envVars: Array.from(envVars).sort() };
}
function openSendModal(step) {
  currentStepForSend = step;
  sendRequestModal.classList.add('active');
  const infoEl = sendRequestModal.querySelector('.send-modal-step-name');
  if (infoEl) infoEl.textContent = `${step.method || 'GET'} ${step.name || 'Без названия'}`;
  const { dataVars, envVars } = extractVariables(step);
  const activeEnv = getActiveEnvironment();
  const envSection = document.getElementById('sendEnvVarsSection');
  const envContainer = document.getElementById('sendEnvVarsContainer');
  if (envContainer) {
    envContainer.innerHTML = '';
    if (envVars.length > 0) {
      envSection.style.display = 'block';
      envVars.forEach((varName) => {
        const row = document.createElement('div');
        row.className = 'send-var-row';
        const label = document.createElement('div');
        label.className = 'send-var-label';
        label.innerHTML = `<span class="send-var-badge env">ENV</span> ${escapeHtml(varName)}`;
        const value = document.createElement('div');
        value.className = 'send-var-value';
        if (varName in activeEnv) {
          value.textContent = activeEnv[varName];
          value.classList.add('has-value');
        } else {
          value.textContent = '⚠ не задано в окружении';
          value.classList.add('no-value');
        }
        row.appendChild(label);
        row.appendChild(value);
        envContainer.appendChild(row);
      });
    } else {
      envSection.style.display = 'none';
    }
  }
  const dataSection = document.getElementById('sendDataVarsSection');
  const dataContainer = document.getElementById('sendDataVarsContainer');
  if (dataContainer) {
    dataContainer.innerHTML = '';
    if (dataVars.length > 0) {
      dataSection.style.display = 'block';
      dataVars.forEach((varName) => {
        const row = document.createElement('div');
        row.className = 'send-var-row';
        const label = document.createElement('div');
        label.className = 'send-var-label';
        label.innerHTML = `<span class="send-var-badge data">DATA</span> ${escapeHtml(varName)}`;
        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'send-var-input';
        input.placeholder = `Значение для ${varName}`;
        input.dataset.varName = varName;
        row.appendChild(label);
        row.appendChild(input);
        dataContainer.appendChild(row);
      });
      setTimeout(() => {
        const firstInput = dataContainer.querySelector('.send-var-input');
        if (firstInput) firstInput.focus();
      }, 100);
    } else {
      dataSection.style.display = 'none';
    }
  }
  const noVarsMsg = document.getElementById('sendNoVarsMsg');
  if (noVarsMsg) noVarsMsg.style.display = envVars.length === 0 && dataVars.length === 0 ? 'block' : 'none';
  updateRawJsonFromInputs();
  if (dataContainer) {
    dataContainer.querySelectorAll('.send-var-input').forEach((input) => {
      input.addEventListener('input', updateRawJsonFromInputs);
    });
  }
}
function updateRawJsonFromInputs() {
  const dataContainer = document.getElementById('sendDataVarsContainer');
  if (!dataContainer || !testDataInput) return;
  const obj = {};
  dataContainer.querySelectorAll('.send-var-input').forEach((input) => {
    const name = input.dataset.varName;
    if (!name) return;
    // Тот же безопасный разбор, что и в JSON Generator: длинные ID
    // (00677045499780734996) остаются строками, а не теряют точность.
    obj[name] = parseJsonValue(input.value);
  });
  testDataInput.value = JSON.stringify(obj, null, 2);
}

function prepareRawJsonBody(step) {
  if (!step || step.bodyType !== 'raw' || step.rawType !== 'json' || !step.body || !step.body.trim()) return true;
  // Не парсим мегабайтные тела синхронно перед каждым запуском: это делает
  // main при реальной отправке, а для интерактивного Send ошибка всё равно
  // будет показана. Так запуск не замирает на 1-2 секунды.
  if (String(step.body).length > LARGE_TEXT_LIMIT) return true;
  try {
    const hasPlaceholders = hasJsonPlaceholders(step.body);
    // Placeholders are replaced in the main process when the runner item is
    // known. For the pre-flight check we only need syntactically valid JSON,
    // so substitute every placeholder with null first.
    const template = hasPlaceholders ? maskJsonPlaceholders(step.body) : step.body;
    const repaired = repairJsonText(template);
    if (!hasPlaceholders && repaired !== step.body) {
      step.body = repaired;
      debouncedSave();
      toast('Body исправлен автоматически', 'info', 1800);
    }
    JSON.parse(repaired);
    return true;
  } catch (e) {
    toast('Ошибка JSON body: ' + e.message, 'error', 6000);
    return false;
  }
}

let requestMemoryStep = null;

function updateStepMemoryButton(step) {
  if (!activeCollection || !step) return;
  const index = activeCollection.steps.indexOf(step);
  if (index === -1) return;
  const button = document.querySelector(`.step-card[data-index="${index}"] .memory-btn`);
  if (!button) return;
  const count = getRequestMemory(step).length;
  button.textContent = count > 0 ? `🕘 ${count}` : '🕘';
}

function closeRequestMemory() {
  document.getElementById('requestMemoryModal')?.classList.remove('active');
}

function renderRequestMemory() {
  const list = document.getElementById('requestMemoryList');
  if (!list) return;
  list.innerHTML = '';
  const entries = getRequestMemory(requestMemoryStep);
  if (entries.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'memory-empty';
    empty.textContent = 'Пока нет отправленных данных. Отправьте запрос через Send или Runner — данные появятся здесь.';
    list.appendChild(empty);
    return;
  }
  entries.forEach((entry) => {
    const card = document.createElement('div');
    card.className = 'memory-entry';

    const meta = document.createElement('div');
    meta.className = 'memory-meta';
    const source = document.createElement('span');
    source.className = 'memory-source';
    source.textContent = entry.source === 'Runner' ? 'Runner' : 'Send';
    const time = document.createElement('span');
    time.textContent = entry.timestamp ? new Date(entry.timestamp).toLocaleString() : '';
    meta.append(source, time);

    const preview = document.createElement('pre');
    preview.className = 'memory-preview';
    preview.textContent = formatMemoryPreview(entry.data);

    const actions = document.createElement('div');
    actions.className = 'memory-actions';

    const useSend = document.createElement('button');
    useSend.type = 'button';
    useSend.className = 'secondary';
    useSend.textContent = 'Подставить в Send';
    useSend.onclick = () => {
      if (!requestMemoryStep) return;
      closeRequestMemory();
      openSendModal(requestMemoryStep);
      if (testDataInput) testDataInput.value = formatMemoryData(entry.data);
    };

    const useRunner = document.createElement('button');
    useRunner.type = 'button';
    useRunner.className = 'secondary';
    useRunner.textContent = 'В Runner';
    useRunner.onclick = () => {
      try {
        const parsed = JSON.parse(entry.data);
        const items = Array.isArray(parsed) ? parsed : [parsed];
        if (runnerJsonInput) {
          runnerJsonInput.value = JSON.stringify(items, null, 2);
          updateRunnerJsonStatus();
        }
        closeRequestMemory();
        toast('Данные перенесены в Runner', 'success');
      } catch {
        toast('В памяти невалидный JSON', 'error');
      }
    };

    const copy = document.createElement('button');
    copy.type = 'button';
    copy.className = 'secondary';
    copy.textContent = 'Копировать';
    copy.onclick = () => copyToClipboard(formatMemoryData(entry.data), 'Данные скопированы');

    actions.append(useSend, useRunner, copy);
    card.append(meta, preview, actions);
    list.appendChild(card);
  });
}

function openRequestMemory(step) {
  if (!step) return;
  requestMemoryStep = step;
  const title = document.getElementById('requestMemoryTitle');
  if (title) title.textContent = `🕘 Память: ${step.name || 'запрос'}`;
  renderRequestMemory();
  document.getElementById('requestMemoryModal')?.classList.add('active');
}

document.getElementById('closeRequestMemoryBtn')?.addEventListener('click', () => closeRequestMemory());
document.getElementById('closeRequestMemoryFooterBtn')?.addEventListener('click', () => closeRequestMemory());
document.getElementById('clearRequestMemoryBtn')?.addEventListener('click', () => {
  if (!requestMemoryStep) return;
  clearRequestMemory(requestMemoryStep);
  updateStepMemoryButton(requestMemoryStep);
  debouncedSave();
  renderRequestMemory();
  toast('Память запроса очищена', 'info', 2000);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && document.getElementById('requestMemoryModal')?.classList.contains('active')) {
    closeRequestMemory();
  }
});

sendSingleBtn.addEventListener('click', async () => {
  if (!currentStepForSend) return;
  if (!prepareRawJsonBody(currentStepForSend)) return;
  const td = testDataInput.value.trim();
  try {
    if (td) JSON.parse(td);
  } catch {
    toast('Некорректный JSON', 'error');
    return;
  }
  if (currentStepForSend) {
    rememberRequestData(currentStepForSend, td || '{}', 'Send');
    updateStepMemoryButton(currentStepForSend);
    debouncedSave();
  }
  sendSingleBtn.disabled = true;
  sendSingleBtn.textContent = 'Отправка...';
  try {
    const res = await window.api.sendSingleRequest(
      currentStepForSend,
      td || '{}',
      activeCollection?.name || '',
      getActiveEnvironment(),
      activeCollection?.steps || [],
      activeCollection?.id,
    );
    applyRuntimeEnvironmentValues(res.environment);
    sendSingleBtn.disabled = false;
    sendSingleBtn.textContent = '▶ Отправить';
    sendRequestModal.classList.remove('active');
    const rd = { status: res.status, statusText: res.statusText, headers: res.headers, data: res.data, url: res.url, tests: res.tests || [] };
    buildDetailContent({
      responseData: JSON.stringify(rd),
      error: res.success ? null : res.statusText,
      url: res.url,
      requestBody: res.requestBody,
      requestHeaders: res.requestHeaders,
      item: td || '',
      stepName: currentStepForSend.name || 'Одиночный запрос',
    });
    detailModalTitle.textContent = `Результат: ${currentStepForSend.name || 'Одиночный запрос'}`;
    detailModal.classList.add('active');
    if (res.scriptError) toast('Post-response script: ' + res.scriptError, 'error', 6000);
    toast(res.success ? 'Успешно' : `Ошибка: ${res.statusText}`, res.success ? 'success' : 'error');
  } catch (e) {
    sendSingleBtn.disabled = false;
    sendSingleBtn.textContent = '▶ Отправить';
    toast('Ошибка: ' + e.message, 'error');
  }
});

// ================== History ==================
const HISTORY_PAGE_SIZE = 80;
const historyPageState = { page: 1, pageSize: HISTORY_PAGE_SIZE, total: 0, hasMore: false, loading: false };
const globalHistoryPageState = { page: 1, pageSize: HISTORY_PAGE_SIZE, total: 0, hasMore: false, loading: false };

function getHistoryFilterValue(filterEl) {
  return filterEl?.value || '';
}

function updateHistoryFilterOptions(filterEl, collections, selectedValue) {
  if (!filterEl) return;
  filterEl.innerHTML = '<option value="">Все коллекции</option>';
  (collections || []).forEach((name) => {
    const option = document.createElement('option');
    option.value = name;
    option.textContent = name;
    filterEl.appendChild(option);
  });
  filterEl.value = selectedValue || '';
}

function renderHistoryLoadMore(container, state, onLoadMore) {
  if (!container || !state.hasMore) return;
  const row = document.createElement('tr');
  row.className = 'history-load-more-row';
  const cell = document.createElement('td');
  cell.colSpan = 7;
  const button = document.createElement('button');
  button.className = 'secondary history-load-more-btn';
  button.textContent = `Показать ещё (${Math.min(state.pageSize, state.total - state.page * state.pageSize)} из ${state.total})`;
  button.disabled = state.loading;
  button.addEventListener('click', onLoadMore);
  cell.appendChild(button);
  row.appendChild(cell);
  container.appendChild(row);
}

function appendHistoryRows(container, entries) {
  const fragment = document.createDocumentFragment();
  entries.forEach((entry) => renderHistoryRow(entry, fragment));
  container.appendChild(fragment);
}

async function loadHistory() {
  if (!historyTableBody || historyPageState.loading) return;
  historyPageState.loading = true;
  historyPageState.page = 1;
  historyTableBody.innerHTML = '<tr><td colspan="7">Загрузка истории...</td></tr>';
  try {
    const selectedCollection = getHistoryFilterValue(historyFilter);
    const result = await window.api.getHistory({
      page: historyPageState.page,
      pageSize: historyPageState.pageSize,
      filters: { collection: selectedCollection },
    });
    updateHistoryFilterOptions(historyFilter, result.collections, selectedCollection);
    historyTableBody.innerHTML = '';
    appendHistoryRows(historyTableBody, result.entries);
    historyPageState.total = result.total;
    historyPageState.hasMore = result.hasMore;
    renderHistoryLoadMore(historyTableBody, historyPageState, loadMoreHistory);
  } catch (e) {
    console.error('History load error:', e);
    historyTableBody.innerHTML = '<tr><td colspan="7">Не удалось загрузить историю</td></tr>';
    toast('Ошибка загрузки истории: ' + e.message, 'error');
  } finally {
    // Раньше при ошибке флаг оставался true и вкладка истории больше не обновлялась.
    historyPageState.loading = false;
  }
}

async function loadMoreHistory() {
  if (!historyTableBody || historyPageState.loading || !historyPageState.hasMore) return;
  historyPageState.loading = true;
  historyPageState.page += 1;
  historyTableBody.querySelector('.history-load-more-row')?.remove();
  try {
    const result = await window.api.getHistory({
      page: historyPageState.page,
      pageSize: historyPageState.pageSize,
      filters: { collection: getHistoryFilterValue(historyFilter) },
    });
    appendHistoryRows(historyTableBody, result.entries);
    historyPageState.total = result.total;
    historyPageState.hasMore = result.hasMore;
    renderHistoryLoadMore(historyTableBody, historyPageState, loadMoreHistory);
  } catch (e) {
    console.error('History load-more error:', e);
    toast('Ошибка загрузки истории: ' + e.message, 'error');
  } finally {
    historyPageState.loading = false;
  }
}

function createHistoryRow(e) {
  const row = document.createElement('tr');
  row.className = e.success ? 'success' : 'error';
  row.append(
    txt('td', new Date(e.timestamp).toLocaleString()),
    txt('td', e.collection || '—'),
    txt('td', e.type === 'single' ? 'Send' : 'Runner'),
    txt('td', e.item),
    txt('td', e.stepName),
  );
  const tu = txt('td', maskUrl(e.url));
  tu.style.cssText = 'max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
  row.appendChild(tu);
  const ts = document.createElement('td');
  ts.appendChild(
    txt(
      'span',
      e.success ? `✓ ${e.status}` : `✗ ${e.status}`,
      `status-badge ${e.success ? 'status-success' : 'status-error'}`,
    ),
  );
  row.appendChild(ts);
  row.addEventListener('dblclick', () => showHistoryDetail(e));
  row.addEventListener('contextmenu', (event) => {
    const items = [{ label: 'Открыть детали', run: () => showHistoryDetail(e) }];
    if (e.url) items.push({ label: 'Копировать URL', run: () => copyToClipboard(e.url, 'URL скопирован') });
    showContextMenu(event, items);
  });
  return row;
}

function renderHistoryRow(e, container) {
  container.appendChild(createHistoryRow(e));
}
async function showHistoryDetail(entrySummary) {
  let e = entrySummary;
  if (entrySummary?.id && window.api?.getHistoryEntry) {
    try {
      const full = await window.api.getHistoryEntry(entrySummary.id);
      if (full) e = full;
    } catch {
      /* fall back to summary */
    }
  }
  const rd = {
    status: e.status,
    statusText: '',
    headers: e.responseHeaders || {},
    data: e.responseData,
    url: e.url,
    finalUrl: e.finalUrl || '',
    redirectCount: e.redirectCount || 0,
    sizeBytes: e.sizeBytes || 0,
    durationMs: e.networkDurationMs || e.durationMs || 0,
    tests: Array.isArray(e.responseTests) ? e.responseTests : [],
  };
  buildDetailContent({
    responseData: JSON.stringify(rd),
    error: e.success ? null : e.error,
    url: e.url,
    requestBody: e.requestBody,
    requestBodyOriginal: e.requestBodyOriginal ?? e.requestBody,
    requestHeaders: e.requestHeaders,
    item: e.item,
    stepName: e.stepName,
  });
  detailModalTitle.textContent = `История: ${e.stepName}`;
  detailModal.classList.add('active');
}
refreshHistoryBtn.addEventListener('click', loadHistory);
historyFilter.addEventListener('change', loadHistory);

// ================== Details ==================
function showResponseDetails(row) {
  buildDetailContent({
    responseData: row.dataset.responseData,
    error: row.dataset.error,
    item: row.dataset.item,
    stepName: row.dataset.stepName,
    url: row.dataset.url,
    requestBody: row.dataset.requestBody,
    requestHeaders: row.dataset.requestHeaders,
  });
  detailModalTitle.textContent = `Детали: ${row.dataset.stepName}`;
  detailModal.classList.add('active');
}

function formatJsonBlock(data) {
  if (data == null) return '<span style="color:var(--text-secondary)">Пусто</span>';
  const str = typeof data === 'string' ? data : JSON.stringify(data);
  let fmt = str;
  let isJ = false;
  try {
    fmt = JSON.stringify(JSON.parse(str), null, 2);
    isJ = true;
  } catch {
    /* not JSON */
  }
  return `<pre class="${isJ ? 'json-display' : 'text-display'}">${escapeHtml(fmt)}</pre>`;
}

function jsonLeafType(value) {
  if (value === null) return 'null';
  const type = typeof value;
  if (type === 'number') return 'number';
  if (type === 'boolean') return 'boolean';
  return 'string';
}

function formatJsonLeaf(value) {
  return typeof value === 'string' ? JSON.stringify(value) : String(value);
}

function renderJsonTree(node) {
  if (node.kind === 'leaf' || node.kind === 'truncated') {
    const row = document.createElement('div');
    row.className = 'json-tree-leaf' + (node.kind === 'truncated' ? ' json-tree-truncated-row' : '');
    if (node.key !== '') {
      const key = document.createElement('span');
      key.className = 'json-tree-key';
      key.textContent = `${node.key}: `;
      row.appendChild(key);
    }
    const value = document.createElement('span');
    if (node.kind === 'truncated') {
      value.className = 'json-tree-truncated';
      value.textContent = String(node.value ?? '…');
    } else {
      value.className = `json-tree-value json-${jsonLeafType(node.value)}`;
      value.textContent = formatJsonLeaf(node.value);
    }
    row.appendChild(value);
    return row;
  }

  const details = document.createElement('details');
  details.className = 'json-tree-node';
  details.open = node.open === true;
  const summary = document.createElement('summary');
  const key = document.createElement('span');
  key.className = 'json-tree-key';
  key.textContent = node.key !== '' ? `${node.key}: ` : '';
  const type = document.createElement('span');
  type.className = 'json-tree-type';
  type.textContent = node.isArray ? `[${node.children.length}]` : `{${node.children.length}}`;
  summary.append(key, type);
  const children = document.createElement('div');
  children.className = 'json-tree-children';
  node.children.forEach((child) => children.appendChild(renderJsonTree(child)));
  details.append(summary, children);
  return details;
}

function buildResponseBodySection(resp) {
  const section = document.createElement('div');
  section.className = 'detail-section';
  const heading = document.createElement('h3');
  heading.textContent = 'Тело ответа';
  section.appendChild(heading);

  const rawText = responseToText(resp.data);
  const prettyText = prettyResponseText(resp.data);
  const json = isJsonData(resp.data);
  const tree = json ? buildJsonNodes(parseJsonData(resp.data)) : null;

  const toolbar = document.createElement('div');
  toolbar.className = 'response-toolbar';
  const modes = document.createElement('div');
  modes.className = 'response-modes';

  let mode = json ? 'tree' : 'text';
  const modeButtons = {};
  const addMode = (id, label) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'response-mode-btn';
    button.textContent = label;
    button.classList.toggle('active', mode === id);
    button.addEventListener('click', () => {
      mode = id;
      render();
    });
    modeButtons[id] = button;
    modes.appendChild(button);
  };
  if (json) addMode('tree', 'Дерево');
  addMode('text', 'Текст');
  addMode('raw', 'Raw');

  const searchWrap = document.createElement('label');
  searchWrap.className = 'response-search';
  const searchIcon = document.createElement('span');
  searchIcon.className = 'response-search-icon';
  searchIcon.textContent = '⌕';
  const searchInput = document.createElement('input');
  searchInput.type = 'search';
  searchInput.placeholder = 'Поиск в ответе';
  const searchCount = document.createElement('span');
  searchCount.className = 'response-search-count';
  searchWrap.append(searchIcon, searchInput, searchCount);

  const downloadBtn = document.createElement('button');
  downloadBtn.type = 'button';
  downloadBtn.className = 'secondary response-download';
  downloadBtn.textContent = '⇩ Скачать';
  downloadBtn.addEventListener('click', async () => {
    if (!window.api.saveResponseFile) return;
    const text = mode === 'tree' ? prettyText : mode === 'raw' ? rawText : prettyText;
    try {
      const result = await window.api.saveResponseFile(text, responseFileName(resp));
      if (result?.success) toast('Ответ сохранён', 'success', 2500);
      else if (result?.error) toast('Не удалось сохранить: ' + result.error, 'error');
    } catch (e) {
      toast('Не удалось сохранить: ' + e.message, 'error');
    }
  });

  toolbar.append(modes, searchWrap, downloadBtn);

  const viewer = document.createElement('div');
  viewer.className = 'response-viewer';
  section.append(toolbar, viewer);

  const render = () => {
    Object.entries(modeButtons).forEach(([id, button]) => button.classList.toggle('active', id === mode));
    viewer.innerHTML = '';
    if (mode === 'tree' && tree) {
      viewer.appendChild(renderJsonTree(tree));
      searchCount.textContent = '';
      return;
    }
    const text = mode === 'raw' ? rawText : prettyText;
    if (searchInput.value) {
      viewer.innerHTML = `<pre class="response-text">${highlightText(text, searchInput.value)}</pre>`;
      searchCount.textContent = pluralizeMatches(countMatches(text, searchInput.value));
    } else {
      viewer.innerHTML = `<pre class="response-text">${escapeHtml(text)}</pre>`;
      searchCount.textContent = '';
    }
  };

  searchInput.addEventListener('input', () => {
    if (mode === 'tree') mode = 'text';
    render();
  });

  render();
  return section;
}

const DETAIL_LARGE_LIMIT = 100_000;
const largeDetailPayloads = new Map();
let largeDetailCounter = 0;

function formatDetailBlock(title, data) {
  if (data == null || data === '') return '';
  const raw = typeof data === 'string' ? data : JSON.stringify(data);
  if (raw == null || raw === '') return '';
  if (raw.length > DETAIL_LARGE_LIMIT) {
    const token = `detail-large-${++largeDetailCounter}`;
    largeDetailPayloads.set(token, data);
    return `<div class="detail-section"><h3>${escapeHtml(title)}</h3><div class="detail-large-placeholder">${escapeHtml(
      formatBytes(raw.length),
    )} — большой блок. <button type="button" class="secondary" data-expand-detail="${token}">Показать полностью</button></div></div>`;
  }
  return `<div class="detail-section"><h3>${escapeHtml(title)}</h3><div class="detail-field-value">${formatJsonBlock(
    data,
  )}<button class="copy-btn" data-copy="${escapeHtml(raw)}">📋 Копировать</button></div></div>`;
}

function buildDetailContent({
  responseData,
  error,
  item,
  stepName,
  url,
  requestBody,
  requestBodyOriginal,
  requestHeaders,
}) {
  if (typeof requestHeaders === 'string' && requestHeaders.trim()) {
    try {
      requestHeaders = JSON.parse(requestHeaders);
    } catch {
      requestHeaders = { raw: requestHeaders };
    }
  }
  requestHeaders = maskHeaders(requestHeaders);

  let resp = null;
  if (responseData && responseData !== 'null' && responseData !== 'undefined') {
    try {
      resp = JSON.parse(responseData);
    } catch {
      resp = null;
    }
  }

  const originalBody = requestBodyOriginal !== undefined ? requestBodyOriginal : requestBody;
  const sentBody = requestBody;
  let html = '';
  largeDetailPayloads.clear();

  if (resp) {
    const status = resp.status || '';
    const statusClass = status >= 200 && status < 300 ? 'success' : 'error';
    html += `<div class="detail-section"><h3>Статус</h3><span class="detail-status ${statusClass}">${escapeHtml(
      String(status),
    )} ${escapeHtml(resp.statusText || '')}</span></div>`;
    html += `<div class="detail-section"><h3>Общая информация</h3>`;
    if (stepName)
      html += `<div class="detail-field"><div class="detail-field-label">Шаг</div><div class="detail-field-value">${escapeHtml(
        stepName,
      )}</div></div>`;
    const requestUrl = resp.url || url;
    if (requestUrl) {
      const displayUrl = maskUrl(requestUrl);
      html += `<div class="detail-field"><div class="detail-field-label">URL</div><div class="detail-field-value">${escapeHtml(
        displayUrl,
      )}<button class="copy-btn" data-copy="${escapeHtml(displayUrl)}">📋 Копировать</button></div></div>`;
    }
    if (resp.finalUrl && resp.finalUrl !== requestUrl) {
      const displayFinalUrl = maskUrl(resp.finalUrl);
      html += `<div class="detail-field"><div class="detail-field-label">Финальный URL</div><div class="detail-field-value">${escapeHtml(
        displayFinalUrl,
      )}<button class="copy-btn" data-copy="${escapeHtml(displayFinalUrl)}">📋 Копировать</button></div></div>`;
    }
    const duration = Number(resp.durationMs);
    if (Number.isFinite(duration) && duration > 0) {
      html += `<div class="detail-field"><div class="detail-field-label">Время ответа</div><div class="detail-field-value">${escapeHtml(
        formatDuration(duration),
      )}</div></div>`;
    }
    const size = Number(resp.sizeBytes);
    if (Number.isFinite(size) && size >= 0) {
      html += `<div class="detail-field"><div class="detail-field-label">Размер ответа</div><div class="detail-field-value">${escapeHtml(
        formatBytes(size),
      )}</div></div>`;
    }
    const redirects = Number(resp.redirectCount) || 0;
    if (redirects > 0) {
      html += `<div class="detail-field"><div class="detail-field-label">Редиректы</div><div class="detail-field-value">${redirects}</div></div>`;
    }
    html += `</div>`;
  } else if (stepName || url) {
    html += `<div class="detail-section"><h3>Общая информация</h3>`;
    if (stepName)
      html += `<div class="detail-field"><div class="detail-field-label">Шаг</div><div class="detail-field-value">${escapeHtml(
        stepName,
      )}</div></div>`;
    if (url) {
      const displayUrl = maskUrl(url);
      html += `<div class="detail-field"><div class="detail-field-label">URL</div><div class="detail-field-value">${escapeHtml(
        displayUrl,
      )}<button class="copy-btn" data-copy="${escapeHtml(displayUrl)}">📋 Копировать</button></div></div>`;
    }
    html += `</div>`;
  }

  // Данные Runner/элемента и запрошенное тело показываем отдельными блоками.
  // Так видно и исходный шаблон с {placeholder}, и что именно было подставлено.
  const itemText = item == null ? '' : typeof item === 'string' ? item : JSON.stringify(item);
  if (itemText.trim() && itemText.trim() !== '{}' && itemText.trim() !== 'null') {
    html += formatDetailBlock('Данные запроса', item);
  }
  if (originalBody != null && String(originalBody) !== '') {
    html += formatDetailBlock('Тело запроса (исходное)', originalBody);
  }
  if (sentBody != null && String(sentBody) !== '' && sentBody !== originalBody) {
    html += formatDetailBlock('Тело запроса (отправленное)', sentBody);
  }
  if (requestHeaders && Object.keys(requestHeaders).length) {
    html += formatDetailBlock('Заголовки запроса', requestHeaders);
  }

  if (resp) {
    if (Array.isArray(resp.tests) && resp.tests.length > 0) {
      const passedTests = resp.tests.filter((test) => test.passed).length;
      html += `<div class="detail-section"><h3>Тесты (${passedTests}/${resp.tests.length})</h3><div class="test-list">`;
      resp.tests.forEach((test) => {
        html += `<div class="test-row ${test.passed ? 'test-pass' : 'test-fail'}"><span class="test-icon">${
          test.passed ? '✓' : '✗'
        }</span><span class="test-name">${escapeHtml(test.name || 'Test')}</span>${
          test.passed ? '' : `<span class="test-error">${escapeHtml(test.error || '')}</span>`
        }</div>`;
      });
      html += `</div></div>`;
    }
    if (resp.headers && Object.keys(resp.headers).length) {
      const safeResponseHeaders = maskHeaders(resp.headers);
      html += formatDetailBlock('Заголовки ответа', safeResponseHeaders);
    }
  } else if (responseData && responseData !== 'null' && responseData !== 'undefined') {
    html += formatDetailBlock('Ответ', responseData);
  } else {
    html += `<div class="detail-section"><h3>Ответ</h3><div class="detail-field-value">Нет данных</div></div>`;
  }

  if (error) {
    html += `<div class="detail-section"><h3>Ошибка</h3><div class="detail-field-value" style="color:var(--danger);">${escapeHtml(
      error,
    )}`;
    try {
      if (resp?.data?.errors?.[0]) {
        const detail = resp.data.errors[0];
        html += `<br><br><strong>Детали от сервера:</strong><br><strong>Статус:</strong> ${escapeHtml(
          detail.status || '',
        )}<br><strong>Заголовок:</strong> ${escapeHtml(detail.title || '')}`;
        if (detail.detail) html += `<br><strong>Описание:</strong> ${escapeHtml(detail.detail)}<br>`;
      }
    } catch {
      /* ignore */
    }
    html += `</div></div>`;
  }

  detailContent.innerHTML = html;
  if (resp) detailContent.appendChild(buildResponseBodySection(resp));

  detailContent.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.onclick = () => {
      const text = btn.getAttribute('data-copy');
      navigator.clipboard.writeText(text).then(() => {
        const original = btn.textContent;
        btn.textContent = '✓ Скопировано';
        setTimeout(() => (btn.textContent = original), 2000);
      });
    };
  });

  detailContent.querySelectorAll('[data-expand-detail]').forEach((btn) => {
    btn.onclick = () => {
      const token = btn.getAttribute('data-expand-detail');
      const payload = largeDetailPayloads.get(token);
      if (payload === undefined) return;
      const wrapper = document.createElement('div');
      wrapper.className = 'detail-field-value';
      wrapper.innerHTML = formatJsonBlock(payload);
      const copy = document.createElement('button');
      copy.className = 'copy-btn';
      copy.textContent = '📋 Копировать';
      copy.onclick = () => {
        const text = typeof payload === 'string' ? payload : JSON.stringify(payload);
        navigator.clipboard.writeText(text).then(() => {
          copy.textContent = '✓ Скопировано';
          setTimeout(() => (copy.textContent = '📋 Копировать'), 2000);
        });
      };
      wrapper.appendChild(copy);
      btn.closest('.detail-large-placeholder')?.replaceWith(wrapper);
      largeDetailPayloads.delete(token);
    };
  });
}

// ================== Global History ==================
let globalHistoryRenderToken = 0;

if (globalHistoryBtn)
  globalHistoryBtn.addEventListener('click', async () => {
    globalHistoryModal.classList.add('active');
    if (globalHistoryTableBody) {
      globalHistoryRenderToken++;
      globalHistoryTableBody.innerHTML = '<tr><td colspan="7">Загрузка истории...</td></tr>';
    }
    await loadGlobalHistory();
  });
async function loadGlobalHistory() {
  if (!globalHistoryTableBody || globalHistoryPageState.loading) return;
  const token = ++globalHistoryRenderToken;
  globalHistoryPageState.loading = true;
  globalHistoryPageState.page = 1;
  globalHistoryTableBody.innerHTML = '<tr><td colspan="7">Загрузка истории...</td></tr>';
  try {
    const selectedCollection = getHistoryFilterValue(globalHistoryFilter);
    const result = await window.api.getHistory({
      page: globalHistoryPageState.page,
      pageSize: globalHistoryPageState.pageSize,
      filters: { collection: selectedCollection },
    });
    if (token !== globalHistoryRenderToken) return;
    updateHistoryFilterOptions(globalHistoryFilter, result.collections, selectedCollection);
    globalHistoryTableBody.innerHTML = '';
    appendHistoryRows(globalHistoryTableBody, result.entries);
    globalHistoryPageState.total = result.total;
    globalHistoryPageState.hasMore = result.hasMore;
    renderHistoryLoadMore(globalHistoryTableBody, globalHistoryPageState, loadMoreGlobalHistory);
  } catch (e) {
    console.error('Global history load error:', e);
    globalHistoryTableBody.innerHTML = '<tr><td colspan="7">Не удалось загрузить историю</td></tr>';
    toast('Ошибка загрузки истории: ' + e.message, 'error');
  } finally {
    globalHistoryPageState.loading = false;
  }
}

async function loadMoreGlobalHistory() {
  if (!globalHistoryTableBody || globalHistoryPageState.loading || !globalHistoryPageState.hasMore) return;
  globalHistoryPageState.loading = true;
  globalHistoryPageState.page += 1;
  globalHistoryTableBody.querySelector('.history-load-more-row')?.remove();
  try {
    const result = await window.api.getHistory({
      page: globalHistoryPageState.page,
      pageSize: globalHistoryPageState.pageSize,
      filters: { collection: getHistoryFilterValue(globalHistoryFilter) },
    });
    appendHistoryRows(globalHistoryTableBody, result.entries);
    globalHistoryPageState.total = result.total;
    globalHistoryPageState.hasMore = result.hasMore;
    renderHistoryLoadMore(globalHistoryTableBody, globalHistoryPageState, loadMoreGlobalHistory);
  } catch (e) {
    console.error('Global history load-more error:', e);
    toast('Ошибка загрузки истории: ' + e.message, 'error');
  } finally {
    globalHistoryPageState.loading = false;
  }
}
globalHistoryFilter.addEventListener('change', loadGlobalHistory);
if (refreshGlobalHistoryBtn) refreshGlobalHistoryBtn.addEventListener('click', loadGlobalHistory);

// ================== Clear History ==================
clearHistoryBtn.addEventListener('click', async () => {
  if (await confirmDialog('Очистить всю историю', 'Удалить ВСЕ записи?')) {
    await window.api.clearHistory();
    historyTableBody.innerHTML = '';
    if (globalHistoryTableBody) globalHistoryTableBody.innerHTML = '';
    toast('История очищена', 'success');
  }
});
if (clearGlobalHistoryBtn)
  clearGlobalHistoryBtn.addEventListener('click', async () => {
    if (await confirmDialog('Очистить всю историю', 'Удалить ВСЕ записи?')) {
      await window.api.clearHistory();
      historyTableBody.innerHTML = '';
      if (globalHistoryTableBody) globalHistoryTableBody.innerHTML = '';
      toast('История очищена', 'success');
    }
  });
if (clearHistoryFilterBtn)
  clearHistoryFilterBtn.addEventListener('click', () => {
    clearHistoryModal.classList.add('active');
    updateClearHistoryPreview();
  });
if (clearGlobalHistoryFilterBtn)
  clearGlobalHistoryFilterBtn.addEventListener('click', () => {
    clearHistoryModal.classList.add('active');
    updateClearHistoryPreview();
  });
[clearHistoryTimeFilter, clearHistoryTypeFilter, clearHistoryMethodFilter, clearHistoryStatusFilter].forEach((f) => {
  if (f) f.addEventListener('change', updateClearHistoryPreview);
});
async function updateClearHistoryPreview() {
  clearHistoryPreview.textContent = '...';
  try {
    const result = await window.api.getHistory({
      page: 1,
      pageSize: 0,
      filters: {
        time: clearHistoryTimeFilter.value,
        type: clearHistoryTypeFilter.value,
        method: clearHistoryMethodFilter.value,
        status: clearHistoryStatusFilter.value,
      },
    });
    clearHistoryPreview.textContent = result.total;
  } catch (e) {
    console.error('Clear history preview error:', e);
    clearHistoryPreview.textContent = '?';
  }
}
if (applyClearHistoryBtn)
  applyClearHistoryBtn.addEventListener('click', async () => {
    const f = {
      timeFilter: clearHistoryTimeFilter.value,
      typeFilter: clearHistoryTypeFilter.value,
      methodFilter: clearHistoryMethodFilter.value,
      statusFilter: clearHistoryStatusFilter.value,
    };
    if (await confirmDialog('Подтвердите удаление', `Удалить ${clearHistoryPreview.textContent} записей?`)) {
      await window.api.clearHistoryFiltered(f);
      await loadHistory();
      if (globalHistoryModal?.classList.contains('active')) await loadGlobalHistory();
      clearHistoryModal.classList.remove('active');
      toast('История очищена', 'success');
    }
  });

// ================== JSON Generator ==================
// В разметке нет кнопки с id=jsonGeneratorBtn (она осталась от старой версии):
// генератор открывается из меню и из пустого состояния, поэтому открытие
// вынесено в общую функцию, которая сразу добавляет первое поле.
function openJsonGenerator() {
  jsonModal.classList.add('active');
  if (fieldsContainer.children.length === 0) addFieldBtn.click();
}

const jsonModeFieldsBtn = document.getElementById('jsonModeFieldsBtn');
const jsonModeListBtn = document.getElementById('jsonModeListBtn');
const jsonFieldsPanel = document.getElementById('jsonFieldsPanel');
const jsonListPanel = document.getElementById('jsonListPanel');
const jsonListInput = document.getElementById('jsonListInput');
const jsonListCount = document.getElementById('jsonListCount');
const jsonListClearBtn = document.getElementById('jsonListClearBtn');
const jsonListEscape = document.getElementById('jsonListEscape');
const jsonListTrailingComma = document.getElementById('jsonListTrailingComma');
const jsonListWrapArray = document.getElementById('jsonListWrapArray');
const jsonListHint = document.getElementById('jsonListHint');
const jsonPreviewLabel = document.getElementById('jsonPreviewLabel');

let jsonGeneratorMode = 'fields';

function jsonListWord(count) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return 'строка';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'строки';
  return 'строк';
}

function getJsonListOptions() {
  const quote = document.querySelector('input[name="jsonListQuote"]:checked')?.value || 'double';
  return {
    escape: jsonListEscape?.checked !== false,
    trailingComma: jsonListTrailingComma?.checked === true,
    wrapArray: jsonListWrapArray?.checked === true,
    quote,
  };
}

function updateJsonListCount() {
  if (!jsonListInput || !jsonListCount) return;
  const count = listLineCount(jsonListInput.value);
  jsonListCount.textContent = `${count} ${jsonListWord(count)}`;
}

function updateJsonListHint() {
  if (!jsonListHint) return;
  const options = getJsonListOptions();
  if (options.wrapArray && options.trailingComma) {
    jsonListHint.textContent = 'В массиве запятая после последнего элемента делает JSON невалидным.';
  } else if (options.wrapArray && options.quote === 'none') {
    jsonListHint.textContent = 'Без кавычек массив не будет валидным JSON.';
  } else if (!options.escape) {
    jsonListHint.textContent = 'Экранирование выключено: кавычки и обратные слэши внутри значений могут сломать результат.';
  } else {
    jsonListHint.textContent = 'По одному значению на строку. Пустые строки пропускаются, лишние пробелы по краям обрезаются.';
  }
}

function setJsonMode(mode) {
  jsonGeneratorMode = mode === 'list' ? 'list' : 'fields';
  const isFields = jsonGeneratorMode === 'fields';
  jsonModeFieldsBtn?.classList.toggle('active', isFields);
  jsonModeListBtn?.classList.toggle('active', !isFields);
  jsonModeFieldsBtn?.setAttribute('aria-selected', String(isFields));
  jsonModeListBtn?.setAttribute('aria-selected', String(!isFields));
  if (jsonFieldsPanel) jsonFieldsPanel.hidden = !isFields;
  if (jsonListPanel) jsonListPanel.hidden = isFields;
  if (generateJsonBtn) generateJsonBtn.textContent = isFields ? '🎲 Сгенерировать' : '📋 Сформировать список';
  if (jsonPreview) jsonPreview.style.display = 'none';
  if (copyJsonBtn) copyJsonBtn.style.display = 'none';
  if (saveJsonBtn) saveJsonBtn.style.display = 'none';
  if (sendJsonToRunnerBtn) sendJsonToRunnerBtn.style.display = 'none';
  if (!isFields) {
    updateJsonListCount();
    updateJsonListHint();
    setTimeout(() => jsonListInput?.focus(), 50);
  }
}

jsonModeFieldsBtn?.addEventListener('click', () => setJsonMode('fields'));
jsonModeListBtn?.addEventListener('click', () => setJsonMode('list'));
jsonListInput?.addEventListener('input', updateJsonListCount);
jsonListClearBtn?.addEventListener('click', () => {
  if (!jsonListInput) return;
  jsonListInput.value = '';
  updateJsonListCount();
  jsonPreview.style.display = 'none';
  if (copyJsonBtn) copyJsonBtn.style.display = 'none';
  if (saveJsonBtn) saveJsonBtn.style.display = 'none';
  if (sendJsonToRunnerBtn) sendJsonToRunnerBtn.style.display = 'none';
  window.generatedJson = null;
  jsonListInput.focus();
});
[jsonListEscape, jsonListTrailingComma, jsonListWrapArray].forEach((checkbox) => {
  checkbox?.addEventListener('change', updateJsonListHint);
});
document.querySelectorAll('input[name="jsonListQuote"]').forEach((radio) => {
  radio.addEventListener('change', updateJsonListHint);
});
setJsonMode('fields');

if (closeModalBtn) {
  closeModalBtn.addEventListener('click', () => {
    jsonModal.classList.remove('active');
  });
}

if (addFieldBtn) {
  addFieldBtn.addEventListener('click', () => {
    const fieldRow = document.createElement('div');
    fieldRow.className = 'field-row';

    fieldRow.innerHTML = `
            <div class="field-inputs">
                <input type="text" class="field-name" placeholder="Имя поля (например: type)">
                <textarea class="field-values" placeholder="Значения (каждое с новой строки)&#10;string&#10;number&#10;boolean"></textarea>
            </div>
            <div class="field-controls">
                <label class="checkbox-label">
                    <input type="checkbox" class="field-constant">
                    <span>Константа</span>
                </label>
                <button class="remove-field-btn">✕ Удалить</button>
            </div>
        `;

    const removeBtn = fieldRow.querySelector('.remove-field-btn');
    removeBtn.addEventListener('click', () => {
      fieldRow.remove();
    });

    fieldsContainer.appendChild(fieldRow);
  });
}

if (generateJsonBtn) {
  generateJsonBtn.addEventListener('click', () => {
    if (jsonGeneratorMode === 'list') {
      const result = buildValueList(jsonListInput?.value || '', getJsonListOptions());
      if (result.count === 0) {
        toast('Добавьте хотя бы одно значение', 'error');
        return;
      }
      jsonPreview.style.display = 'block';
      if (jsonPreviewLabel) jsonPreviewLabel.textContent = `Результат · ${result.count} ${jsonListWord(result.count)}:`;
      jsonPreviewContent.textContent = result.text;
      updateJsonListHint();
      requestAnimationFrame(() => jsonPreview.scrollIntoView({ block: 'nearest' }));
      copyJsonBtn.style.display = 'inline-block';
      if (sendJsonToRunnerBtn) sendJsonToRunnerBtn.style.display = 'none';
      saveJsonBtn.style.display = 'inline-block';
      window.generatedJson = result.text;
      window.generatedJsonMode = 'list';
      toast(`Сформировано ${result.count} ${jsonListWord(result.count)}`, 'success');
      return;
    }

    const fields = [];
    const fieldRows = fieldsContainer.querySelectorAll('.field-row');

    for (let row of fieldRows) {
      const nameInput = row.querySelector('.field-name');
      const valuesTextarea = row.querySelector('.field-values');
      const constantCheckbox = row.querySelector('.field-constant');

      const name = nameInput.value.trim();
      const valuesText = valuesTextarea.value.trim();
      const isConstant = constantCheckbox.checked;

      if (!name) {
        toast('Все поля должны иметь имя', 'error');
        return;
      }

      if (!valuesText) {
        toast(`Поле "${name}" не содержит значений`, 'error');
        return;
      }

      const values = valuesText
        .split('\n')
        .map((v) => v.trim())
        .filter((v) => v);

      if (values.length === 0) {
        toast(`Поле "${name}" не содержит значений`, 'error');
        return;
      }

      fields.push({ name, values, isConstant });
    }

    if (fields.length === 0) {
      toast('Добавьте хотя бы одно поле', 'error');
      return;
    }

    let maxLength = 1;
    for (let field of fields) {
      if (!field.isConstant) {
        maxLength = Math.max(maxLength, field.values.length);
      }
    }

    const result = [];
    for (let i = 0; i < maxLength; i++) {
      const obj = {};

      for (let field of fields) {
        let value;

        if (field.isConstant) {
          value = field.values[0];
        } else {
          const index = Math.min(i, field.values.length - 1);
          value = field.values[index];
        }

        obj[field.name] = parseJsonValue(value);
      }

      result.push(obj);
    }

    const jsonString = JSON.stringify(result, null, 2);
    jsonPreview.style.display = 'block';
    if (jsonPreviewLabel) jsonPreviewLabel.textContent = 'Результат:';
    jsonPreviewContent.textContent = jsonString;
    requestAnimationFrame(() => jsonPreview.scrollIntoView({ block: 'nearest' }));

    copyJsonBtn.style.display = 'inline-block';
    if (sendJsonToRunnerBtn) sendJsonToRunnerBtn.style.display = 'inline-block';
    saveJsonBtn.style.display = 'inline-block';

    window.generatedJson = jsonString;
    window.generatedJsonMode = 'json';

    toast(`Сгенерировано ${result.length} объектов`, 'success');
  });
}

if (copyJsonBtn) {
  copyJsonBtn.addEventListener('click', () => {
    if (window.generatedJson) {
      const message = window.generatedJsonMode === 'list' ? 'Список скопирован в буфер обмена' : 'JSON скопирован в буфер обмена';
      copyToClipboard(window.generatedJson, message);
    }
  });
}

if (sendJsonToRunnerBtn) {
  sendJsonToRunnerBtn.addEventListener('click', () => {
    if (!window.generatedJson || !runnerJsonInput) return;
    runnerJsonInput.value = window.generatedJson;
    selectedFileName.textContent = 'JSON из генератора';
    if (dataFileInput) dataFileInput.value = '';
    updateRunnerJsonStatus();
    jsonModal.classList.remove('active');
    toast('JSON перенесён в раннер', 'success');
  });
}

if (saveJsonBtn) {
  saveJsonBtn.addEventListener('click', async () => {
    if (!window.generatedJson) return;
    const isList = window.generatedJsonMode === 'list';
    const fileName = isList ? 'generated-list.txt' : 'generated-data.json';
    // Скачивание через Blob в Electron с file:// часто молча не срабатывает,
    // поэтому используем нативный диалог сохранения.
    try {
      if (window.api?.saveFile) {
        const res = await window.api.saveFile(window.generatedJson, fileName);
        if (res?.success) toast('Файл сохранен', 'success');
        else if (!res?.cancelled) toast('Не удалось сохранить файл', 'error');
        return;
      }
      const blob = new Blob([window.generatedJson], { type: isList ? 'text/plain' : 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
      toast('Файл сохранен', 'success');
    } catch (e) {
      toast('Ошибка сохранения: ' + e.message, 'error');
    }
  });
}
// ================== cURL Import ==================
// Переносит распознанный cURL в шаг. Заголовки обязаны остаться массивом
// (раньше сюда попадал объект через spread массива — данные заголовков
// превращались в мусор), а Authorization — реально применяться.
function applyCurlToStep(step, parsed) {
  const headers = { ...(parsed.headers || {}) };
  const findHeader = (name) => {
    const key = Object.keys(headers).find((k) => k.toLowerCase() === name.toLowerCase());
    return key ? { key, value: headers[key] } : null;
  };

  const contentType = findHeader('Content-Type');
  const authorization = findHeader('Authorization');
  if (contentType) delete headers[contentType.key];
  if (authorization) delete headers[authorization.key];

  step.url = parsed.url || step.url || '';
  step.method = parsed.method || step.method || 'GET';

  if (contentType) step.contentType = contentType.value;
  else if (!step.contentType) step.contentType = 'application/json';

  if (!Array.isArray(step.customHeaders)) step.customHeaders = [];
  Object.entries(headers).forEach(([key, value]) => {
    if (!key) return;
    const existing = step.customHeaders.find(
      (h) => (h.key || '').toLowerCase() === key.toLowerCase(),
    );
    if (existing) existing.value = value;
    else step.customHeaders.push({ key, value, enabled: true });
  });

  if (authorization) {
    const bearer = /^bearer\s+(.+)$/i.exec(authorization.value.trim());
    if (bearer) {
      step.authType = 'bearer';
      step.authData = { ...(step.authData || {}), token: bearer[1] };
      step.auth = '';
    } else {
      const existing = step.customHeaders.find((h) => (h.key || '').toLowerCase() === 'authorization');
      if (existing) existing.value = authorization.value;
      else step.customHeaders.push({ key: authorization.key, value: authorization.value, enabled: true });
    }
  }

  if (parsed.body) {
    // Иначе тело из cURL игнорировалось, если у шага был тип body "None".
    step.body = parsed.body;
    step.bodyType = 'raw';
    const looksJson = /^[[{]/.test(parsed.body.trim());
    let rawType = null;
    if (looksJson) {
      try {
        JSON.parse(parsed.body);
        rawType = 'json';
        step.contentType = step.contentType || 'application/json';
      } catch {
        rawType = step.rawType || 'json';
      }
    } else {
      const ct = (contentType?.value || '').toLowerCase();
      if (ct.includes('json')) rawType = 'json';
      else if (ct.includes('xml')) rawType = 'xml';
      else if (ct.includes('html')) rawType = 'html';
      else if (ct.includes('javascript')) rawType = 'javascript';
      else if (ct.includes('text')) rawType = 'text';
    }
    step.rawType = rawType || step.rawType || 'text';
  }
}

function importStepFromCurl(step, idx) {
  curlInput.value = '';
  curlModal.classList.add('active');
  window._curlTarget = { step, idx };
}
if (parseCurlBtn)
  parseCurlBtn.addEventListener('click', () => {
    const txt = curlInput.value.trim();
    if (!txt) {
      toast('Введите cURL', 'warning');
      return;
    }
    const p = parseCurl(txt);
    if (!p) {
      toast('Не распознано', 'error');
      return;
    }
    if (window._curlTarget) {
      const { step } = window._curlTarget;
      applyCurlToStep(step, p);
      window._curlTarget = null;
      saveData();
      renderSteps();
      curlModal.classList.remove('active');
      toast('Шаг обновлён', 'success');
      return;
    }
    const ns = {
      id: generateStepId(),
      name: '',
      url: '',
      method: 'GET',
      contentType: 'application/json',
      auth: '',
      body: '',
      customHeaders: [],
      documentation: '',
      activeTab: 'body',
    };
    applyCurlToStep(ns, p);
    activeCollection.steps.push(ns);
    saveData();
    renderSteps();
    curlModal.classList.remove('active');
    toast('Шаг импортирован', 'success');
  });
if (importCurlBtn)
  importCurlBtn.addEventListener('click', () => {
    if (!activeCollection) {
      toast('Выберите коллекцию', 'warning');
      return;
    }
    curlInput.value = '';
    curlModal.classList.add('active');
  });

// ================== Global Buttons & Shortcuts ==================
newRootCollectionBtn.addEventListener('click', async () => {
  closeSidebarFunctionMenus();
  const nc = { id: generateUniqueId(), name: 'Новая коллекция', steps: [], folderId: null };
  data.collections.push(nc);
  await saveData();
  selectCollection(nc.id);
  renderTree();
});
newFolderBtn.addEventListener('click', async () => {
  closeSidebarFunctionMenus();
  const n = await showInputModal('Название папки', 'Новая папка');
  if (n) {
    data.folders.push({ id: generateUniqueId(), name: n, parentId: null, collapsed: false });
    await saveData();
    renderTree();
    toast('Папка создана', 'success');
  }
});
addStepBtn.addEventListener('click', () => {
  if (!activeCollection) return;
  activeCollection.steps.push({
    id: generateStepId(),
    name: '',
    url: '',
    method: 'GET',
    contentType: 'application/json',
    auth: '',
    body: '',
    documentation: '',
    activeTab: 'body',
    customHeaders: [],
  });
  saveData();
  renderSteps();
});
tabBtns.forEach((b) => {
  b.addEventListener('click', () => {
    tabBtns.forEach((x) => x.classList.remove('active'));
    b.classList.add('active');
    runnerTab.style.display = b.dataset.tab === 'runner' ? 'block' : 'none';
    historyTab.style.display = b.dataset.tab === 'history' ? 'block' : 'none';
    if (b.dataset.tab === 'history') loadHistory();
  });
});

function readDataFile() {
  return new Promise((res, rej) => {
    const pastedData = runnerJsonInput?.value.trim();
    if (pastedData) {
      try {
        res(parseDataText(pastedData));
      } catch (err) {
        rej(new Error('Данные раннера: ' + err.message));
      }
      return;
    }

    const f = dataFileInput.files[0];
    if (!f) {
      rej(new Error('Файл не выбран'));
      return;
    }
    const r = new FileReader();
    r.onload = (e) => {
      try {
        res(parseDataText(e.target.result, { fileName: f.name }));
      } catch (err) {
        rej(new Error('Файл: ' + err.message));
      }
    };
    r.onerror = () => rej(new Error('Ошибка чтения'));
    r.readAsText(f);
  });
}
dataFileInput.addEventListener('change', () => {
  selectedFileName.textContent = dataFileInput.files.length ? dataFileInput.files[0].name : 'Файл не выбран';
  if (dataFileInput.files.length && runnerJsonInput) {
    runnerJsonInput.value = '';
    updateRunnerJsonStatus();
  }
});

// Themes
const themes = ['dark', 'light', 'red-white', 'red-black'];
const themeNames = { dark: 'Тёмная', light: 'Светлая', 'red-white': 'Sakura', 'red-black': 'Cyberpunk' };
const themeIcons = { dark: '🌙', light: '☀️', 'red-white': '🌸', 'red-black': '🔥' };
const themeToggle = document.getElementById('themeToggle');
function applyTheme(t) {
  document.body.classList.remove('light-theme', 'red-white-theme', 'red-black-theme');
  if (t !== 'dark') document.body.classList.add(`${t}-theme`);
  themeNameEl.textContent = themeNames[t];
  themeToggleBtn.textContent = themeIcons[t];
  themeToggle.dataset.tooltip = `Тема: ${themeNames[t]}`;
  localStorage.setItem('ab-runner-theme', t);
  updateEditorsTheme();
  themeToggleBtn.classList.remove('spinning');
  void themeToggleBtn.offsetWidth;
  themeToggleBtn.classList.add('spinning');
  setTimeout(() => themeToggleBtn.classList.remove('spinning'), 500);
}
applyTheme(localStorage.getItem('ab-runner-theme') || 'dark');
if (themeToggle)
  themeToggle.addEventListener('click', () => {
    const cur = localStorage.getItem('ab-runner-theme') || 'dark';
    applyTheme(themes[(themes.indexOf(cur) + 1) % themes.length]);
  });

// Data
async function loadData() {
  try {
    data = await window.api.getData();
    delete data.__loadFailed;
    if (!data.folders) data.folders = [];
    if (!data.collections) data.collections = [];
    if (!data.environments) data.environments = [];
    ensurePlatformsShape();
    normalizeScriptPresets();
    data.folders.forEach((f) => {
      if (f.parentId === undefined) f.parentId = null;
      if (f.collapsed === undefined) f.collapsed = false;
    });
    data.collections.forEach((c) => {
      if (c.folderId === undefined) c.folderId = null;
      if (!c.steps) c.steps = [];
      if (!c.results) c.results = [];
      c.steps.forEach((s) => {
        if (!s.id) s.id = generateStepId();
        normalizeStepScripts(s);
      });
    });
    console.log('✅ Данные загружены:', {
      folders: data.folders.length,
      collections: data.collections.length,
      environments: data.environments.length,
    });
    restoreOpenTabsState();
    renderTree();
    renderTabs();
    updateEnvironmentSelector();
    updatePlatformSelector();
    renderRightPanel();
    if (activeCollection) renderCollectionEditor();
    else showEmptyState();
    // Запоминаем состояние сразу после загрузки: иначе первый же автосейв
    // перезаписывал многомегабайтный файл без реальных изменений.
    lastSavedJson = JSON.stringify(buildPersistedData());
    if (data.__bodyMigrationNeeded) {
      delete data.__bodyMigrationNeeded;
      // Старые тела уже вынесены главным процессом в bodies/*; один раз
      // перезаписываем основной JSON компактно.
      setTimeout(() => void forceSave(), 150);
    }
  } catch (e) {
    console.error('❌ Ошибка загрузки данных:', e);
    data.__loadFailed = true;
    showEmptyState();
    toast('Ошибка загрузки данных', 'error');
  }
}
async function saveData(prebuilt) {
  if (!data.environments) {
    console.error('⚠️ ВНИМАНИЕ: data.environments отсутствует!');
    data.environments = [];
  }
  const hasNoWorkspaceData = (!data.folders || data.folders.length === 0) && (!data.collections || data.collections.length === 0);
  if (hasNoWorkspaceData && data.__loadFailed) {
    console.warn('Save skipped because data load failed');
    return;
  }
  ensurePlatformsShape();
  normalizeScriptPresets();
  const persisted = prebuilt || buildPersistedData();
  const result = await window.api.saveData(persisted);
  applyBodyFileMarkers(result);
  lastSavedJson = JSON.stringify(buildPersistedData());
}

// ================== Горячие клавиши ==================
// Открывает окно отправки для шага, в котором находится курсор (или для первого).
function openSendModalForFocusedStep() {
  if (!activeCollection || !Array.isArray(activeCollection.steps) || activeCollection.steps.length === 0) return false;
  if (isScriptCollection(activeCollection)) return false;
  const focusedCard = document.activeElement?.closest?.('.step-card');
  const card = focusedCard || stepsContainer.querySelector('.step-card');
  const index = Number(card?.dataset?.index);
  const step = Number.isInteger(index) ? activeCollection.steps[index] : activeCollection.steps[0];
  if (!step) return false;
  openSendModal(step);
  return true;
}

function hotkeySend() {
  if (sendRequestModal.classList.contains('active')) {
    sendSingleBtn.click();
    return;
  }
  if (anyOverlayOpen()) return;
  if (!openSendModalForFocusedStep()) {
    toast('Откройте запрос или коллекцию с шагами', 'warning', 2200);
  }
}

function anyOverlayOpen() {
  return Boolean(document.querySelector('.modal.active, .confirm-dialog, .runner-data-drawer.active'));
}

function activateTabByIndex(index) {
  const tab = openTabs[index];
  if (tab) selectCollection(tab.id);
}

function cycleTab(direction) {
  if (openTabs.length < 2) return;
  const current = openTabs.findIndex((t) => t.id === activeCollectionId);
  const next = openTabs[(current + direction + openTabs.length) % openTabs.length];
  if (next) selectCollection(next.id);
}

function closeActiveRequestTab() {
  if (!activeCollectionId) {
    toast('Нет открытого запроса', 'warning', 1500);
    return;
  }
  closeTab(activeCollectionId);
}

function focusStepUrlInput() {
  if (!activeCollection || isScriptCollection(activeCollection)) {
    toast('Откройте коллекцию с шагами', 'warning', 1500);
    return;
  }
  const focusedCard = document.activeElement?.closest?.('.step-card');
  const card = focusedCard || stepsContainer.querySelector('.step-card');
  const input = card?.querySelector('.step-url');
  if (!input) {
    toast('В коллекции нет шагов', 'warning', 1500);
    return;
  }
  input.focus();
  if (typeof input.select === 'function') input.select();
}

const IS_MAC = isMacPlatform(navigator.platform || navigator.userAgent || '');

// Один реестр для обработчика и для окна «Горячие клавиши»: список в интерфейсе
// не разъедется с реальными сочетаниями.
const HOTKEYS = [
  {
    combo: 'Mod+Enter',
    group: 'Запросы',
    label: 'Открыть окно Send / отправить запрос',
    allowInModal: true,
    run: hotkeySend,
  },
  {
    combo: 'Mod+Shift+Enter',
    group: 'Запросы',
    label: 'Запустить коллекцию в Runner',
    run: () => runCollectionBtn.click(),
  },
  {
    combo: 'Mod+L',
    group: 'Запросы',
    label: 'Перейти к полю URL запроса',
    run: focusStepUrlInput,
  },
  {
    combo: 'Mod+N',
    group: 'Коллекции',
    label: 'Создать коллекцию',
    run: () => newRootCollectionBtn.click(),
  },
  {
    combo: 'Mod+Shift+N',
    group: 'Коллекции',
    label: 'Создать папку',
    run: () => newFolderBtn.click(),
  },
  {
    combo: 'Mod+Shift+T',
    group: 'Коллекции',
    label: 'Добавить шаг в открытую коллекцию',
    run: () => addStepBtn.click(),
  },
  {
    combo: 'Mod+S',
    group: 'Файл',
    label: 'Сохранить данные',
    allowInModal: true,
    run: async () => {
      await forceSave();
      toast('Сохранено', 'success', 1500);
    },
  },
  {
    combo: 'Mod+W',
    group: 'Вкладки',
    label: 'Закрыть текущую вкладку запроса',
    run: closeActiveRequestTab,
  },
  {
    combo: 'Mod+Tab',
    group: 'Вкладки',
    label: 'Следующая вкладка',
    run: () => cycleTab(1),
  },
  {
    combo: 'Mod+Shift+Tab',
    group: 'Вкладки',
    label: 'Предыдущая вкладка',
    run: () => cycleTab(-1),
  },
  {
    combo: 'Mod+Shift+F',
    group: 'Поиск и данные',
    label: 'Поиск по коллекциям',
    run: () => {
      searchInput.focus();
      searchInput.select();
    },
  },
  {
    combo: 'Mod+Shift+H',
    group: 'Поиск и данные',
    label: 'Глобальная история',
    run: () => globalHistoryBtn?.click(),
  },
  {
    combo: 'Mod+Shift+G',
    group: 'Поиск и данные',
    label: 'Генератор JSON',
    run: () => openJsonGenerator(),
  },
  {
    combo: 'Mod+Shift+E',
    group: 'Поиск и данные',
    label: 'Менеджер окружений',
    run: () => manageEnvBtnGlobal?.click(),
  },
  {
    combo: 'Mod+K',
    group: 'Интерфейс',
    label: 'Палитра команд',
    allowInModal: true,
    run: () => toggleCommandPalette(),
  },
  {
    combo: 'F1',
    group: 'Интерфейс',
    label: 'Показать / скрыть список горячих клавиш',
    allowInModal: true,
    run: () => toggleHotkeysModal(),
  },
];

// Дополнительные строки для окна подсказки (обрабатываются отдельно).
const EXTRA_HOTKEY_HELP = [
  { group: 'Вкладки', label: 'Перейти к вкладке по номеру', combo: 'Mod+1…9' },
  { group: 'Интерфейс', label: 'Закрыть окно или меню', combo: 'Esc' },
];

function renderHotkeysList() {
  if (!hotkeysList) return;
  hotkeysList.innerHTML = '';
  const rows = [
    ...HOTKEYS.filter((hotkey) => hotkey.showInHelp !== false).map((hotkey) => ({
      group: hotkey.group || 'Прочее',
      label: hotkey.label,
      combo: hotkey.combo,
    })),
    ...EXTRA_HOTKEY_HELP,
  ];

  const groups = new Map();
  rows.forEach((row) => {
    if (!groups.has(row.group)) groups.set(row.group, []);
    groups.get(row.group).push(row);
  });

  groups.forEach((items, groupName) => {
    const section = document.createElement('div');
    section.className = 'hotkeys-group';
    section.appendChild(txt('div', groupName, 'hotkeys-group-title'));

    items.forEach((item) => {
      const rowEl = document.createElement('div');
      rowEl.className = 'hotkey-row';
      rowEl.appendChild(txt('span', item.label, 'hotkey-label'));

      const keys = document.createElement('span');
      keys.className = 'hotkey-keys';
      item.combo.split('+').forEach((part) => {
        const kbd = document.createElement('kbd');
        kbd.className = 'hotkey-key';
        kbd.textContent = formatCombo(part, IS_MAC);
        keys.appendChild(kbd);
      });
      rowEl.appendChild(keys);
      section.appendChild(rowEl);
    });

    hotkeysList.appendChild(section);
  });
}

function openHotkeysModal() {
  if (!hotkeysModal) return;
  renderHotkeysList();
  hotkeysModal.classList.add('active');
}

function closeHotkeysModal() {
  hotkeysModal?.classList.remove('active');
}

function toggleHotkeysModal() {
  if (!hotkeysModal) return;
  if (hotkeysModal.classList.contains('active')) closeHotkeysModal();
  else openHotkeysModal();
}

if (hotkeysBtn)
  hotkeysBtn.addEventListener('click', () => {
    closeSidebarFunctionMenus();
    openHotkeysModal();
  });
if (closeHotkeysModalBtn) closeHotkeysModalBtn.addEventListener('click', closeHotkeysModal);
// Пункт меню Electron "Помощь → Горячие клавиши"
if (window.api?.onShowHotkeys) window.api.onShowHotkeys(() => openHotkeysModal());
if (window.api?.onMenuShowTutorials) window.api.onMenuShowTutorials(() => openHelpModal('videos'));
if (window.api?.onMenuShowReference) window.api.onMenuShowReference(() => openHelpModal('reference'));
if (window.api?.onMenuExportDiagnostics) window.api.onMenuExportDiagnostics(() => exportDiagnostics());

function topActiveModal() {
  const modals = Array.from(document.querySelectorAll('.modal.active'));
  if (modals.length === 0) return null;
  const zIndexOf = (modal) => {
    const z = Number(window.getComputedStyle(modal).zIndex);
    return Number.isFinite(z) ? z : 0;
  };
  return modals.reduce((top, modal) => (zIndexOf(modal) >= zIndexOf(top) ? modal : top), modals[0]);
}

function handleEscape() {
  // Закрываем верхнее окно (последнее открытое), а не все сразу.
  const activeModal = topActiveModal();
  if (activeModal) {
    activeModal.classList.remove('active');
    activeModal.style.zIndex = '';
    currentStepForSend = null;
    return;
  }
  // Диалог подтверждения сам завершает свой промис по Esc.
  if (document.querySelector('.confirm-dialog')) return;
  closeSidebarFunctionMenus();
}

document.addEventListener(
  'keydown',
  async (e) => {
    if (e.defaultPrevented || e.isComposing) return;
    const combo = comboFromEvent(e);
    if (!combo) return;

    if (combo === 'Escape') {
      handleEscape();
      return;
    }

    // Ctrl/Cmd+1…9 — переключение открытых вкладок по номеру.
    const tabIndex = comboToTabIndex(combo);
    if (tabIndex !== null) {
      if (anyOverlayOpen()) return;
      e.preventDefault();
      activateTabByIndex(tabIndex);
      return;
    }

    const hotkey = findHotkey(HOTKEYS, combo);
    if (!hotkey) return;
    if (anyOverlayOpen() && !hotkey.allowInModal) return;

    e.preventDefault();
    try {
      await hotkey.run(e);
    } catch (err) {
      console.error('Hotkey error:', combo, err);
      toast('Ошибка выполнения: ' + err.message, 'error');
    }
  },
  true,
);
document.addEventListener('click', (e) => {
  if (!e.target.closest('.method-dropdown') && !e.target.closest('.import-dropdown'))
    document.querySelectorAll('.method-dropdown.open').forEach((d) => d.classList.remove('open'));
});
window.addEventListener('beforeunload', () => {
  if (activeCollectionId) cleanupEmptyCollection(activeCollectionId);
});

// Global Buttons
const gJson = document.getElementById('globalJsonGeneratorBtn');
const eNew = document.getElementById('emptyStateNewCollectionBtn');
const eJson = document.getElementById('emptyStateJsonGeneratorBtn');
const ePost = document.getElementById('emptyStateImportPostmanBtn');
if (gJson)
  gJson.addEventListener('click', () => {
    closeSidebarFunctionMenus();
    openJsonGenerator();
  });
if (eNew) eNew.addEventListener('click', () => newRootCollectionBtn.click());
if (eJson) eJson.addEventListener('click', () => openJsonGenerator());
if (ePost)
  ePost.addEventListener('click', async () => {
    const files = await window.api.openPostmanDialog();
    if (files && files.length > 0) await processPostmanFiles(files);
  });

// Z-Index Observer
const zIndexObs = new MutationObserver((mutations) => {
  mutations.forEach((m) => {
    if (m.type === 'attributes' && m.attributeName === 'class') {
      const el = m.target;
      if (el.classList.contains('modal') && el.classList.contains('active')) {
        let maxZ = 1000;
        document.querySelectorAll('.modal.active').forEach((mm) => {
          if (mm !== el) {
            // zIndex может быть 'auto': такие значения считаем базовыми.
            const rawZ = window.getComputedStyle(mm).zIndex;
            const z = rawZ && rawZ !== 'auto' ? clampInt(rawZ, 0, Number.MAX_SAFE_INTEGER, 1000) : 1000;
            if (z > maxZ) maxZ = z;
          }
        });
        el.style.zIndex = maxZ + 10;
      }
    }
  });
});
document
  .querySelectorAll('.modal')
  .forEach((m) => zIndexObs.observe(m, { attributes: true, attributeFilter: ['class'] }));
const bodyObs = new MutationObserver((mutations) => {
  mutations.forEach((m) => {
    m.addedNodes.forEach((n) => {
      if (n.nodeType === 1 && n.classList && n.classList.contains('modal'))
        zIndexObs.observe(n, { attributes: true, attributeFilter: ['class'] });
    });
  });
});
bodyObs.observe(document.body, { childList: true });

function setupAccessibility() {
  document.querySelectorAll('button[title]').forEach((button) => {
    if (!button.getAttribute('aria-label')) button.setAttribute('aria-label', button.title);
  });
  document.querySelectorAll('input[placeholder], textarea[placeholder]').forEach((field) => {
    if (!field.getAttribute('aria-label') && !field.labels?.length) field.setAttribute('aria-label', field.placeholder);
  });

  const modals = [...document.querySelectorAll('.modal')];
  let lastFocused = null;
  modals.forEach((modal, index) => {
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-hidden', modal.classList.contains('active') ? 'false' : 'true');
    const heading = modal.querySelector('.modal-header, h3');
    if (heading) {
      if (!heading.id) heading.id = `modal-title-${index}`;
      modal.setAttribute('aria-labelledby', heading.id);
    }
  });

  const observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      const modal = mutation.target;
      if (!modal.classList.contains('modal')) return;
      const active = modal.classList.contains('active');
      modal.setAttribute('aria-hidden', active ? 'false' : 'true');
      if (active) {
        if (!lastFocused) lastFocused = document.activeElement;
        setTimeout(() => {
          if (!modal.classList.contains('active')) return;
          const focusable = modal.querySelector(
            'input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), select:not([disabled]), button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
          );
          focusable?.focus();
        }, 60);
      } else if (lastFocused) {
        const restore = lastFocused;
        lastFocused = null;
        if (document.contains(restore)) setTimeout(() => restore.focus(), 0);
      }
    });
  });
  modals.forEach((modal) => observer.observe(modal, { attributes: true, attributeFilter: ['class'] }));

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return;
    const modal = document.querySelector('.modal.active');
    if (!modal) return;
    const nodes = [
      ...modal.querySelectorAll(
        'input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), select:not([disabled]), button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
      ),
    ].filter((element) => element.offsetParent !== null || element === document.activeElement);
    if (nodes.length === 0) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
}

setupAccessibility();

document.getElementById('languageToggleBtn')?.addEventListener('click', () => {
  const next = getLocale() === 'ru' ? 'en' : 'ru';
  if (!setLocale(next)) return;
  updateStatusBar();
  setStatusBarRunner(runnerRunActive ? t('status.runnerRunning') : t('status.runnerReady'));
  setStatusBarLast(lastStatusBarText);
  toast(t('common.languageChanged', { language: next.toUpperCase() }), 'info', 1500);
});

let helpVideosRendered = false;
let helpCurrentSection = HELP_SECTIONS[0]?.id || '';

function renderHelpVideos() {
  if (helpVideosRendered) return;
  const grid = document.getElementById('helpVideoGrid');
  if (!grid) return;
  helpVideosRendered = true;
  grid.innerHTML = '';
  TUTORIALS.forEach((tutorial) => {
    const card = document.createElement('div');
    card.className = 'help-video-card';

    const video = document.createElement('video');
    video.controls = true;
    video.preload = 'metadata';
    video.playsInline = true;
    video.src = tutorial.file;
    if (tutorial.poster) video.poster = tutorial.poster;
    video.setAttribute('aria-label', `Видео: ${tutorial.title}`);
    video.addEventListener('play', () => {
      grid.querySelectorAll('video').forEach((other) => {
        if (other !== video) other.pause();
      });
    });

    const body = document.createElement('div');
    body.className = 'help-video-body';
    const head = document.createElement('div');
    head.className = 'help-video-head';
    const title = document.createElement('div');
    title.className = 'help-video-title';
    title.textContent = tutorial.title;
    const duration = document.createElement('span');
    duration.className = 'help-video-duration';
    duration.textContent = tutorial.duration;
    head.append(title, duration);
    const desc = document.createElement('div');
    desc.className = 'help-video-desc';
    desc.textContent = tutorial.description;
    body.append(head, desc);
    card.append(video, body);
    grid.appendChild(card);
  });
}

function renderHelpNav() {
  const nav = document.getElementById('helpNavList');
  if (!nav) return;
  const query = (document.getElementById('helpSearchInput')?.value || '').trim().toLowerCase();
  const sections = HELP_SECTIONS.filter((section) => !query || sectionPlainText(section).includes(query));
  nav.innerHTML = '';
  if (sections.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'help-nav-empty';
    empty.textContent = 'Ничего не найдено';
    nav.appendChild(empty);
    return;
  }
  sections.forEach((section) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `help-nav-item${section.id === helpCurrentSection ? ' active' : ''}`;
    button.dataset.sectionId = section.id;
    button.textContent = `${section.icon} ${section.title}`;
    button.onclick = () => showHelpSection(section.id);
    nav.appendChild(button);
  });
  if (!sections.some((section) => section.id === helpCurrentSection)) {
    showHelpSection(sections[0].id);
  }
}

function showHelpSection(id) {
  const section = HELP_SECTIONS.find((item) => item.id === id) || HELP_SECTIONS[0];
  if (!section) return;
  helpCurrentSection = section.id;
  const content = document.getElementById('helpContent');
  if (content) {
    content.innerHTML = `<h3>${section.icon} ${section.title}</h3><p class="help-summary">${section.summary}</p>${section.html}`;
    content.scrollTop = 0;
  }
  document.querySelectorAll('#helpNavList .help-nav-item').forEach((button) => {
    button.classList.toggle('active', button.dataset.sectionId === section.id);
  });
}

function setHelpTab(tab) {
  const videos = tab !== 'reference';
  document.getElementById('helpTabVideosBtn')?.classList.toggle('active', videos);
  document.getElementById('helpTabReferenceBtn')?.classList.toggle('active', !videos);
  document.getElementById('helpTabVideosBtn')?.setAttribute('aria-selected', String(videos));
  document.getElementById('helpTabReferenceBtn')?.setAttribute('aria-selected', String(!videos));
  const videosPanel = document.getElementById('helpVideosPanel');
  const referencePanel = document.getElementById('helpReferencePanel');
  if (videosPanel) videosPanel.hidden = !videos;
  if (referencePanel) referencePanel.hidden = videos;
  if (videos) {
    renderHelpVideos();
  } else {
    renderHelpNav();
    if (!document.getElementById('helpContent')?.innerHTML) showHelpSection(helpCurrentSection);
  }
}

function openHelpModal(tab = 'videos') {
  const modal = document.getElementById('helpModal');
  if (!modal) return;
  modal.classList.add('active');
  setHelpTab(tab);
}

function closeHelpModal() {
  document.getElementById('helpModal')?.classList.remove('active');
}

document.getElementById('closeHelpModalBtn')?.addEventListener('click', () => closeHelpModal());
document.getElementById('helpTabVideosBtn')?.addEventListener('click', () => setHelpTab('videos'));
document.getElementById('helpTabReferenceBtn')?.addEventListener('click', () => setHelpTab('reference'));
document.getElementById('helpSearchInput')?.addEventListener('input', () => renderHelpNav());
document.getElementById('emptyStateTutorialsBtn')?.addEventListener('click', () => openHelpModal('videos'));
document.getElementById('emptyStateReferenceBtn')?.addEventListener('click', () => openHelpModal('reference'));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && document.getElementById('helpModal')?.classList.contains('active')) {
    closeHelpModal();
  }
});

// Init
initI18n();
renderAppVersion();
initUpdateUi();
loadData();
showEmptyState();
updateStatusBar();
setStatusBarRunner(t('status.runnerReady'));
setStatusBarLast('—');
