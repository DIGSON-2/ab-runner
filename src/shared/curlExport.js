// Builds a copy-pasteable cURL command for a step. Pure module (no Electron),
// so the output format can be unit tested.

const { replacePlaceholders } = require('./placeholders');
const { buildHeaders } = require('./auth');
const { applyPathParams } = require('./pathParams');

/**
 * POSIX shell single-quote quoting: 'it'\''s' for an apostrophe.
 * @param {*} value
 * @returns {string}
 */
function shellQuote(value) {
  return `'${String(value == null ? '' : value).replace(/'/g, `'\\''`)}'`;
}

function substitute(value, env) {
  // item = {} means "look only in env", so runner placeholders like {id} stay as-is.
  return replacePlaceholders(value == null ? '' : String(value), {}, env || {});
}

function collectBody(step, env) {
  const bodyType = step.bodyType || (step.body ? 'raw' : 'none');
  const parts = [];

  switch (bodyType) {
    case 'none':
      break;
    case 'raw': {
      const text = substitute(step.body || '', env);
      if (text.trim()) parts.push(`--data-raw ${shellQuote(text)}`);
      break;
    }
    case 'urlencoded': {
      const fields = (Array.isArray(step.urlencoded) ? step.urlencoded : []).filter(
        (field) => field && field.enabled !== false && field.key,
      );
      fields.forEach((field) => {
        parts.push(`--data-urlencode ${shellQuote(`${substitute(field.key, env)}=${substitute(field.value, env)}`)}`);
      });
      break;
    }
    case 'form-data': {
      const fields = (Array.isArray(step.formData) ? step.formData : []).filter(
        (field) => field && field.enabled !== false && field.key,
      );
      fields.forEach((field) => {
        const key = substitute(field.key, env);
        if (field.type === 'file' && field.filePath) {
          parts.push(`-F ${shellQuote(`${key}=@${field.filePath}`)}`);
        } else {
          parts.push(`-F ${shellQuote(`${key}=${substitute(field.value, env)}`)}`);
        }
      });
      break;
    }
    case 'binary': {
      if (step.binaryPath) parts.push(`--data-binary ${shellQuote('@' + step.binaryPath)}`);
      break;
    }
    case 'graphql': {
      const query = substitute(step.graphql?.query || '', env);
      let variables = {};
      if (step.graphql?.variables && String(step.graphql.variables).trim()) {
        try {
          variables = JSON.parse(substitute(step.graphql.variables, env));
        } catch {
          variables = {};
        }
      }
      parts.push(`--data-raw ${shellQuote(JSON.stringify({ query, variables }))}`);
      break;
    }
    default:
      break;
  }

  return parts;
}

/**
 * @param {Object} step
 * @param {Object} [env] environment variables
 * @returns {string}
 */
function buildCurlCommand(step, env = {}) {
  const source = step && typeof step === 'object' ? step : {};
  const method = String(source.method || 'GET').toUpperCase();
  const url = applyPathParams(substitute(source.url || '', env), source.pathParams, (value) => substitute(value, env));
  const headers = buildHeaders(source, url, method, {}, env || {});

  const lines = [`curl -X ${method} ${shellQuote(url)}`];

  Object.keys(headers)
    .sort((a, b) => a.localeCompare(b))
    .forEach((name) => {
      lines.push(`-H ${shellQuote(`${name}: ${headers[name]}`)}`);
    });

  collectBody(source, env).forEach((part) => lines.push(part));

  // cURL по умолчанию не следует редиректам, а приложение — да.
  if (source.followRedirects !== false) lines.push('-L');
  if (source.proxyUrl) lines.push(`--proxy ${shellQuote(source.proxyUrl)}`);
  if (source.clientCertPath) lines.push(`--cert ${shellQuote(source.clientCertPath)}`);
  if (source.clientKeyPath) lines.push(`--key ${shellQuote(source.clientKeyPath)}`);
  if (source.caPath) lines.push(`--cacert ${shellQuote(source.caPath)}`);

  if (source.insecure === true) lines.push('--insecure');
  const retries = Number(source.retries);
  if (Number.isFinite(retries) && retries > 0) lines.push(`--retry ${Math.round(retries)}`);
  const timeout = Number(source.timeout);
  if (Number.isFinite(timeout) && timeout > 0) {
    lines.push(`--max-time ${Math.max(1, Math.round(timeout / 1000))}`);
  }

  return lines.join(' \\\n  ');
}

module.exports = { buildCurlCommand, shellQuote };
