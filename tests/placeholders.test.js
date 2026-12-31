const { replacePlaceholders } = require('../src/shared/placeholders');

describe('replacePlaceholders', () => {
  test('returns falsy templates unchanged', () => {
    expect(replacePlaceholders('', {})).toBe('');
    expect(replacePlaceholders(null, {})).toBe(null);
  });

  test('substitutes top-level fields', () => {
    expect(replacePlaceholders('/users/{id}', { id: 7 })).toBe('/users/7');
  });

  test('substitutes nested fields via dot notation', () => {
    expect(replacePlaceholders('{user.email}', { user: { email: 'a@b.c' } })).toBe('a@b.c');
  });

  test('falls back to environment variables', () => {
    expect(replacePlaceholders('{baseUrl}/x', { id: 1 }, { baseUrl: 'https://api' })).toBe('https://api/x');
  });

  test('supports double-brace environment placeholders', () => {
    expect(replacePlaceholders('http://{{platform}}.wmsx.fmlogistic.ru', {}, { platform: 'ekb' })).toBe(
      'http://ekb.wmsx.fmlogistic.ru',
    );
  });

  test('leaves unknown placeholders untouched', () => {
    expect(replacePlaceholders('{missing}', { id: 1 })).toBe('{missing}');
    expect(replacePlaceholders('{{missing}}', { id: 1 })).toBe('{{missing}}');
  });

  test('treats primitive item as {id}', () => {
    expect(replacePlaceholders('/users/{id}', 42)).toBe('/users/42');
  });

  test('null values become empty string', () => {
    expect(replacePlaceholders('{a}', { a: null })).toBe('');
  });

  test('object values stay as-is unless toJson is set', () => {
    const item = { obj: { x: 1 } };
    expect(replacePlaceholders('{obj}', item)).toBe('{obj}');
    expect(replacePlaceholders('{obj}', item, {}, { toJson: true })).toBe('{"x":1}');
  });

  test('does not treat JSON objects as placeholders', () => {
    const body = '{"attributes":{"carrierCode":"CDEK","consigneeCode":"CDEK","consigneeName":"CDEK"}}';
    expect(replacePlaceholders(body, { id: 1 })).toBe(body);
  });
});

describe('whole Runner item placeholders', () => {
  const item = { id: 7, name: 'Alex', tags: ['a', 'b'], nested: { code: 'X' } };

  test('serializes the whole item as JSON', () => {
    expect(replacePlaceholders('{{$item}}', item, {}, { toJson: true })).toBe(JSON.stringify(item));
    expect(replacePlaceholders('{ $item }', item, {}, { toJson: true })).toBe(JSON.stringify(item));
    expect(replacePlaceholders('{{$data}}', item, {}, { toJson: true })).toBe(JSON.stringify(item));
  });

  test('supports nested paths', () => {
    expect(replacePlaceholders('{{$item.name}}', item, {}, { toJson: true })).toBe('"Alex"');
    expect(replacePlaceholders('{{$item.tags}}', item, {}, { toJson: true })).toBe('["a","b"]');
    expect(replacePlaceholders('{{$item.nested.code}}', item, {}, { toJson: true })).toBe('"X"');
    expect(replacePlaceholders('{{$item.missing}}', item, {}, { toJson: true })).toBe('{{$item.missing}}');
  });

  test('works inside a JSON body template', () => {
    const template = '{"payload": {{$item}}, "source": "runner"}';
    const resolved = replacePlaceholders(template, item, {}, { toJson: true });
    expect(JSON.parse(resolved)).toEqual({ payload: item, source: 'runner' });
  });

  test('does not inject objects into non-JSON contexts', () => {
    expect(replacePlaceholders('http://x/{{$item}}', item, {})).toBe('http://x/{{$item}}');
    expect(replacePlaceholders('{{$item.name}}', item, {})).toBe('Alex');
  });
});
