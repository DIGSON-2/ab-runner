// Query-string helpers for the Params tab. Kept string-based (no URL class) so
// placeholders like {{baseUrl}}, {id} and :path survive untouched.

const PLACEHOLDER_RE = /(\{\{[^}]+\}\}|\{[^}]+\})/g;
const PLACEHOLDER_ONLY_RE = /^\{\{[^}]+\}\}$|^\{[^}]+\}$/;

function safeDecode(value) {
  try {
    return decodeURIComponent(String(value));
  } catch {
    return String(value);
  }
}

function encodePart(value) {
  const text = String(value == null ? '' : value);
  return text
    .split(PLACEHOLDER_RE)
    .map((part) => {
      if (PLACEHOLDER_ONLY_RE.test(part)) return part;
      return part
        .replace(/%/g, '%25')
        .replace(/#/g, '%23')
        .replace(/&/g, '%26')
        .replace(/\+/g, '%2B')
        .replace(/=/g, '%3D')
        .replace(/\s/g, '%20');
    })
    .join('');
}

export function splitUrl(url) {
  const text = String(url == null ? '' : url);
  const hashIndex = text.indexOf('#');
  if (hashIndex === -1) return { main: text, hash: '' };
  return { main: text.slice(0, hashIndex), hash: text.slice(hashIndex) };
}

export function parseUrlParams(url) {
  const { main } = splitUrl(url);
  const queryIndex = main.indexOf('?');
  if (queryIndex === -1) return [];
  const query = main.slice(queryIndex + 1);
  return query
    .split('&')
    .filter((part) => part !== '')
    .map((part) => {
      const equals = part.indexOf('=');
      if (equals === -1) return { key: safeDecode(part), value: '', enabled: true };
      return { key: safeDecode(part.slice(0, equals)), value: safeDecode(part.slice(equals + 1)), enabled: true };
    });
}

export function applyUrlParams(url, params) {
  const { main, hash } = splitUrl(url);
  const queryIndex = main.indexOf('?');
  const base = queryIndex === -1 ? main : main.slice(0, queryIndex);
  const pairs = (Array.isArray(params) ? params : [])
    .filter((param) => param && param.enabled !== false && String(param.key || '') !== '')
    .map((param) => {
      const key = encodePart(param.key);
      const value = param.value == null ? '' : String(param.value);
      return value === '' ? key : `${key}=${encodePart(value)}`;
    });
  const query = pairs.length ? `?${pairs.join('&')}` : '';
  return `${base}${query}${hash}`;
}

export function paramsEqual(left, right) {
  const a = Array.isArray(left) ? left : [];
  const b = Array.isArray(right) ? right : [];
  if (a.length !== b.length) return false;
  return a.every(
    (param, index) =>
      String(param?.key ?? '') === String(b[index]?.key ?? '') &&
      String(param?.value ?? '') === String(b[index]?.value ?? '') &&
      (param?.enabled !== false) === (b[index]?.enabled !== false),
  );
}
