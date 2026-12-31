import { DEFAULT_SCRIPT_PRESETS, REFRESH_AUTH_POST } from '../src/renderer/scriptPresets.js';
const { executeScript } = require('../src/shared/scriptRunner');

describe('default auth script preset', () => {
  const standard = DEFAULT_SCRIPT_PRESETS.find((preset) => preset.id === 'refresh-token-on-401');

  test('refreshes token from nested accessToken and retries on 401', async () => {
    const request = { method: 'GET', url: 'https://api.test/protected', headers: { Authorization: 'Bearer old' } };
    const env = { token: 'old', loginUrl: 'https://api.test/login', username: 'u', password: 'p' };
    const result = await executeScript(standard.postresponse, {
      env,
      request,
      response: { status: 401, data: { errors: { token: { status: 401, code: '401' } } } },
      callbacks: {
        sendRequest: async () => ({ status: 200, data: { data: { accessToken: 'fresh' } } }),
        retryRequest: async () => ({ status: 200, data: { ok: true } }),
      },
    });
    expect(result.success).toBe(true);
    expect(result.result.status).toBe(200);
    expect(env.token).toBe('fresh');
    expect(request.headers.Authorization).toBe('Bearer fresh');
  });

  test('ignores successful responses and does not login', async () => {
    let called = false;
    const result = await executeScript(standard.postresponse, {
      env: { token: 'old' },
      request: { headers: {} },
      response: { status: 200, data: { message: 'ok' } },
      callbacks: {
        sendRequest: async () => {
          called = true;
          return { status: 200, data: {} };
        },
        retryRequest: async () => ({ status: 200 }),
      },
    });
    expect(result.success).toBe(true);
    expect(called).toBe(false);
  });

  test('surfaces login HTTP failures instead of silent broken retry', async () => {
    const result = await executeScript(standard.postresponse, {
      env: { token: 'old', loginUrl: 'https://api.test/login' },
      request: { headers: {} },
      response: { status: 401, data: { message: 'Expired JWT Token' } },
      callbacks: {
        sendRequest: async () => ({ status: 500, statusText: 'Server Error', data: {} }),
        retryRequest: async () => ({ status: 200 }),
      },
    });
    expect(result.success).toBe(false);
    expect(result.error).toContain('Login failed: HTTP 500');
  });

  test('does not treat a plain token word in a successful response as 401', async () => {
    const result = await executeScript(REFRESH_AUTH_POST, {
      env: {},
      request: { headers: {} },
      response: { status: 200, data: { token: 'abc' } },
      callbacks: { sendRequest: async () => ({ status: 200 }), retryRequest: async () => ({ status: 200 }) },
    });
    expect(result.success).toBe(true);
  });
});

  test('SDEK preset uses grant_type/client_id/client_secret login body', async () => {
    const sdek = DEFAULT_SCRIPT_PRESETS.find((preset) => preset.id === 'refresh-token-sdek');
    let loginBody = null;
    const result = await executeScript(sdek.postresponse, {
      env: { loginUrl: 'https://sdek.test/login', grantType: 'client_credentials', clientId: 'cid', clientSecret: 'sec' },
      request: { headers: {} },
      response: { status: 401, data: { message: 'Expired' } },
      callbacks: {
        sendRequest: async (options) => {
          loginBody = options.body;
          return { status: 200, data: { access_token: 'sdek-token' } };
        },
        retryRequest: async () => ({ status: 200 }),
      },
    });
    expect(result.success).toBe(true);
    expect(loginBody).toEqual({ grant_type: 'client_credentials', client_id: 'cid', client_secret: 'sec' });
  });
