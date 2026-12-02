import { buildCollectionFromOpenApi } from '../src/renderer/openapiImport.js';

const openapi = {
  openapi: '3.0.0',
  info: { title: 'Demo API', description: 'Demo' },
  servers: [{ url: 'https://api.test/v1/' }],
  security: [{ bearerAuth: [] }],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer' } },
    schemas: {
      User: {
        type: 'object',
        properties: {
          name: { type: 'string', example: 'Alex' },
          email: { type: 'string', format: 'email' },
        },
      },
    },
  },
  paths: {
    '/users/{id}': {
      parameters: [
        { name: 'id', in: 'path', required: true, schema: { type: 'string' }, example: '42' },
      ],
      get: {
        summary: 'Get user',
        parameters: [
          { name: 'limit', in: 'query', schema: { type: 'integer' }, example: 10 },
          { name: 'X-Trace', in: 'header', schema: { type: 'string' }, default: 'trace-id' },
          { name: 'session', in: 'cookie', schema: { type: 'string' } },
        ],
      },
    },
    '/users': {
      post: {
        summary: 'Create user',
        requestBody: {
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/User' } },
          },
        },
      },
    },
  },
};

describe('buildCollectionFromOpenApi (OpenAPI 3)', () => {
  test('builds a collection with path/query/header params and auth', () => {
    const collection = buildCollectionFromOpenApi(openapi);
    expect(collection.name).toBe('Demo API');
    expect(collection.steps).toHaveLength(2);
    const getStep = collection.steps.find((step) => step.method === 'GET');
    expect(getStep.name).toBe('Get user');
    expect(getStep.url).toBe('https://api.test/v1/users/:id?limit=10');
    expect(getStep.pathParams).toEqual({ id: '42' });
    expect(getStep.params).toEqual([{ key: 'limit', value: '10', enabled: true }]);
    expect(getStep.customHeaders).toEqual([{ key: 'X-Trace', value: 'trace-id', enabled: true }]);
    expect(getStep.authType).toBe('bearer');
    expect(getStep.bodyType).toBe('none');
  });

  test('builds a JSON body from a referenced schema', () => {
    const collection = buildCollectionFromOpenApi(openapi);
    const postStep = collection.steps.find((step) => step.method === 'POST');
    expect(postStep.bodyType).toBe('raw');
    expect(postStep.rawType).toBe('json');
    expect(JSON.parse(postStep.body)).toEqual({ name: 'Alex', email: 'user@example.com' });
  });

  test('rejects non-OpenAPI documents', () => {
    expect(() => buildCollectionFromOpenApi({ foo: 'bar' })).toThrow('OpenAPI');
    expect(() => buildCollectionFromOpenApi(null)).toThrow('OpenAPI');
  });
});

describe('buildCollectionFromOpenApi (Swagger 2)', () => {
  const swagger = {
    swagger: '2.0',
    info: { title: 'Pets' },
    host: 'api.test',
    basePath: '/v2',
    schemes: ['https'],
    paths: {
      '/pets': {
        get: {
          parameters: [{ name: 'limit', in: 'query', type: 'integer', default: 5 }],
        },
        post: {
          parameters: [
            {
              name: 'body',
              in: 'body',
              schema: {
                type: 'object',
                properties: { name: { type: 'string', example: 'Rex' }, age: { type: 'integer' } },
              },
            },
          ],
        },
      },
    },
  };

  test('builds URL and query parameters', () => {
    const collection = buildCollectionFromOpenApi(swagger);
    const getStep = collection.steps.find((step) => step.method === 'GET');
    expect(getStep.url).toBe('https://api.test/v2/pets?limit=5');
    expect(getStep.params).toEqual([{ key: 'limit', value: '5', enabled: true }]);
  });

  test('builds a body from a Swagger body parameter', () => {
    const collection = buildCollectionFromOpenApi(swagger);
    const postStep = collection.steps.find((step) => step.method === 'POST');
    expect(postStep.bodyType).toBe('raw');
    expect(JSON.parse(postStep.body)).toEqual({ name: 'Rex', age: 0 });
  });
});

describe('OpenAPI edge cases', () => {
  test('handles allOf and arrays in schemas', () => {
    const doc = {
      openapi: '3.0.0',
      info: { title: 'Edge' },
      servers: [{ url: 'https://x.test' }],
      paths: {
        '/items': {
          post: {
            requestBody: {
              content: {
                'application/json': {
                  schema: {
                    allOf: [
                      { type: 'object', properties: { a: { type: 'string', example: 'x' } } },
                      { type: 'object', properties: { list: { type: 'array', items: { type: 'integer' } } } },
                    ],
                  },
                },
              },
            },
          },
        },
      },
    };
    const collection = buildCollectionFromOpenApi(doc);
    expect(JSON.parse(collection.steps[0].body)).toEqual({ a: 'x', list: [0] });
  });

  test('returns a collection with zero steps for empty paths', () => {
    const collection = buildCollectionFromOpenApi({ openapi: '3.0.0', info: { title: 'Empty' }, paths: {} });
    expect(collection.steps).toEqual([]);
  });
});
