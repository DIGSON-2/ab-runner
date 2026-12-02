// Safe numeric conversions for values that come from the UI or a data file.
// parseInt/parseFloat silently lose precision on long digit strings
// (ids like "00677045499780734996"), and setTimeout overflows above 2^31-1 ms,
// so delays and script timeouts are clamped to sane limits.

const MAX_DELAY_MS = 10 * 60 * 1000; // 10 минут между запросами
const MIN_SCRIPT_TIMEOUT_MS = 1000;
const MAX_SCRIPT_TIMEOUT_MS = 10 * 60 * 1000; // 10 минут на script
const DEFAULT_SCRIPT_TIMEOUT_MS = 5000;
const MIN_REQUEST_TIMEOUT_MS = 1000;
const MAX_REQUEST_TIMEOUT_MS = 60 * 60 * 1000; // 1 час на один HTTP-запрос
const DEFAULT_REQUEST_TIMEOUT_MS = 1000000; // историческое значение для запросов без настройки
const MAX_REQUEST_RETRIES = 10;

/**
 * Converts a value to an integer clamped to [min, max].
 * Returns `fallback` for non-numeric input instead of silently truncating it
 * (unlike parseInt('10abc') === 10).
 * @param {*} value
 * @param {number} min
 * @param {number} max
 * @param {number} fallback
 * @returns {number}
 */
function clampInt(value, min, max, fallback) {
  // Пустое поле в UI означает "не задано" — берём fallback, а не 0.
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'string' && value.trim() === '') return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

/**
 * Delay between runner requests, ms. 0 means "no delay".
 * @param {*} value
 * @returns {number}
 */
function clampDelay(value) {
  return clampInt(value, 0, MAX_DELAY_MS, 0);
}

/**
 * Script timeout, ms. Kept inside [1s, 10min] so setTimeout never overflows.
 * @param {*} value
 * @param {number} [fallback]
 * @returns {number}
 */
function clampScriptTimeout(value, fallback = DEFAULT_SCRIPT_TIMEOUT_MS) {
  return clampInt(value, MIN_SCRIPT_TIMEOUT_MS, MAX_SCRIPT_TIMEOUT_MS, fallback);
}

/**
 * HTTP request timeout, ms. Empty value keeps the historical default (about 16 минут).
 * @param {*} value
 * @param {number} [fallback]
 * @returns {number}
 */
function clampRequestTimeout(value, fallback = DEFAULT_REQUEST_TIMEOUT_MS) {
  return clampInt(value, MIN_REQUEST_TIMEOUT_MS, MAX_REQUEST_TIMEOUT_MS, fallback);
}

/**
 * Number of retries for one request (0..10).
 * @param {*} value
 * @returns {number}
 */
function clampRequestRetries(value) {
  return clampInt(value, 0, MAX_REQUEST_RETRIES, 0);
}

module.exports = {
  MAX_DELAY_MS,
  MIN_SCRIPT_TIMEOUT_MS,
  MAX_SCRIPT_TIMEOUT_MS,
  DEFAULT_SCRIPT_TIMEOUT_MS,
  MIN_REQUEST_TIMEOUT_MS,
  MAX_REQUEST_TIMEOUT_MS,
  DEFAULT_REQUEST_TIMEOUT_MS,
  MAX_REQUEST_RETRIES,
  clampInt,
  clampDelay,
  clampScriptTimeout,
  clampRequestTimeout,
  clampRequestRetries,
};
