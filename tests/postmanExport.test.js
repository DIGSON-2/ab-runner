import {
  POSTMAN_SCHEMA,
  buildPostmanCollection,
  buildPostmanItem,
  postmanFileName,
} from '../src/renderer/postmanExport.js';

const step = (overrides = {}) => ({
  name: 'Request',
  method: 'GET',
  url: 'https://api.test/users/:id?x=1',
  bodyType: 'none',
  authType: 'noauth',
  customHeaders: [],
  ...overrides,
});

describe('buildPostmanCollection', () => {
  test('builds a v2.1 collection with items', () => {
    const collection = buildPostmanCollection({
      name: 'Demo',
      steps: [step(), step({ name: 'Second', method: 'POST', url: 'https://api.test/users' })],
    });
    expect(collection.info).toEqual({ name: 'Demo', schema: POSTMAN_SCHEMA });
    expect(collection.item).toHaveLength(2);
    expect(collection.item[1].request.method).toBe('POST');
  });

  test('handles an empty or broken collection', () => {
    expect(buildPostmanCollection(null).item).toEqual([]);
    expect(buildPostmanCollection({}).info.name).toBe('AB Runner collection');
  });
});

describe('buildPostmanItem', () => {
  test('exports headers, docs and disabled steps', () => {
    const item = buildPostmanItem(
      step({
        customHeaders: [
          { key: 'X-Trace', value: '1', enabled: true },
          { key: 'X-Off', value: '2', enabled: false },
        ],
        documentation: 'Docs',
        enabled: false,
      }),
      0,
    );
    expect(item.request.header).toEqual([{ key: 'X-Trace', value: '1', type: 'text' }]);
    expect(item.request.description).toBe('Docs');
    expect(item.disabled).toBe(true);
  });

  test('maps auth types', () => {
    expect(
      buildPostmanItem(step({ authType: 'bearer', authData: { token: 'abc' } }), 0).request.auth,
    ).toEqual({ type: 'bearer', bearer: [{ key: 'token', value: 'abc', type: 'string' }] });
    expect(
      buildPostmanItem(step({ authType: 'basic', authData: { username: 'u', password: 'p' } }), 0).request.auth.type,
    ).toBe('basic');
    expect(
      buildPostmanItem(step({ authType: 'apikey', authData: { key: 'X-Key', value: 'k' } }), 0).request.auth.apikey,
    ).toEqual([
      { key: 'key', value: 'X-Key', type: 'string' },
      { key: 'value', value: 'k', type: 'string' },
      { key: 'in', value: 'header', type: 'string' },
    ]);
    expect(buildPostmanItem(step(), 0).request.auth).toBeUndefined();
  });

  test('maps body types', () => {
    expect(buildPostmanItem(step({ bodyType: 'raw', rawType: 'json', body: '{"a":1}' }), 0).request.body).toEqual({
      mode: 'raw',
      raw: '{"a":1}',
      options: { raw: { language: 'json' } },
    });
    expect(
      buildPostmanItem(
        step({
          bodyType: 'urlencoded',
          urlencoded: [
            { key: 'a', value: '1', enabled: true },
            { key: 'b', value: '2', enabled: false },
          ],
        }),
        0,
      ).request.body,
    ).toEqual({
      mode: 'urlencoded',
      urlencoded: [
        { key: 'a', value: '1', type: 'text', disabled: false },
        { key: 'b', value: '2', type: 'text', disabled: true },
      ],
    });
    expect(
      buildPostmanItem(step({ bodyType: 'form-data', formData: [{ key: 'f', type: 'file', filePath: 'C:/a' }] }), 0)
        .request.body,
    ).toEqual({ mode: 'formdata', formdata: [{ key: 'f', type: 'file', src: 'C:/a', disabled: false }] });
    expect(buildPostmanItem(step({ bodyType: 'binary', binaryPath: 'C:/a.bin' }), 0).request.body).toEqual({
      mode: 'file',
      file: { src: 'C:/a.bin' },
    });
    expect(
      buildPostmanItem(step({ bodyType: 'graphql', graphql: { query: 'query {}', variables: '{}' } }), 0).request.body,
    ).toEqual({ mode: 'graphql', graphql: { query: 'query {}', variables: '{}' } });
  });

  test('notes that scripts are not exported', () => {
    const item = buildPostmanItem(
      step({ scripts: { prerequest: { code: 'pm.log(1)' }, postresponse: { code: '' } } }),
      0,
    );
    expect(item.request.description).toContain('Scripts are not exported');
  });
});

describe('postmanFileName', () => {
  test('sanitizes the collection name', () => {
    expect(postmanFileName('My/Collection: test')).toBe('My-Collection-test.postman_collection.json');
    expect(postmanFileName('')).toBe('collection.postman_collection.json');
  });
});
