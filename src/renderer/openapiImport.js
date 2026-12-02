// Converts OpenAPI 3.x / Swagger 2.0 documents into AB Runner collections.
// Pure module: refs are resolved locally, no network or Swagger parser needed.

import { applyUrlParams } from './urlParams.js';

const METHODS = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options'];

function decodePointer(pointer) {
  return pointer.replace(/~1/g, '/').replace(/~0/g, '~');
}

function resolveRef(value, root, depth = 0) {
  if (!value || typeof value !== 'object' || !value.$ref || depth > 10) return value;
  const ref = String(value.$ref);
  if (!ref.startsWith('#/')) return value;
  const target = ref
    .slice(2)
    .split('/')
    .reduce((current, key) => (current == null ? current : current[decodePointer(key)]), root);
  return resolveRef(target, root, depth + 1);
}

function sampleFromSchema(schema, root, depth = 0) {
  const source = resolveRef(schema, root);
  if (!source || typeof source !== 'object' || depth > 6) return null;
  if (source.example !== undefined) return source.example;
  if (source.default !== undefined) return source.default;
  if (Array.isArray(source.enum) && source.enum.length) return source.enum[0];
  if (Array.isArray(source.oneOf) && source.oneOf.length) return sampleFromSchema(source.oneOf[0], root, depth + 1);
  if (Array.isArray(source.anyOf) && source.anyOf.length) return sampleFromSchema(source.anyOf[0], root, depth + 1);
  if (Array.isArray(source.allOf) && source.allOf.length) {
    const merged = {};
    source.allOf.forEach((part) => {
      const sample = sampleFromSchema(part, root, depth + 1);
      if (sample && typeof sample === 'object' && !Array.isArray(sample)) Object.assign(merged, sample);
    });
    return merged;
  }

  const type = source.type || (source.properties ? 'object' : source.items ? 'array' : '');
  if (type === 'object') {
    const result = {};
    Object.entries(source.properties || {}).forEach(([key, child]) => {
      result[key] = sampleFromSchema(child, root, depth + 1);
    });
    return result;
  }
  if (type === 'array') return [sampleFromSchema(source.items, root, depth + 1)];
  if (type === 'string') {
    if (source.format === 'date') return '2024-01-01';
    if (source.format === 'date-time') return '2024-01-01T00:00:00Z';
    if (source.format === 'email') return 'user@example.com';
    if (source.format === 'uuid') return '00000000-0000-0000-0000-000000000000';
    return '';
  }
  if (type === 'integer' || type === 'number') return 0;
  if (type === 'boolean') return false;
  return null;
}

function parameterValue(parameter, root) {
  if (parameter.example !== undefined) return parameter.example;
  if (parameter.default !== undefined) return parameter.default;
  if (parameter.schema) return sampleFromSchema(parameter.schema, root);
  return '';
}

function collectParameters(pathItem, operation, root) {
  const merged = new Map();
  [...(pathItem.parameters || []), ...(operation.parameters || [])].forEach((raw) => {
    const parameter = resolveRef(raw, root);
    if (!parameter || !parameter.name) return;
    merged.set(`${parameter.in}:${parameter.name}`, parameter);
  });
  return [...merged.values()];
}

function buildServerUrl(doc) {
  if (doc.openapi) {
    const server = Array.isArray(doc.servers) && doc.servers.length ? doc.servers[0] : null;
    if (!server?.url) return '';
    return String(server.url).replace(/\{([^}]+)\}/g, (whole, name) => {
      const variable = server.variables?.[name];
      return variable && variable.default !== undefined ? String(variable.default) : whole;
    });
  }
  const scheme = Array.isArray(doc.schemes) && doc.schemes.length ? doc.schemes[0] : 'https';
  const host = doc.host || '';
  const basePath = doc.basePath || '';
  return host ? `${scheme}://${host}${basePath}` : basePath;
}

function buildBodyFromContent(content, root) {
  const entries = Object.entries(content || {});
  if (entries.length === 0) return null;
  const preferred = (type) => entries.find(([key]) => key.startsWith(type));
  const json = preferred('application/json') || entries.find(([key]) => key.includes('json'));
  if (json) {
    const [mediaType, media] = json;
    const example =
      media.example !== undefined
        ? media.example
        : media.examples
          ? Object.values(media.examples)[0]?.value
          : sampleFromSchema(resolveRef(media.schema, root), root);
    return {
      bodyType: 'raw',
      rawType: 'json',
      contentType: mediaType,
      body: JSON.stringify(example ?? {}, null, 2),
    };
  }
  const form = preferred('application/x-www-form-urlencoded');
  if (form) {
    const schema = resolveRef(form[1].schema, root) || {};
    const fields = Object.entries(schema.properties || {}).map(([key, child]) => ({
      key,
      value: String(sampleFromSchema(child, root) ?? ''),
      enabled: true,
    }));
    return { bodyType: 'urlencoded', urlencoded: fields };
  }
  const multipart = preferred('multipart/form-data');
  if (multipart) {
    const schema = resolveRef(multipart[1].schema, root) || {};
    const fields = Object.entries(schema.properties || {}).map(([key, child]) => {
      const resolved = resolveRef(child, root) || {};
      const isFile = resolved.format === 'binary';
      return isFile
        ? { key, value: '', type: 'file', filePath: '', enabled: true }
        : { key, value: String(sampleFromSchema(resolved, root) ?? ''), type: 'text', enabled: true };
    });
    return { bodyType: 'form-data', formData: fields };
  }
  const text = preferred('text/');
  if (text) {
    const media = text[1];
    return {
      bodyType: 'raw',
      rawType: text[0].includes('xml') ? 'xml' : 'text',
      body: String(media.example ?? sampleFromSchema(media.schema, root) ?? ''),
    };
  }
  return null;
}

