// Masks secrets in the UI, history and reports. Encryption at rest lives in
// src/shared/secrets.js; this module only prepares display strings.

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

export function isSensitiveKey(key) {
  const normalized = normalizeKey(key);
  if (!normalized) return false;
  return SENSITIVE_TOKENS.some((token) => normalized === token || normalized.endsWith(token) || normalized.includes(token));
}

export const MASK = '••••';

export function maskHeaders(headers) {
  if (!headers || typeof headers !== 'object') return headers;
  const result = {};
  Object.keys(headers).forEach((key) => {
    result[key] = isSensitiveKey(key) ? MASK : headers[key];
  });
  return result;
}

export function maskUrl(url) {
  const text = String(url == null ? '' : url);
  if (!text) return text;
  const hashIndex = text.indexOf('#');
  const hash = hashIndex === -1 ? '' : text.slice(hashIndex);
  const beforeHash = hashIndex === -1 ? text : text.slice(0, hashIndex);
  const queryIndex = beforeHash.indexOf('?');
  if (queryIndex === -1) return text;
  const base = beforeHash.slice(0, queryIndex);
  const query = beforeHash.slice(queryIndex + 1);
  const masked = query
    .split('&')
    .filter((part) => part !== '')
    .map((part) => {
      const equals = part.indexOf('=');
      if (equals === -1) return part;
      const key = part.slice(0, equals);
      let decodedKey = key;
      try {
        decodedKey = decodeURIComponent(key);
      } catch {
        /* keep raw */
      }
      return isSensitiveKey(decodedKey) ? `${key}=${MASK}` : part;
    })
    .join('&');
  return `${base}?${masked}${hash}`;
}
