const { isSensitiveKey, containsSensitiveContent, transformSensitiveFields, ENC_PREFIX } = require('../src/shared/secrets');

describe('isSensitiveKey', () => {
  test('detects common secret names', () => {
    [
      'Authorization',
      'authorization',
      'Cookie',
      'Set-Cookie',
      'token',
      'accessToken',
      'password',
      'api_key',
      'apiKey',
      'client_secret',
      'privateKey',
    ].forEach((key) => expect(isSensitiveKey(key)).toBe(true));
  });

  test('ignores normal fields', () => {
    ['url', 'name', 'status', 'content-type', 'headers', 'body'].forEach((key) => expect(isSensitiveKey(key)).toBe(false));
  });
});

describe('containsSensitiveContent', () => {
  test('detects secrets in URLs, bodies and proxy credentials', () => {
    expect(containsSensitiveContent('https://x.test/a?token=1')).toBe(true);
    expect(containsSensitiveContent('{"password":"x"}')).toBe(true);
    expect(containsSensitiveContent('http://user:pass@proxy:8080')).toBe(true);
    expect(containsSensitiveContent('https://x.test/a?id=1')).toBe(false);
    expect(containsSensitiveContent('{"name":"x"}')).toBe(false);
  });
});

describe('transformSensitiveFields', () => {
  const fakeEncrypt = (value) => `${ENC_PREFIX}${Buffer.from(value).toString('base64')}`;
  const fakeDecrypt = (value) =>
    value.startsWith(ENC_PREFIX) ? Buffer.from(value.slice(ENC_PREFIX.length), 'base64').toString() : value;

  const sample = {
    environments: [
      {
        name: 'prod',
        variables: [
          { key: 'token', value: 'secret-token', enabled: true },
          { key: 'baseUrl', value: 'https://api.test', enabled: true },
        ],
      },
    ],
    collections: [
      {
        name: 'Demo',
        steps: [
          {
            name: 'Login',
            url: 'https://api.test/login?token=url-token',
            body: '{"password":"body-secret"}',
            proxyUrl: 'http://user:pass@proxy:8080',
            authType: 'bearer',
            authData: { token: 'bearer-token' },
            customHeaders: [
              { key: 'Authorization', value: 'Bearer abc', enabled: true },
              { key: 'X-Trace', value: 'visible', enabled: true },
            ],
          },
        ],
      },
    ],
    history: [
      {
        requestHeaders: { Authorization: 'Bearer hist', 'Content-Type': 'application/json' },
        responseData: '{"token":"response-secret"}',
      },
    ],
  };

  test('encrypts sensitive values and leaves normal values alone', () => {
    const encrypted = transformSensitiveFields(sample, fakeEncrypt);
    expect(encrypted.environments[0].variables[0].value).toBe(fakeEncrypt('secret-token'));
    expect(encrypted.environments[0].variables[1].value).toBe('https://api.test');
    expect(encrypted.collections[0].steps[0].authData.token).toBe(fakeEncrypt('bearer-token'));
    expect(encrypted.collections[0].steps[0].customHeaders[0].value).toBe(fakeEncrypt('Bearer abc'));
    expect(encrypted.collections[0].steps[0].customHeaders[1].value).toBe('visible');
    expect(encrypted.collections[0].steps[0].url).toBe(fakeEncrypt('https://api.test/login?token=url-token'));
    expect(encrypted.collections[0].steps[0].body).toBe(fakeEncrypt('{"password":"body-secret"}'));
    expect(encrypted.collections[0].steps[0].proxyUrl).toBe(fakeEncrypt('http://user:pass@proxy:8080'));
    expect(encrypted.history[0].requestHeaders.Authorization).toBe(fakeEncrypt('Bearer hist'));
    expect(encrypted.history[0].requestHeaders['Content-Type']).toBe('application/json');
    expect(encrypted.history[0].responseData).toBe(fakeEncrypt('{"token":"response-secret"}'));
  });

  test('decrypts back to the original data', () => {
    const encrypted = transformSensitiveFields(sample, fakeEncrypt);
    const decrypted = transformSensitiveFields(encrypted, fakeDecrypt);
    expect(decrypted).toEqual(sample);
  });

  test('does not mutate the input', () => {
    const copy = JSON.parse(JSON.stringify(sample));
    transformSensitiveFields(sample, fakeEncrypt);
    expect(sample).toEqual(copy);
  });


});
