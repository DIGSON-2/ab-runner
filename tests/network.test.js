const { parseProxyUrl, hasTlsFiles, validateTlsPair, buildTlsOptions } = require('../src/shared/network');

describe('parseProxyUrl', () => {
  test('parses host, port, protocol and credentials', () => {
    expect(parseProxyUrl('http://proxy.local:8080')).toEqual({ protocol: 'http', host: 'proxy.local', port: 8080 });
    expect(parseProxyUrl('https://user:p%40ss@proxy.local')).toEqual({
      protocol: 'https',
      host: 'proxy.local',
      port: 443,
      auth: { username: 'user', password: 'p@ss' },
    });
  });

  test('returns null for an empty value', () => {
    expect(parseProxyUrl('')).toBeNull();
    expect(parseProxyUrl('   ')).toBeNull();
    expect(parseProxyUrl(null)).toBeNull();
  });

  test('rejects invalid and unsupported proxies', () => {
    expect(() => parseProxyUrl('not a url')).toThrow('Некорректный адрес прокси');
    expect(() => parseProxyUrl('socks5://proxy:1080')).toThrow('HTTP/HTTPS');
  });
});

describe('TLS helpers', () => {
  test('detects TLS files and validates the cert/key pair', () => {
    expect(hasTlsFiles({})).toBe(false);
    expect(hasTlsFiles({ clientCertPath: 'cert.pem' })).toBe(true);
    expect(() => validateTlsPair({ clientCertPath: 'cert.pem' })).toThrow('ключ');
    expect(() => validateTlsPair({ clientKeyPath: 'key.pem' })).toThrow('сертификат');
    expect(() => validateTlsPair({ clientCertPath: 'c', clientKeyPath: 'k' })).not.toThrow();
  });

  test('builds agent options with insecure and files', () => {
    expect(buildTlsOptions({})).toEqual({ rejectUnauthorized: true });
    expect(buildTlsOptions({ insecure: true }, { cert: 'C', key: 'K', ca: 'A' })).toEqual({
      rejectUnauthorized: false,
      cert: 'C',
      key: 'K',
      ca: 'A',
    });
  });
});
