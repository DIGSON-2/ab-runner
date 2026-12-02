// Proxy and TLS option helpers. File reading stays in the main process; this
// module only parses user input so it can be unit tested.

function parseProxyUrl(value) {
  if (!value || !String(value).trim()) return null;
  let url;
  try {
    url = new URL(String(value).trim());
  } catch {
    throw new Error('Некорректный адрес прокси (пример: http://proxy:8080)');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('Поддерживаются только HTTP/HTTPS-прокси');
  }
  if (!url.hostname) throw new Error('В адресе прокси нет хоста');
  const port = Number(url.port) || (url.protocol === 'https:' ? 443 : 80);
  const proxy = {
    protocol: url.protocol.replace(':', ''),
    host: url.hostname,
    port,
  };
  if (url.username || url.password) {
    proxy.auth = {
      username: decodeURIComponent(url.username || ''),
      password: decodeURIComponent(url.password || ''),
    };
  }
  return proxy;
}

function hasTlsFiles(step) {
  return Boolean(step?.clientCertPath || step?.clientKeyPath || step?.caPath);
}

function validateTlsPair(step) {
  if (step?.clientCertPath && !step?.clientKeyPath) {
    throw new Error('Укажите и клиентский сертификат, и ключ');
  }
  if (!step?.clientCertPath && step?.clientKeyPath) {
    throw new Error('Укажите и клиентский сертификат, и ключ');
  }
}

function buildTlsOptions(step, files = {}) {
  validateTlsPair(step);
  const options = { rejectUnauthorized: step?.insecure !== true };
  if (files.cert) options.cert = files.cert;
  if (files.key) options.key = files.key;
  if (files.ca) options.ca = files.ca;
  return options;
}

module.exports = { parseProxyUrl, hasTlsFiles, validateTlsPair, buildTlsOptions };
