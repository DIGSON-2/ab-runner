// Pure helpers for the gRPC unary client (main process uses them, tests too).

function normalizeGrpcTarget(raw) {
  let value = String(raw || '').trim();
  if (!value) throw new Error('Укажите gRPC URL');
  let secure = null;
  if (/^https:\/\//i.test(value)) {
    secure = true;
    value = value.replace(/^https:\/\//i, '');
  } else if (/^http:\/\//i.test(value)) {
    secure = false;
    value = value.replace(/^http:\/\//i, '');
  } else if (/^grpc:\/\//i.test(value)) {
    value = value.replace(/^grpc:\/\//i, '');
  }
  value = value.replace(/\/+$/, '');
  if (!value) throw new Error('Укажите хост и порт, например localhost:50051');
  return { target: value, secure };
}

function collectServices(node, prefix = '', result = []) {
  if (!node || typeof node !== 'object') return result;
  Object.entries(node).forEach(([name, value]) => {
    const path = prefix ? `${prefix}.${name}` : name;
    if (typeof value === 'function' && value.service) {
      result.push({ path, Client: value, service: value.service });
    } else if (value && typeof value === 'object') {
      collectServices(value, path, result);
    }
  });
  return result;
}

function parseGrpcMethod(method, grpcObject) {
  const raw = String(method || '').trim();
  if (!raw) throw new Error('Укажите метод, например helloworld.Greeter/SayHello');
  const services = collectServices(grpcObject);
  if (services.length === 0) throw new Error('В .proto не найдено сервисов');

  let servicePath;
  let methodName;
  const slash = raw.indexOf('/');
  if (slash !== -1) {
    servicePath = raw.slice(0, slash).trim();
    methodName = raw.slice(slash + 1).trim();
  } else {
    methodName = raw;
    if (services.length !== 1) {
      throw new Error('Укажите сервис: ' + services.map((service) => service.path).join(', '));
    }
    servicePath = services[0].path;
  }
  if (!servicePath || !methodName) throw new Error('Неверный формат метода');

  const service =
    services.find((item) => item.path === servicePath) ||
    services.find((item) => item.path.endsWith('.' + servicePath));
  if (!service) {
    throw new Error('Сервис не найден: ' + servicePath);
  }
  if (!service.service[methodName]) {
    throw new Error(`Метод ${methodName} не найден в ${service.path}`);
  }
  return { servicePath: service.path, methodName, Client: service.Client };
}

function parseGrpcMetadata(text) {
  const lines = String(text || '').split(/\r?\n/);
  const entries = [];
  lines.forEach((line, index) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const colon = trimmed.indexOf(':');
    if (colon === -1) throw new Error(`Metadata строка ${index + 1}: ожидается key: value`);
    const key = trimmed.slice(0, colon).trim();
    const value = trimmed.slice(colon + 1).trim();
    if (!key) throw new Error(`Metadata строка ${index + 1}: пустой ключ`);
    entries.push({ key, value });
  });
  return entries;
}

function formatGrpcError(error) {
  const result = {
    message: error?.message || String(error),
    code: error?.code,
    details: error?.details || error?.message || '',
    metadata: {},
  };
  try {
    if (error?.metadata && typeof error.metadata.getMap === 'function') {
      const map = error.metadata.getMap();
      Object.keys(map).forEach((key) => {
        const value = map[key];
        result.metadata[key] = Buffer.isBuffer(value) ? value.toString('base64') : String(value);
      });
    }
  } catch {
    /* metadata is optional */
  }
  return result;
}

module.exports = { normalizeGrpcTarget, parseGrpcMethod, parseGrpcMetadata, formatGrpcError, collectServices };
