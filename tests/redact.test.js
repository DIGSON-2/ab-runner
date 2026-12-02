import { isSensitiveKey, maskHeaders, maskUrl, MASK } from '../src/renderer/redact.js';

describe('isSensitiveKey', () => {
  test('detects common secret headers and fields', () => {
    ['Authorization', 'Cookie', 'Set-Cookie', 'X-Api-Key', 'token', 'access_token', 'password', 'client_secret'].forEach(
      (key) => expect(isSensitiveKey(key)).toBe(true),
    );
  });

  test('ignores ordinary keys', () => {
    ['Content-Type', 'url', 'status', 'x-trace-id'].forEach((key) => expect(isSensitiveKey(key)).toBe(false));
  });
});

describe('maskHeaders', () => {
  test('masks sensitive values but keeps the rest', () => {
    const masked = maskHeaders({
      Authorization: 'Bearer abc',
      Cookie: 'sid=1',
      'Set-Cookie': 'sid=1',
      'Content-Type': 'application/json',
      'X-Api-Key': 'k',
    });
    expect(masked).toEqual({
      Authorization: MASK,
      Cookie: MASK,
      'Set-Cookie': MASK,
      'Content-Type': 'application/json',
      'X-Api-Key': MASK,
    });
  });

  test('does not mutate the source object', () => {
    const source = { Authorization: 'Bearer abc' };
    maskHeaders(source);
    expect(source.Authorization).toBe('Bearer abc');
  });
});

describe('maskUrl', () => {
  test('masks sensitive query values and keeps the rest of the URL', () => {
    expect(maskUrl('https://x.test/a?token=abc&id=1#top')).toBe(`https://x.test/a?token=${MASK}&id=1#top`);
    expect(maskUrl('https://x.test/a?access_token=a&password=b')).toBe(
      `https://x.test/a?access_token=${MASK}&password=${MASK}`,
    );
  });

  test('keeps URLs without a query or without secrets', () => {
    expect(maskUrl('https://x.test/a')).toBe('https://x.test/a');
    expect(maskUrl('https://x.test/a?id=1')).toBe('https://x.test/a?id=1');
  });

  test('handles encoded sensitive parameter names', () => {
    expect(maskUrl('https://x.test/a?access%5Ftoken=abc')).toBe(`https://x.test/a?access%5Ftoken=${MASK}`);
  });
});
