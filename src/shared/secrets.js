// Sensitive-field detection and encryption transform for data at rest.
// The cipher is injected by the main process (Electron safeStorage), so this
// module stays testable without Electron.

const ENC_PREFIX = 'enc:v1:';
const SENSITIVE_STRING_KEYS = new Set(['url', 'finalurl', 'proxyurl', 'body', 'requestbody', 'responsedata']);
const SENSITIVE_CONTENT_RE = /(?:^|[^a-z0-9])(password|passwd|secret|token|api[_-]?key|authorization|cookie)\s*["']?\s*[:=]/i;
const CREDENTIALS_RE = /:\/\/[^/\s]+:[^/@\s]+@/;

const SENSITIVE_TOKENS = [
  'authorization',
  'proxyauthorization',
  'cookie',
  'setcookie',
  'token',
  'accesstoken',
  'refreshtoken',
  'password',
  'passwd',
  'secret',
  'apikey',
  'clientsecret',
  'privatekey',
];

function normalizeKey(key) {
  return String(key || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function isSensitiveKey(key) {
  const normalized = normalizeKey(key);
  if (!normalized) return false;
  return SENSITIVE_TOKENS.some((token) => normalized === token || normalized.endsWith(token) || normalized.includes(token));
}

function containsSensitiveContent(value) {
  const text = String(value == null ? '' : value);
  if (!text) return false;
  if (CREDENTIALS_RE.test(text)) return true;
  if (SENSITIVE_CONTENT_RE.test(text)) return true;
  const queryIndex = text.indexOf('?');
  if (queryIndex === -1) return false;
  const query = text.slice(queryIndex + 1).split('#')[0];
  return query.split('&').some((part) => {
    const equals = part.indexOf('=');
    if (equals === -1) return false;
    let key = part.slice(0, equals);
    try {
      key = decodeURIComponent(key);
    } catch {
      /* keep raw */
    }
    return isSensitiveKey(key);
  });
}

/**
 * Recursively applies `transform` to sensitive string values.
 * Supports the app's key/value pair arrays ({ key: 'Authorization', value: ... })
 * and protects URL/body strings that contain secrets in their content.
 */
function transformSensitiveFields(value, transform, key = '') {
  if (Array.isArray(value)) return value.map((item) => transformSensitiveFields(item, transform, key));
  if (value && typeof value === 'object') {
    if (
      typeof value.key === 'string' &&
      Object.prototype.hasOwnProperty.call(value, 'value') &&
      typeof value.value === 'string' &&
      isSensitiveKey(value.key)
    ) {
      return { ...value, value: transform(value.value) };
    }
    const result = {};
    Object.keys(value).forEach((childKey) => {
      const childValue = value[childKey];
      if (
        typeof childValue === 'string' &&
        (isSensitiveKey(childKey) ||
          childValue.startsWith(ENC_PREFIX) ||
          (SENSITIVE_STRING_KEYS.has(normalizeKey(childKey)) && containsSensitiveContent(childValue)))
      ) {
        result[childKey] = transform(childValue);
      } else {
        result[childKey] = transformSensitiveFields(childValue, transform, childKey);
      }
    });
    return result;
  }
  if (typeof value === 'string') {
    if (isSensitiveKey(key) || value.startsWith(ENC_PREFIX)) return transform(value);
    if (SENSITIVE_STRING_KEYS.has(normalizeKey(key)) && containsSensitiveContent(value)) return transform(value);
  }
  return value;
}

module.exports = { ENC_PREFIX, isSensitiveKey, containsSensitiveContent, transformSensitiveFields };
