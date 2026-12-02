// Exports a collection to the Postman v2.1 collection format.

const POSTMAN_SCHEMA = 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json';

export function buildPostmanAuth(step) {
  const authData = step.authData || {};
  const legacyToken = typeof step.auth === 'string' && step.auth.trim() ? step.auth.trim() : '';
  const authType = step.authType || (legacyToken ? 'bearer' : 'noauth');

  switch (authType) {
    case 'bearer':
      return {
        type: 'bearer',
        bearer: [{ key: 'token', value: authData.token || legacyToken, type: 'string' }],
      };
    case 'jwt':
      return {
        type: 'bearer',
        bearer: [{ key: 'token', value: authData.token || '', type: 'string' }],
      };
    case 'basic':
      return {
        type: 'basic',
        basic: [
          { key: 'username', value: authData.username || '', type: 'string' },
          { key: 'password', value: authData.password || '', type: 'string' },
        ],
      };
    case 'apikey':
      return {
        type: 'apikey',
        apikey: [
          { key: 'key', value: authData.key || '', type: 'string' },
          { key: 'value', value: authData.value || '', type: 'string' },
          { key: 'in', value: authData.addTo === 'query' ? 'query' : 'header', type: 'string' },
        ],
      };
    case 'oauth2':
      return {
        type: 'oauth2',
        oauth2: [
          { key: 'accessToken', value: authData.accessToken || '', type: 'string' },
          { key: 'addTokenTo', value: authData.addTo === 'query' ? 'queryParams' : 'header', type: 'string' },
        ],
      };
    case 'noauth':
    default:
      return undefined;
  }
}

export function buildPostmanBody(step) {
  const bodyType = step.bodyType || 'none';
  if (bodyType === 'none') return undefined;
  if (bodyType === 'raw') {
    return {
      mode: 'raw',
      raw: step.body || '',
      options: { raw: { language: step.rawType === 'json' ? 'json' : step.rawType || 'text' } },
    };
  }
  if (bodyType === 'urlencoded') {
    const urlencoded = (Array.isArray(step.urlencoded) ? step.urlencoded : [])
      .filter((field) => field && field.key)
      .map((field) => ({
        key: field.key,
        value: field.value || '',
        type: 'text',
        disabled: field.enabled === false,
      }));
    return { mode: 'urlencoded', urlencoded };
  }
  if (bodyType === 'form-data') {
    const formdata = (Array.isArray(step.formData) ? step.formData : [])
      .filter((field) => field && field.key)
      .map((field) =>
        field.type === 'file'
          ? { key: field.key, type: 'file', src: field.filePath || '', disabled: field.enabled === false }
          : { key: field.key, value: field.value || '', type: 'text', disabled: field.enabled === false },
      );
    return { mode: 'formdata', formdata };
  }
  if (bodyType === 'binary') {
    return { mode: 'file', file: { src: step.binaryPath || '' } };
  }
  if (bodyType === 'graphql') {
    return {
      mode: 'graphql',
      graphql: { query: step.graphql?.query || '', variables: step.graphql?.variables || '' },
    };
  }
  return undefined;
}

function buildPostmanItem(step, index) {
  const headers = (Array.isArray(step.customHeaders) ? step.customHeaders : [])
    .filter((header) => header && header.key && header.enabled !== false)
    .map((header) => ({ key: header.key, value: header.value || '', type: 'text' }));
  const auth = buildPostmanAuth(step);
  const body = buildPostmanBody(step);
  const item = {
    name: step.name || `Step ${index + 1}`,
    request: {
      method: String(step.method || 'GET').toUpperCase(),
      header: headers,
      url: step.url || '',
    },
  };
  if (auth) item.request.auth = auth;
  if (body) item.request.body = body;
  if (step.documentation) item.request.description = step.documentation;
  if (step.scripts?.prerequest?.code || step.scripts?.postresponse?.code) {
    item.request.description = [item.request.description, 'Scripts are not exported to Postman.']
      .filter(Boolean)
      .join('\n\n');
  }
  if (step.enabled === false) item.disabled = true;
  return item;
}

function buildPostmanCollection(collection) {
  const source = collection && typeof collection === 'object' ? collection : {};
  const item = (Array.isArray(source.steps) ? source.steps : []).map((step, index) => buildPostmanItem(step, index));
  return {
    info: {
      name: source.name || 'AB Runner collection',
      schema: POSTMAN_SCHEMA,
    },
    item,
  };
}

function postmanFileName(name) {
  const safe = String(name || 'collection')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80);
  return `${safe || 'collection'}.postman_collection.json`;
}

export { POSTMAN_SCHEMA, buildPostmanCollection, buildPostmanItem, postmanFileName };
