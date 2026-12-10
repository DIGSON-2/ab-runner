import { trigramSimilarity, getSearchText, collectionRelevance } from '../src/renderer/search.js';
import { formatJSON, parseJsonValue, repairJsonText, maskJsonPlaceholders, hasJsonPlaceholders } from '../src/renderer/jsonFormat.js';
import { parseCurl } from '../src/renderer/curlParser.js';
import { countPostmanRequests } from '../src/renderer/postman.js';

describe('search module', () => {
  test('trigramSimilarity is 1 for identical strings', () => {
    expect(trigramSimilarity('users', 'users')).toBe(1);
  });

  test('collectionRelevance ranks exact name match highest', () => {
    const exact = collectionRelevance({ name: 'login' }, 'login');
    const partial = collectionRelevance({ name: 'login flow' }, 'login');
    const none = collectionRelevance({ name: 'unrelated' }, 'login');
    expect(exact).toBeGreaterThan(partial);
    expect(partial).toBeGreaterThan(none);
  });

  test('collectionRelevance boosts frequently used collections among similar matches', () => {
    const now = Date.UTC(2026, 0, 1);
    const rare = { name: 'API Beta', usageCount: 0, lastUsedAt: 0 };
    const frequent = { name: 'API Alpha', usageCount: 20, lastUsedAt: now - 86400000 };
    expect(collectionRelevance(frequent, 'API', now)).toBeGreaterThan(collectionRelevance(rare, 'API', now));
    expect(collectionRelevance(frequent, 'API', now)).toBeGreaterThan(0);
  });
  test('getSearchText includes step metadata', () => {
    const text = getSearchText({ name: 'C', steps: [{ name: 'get', method: 'GET', url: '/u' }] });
    expect(text).toContain('get');
    expect(text).toContain('/u');
  });
});

describe('jsonFormat module', () => {
  test('formatJSON pretty-prints compact JSON', () => {
    const out = formatJSON('{"a":1,"b":[2,3]}');
    expect(out).toContain('\n');
    expect(out).toContain('"a": 1');
  });

  test('formatJSON preserves line comments', () => {
    expect(formatJSON('{"a":1} // note')).toContain('// note');
  });

  test('formatJSON handles single-slash comments and closes brackets', () => {
    const out = formatJSON('{"a":[1,2]\n/type: support');
    expect(out).toContain('/type: support');
    expect(out).toContain(']');
    expect(out).toContain('}');
  });

  test('repairJsonText returns valid json without comments', () => {
    expect(JSON.parse(repairJsonText('{"a":[1,2]\n/type: support'))).toEqual({ a: [1, 2] });
  });

  test('masks single and double brace placeholders before JSON validation', () => {
    const body = '{\n  "container": "{sscc}",\n  "merchant_short_name": "MKI",\n  "codes": {sgtin}\n}';
    expect(hasJsonPlaceholders(body)).toBe(true);
    const masked = maskJsonPlaceholders(body);
    expect(masked).toContain('"codes": null');
    expect(JSON.parse(repairJsonText(masked))).toEqual({
      container: 'null',
      merchant_short_name: 'MKI',
      codes: null,
    });
    expect(maskJsonPlaceholders('{"token":"{{token}}"}')).toBe('{"token":"null"}');
  });

  test('does not mistake ordinary JSON braces for placeholders', () => {
    expect(hasJsonPlaceholders('{"a":1,"b":{"c":2}}')).toBe(false);
    expect(maskJsonPlaceholders('{"a":1}')).toBe('{"a":1}');
  });
  test('parseJsonValue coerces scalars', () => {
    expect(parseJsonValue('42')).toBe(42);
    expect(parseJsonValue('3.5')).toBe(3.5);
    expect(parseJsonValue('true')).toBe(true);
    expect(parseJsonValue('null')).toBeNull();
    expect(parseJsonValue('hello')).toBe('hello');
    expect(parseJsonValue('{"x":1}')).toEqual({ x: 1 });
  });

  test('parseJsonValue keeps long numeric ids as strings (no precision loss)', () => {
    // Reproduced with a real id: parseInt turned it into 677045499780735000.
    expect(parseJsonValue('00677045499780734996')).toBe('00677045499780734996');
    expect(JSON.stringify({ id: parseJsonValue('00677045499780734996') })).toBe(
      '{"id":"00677045499780734996"}',
    );
  });

  test('parseJsonValue keeps integers beyond MAX_SAFE_INTEGER as strings', () => {
    expect(parseJsonValue('9007199254740993')).toBe('9007199254740993');
    expect(parseJsonValue('9007199254740991')).toBe(9007199254740991);
    expect(parseJsonValue('-9007199254740993')).toBe('-9007199254740993');
  });

  test('parseJsonValue keeps leading-zero numbers as strings', () => {
    expect(parseJsonValue('007')).toBe('007');
    expect(parseJsonValue('0')).toBe(0);
    expect(parseJsonValue('-0')).toBe('-0');
  });

  test('parseJsonValue still normalizes ordinary decimals', () => {
    expect(parseJsonValue('3.50')).toBe(3.5);
    expect(parseJsonValue('0.10')).toBe(0.1);
    expect(parseJsonValue('-2.25')).toBe(-2.25);
    expect(parseJsonValue('1.000')).toBe(1);
    expect(parseJsonValue('.5')).toBe(0.5);
    expect(parseJsonValue('-.5')).toBe(-0.5);
  });
});

describe('curlParser module', () => {
  test('parses method, url, headers and body', () => {
    const res = parseCurl(
      `curl -X POST 'https://api.example.com/users' -H 'Content-Type: application/json' -d '{"name":"a"}'`,
    );
    expect(res.method).toBe('POST');
    expect(res.url).toBe('https://api.example.com/users');
    expect(res.headers['Content-Type']).toBe('application/json');
    expect(res.body).toBe('{"name":"a"}');
  });

  test('infers POST when body present without explicit method', () => {
    const res = parseCurl(`curl https://x.test -d 'a=1'`);
    expect(res.method).toBe('POST');
  });

  test('returns null for non-curl input', () => {
    expect(parseCurl('wget https://x.test')).toBeNull();
  });
});

describe('postman module', () => {
  test('countPostmanRequests counts nested requests', () => {
    const items = [{ request: {} }, { item: [{ request: {} }, { item: [{ request: {} }] }] }];
    expect(countPostmanRequests(items)).toBe(3);
  });
});
