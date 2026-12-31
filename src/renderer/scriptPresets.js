export const REFRESH_AUTH_PRE = `const token = pm.env.get('token');

if (token) {
  pm.request.headers.set('Authorization', 'Bearer ' + token);
}`;

export const REFRESH_AUTH_POST = `const responseText = JSON.stringify(pm.response.data || {});
const errors = pm.response.data?.errors;
const errorList = Array.isArray(errors)
  ? errors
  : errors && typeof errors === 'object'
    ? Object.values(errors)
    : [];
const has401 = errorList.some((error) => String(error?.status ?? error?.code ?? '') === '401');
const isUnauthorized =
  pm.response.status === 401 ||
  has401 ||
  /expired|jwt|unauthorized|invalid[_\\s-]?token|token[_\\s-]?expired/i.test(responseText);

if (!isUnauthorized) return;

const loginUrl = pm.env.get('loginUrl');
const username = pm.env.get('username');
const password = pm.env.get('password');

if (!loginUrl) {
  throw new Error('ENV loginUrl is required to refresh token');
}

const loginResponse = await pm.sendRequest({
  method: 'POST',
  url: loginUrl,
  headers: { 'Content-Type': 'application/json' },
  body: { username, password },
});

if (loginResponse.status < 200 || loginResponse.status >= 300) {
  throw new Error('Login failed: HTTP ' + loginResponse.status + ' ' + (loginResponse.statusText || ''));
}

const loginData = loginResponse.data || {};
const nextToken =
  loginData.token ||
  loginData.access_token ||
  loginData.accessToken ||
  loginData.data?.token ||
  loginData.data?.access_token ||
  loginData.data?.accessToken ||
  String(loginResponse.headers?.authorization || '').replace(/^Bearer\\s+/i, '');

if (!nextToken) {
  throw new Error('Token was not found in login response');
}

pm.env.set('token', nextToken);
pm.request.headers.set('Authorization', 'Bearer ' + nextToken);

return await pm.retryRequest();`;

export const REFRESH_SDEK_POST = `const responseText = JSON.stringify(pm.response.data || {});
const errors = pm.response.data?.errors;
const errorList = Array.isArray(errors)
  ? errors
  : errors && typeof errors === 'object'
    ? Object.values(errors)
    : [];
const has401 = errorList.some((error) => String(error?.status ?? error?.code ?? '') === '401');
const isUnauthorized =
  pm.response.status === 401 ||
  has401 ||
  /expired|jwt|unauthorized|invalid[_\\s-]?token|token[_\\s-]?expired/i.test(responseText);

if (!isUnauthorized) return;

const loginUrl = pm.env.get('loginUrl');
const grantType = pm.env.get('grantType');
const clientId = pm.env.get('clientId');
const clientSecret = pm.env.get('clientSecret');

if (!loginUrl || !grantType || !clientId || !clientSecret) {
  throw new Error('ENV loginUrl, grantType, clientId and clientSecret are required to refresh token');
}

const loginResponse = await pm.sendRequest({
  method: 'POST',
  url: loginUrl,
  headers: { 'Content-Type': 'application/json' },
  body: { grant_type: grantType, client_id: clientId, client_secret: clientSecret },
});

if (loginResponse.status < 200 || loginResponse.status >= 300) {
  throw new Error('Login failed: HTTP ' + loginResponse.status + ' ' + (loginResponse.statusText || ''));
}

const loginData = loginResponse.data || {};
const nextToken =
  loginData.token ||
  loginData.access_token ||
  loginData.accessToken ||
  loginData.data?.token ||
  loginData.data?.access_token ||
  loginData.data?.accessToken ||
  String(loginResponse.headers?.authorization || '').replace(/^Bearer\\s+/i, '');

if (!nextToken) {
  throw new Error('Token was not found in login response');
}

pm.env.set('token', nextToken);
pm.request.headers.set('Authorization', 'Bearer ' + nextToken);

return await pm.retryRequest();`;

export const DEFAULT_SCRIPT_PRESETS = [
  {
    id: 'refresh-token-on-401',
    title: 'Обновить token при 401',
    description: 'Bearer token из ENV; при 401 логин, обновление token и повтор запроса.',
    prerequest: REFRESH_AUTH_PRE,
    postresponse: REFRESH_AUTH_POST,
  },
  {
    id: 'refresh-token-sdek',
    title: 'SDEK: token по client_credentials',
    description: 'Логин SDEK с grant_type/client_id/client_secret и повтор запроса при 401.',
    prerequest: REFRESH_AUTH_PRE,
    postresponse: REFRESH_SDEK_POST,
  },
  {
    id: 'bearer-from-env',
    title: 'Bearer token из ENV',
    description: 'Подставляет Authorization: Bearer <token> из окружения.',
    prerequest: `const token = pm.env.get('token');
if (!token) {
  throw new Error('ENV token is empty');
}
pm.request.headers.set('Authorization', 'Bearer ' + token);`,
    postresponse: '',
  },
  {
    id: 'assert-status-2xx',
    title: 'Проверка статуса 2xx',
    description: 'Добавляет pm.test для успешного HTTP-статуса.',
    prerequest: '',
    postresponse: `pm.test('HTTP 2xx', () => {
  pm.expect(pm.response.status).to.be.above(199);
  pm.expect(pm.response.status).to.be.below(300);
});`,
  },
  {
    id: 'save-token-from-response',
    title: 'Сохранить token из ответа',
    description: 'Находит token/access_token/accessToken в ответе и сохраняет в ENV token.',
    prerequest: '',
    postresponse: `const data = pm.response.data || {};
const token =
  data.token ||
  data.access_token ||
  data.accessToken ||
  data.data?.token ||
  data.data?.access_token ||
  data.data?.accessToken;

if (!token) {
  throw new Error('Token was not found in response');
}
pm.env.set('token', token);`,
  },
];

export function generatePresetId() {
  return `preset-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function cloneScriptPreset(preset) {
  return {
    id: preset.id || generatePresetId(),
    title: preset.title || 'Новый пресет',
    description: preset.description || '',
    prerequest: preset.prerequest || '',
    postresponse: preset.postresponse || '',
  };
}

export function normalizeScriptPresets(data) {
  if (!Array.isArray(data.scriptPresets)) data.scriptPresets = [];
  if (data.scriptPresets.length === 0) data.scriptPresets = DEFAULT_SCRIPT_PRESETS.map(cloneScriptPreset);
  data.scriptPresets = data.scriptPresets.map(cloneScriptPreset);
}
