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
} from '../src/renderer/responseViewer.js';

describe('formatBytes', () => {
  test('formats bytes, kilobytes, megabytes', () => {
    expect(formatBytes(0)).toBe('0 Б');
    expect(formatBytes(512)).toBe('512 Б');
    expect(formatBytes(1024)).toBe('1.0 КБ');
    expect(formatBytes(15 * 1024)).toBe('15 КБ');
    expect(formatBytes(1536 * 1024)).toBe('1.5 МБ');
  });

  test('handles invalid values', () => {
    expect(formatBytes(undefined)).toBe('—');
    expect(formatBytes(-1)).toBe('—');
    expect(formatBytes('abc')).toBe('—');
  });
});

describe('formatDuration', () => {
  test('formats ms, seconds, minutes', () => {
    expect(formatDuration(350)).toBe('350 мс');
    expect(formatDuration(1500)).toBe('1.50 с');
    expect(formatDuration(12345)).toBe('12.3 с');
    expect(formatDuration(65000)).toBe('1 мин 5 с');
  });

  test('handles invalid values', () => {
    expect(formatDuration(undefined)).toBe('—');
    expect(formatDuration(-5)).toBe('—');
  });
});

describe('response text modes', () => {
  test('responseToText keeps strings and serializes objects', () => {
    expect(responseToText('{"a":1}')).toBe('{"a":1}');
    expect(responseToText({ a: 1 })).toBe('{"a":1}');
    expect(responseToText(null)).toBe('');
  });

  test('prettyResponseText indents JSON strings and objects', () => {
    expect(prettyResponseText('{"a":1}')).toBe('{\n  "a": 1\n}');
    expect(prettyResponseText({ a: 1 })).toBe('{\n  "a": 1\n}');
    expect(prettyResponseText('plain text')).toBe('plain text');
  });

  test('parseJsonData and isJsonData', () => {
    expect(parseJsonData('{"a":1}')).toEqual({ a: 1 });
    expect(parseJsonData('nope')).toBeNull();
    expect(parseJsonData({ a: 1 })).toEqual({ a: 1 });
    expect(isJsonData('[1,2]')).toBe(true);
    expect(isJsonData('plain')).toBe(false);
  });
});

describe('search helpers', () => {
  test('countMatches is case-insensitive and non-overlapping', () => {
    expect(countMatches('error ERROR error', 'error')).toBe(3);
    expect(countMatches('aaaa', 'aa')).toBe(2);
    expect(countMatches('abc', '')).toBe(0);
  });

  test('highlightText escapes HTML and marks matches', () => {
    const html = highlightText('<b>Error</b> and error', 'error');
    expect(html).toContain('&lt;b&gt;');
    expect(html).toContain('<mark>Error</mark>');
    expect(html).toContain('<mark>error</mark>');
    expect(html).not.toContain('<b>');
  });

  test('highlightText respects the match cap', () => {
    const html = highlightText('x '.repeat(20), 'x', 3);
    expect((html.match(/<mark>/g) || []).length).toBe(3);
  });
});

describe('buildJsonNodes', () => {
  test('builds a nested model with keys and leaf values', () => {
    const tree = buildJsonNodes({ a: 1, b: { c: true }, list: [null, 'x'] });
    expect(tree.kind).toBe('node');
    expect(tree.open).toBe(true);
    const keys = tree.children.map((child) => child.key);
    expect(keys).toEqual(['a', 'b', 'list']);
    const list = tree.children.find((child) => child.key === 'list');
    expect(list.isArray).toBe(true);
    expect(list.children.map((child) => child.value)).toEqual([null, 'x']);
  });

  test('truncates deep and huge structures', () => {
    const deep = { a: { b: { c: { d: { e: { f: { g: 1 } } } } } } };
    const tree = buildJsonNodes(deep, { maxDepth: 2 });
    const leafAtDepth = (node, depth) => {
      if (depth >= 2) return node;
      return leafAtDepth(node.children[0], depth + 1);
    };
    expect(leafAtDepth(tree, 0).kind).toBe('truncated');

    let wide = {};
    for (let i = 0; i < 30; i += 1) wide[`k${i}`] = i;
    const limited = buildJsonNodes(wide, { maxNodes: 10 });
    expect(limited.children.length).toBeLessThanOrEqual(10);
  });
});

describe('responseFileName', () => {
  test('picks an extension from content type', () => {
    expect(responseFileName({ data: { a: 1 } })).toBe('response.json');
    expect(responseFileName({ headers: { 'content-type': 'text/html' }, data: '<html>' })).toBe('response.html');
    expect(responseFileName({ headers: { 'content-type': 'application/xml' }, data: '<x>' })).toBe('response.xml');
    expect(responseFileName({ headers: { 'content-type': 'text/plain' }, data: 'ok' })).toBe('response.txt');
  });
});

describe('pluralizeMatches', () => {
  test('uses Russian plural rules', () => {
    expect(pluralizeMatches(0)).toBe('0 совпадений');
    expect(pluralizeMatches(1)).toBe('1 совпадение');
    expect(pluralizeMatches(2)).toBe('2 совпадения');
    expect(pluralizeMatches(4)).toBe('4 совпадения');
    expect(pluralizeMatches(5)).toBe('5 совпадений');
    expect(pluralizeMatches(11)).toBe('11 совпадений');
    expect(pluralizeMatches(21)).toBe('21 совпадение');
    expect(pluralizeMatches(22)).toBe('22 совпадения');
  });
});