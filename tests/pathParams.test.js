const { findPathParamNames, applyPathParams } = require('../src/shared/pathParams');
const {
  findPathParamNames: rendererFind,
  applyPathParams: rendererApply,
} = require('../src/renderer/pathParams.js');

describe('findPathParamNames', () => {
  test('finds :name segments in the path only', () => {
    expect(findPathParamNames('https://x.test/users/:id/posts/:postId')).toEqual(['id', 'postId']);
    expect(findPathParamNames('https://x.test/:a?b=:notPath#:hash')).toEqual(['a']);
  });

  test('ignores ports, schemes and query-only colons', () => {
    expect(findPathParamNames('http://127.0.0.1:18768/status/:id')).toEqual(['id']);
    expect(findPathParamNames('https://x.test:8443/a')).toEqual([]);
    expect(findPathParamNames('https://x.test/a?x=1')).toEqual([]);
  });

  test('deduplicates names and supports placeholders around them', () => {
    expect(findPathParamNames('{{baseUrl}}/:id/:id/{data}/:userId')).toEqual(['id', 'userId']);
  });
});

describe('applyPathParams', () => {
  test('replaces values and keeps query/hash', () => {
    expect(applyPathParams('https://x.test/users/:id?x=1#top', { id: '42' })).toBe('https://x.test/users/42?x=1#top');
  });

  test('encodes values and keeps placeholders', () => {
    expect(applyPathParams('https://x.test/:name', { name: 'a b/c' })).toBe('https://x.test/a%20b%2Fc');
    expect(applyPathParams('https://x.test/:token', { token: '{{token}}' })).toBe('https://x.test/{{token}}');
  });

  test('leaves missing values untouched', () => {
    expect(applyPathParams('https://x.test/:id/:other', { id: '1' })).toBe('https://x.test/1/:other');
  });

  test('resolves values through a callback', () => {
    expect(applyPathParams('https://x.test/:id', { id: '{{n}}' }, (value) => value.replace('{{n}}', '7'))).toBe(
      'https://x.test/7',
    );
  });

  test('does not touch ports or query strings', () => {
    expect(applyPathParams('http://127.0.0.1:18768/a/:id?x=:id', { id: '2' })).toBe(
      'http://127.0.0.1:18768/a/2?x=:id',
    );
  });
});

describe('renderer mirror', () => {
  test('matches the shared implementation', () => {
    const samples = [
      ['https://x.test/users/:id/posts/:postId?x=1#h', { id: '1', postId: '2' }],
      ['http://127.0.0.1:18768/status/:id', { id: 'a b' }],
      ['https://x.test/:a/:b', { a: '{{token}}' }],
      ['https://x.test/a?b=:c', {}],
    ];
    samples.forEach(([url, values]) => {
      expect(rendererFind(url)).toEqual(findPathParamNames(url));
      expect(rendererApply(url, values)).toBe(applyPathParams(url, values));
    });
  });
});
