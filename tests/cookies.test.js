const { storeSetCookies, cookieHeaderForUrl, clearCookieJar, countCookies } = require('../src/shared/cookies');

describe('cookie jar', () => {
  test('stores a cookie and sends it back for the same host', () => {
    const jar = [];
    storeSetCookies(jar, { 'set-cookie': ['sid=abc; Path=/; HttpOnly'] }, 'https://api.example.com/app/page');
    expect(countCookies(jar)).toBe(1);
    expect(cookieHeaderForUrl(jar, 'https://api.example.com/app/next')).toBe('sid=abc');
  });

  test('respects domain, path and secure attributes', () => {
    const jar = [];
    storeSetCookies(
      jar,
      { 'set-cookie': ['a=1; Domain=.example.com; Path=/', 'b=2; Path=/app', 'c=3; Secure'] },
      'https://api.example.com/app/page',
    );
    expect(cookieHeaderForUrl(jar, 'https://api.example.com/other')).toContain('a=1');
    expect(cookieHeaderForUrl(jar, 'https://api.example.com/other')).not.toContain('b=2');
    expect(cookieHeaderForUrl(jar, 'https://api.example.com/app/x')).toContain('b=2');
    expect(cookieHeaderForUrl(jar, 'http://api.example.com/app/x')).not.toContain('c=3');
    expect(cookieHeaderForUrl(jar, 'https://api.example.com/app/x')).toContain('c=3');
  });

  test('does not send cookies to another domain', () => {
    const jar = [];
    storeSetCookies(jar, { 'set-cookie': ['sid=abc'] }, 'https://api.example.com/');
    expect(cookieHeaderForUrl(jar, 'https://evil.test/')).toBe('');
  });

  test('replaces an existing cookie and removes an expired one', () => {
    const jar = [];
    storeSetCookies(jar, { 'set-cookie': ['sid=one; Path=/'] }, 'https://api.example.com/');
    storeSetCookies(jar, { 'set-cookie': ['sid=two; Path=/'] }, 'https://api.example.com/');
    expect(cookieHeaderForUrl(jar, 'https://api.example.com/')).toBe('sid=two');
    storeSetCookies(jar, { 'set-cookie': ['sid=gone; Path=/; Max-Age=0'] }, 'https://api.example.com/');
    expect(cookieHeaderForUrl(jar, 'https://api.example.com/')).toBe('');
    expect(countCookies(jar)).toBe(0);
  });

  test('removes a cookie whose Expires date is in the past', () => {
    const jar = [];
    storeSetCookies(jar, { 'set-cookie': ['old=1; Expires=Thu, 01 Jan 1970 00:00:01 GMT'] }, 'https://api.example.com/');
    expect(countCookies(jar)).toBe(0);
  });

  test('merges the user Cookie header without duplicate names', () => {
    const jar = [];
    storeSetCookies(jar, { 'set-cookie': ['sid=jar; Path=/', 'x=1; Path=/'] }, 'https://api.example.com/');
    expect(cookieHeaderForUrl(jar, 'https://api.example.com/', 'sid=user; other=2')).toBe('sid=user; other=2; x=1');
  });

  test('clearCookieJar empties the jar', () => {
    const jar = [];
    storeSetCookies(jar, { 'set-cookie': ['a=1'] }, 'https://api.example.com/');
    expect(clearCookieJar(jar)).toBe(1);
    expect(jar).toEqual([]);
  });
});
