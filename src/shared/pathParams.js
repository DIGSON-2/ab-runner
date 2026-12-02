// Path variables like Postman's :id. Values are substituted into the path
// segment (never the query or hash) and encoded, while placeholders survive.

const PATH_RE = /(^|\/):([A-Za-z_][A-Za-z0-9_-]*)/g;
const PLACEHOLDER_RE = /(\{\{[^}]+\}\}|\{[^}]+\})/g;
const PLACEHOLDER_ONLY_RE = /^\{\{[^}]+\}\}$|^\{[^}]+\}$/;

function splitUrl(url) {
  const text = String(url == null ? '' : url);
  const hashIndex = text.indexOf('#');
  const hash = hashIndex === -1 ? '' : text.slice(hashIndex);
  const beforeHash = hashIndex === -1 ? text : text.slice(0, hashIndex);
  const queryIndex = beforeHash.indexOf('?');
  return {
    path: queryIndex === -1 ? beforeHash : beforeHash.slice(0, queryIndex),
    query: queryIndex === -1 ? '' : beforeHash.slice(queryIndex),
    hash,
  };
}

function encodeValue(value) {
  const text = String(value == null ? '' : value);
  return text
    .split(PLACEHOLDER_RE)
    .map((part) => {
      if (PLACEHOLDER_ONLY_RE.test(part)) return part;
      return encodeURIComponent(part);
    })
    .join('');
}

function findPathParamNames(url) {
  const { path } = splitUrl(url);
  const names = [];
  PATH_RE.lastIndex = 0;
  let match;
  while ((match = PATH_RE.exec(path)) !== null) {
    if (!names.includes(match[2])) names.push(match[2]);
  }
  return names;
}

/**
 * @param {string} url
 * @param {Record<string, string>} values
 * @param {(value: string) => string} [resolve] optional placeholder resolver
 */
function applyPathParams(url, values = {}, resolve = null) {
  const { path, query, hash } = splitUrl(url);
  const map = values && typeof values === 'object' ? values : {};
  const replaced = path.replace(PATH_RE, (whole, prefix, name) => {
    const raw = map[name];
    if (raw == null || raw === '') return whole;
    const value = resolve ? resolve(String(raw)) : String(raw);
    return prefix + encodeValue(value);
  });
  return replaced + query + hash;
}

module.exports = { findPathParamNames, applyPathParams };
