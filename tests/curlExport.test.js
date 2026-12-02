const { buildCurlCommand, shellQuote } = require('../src/shared/curlExport');

const baseStep = (overrides = {}) => ({
  method: 'GET',
  url: 'https://api.example.com/items',
  bodyType: 'none',
  customHeaders: [],
  authType: 'noauth',
  ...overrides,
});

describe('shellQuote', () => {
  test('wraps values in single quotes', () => {
    expect(shellQuote('abc')).toBe("'abc'");
    expect(shellQuote('')).toBe("''");
  });

  test('escapes apostrophes for POSIX shell', () => {
    expect(shellQuote("it's")).toBe("'it'\\''s'");
  });

  test('keeps newlines and quotes inside the quoted string', () => {
    expect(shellQuote('{"a":1}')).toBe("'{\"a\":1}'");
    expect(shellQuote('line1\nline2')).toBe("'line1\nline2'");
  });
});

describe('buildCurlCommand', () => {
  test('builds a simple GET', () => {
    const cmd = buildCurlCommand(baseStep());
    expect(cmd).toContain("curl -X GET 'https://api.example.com/items'");
    expect(cmd).not.toContain('--data');
  });

  test('substitutes environment variables in URL and body', () => {
    const cmd = buildCurlCommand(
      baseStep({
        method: 'POST',
        url: '{{baseUrl}}/items',
        bodyType: 'raw',
        rawType: 'json',
        body: '{"name":"{{name}}","id":"{id}"}',
      }),
      { baseUrl: 'https://x.test', name: 'n1' },
    );
    expect(cmd).toContain("'https://x.test/items'");
    expect(cmd).toContain('{"name":"n1","id":"{id}"}');
  });

  test('includes auth and custom headers, sorted', () => {
    const cmd = buildCurlCommand(
      baseStep({
        authType: 'bearer',
        authData: { token: 'abc' },
        customHeaders: [
          { key: 'X-Second', value: '2', enabled: true },
          { key: 'X-First', value: '1', enabled: true },
          { key: 'X-Disabled', value: 'no', enabled: false },
        ],
      }),
    );
    expect(cmd).toContain("-H 'Authorization: Bearer abc'");
    expect(cmd).toContain("-H 'X-First: 1'");
    expect(cmd).toContain("-H 'X-Second: 2'");
    expect(cmd).not.toContain('X-Disabled');
    // First header appears before the second one.
    expect(cmd.indexOf('X-First')).toBeLessThan(cmd.indexOf('X-Second'));
  });

  test('adds content-type for JSON raw body', () => {
    const cmd = buildCurlCommand(baseStep({ method: 'POST', bodyType: 'raw', rawType: 'json', body: '{"a":1}' }));
    expect(cmd).toContain("-H 'Content-Type: application/json'");
    expect(cmd).toContain("--data-raw '{\"a\":1}'");
  });

  test('builds urlencoded body from enabled fields only', () => {
    const cmd = buildCurlCommand(
      baseStep({
        method: 'POST',
        bodyType: 'urlencoded',
        urlencoded: [
          { key: 'a', value: '1', enabled: true },
          { key: 'b', value: '2', enabled: false },
        ],
      }),
    );
    expect(cmd).toContain("--data-urlencode 'a=1'");
    expect(cmd).not.toContain("--data-urlencode 'b=2'");
  });

  test('builds form-data and file fields', () => {
    const cmd = buildCurlCommand(
      baseStep({
        method: 'POST',
        bodyType: 'form-data',
        formData: [
          { key: 'name', value: 'x', enabled: true },
          { key: 'file', value: '', type: 'file', filePath: 'C:/tmp/a.txt', enabled: true },
        ],
      }),
    );
    expect(cmd).toContain("-F 'name=x'");
    expect(cmd).toContain("-F 'file=@C:/tmp/a.txt'");
  });

  test('builds binary body', () => {
    const cmd = buildCurlCommand(baseStep({ method: 'POST', bodyType: 'binary', binaryPath: 'C:/tmp/a.bin' }));
    expect(cmd).toContain("--data-binary '@C:/tmp/a.bin'");
  });

  test('builds GraphQL JSON payload', () => {
    const cmd = buildCurlCommand(
      baseStep({
        method: 'POST',
        bodyType: 'graphql',
        graphql: { query: 'query { me { id } }', variables: '{"id":1}' },
      }),
    );
    expect(cmd).toContain("-H 'Content-Type: application/json'");
    expect(cmd).toContain('query { me { id } }');
    expect(cmd).toContain('"variables":{"id":1}');
  });

  test('adds insecure, retry and max-time flags', () => {
    const cmd = buildCurlCommand(baseStep({ insecure: true, retries: 3, timeout: 15000 }));
    expect(cmd).toContain('--insecure');
    expect(cmd).toContain('--retry 3');
    expect(cmd).toContain('--max-time 15');
  });

  test('omits optional flags when they are not configured', () => {
    const cmd = buildCurlCommand(baseStep({ retries: 0, timeout: 0, insecure: false }));
    expect(cmd).not.toContain('--insecure');
    expect(cmd).not.toContain('--retry');
    expect(cmd).not.toContain('--max-time');
  });

  test('does not throw on a broken step', () => {
    expect(() => buildCurlCommand(null)).not.toThrow();
    expect(buildCurlCommand(undefined)).toContain('curl -X GET');
  });

  test('follows redirects by default and can be disabled', () => {
    expect(buildCurlCommand(baseStep())).toContain('-L');
    expect(buildCurlCommand(baseStep({ followRedirects: false }))).not.toContain('-L');
  });

  test('substitutes path variables', () => {
    const cmd = buildCurlCommand(baseStep({ url: 'https://x.test/users/:id?x=1', pathParams: { id: 'a b' } }));
    expect(cmd).toContain("'https://x.test/users/a%20b?x=1'");
  });

  test('adds proxy and mTLS flags', () => {
    const cmd = buildCurlCommand(
      baseStep({
        proxyUrl: 'http://proxy:8080',
        clientCertPath: 'C:/certs/client.pem',
        clientKeyPath: 'C:/certs/client.key',
        caPath: 'C:/certs/ca.pem',
      }),
    );
    expect(cmd).toContain("--proxy 'http://proxy:8080'");
    expect(cmd).toContain("--cert 'C:/certs/client.pem'");
    expect(cmd).toContain("--key 'C:/certs/client.key'");
    expect(cmd).toContain("--cacert 'C:/certs/ca.pem'");
  });
});
