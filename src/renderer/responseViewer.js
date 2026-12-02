// Pure helpers for the response viewer: byte/time formatting, text modes,
// search highlighting and a size-bounded JSON tree model. Unit-tested in
// tests/responseViewer.test.js.

import { escapeHtml } from './utils.js';

export function formatBytes(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n < 0) return '—';
  if (n < 1024) return `${Math.round(n)} Б`;
  const units = ['КБ', 'МБ', 'ГБ'];
  let value = n / 1024;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }
  return `${value.toFixed(value >= 10 ? 0 : 1)} ${units[index]}`;
}

export function formatDuration(ms) {
  const n = Number(ms);
  if (!Number.isFinite(n) || n < 0) return '—';
  if (n < 1000) return `${Math.round(n)} мс`;
  if (n < 60000) return `${(n / 1000).toFixed(n < 10000 ? 2 : 1)} с`;
  const minutes = Math.floor(n / 60000);
  const seconds = Math.round((n % 60000) / 1000);
  return `${minutes} мин ${seconds} с`;
}

export function responseToText(data) {
  if (typeof data === 'string') return data;
  if (data == null) return '';
  try {
    return JSON.stringify(data);
  } catch {
    return String(data);
  }
}

export function prettyResponseText(data) {
  if (typeof data === 'string') {
    try {
      return JSON.stringify(JSON.parse(data), null, 2);
    } catch {
      return data;
    }
  }
  try {
    return JSON.stringify(data, null, 2);
  } catch {
    return String(data);
  }
}

export function parseJsonData(data) {
  if (data == null) return null;
  if (typeof data === 'object') return data;
  if (typeof data !== 'string') return null;
  try {
    return JSON.parse(data);
  } catch {
    return null;
  }
}

export function isJsonData(data) {
  return parseJsonData(data) !== null;
}

/**
 * Cases with a single line: non-overlapping, case-insensitive.
 * @param {string} text
 * @param {string} query
 */
export function countMatches(text, query) {
  if (!query) return 0;
  const haystack = String(text || '');
  const needle = String(query).toLowerCase();
  if (!needle) return 0;
  const lower = haystack.toLowerCase();
  let count = 0;
  let index = 0;
  while ((index = lower.indexOf(needle, index)) !== -1) {
    count += 1;
    index += needle.length;
  }
  return count;
}

/**
 * Escapes the text and wraps matches in <mark>. The match cap keeps huge bodies
 * from producing tens of thousands of DOM nodes.
 */
export function highlightText(text, query, maxMatches = 500) {
  const source = String(text == null ? '' : text);
  if (!query) return escapeHtml(source);
  const needle = String(query);
  const lower = source.toLowerCase();
  const lowerNeedle = needle.toLowerCase();
  const parts = [];
  let index = 0;
  let matches = 0;
  let cursor = 0;
  while (matches < maxMatches) {
    index = lower.indexOf(lowerNeedle, cursor);
    if (index === -1) break;
    parts.push(escapeHtml(source.slice(cursor, index)));
    parts.push(`<mark>${escapeHtml(source.slice(index, index + needle.length))}</mark>`);
    cursor = index + needle.length;
    matches += 1;
  }
  parts.push(escapeHtml(source.slice(cursor)));
  return parts.join('');
}

/**
 * Builds a plain tree model for the collapsible JSON viewer. Bounded by depth
 * and total nodes so huge responses cannot freeze the renderer.
 */
export function buildJsonNodes(value, options = {}) {
  const maxDepth = Number.isFinite(options.maxDepth) ? options.maxDepth : 6;
  const maxNodes = Number.isFinite(options.maxNodes) ? options.maxNodes : 2000;
  let count = 0;

  const walk = (node, depth, key) => {
    count += 1;
    if (count > maxNodes) return { kind: 'truncated', key, value: '…' };
    if (node !== null && typeof node === 'object') {
      const isArray = Array.isArray(node);
      const entries = isArray ? node.map((item, index) => [String(index), item]) : Object.entries(node);
      if (depth >= maxDepth) {
        return {
          kind: 'truncated',
          key,
          value: isArray ? `[${entries.length}]` : `{${entries.length}}`,
        };
      }
      const children = [];
      for (const [childKey, childValue] of entries) {
        if (count >= maxNodes) {
          children.push({
            kind: 'truncated',
            key: '…',
            value: `ещё ${entries.length - children.length}`,
          });
          break;
        }
        children.push(walk(childValue, depth + 1, childKey));
      }
      return {
        kind: 'node',
        key,
        isArray,
        open: depth < 2,
        children,
      };
    }
    return { kind: 'leaf', key, value: node };
  };

  return walk(value, 0, '');
}

/**
 * Russian plural for the search match counter.
 */
export function pluralizeMatches(count) {
  const n = Math.abs(Number(count)) || 0;
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n} совпадение`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} совпадения`;
  return `${n} совпадений`;
}

/**
 * Picks a useful default filename for a downloaded response.
 */
export function responseFileName(response, defaultName = 'response.json') {
  let contentType = '';
  if (response && typeof response === 'object' && response.headers) {
    const headers = response.headers;
    contentType = String(headers['content-type'] || headers['Content-Type'] || '');
  }
  if (contentType.includes('json') || isJsonData(response?.data)) return defaultName;
  if (contentType.includes('html')) return 'response.html';
  if (contentType.includes('xml')) return 'response.xml';
  return 'response.txt';
}
