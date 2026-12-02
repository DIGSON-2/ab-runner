// Minimal in-memory cookie jar (session only). Supports Domain, Path, Secure,
// Expires and Max-Age attributes — enough for login flows without a dependency.

function normalizeDomain(domain, requestUrl) {
  if (domain) {
    const value = String(domain).trim().toLowerCase();
    return value.startsWith('.') ? value : `.${value}`;
  }
  return new URL(requestUrl).hostname.toLowerCase();
}

function defaultPath(requestUrl) {
  const pathname = new URL(requestUrl).pathname || '/';
  if (!pathname.startsWith('/')) return '/';
  const lastSlash = pathname.lastIndexOf('/');
  if (lastSlash <= 0) return '/';
  return pathname.slice(0, lastSlash) || '/';
}

function parseSetCookie(header, requestUrl) {
  if (!header || typeof header !== 'string') return null;
  const parts = header.split(';').map((part) => part.trim());
  const first = parts.shift();
  if (!first) return null;
  const equals = first.indexOf('=');
  if (equals <= 0) return null;
  const name = first.slice(0, equals).trim();
  const value = first.slice(equals + 1).trim();
  const cookie = {
    name,
    value,
    domain: normalizeDomain(null, requestUrl),
    path: defaultPath(requestUrl),
    secure: false,
    expires: null,
  };

  parts.forEach((attribute) => {
    const index = attribute.indexOf('=');
    const key = (index === -1 ? attribute : attribute.slice(0, index)).trim().toLowerCase();
    const rawValue = index === -1 ? '' : attribute.slice(index + 1).trim();
    if (key === 'domain' && rawValue) cookie.domain = normalizeDomain(rawValue, requestUrl);
    else if (key === 'path' && rawValue) cookie.path = rawValue.startsWith('/') ? rawValue : `/${rawValue}`;
    else if (key === 'secure') cookie.secure = true;
    else if (key === 'max-age') {
      const seconds = Number(rawValue);
      if (Number.isFinite(seconds)) cookie.expires = seconds <= 0 ? 0 : Date.now() + seconds * 1000;
    } else if (key === 'expires') {
      const timestamp = Date.parse(rawValue);
      if (Number.isFinite(timestamp)) cookie.expires = timestamp;
    }
  });

  return cookie;
}

function domainMatches(host, domain) {
  const normalizedHost = String(host || '').toLowerCase();
  const normalizedDomain = String(domain || '').toLowerCase();
  if (normalizedDomain.startsWith('.')) {
    const bare = normalizedDomain.slice(1);
    return normalizedHost === bare || normalizedHost.endsWith(normalizedDomain);
  }
  return normalizedHost === normalizedDomain;
}

function pathMatches(requestPath, cookiePath) {
  const request = requestPath || '/';
  const cookie = cookiePath || '/';
  if (request === cookie) return true;
  if (!request.startsWith(cookie)) return false;
  return cookie.endsWith('/') || request[cookie.length] === '/';
}

function storeSetCookies(jar, headers, requestUrl) {
  if (!jar || !headers) return;
  const raw = headers['set-cookie'] || headers['Set-Cookie'];
  if (!raw) return;
  const list = Array.isArray(raw) ? raw : [raw];
  list.forEach((header) => {
    const cookie = parseSetCookie(header, requestUrl);
    if (!cookie) return;
    const existingIndex = jar.findIndex(
      (item) => item.name === cookie.name && item.domain === cookie.domain && item.path === cookie.path,
    );
    if (cookie.expires !== null && cookie.expires <= Date.now()) {
      if (existingIndex !== -1) jar.splice(existingIndex, 1);
      return;
    }
    if (existingIndex === -1) jar.push(cookie);
    else jar[existingIndex] = cookie;
  });
}

function headerNames(header) {
  return String(header || '')
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const index = part.indexOf('=');
      return index === -1 ? part : part.slice(0, index).trim();
    })
    .filter(Boolean);
}

function cookieHeaderForUrl(jar, requestUrl, existingHeader = '') {
  if (!jar || jar.length === 0) return existingHeader || '';
  let url;
  try {
    url = new URL(requestUrl);
  } catch {
    return existingHeader || '';
  }
  const now = Date.now();
  const existingNames = new Set(headerNames(existingHeader).map((name) => name.toLowerCase()));
  const matches = jar
    .filter((cookie) => {
      if (cookie.expires !== null && cookie.expires <= now) return false;
      if (cookie.secure && url.protocol !== 'https:') return false;
      if (!domainMatches(url.hostname, cookie.domain)) return false;
      return pathMatches(url.pathname || '/', cookie.path);
    })
    .filter((cookie) => !existingNames.has(cookie.name.toLowerCase()))
    .sort((a, b) => b.path.length - a.path.length)
    .map((cookie) => `${cookie.name}=${cookie.value}`);

  const parts = [];
  if (existingHeader) parts.push(String(existingHeader).replace(/;\s*$/, ''));
  if (matches.length) parts.push(matches.join('; '));
  return parts.join('; ');
}

function clearCookieJar(jar) {
  if (!jar) return 0;
  const count = jar.length;
  jar.length = 0;
  return count;
}

function countCookies(jar) {
  return Array.isArray(jar) ? jar.length : 0;
}

module.exports = { storeSetCookies, cookieHeaderForUrl, clearCookieJar, countCookies };
