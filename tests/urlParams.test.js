import { parseUrlParams, applyUrlParams, paramsEqual, splitUrl } from '../src/renderer/urlParams.js';

describe('splitUrl', () => {
  test('splits main part and hash', () => {
    expect(splitUrl('https://x.test/a?b=1#top')).toEqual({ main: 'https://x.test/a?b=1', hash: '#top' });
    expect(splitUrl('https://x.test/a')).toEqual({ main: 'https://x.test/a', hash: '' });
  });
});

describe('parseUrlParams', () => {
  test('parses keys, values and flags', () => {
    expect(parseUrlParams('https://x.test/a?b=1&c=hello%20world&flag')).toEqual([
      { key: 'b', value: '1', enabled: true },
      { key: 'c', value: 'hello world', enabled: true },
      { key: 'flag', value: '', enabled: true },
    ]);
  });

  test('returns an empty list without a query', () => {
    expect(parseUrlParams('https://x.test/a')).toEqual([]);
    expect(parseUrlParams('')).toEqual([]);
  });

  test('keeps placeholders and ignores the hash', () => {
    expect(parseUrlParams('{{baseUrl}}/a?token={{token}}&id={id}#part')).toEqual([
      { key: 'token', value: '{{token}}', enabled: true },
      { key: 'id', value: '{id}', enabled: true },
    ]);
  });

  test('tolerates malformed percent escapes', () => {
    expect(parseUrlParams('https://x.test/?q=100%')).toEqual([{ key: 'q', value: '100%', enabled: true }]);
  });
});

describe('applyUrlParams', () => {
  test('rebuilds the query string and keeps the hash', () => {
    const url = applyUrlParams('https://x.test/a?old=1#top', [
      { key: 'b', value: '1', enabled: true },
      { key: 'c', value: 'hello world', enabled: true },
    ]);
    expect(url).toBe('https://x.test/a?b=1&c=hello%20world#top');
  });

  test('skips disabled and empty keys', () => {
    const url = applyUrlParams('https://x.test/a', [
      { key: 'a', value: '1', enabled: false },
      { key: '', value: '2', enabled: true },
      { key: 'b', value: '', enabled: true },
    ]);
    expect(url).toBe('https://x.test/a?b');
  });

  test('removes the query when no params remain', () => {
    expect(applyUrlParams('https://x.test/a?x=1#hash', [])).toBe('https://x.test/a#hash');
  });

  test('preserves placeholders in keys and values', () => {
    const url = applyUrlParams('{{baseUrl}}/a?x=1', [
      { key: 'token', value: '{{token}}', enabled: true },
      { key: 'id', value: '{id}', enabled: true },
    ]);
    expect(url).toBe('{{baseUrl}}/a?token={{token}}&id={id}');
  });

  test('escapes reserved characters without double-encoding existing escapes', () => {
    const parsed = parseUrlParams('https://x.test/?a=hello%20world&b=1%2B2&c=x%26y');
    expect(parsed).toEqual([
      { key: 'a', value: 'hello world', enabled: true },
      { key: 'b', value: '1+2', enabled: true },
      { key: 'c', value: 'x&y', enabled: true },
    ]);
    expect(applyUrlParams('https://x.test/', parsed)).toBe('https://x.test/?a=hello%20world&b=1%2B2&c=x%26y');
  });
});

describe('paramsEqual', () => {
  test('compares key, value and enabled state', () => {
    const a = [{ key: 'a', value: '1', enabled: true }];
    expect(paramsEqual(a, [{ key: 'a', value: '1', enabled: true }])).toBe(true);
    expect(paramsEqual(a, [{ key: 'a', value: '2', enabled: true }])).toBe(false);
    expect(paramsEqual(a, [{ key: 'a', value: '1', enabled: false }])).toBe(false);
    expect(paramsEqual([], [])).toBe(true);
  });
});
