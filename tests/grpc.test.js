const {
  normalizeGrpcTarget,
  parseGrpcMethod,
  parseGrpcMetadata,
  formatGrpcError,
} = require('../src/shared/grpc');

function Client() {}
Client.service = { SayHello: {}, Other: {} };
function SecondClient() {}
SecondClient.service = { Ping: {} };

const grpcObject = {
  helloworld: { Greeter: Client },
  health: { Health: SecondClient },
};

describe('normalizeGrpcTarget', () => {
  test('keeps host:port and detects explicit schemes', () => {
    expect(normalizeGrpcTarget('localhost:50051')).toEqual({ target: 'localhost:50051', secure: null });
    expect(normalizeGrpcTarget('https://api.test:443/')).toEqual({ target: 'api.test:443', secure: true });
    expect(normalizeGrpcTarget('http://api.test:80')).toEqual({ target: 'api.test:80', secure: false });
    expect(normalizeGrpcTarget('grpc://api.test:50051')).toEqual({ target: 'api.test:50051', secure: null });
  });

  test('rejects empty targets', () => {
    expect(() => normalizeGrpcTarget('')).toThrow('Укажите');
    expect(() => normalizeGrpcTarget('https://')).toThrow('хост');
  });
});

describe('parseGrpcMethod', () => {
  test('resolves service/method with a slash', () => {
    const result = parseGrpcMethod('helloworld.Greeter/SayHello', grpcObject);
    expect(result.servicePath).toBe('helloworld.Greeter');
    expect(result.methodName).toBe('SayHello');
    expect(result.Client).toBe(Client);
  });

  test('resolves a bare method when there is only one service', () => {
    const single = { helloworld: { Greeter: Client } };
    expect(parseGrpcMethod('SayHello', single).servicePath).toBe('helloworld.Greeter');
  });

  test('rejects ambiguous bare methods and unknown services/methods', () => {
    expect(() => parseGrpcMethod('SayHello', grpcObject)).toThrow('Укажите сервис');
    expect(() => parseGrpcMethod('nope.Missing/SayHello', grpcObject)).toThrow('Сервис не найден');
    expect(() => parseGrpcMethod('helloworld.Greeter/Nope', grpcObject)).toThrow('Метод Nope');
    expect(() => parseGrpcMethod('', grpcObject)).toThrow('Укажите метод');
  });
});

describe('parseGrpcMetadata', () => {
  test('parses key: value lines, skips comments and blanks', () => {
    expect(parseGrpcMetadata('authorization: Bearer abc\n# comment\n\nx-trace: 1:2')).toEqual([
      { key: 'authorization', value: 'Bearer abc' },
      { key: 'x-trace', value: '1:2' },
    ]);
  });

  test('rejects malformed lines', () => {
    expect(() => parseGrpcMetadata('no-colon')).toThrow('key: value');
    expect(() => parseGrpcMetadata(': value')).toThrow('пустой ключ');
  });
});

describe('formatGrpcError', () => {
  test('formats code, details and metadata', () => {
    const error = {
      message: 'boom',
      code: 14,
      details: 'unavailable',
      metadata: { getMap: () => ({ 'x-trace': '1' }) },
    };
    expect(formatGrpcError(error)).toEqual({
      message: 'boom',
      code: 14,
      details: 'unavailable',
      metadata: { 'x-trace': '1' },
    });
  });

  test('works without metadata', () => {
    expect(formatGrpcError(new Error('x'))).toMatchObject({ message: 'x', details: 'x', metadata: {} });
  });
});
