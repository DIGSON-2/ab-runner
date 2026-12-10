const { executeScript, classifyScriptResult } = require('../src/shared/scriptRunner');

describe('executeScript pm API', () => {
  test('lets pre-request scripts mutate the current request', async () => {
    const env = {};
    const request = { method: 'GET', url: 'https://example.com', headers: {}, body: null };

    const result = await executeScript(
      `
      pm.env.set('token', 'abc');
      pm.request.headers.set('Authorization', 'Bearer ' + pm.env.get('token'));
      pm.request.method = 'POST';
      pm.request.data = { ok: true };
      `,
      { env, request },
    );

    expect(result.success).toBe(true);
    expect(env.token).toBe('abc');
    expect(request.method).toBe('POST');
    expect(request.headers.Authorization).toBe('Bearer abc');
    expect(request.body).toEqual({ ok: true });
  });

  test('exposes sendRequest callback to scripts', async () => {
    const result = await executeScript(
      `
      const login = await pm.sendRequest({ method: 'POST', url: 'https://example.com/login' });
      pm.env.set('token', login.data.token);
      `,
      {
        env: {},
        request: { headers: {} },
        callbacks: {
          sendRequest: async (options) => ({
            status: 200,
            data: { token: options.url.endsWith('/login') ? 'from-login' : null },
          }),
        },
      },
    );

    expect(result.success).toBe(true);
    expect(result.env.token).toBe('from-login');
  });

  test('headers.set replaces an existing header regardless of case', async () => {
    const request = { headers: { authorization: 'Bearer old' } };
    const result = await executeScript(
      `pm.request.headers.set('Authorization', 'Bearer new-token');`,
      { env: {}, request },
    );
    expect(result.success).toBe(true);
    expect(request.headers).toEqual({ authorization: 'Bearer new-token' });
    expect(Object.keys(request.headers)).toHaveLength(1);
  });
  test('retryRequest is available in post-response scripts', async () => {
    const request = { method: 'GET', url: 'https://example.com/protected', headers: {}, body: null };
    const result = await executeScript(
      `
      pm.env.set('token', 'fresh-token');
      pm.request.headers.set('Authorization', 'Bearer ' + pm.env.get('token'));
      return await pm.retryRequest();
      `,
      {
        env: {},
        request,
        response: { status: 401, data: { errors: [{ status: '401' }] } },
        callbacks: {
          retryRequest: async () => ({
            status: 200,
            data: { ok: true },
          }),
        },
      },
    );

    expect(result.success).toBe(true);
    expect(result.result.status).toBe(200);
    expect(request.headers.Authorization).toBe('Bearer fresh-token');
  });
});

describe('classifyScriptResult', () => {
  test('pm.abort() wins over the generic error flag', async () => {
    const result = await executeScript("pm.abort('stop me')", { env: {}, request: { headers: {} } });
    // pm.abort resolves as success:false, which used to be treated as a plain
    // script error and the runner kept going.
    expect(result.success).toBe(false);
    expect(result.abortCollection).toBe(true);
    expect(classifyScriptResult(result)).toBe('abort');
  });

  test('pm.skip() is classified as skip', async () => {
    const result = await executeScript("pm.skip('nope')", { env: {}, request: { headers: {} } });
    expect(classifyScriptResult(result)).toBe('skip');
  });

  test('a failing assertion is classified as an error', async () => {
    const result = await executeScript('pm.expect(1).equal(2)', { env: {}, request: { headers: {} } });
    expect(classifyScriptResult(result)).toBe('error');
  });

  test('a successful script is classified as ok', async () => {
    const result = await executeScript('return 1 + 1;', { env: {}, request: { headers: {} } });
    expect(classifyScriptResult(result)).toBe('ok');
  });

  test('an empty result is ok', () => {
    expect(classifyScriptResult(null)).toBe('ok');
    expect(classifyScriptResult(undefined)).toBe('ok');
  });
});

describe('pm.test assertions', () => {
  test('collects passed and failed named tests', async () => {
    const result = await executeScript(
      `
      pm.test('status is 200', () => pm.expect(200).to.equal(200));
      pm.test('body has id', () => pm.expect({ id: 1 }).to.have.property('id'));
      pm.test('wrong value', () => pm.expect(1).to.equal(2));
      pm.test('negation works', () => pm.expect(1).to.not.equal(2));
      pm.test('range works', () => pm.expect(5).to.be.above(3).below(10));
      `,
      { env: {} },
    );

    expect(result.success).toBe(true);
    expect(result.tests).toEqual([
      { name: 'status is 200', passed: true, error: '' },
      { name: 'body has id', passed: true, error: '' },
      { name: 'wrong value', passed: false, error: 'Assertion failed: 1 !== 2' },
      { name: 'negation works', passed: true, error: '' },
      { name: 'range works', passed: true, error: '' },
    ]);
  });

  test('a failed test does not abort the script', async () => {
    const result = await executeScript(
      `
      pm.test('math', () => pm.expect(1).to.equal(2));
      pm.env.set('after', 'yes');
      `,
      { env: {} },
    );
    expect(result.success).toBe(true);
    expect(result.env.after).toBe('yes');
    expect(result.tests[0].passed).toBe(false);
  });

  test('returns an empty tests array for an empty script', async () => {
    const result = await executeScript('', { env: {} });
    expect(result.tests).toEqual([]);
  });
});