function buildSwaggerBody(parameters, root) {
  const bodyParam = parameters.find((parameter) => parameter.in === 'body');
  if (bodyParam) {
    return {
      bodyType: 'raw',
      rawType: 'json',
      body: JSON.stringify(sampleFromSchema(bodyParam.schema, root) ?? {}, null, 2),
    };
  }
  const formParams = parameters.filter((parameter) => parameter.in === 'formData');
  if (formParams.length > 0) {
    return {
      bodyType: 'form-data',
      formData: formParams.map((parameter) => ({
        key: parameter.name,
        value: parameter.type === 'file' ? '' : String(parameterValue(parameter, root) ?? ''),
        type: parameter.type === 'file' ? 'file' : 'text',
        filePath: '',
        enabled: true,
      })),
    };
  }
  return null;
}

function buildAuth(doc, operation) {
  const requirements = operation.security || doc.security;
  if (!Array.isArray(requirements) || requirements.length === 0) return {};
  const schemeName = Object.keys(requirements[0] || {})[0];
  if (!schemeName) return {};
  const scheme =
    resolveRef(doc.components?.securitySchemes?.[schemeName], doc) ||
    resolveRef(doc.securityDefinitions?.[schemeName], doc) ||
    {};
  if (scheme.type === 'http' && scheme.scheme === 'bearer') {
    return { authType: 'bearer', authData: { token: '' } };
  }
  if (scheme.type === 'http' && scheme.scheme === 'basic') {
    return { authType: 'basic', authData: { username: '', password: '' } };
  }
  if (scheme.type === 'apiKey') {
    return {
      authType: 'apikey',
      authData: { key: scheme.name || '', value: '', addTo: scheme.in === 'query' ? 'query' : 'header' },
    };
  }
  if (scheme.type === 'oauth2' || scheme.type === 'openIdConnect') {
    return { authType: 'oauth2', authData: { accessToken: '', addTo: 'header' } };
  }
  return {};
}

export function buildCollectionFromOpenApi(document, options = {}) {
  const doc = typeof document === 'string' ? JSON.parse(document) : document;
  if (!doc || typeof doc !== 'object' || (!doc.openapi && !doc.swagger)) {
    throw new Error('Это не OpenAPI/Swagger документ');
  }
  const paths = doc.paths && typeof doc.paths === 'object' ? doc.paths : {};
  const baseUrl = buildServerUrl(doc);
  const steps = [];

  Object.entries(paths).forEach(([path, pathItemRaw]) => {
    const pathItem = resolveRef(pathItemRaw, doc);
    if (!pathItem || typeof pathItem !== 'object') return;
    METHODS.forEach((method) => {
      const operation = pathItem[method];
      if (!operation || typeof operation !== 'object') return;
      const parameters = collectParameters(pathItem, operation, doc);
      const pathParamNames = [];
      const convertedPath = path.replace(/\{([^}]+)\}/g, (whole, name) => {
        if (!pathParamNames.includes(name)) pathParamNames.push(name);
        return `:${name}`;
      });
      const serverUrl = baseUrl.replace(/\/$/, '');
      let url = `${serverUrl}${convertedPath}`;
      const pathParams = {};
      pathParamNames.forEach((name) => {
        const parameter = parameters.find((item) => item.in === 'path' && item.name === name);
        const value = parameter ? parameterValue(parameter, doc) : '';
        pathParams[name] = value == null ? '' : String(value);
      });
      const queryParams = parameters
        .filter((parameter) => parameter.in === 'query')
        .map((parameter) => {
          const value = parameterValue(parameter, doc);
          return { key: parameter.name, value: value == null ? '' : String(value), enabled: true };
        });
      if (queryParams.length > 0) url = applyUrlParams(url, queryParams);
      const customHeaders = parameters
        .filter((parameter) => parameter.in === 'header')
        .map((parameter) => {
          const value = parameterValue(parameter, doc);
          return { key: parameter.name, value: value == null ? '' : String(value), enabled: true };
        });
      const body = doc.openapi
        ? buildBodyFromContent(resolveRef(operation.requestBody, doc)?.content, doc)
        : buildSwaggerBody(parameters, doc);
      const auth = buildAuth(doc, operation);
      const step = {
        name: operation.summary || operation.operationId || `${method.toUpperCase()} ${path}`,
        method: method.toUpperCase(),
        url,
        pathParams,
        params: queryParams,
        customHeaders,
        authType: auth.authType || 'noauth',
        authData: auth.authData || {},
        bodyType: body?.bodyType || 'none',
        scripts: {
          prerequest: { code: '', timeout: 5000 },
          postresponse: { code: '', timeout: 5000 },
        },
        documentation: operation.description || '',
        activeTab: body ? 'body' : 'headers',
        enabled: true,
        followRedirects: true,
      };
      if (body?.bodyType === 'raw') {
        step.rawType = body.rawType || 'json';
        step.body = body.body || '';
      }
      if (body?.bodyType === 'urlencoded') step.urlencoded = body.urlencoded || [];
      if (body?.bodyType === 'form-data') step.formData = body.formData || [];
      steps.push(step);
    });
  });

  return {
    name: doc.info?.title || options.fallbackName || 'OpenAPI collection',
    description: doc.info?.description || '',
    steps,
  };
}
