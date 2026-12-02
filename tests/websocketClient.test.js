import { normalizeWebSocketUrl, formatWebSocketData, createWebSocketClient } from '../src/renderer/websocketClient.js';

class FakeSocket {
  constructor(url, protocols) {
    this.url = url;
    this.protocols = protocols;
    this.readyState = 0;
    this.sent = [];
    FakeSocket.instance = this;
  }

  open() {
    this.readyState = 1;
    this.onopen?.();
  }

  message(data) {
    this.onmessage?.({ data });
  }

  error() {
    this.onerror?.({});
  }

  close() {
    this.readyState = 3;
    this.onclose?.({ code: 1000, reason: 'closed' });
  }

  send(text) {
    this.sent.push(text);
  }
}

describe('normalizeWebSocketUrl', () => {
  test('accepts ws and wss', () => {
    expect(normalizeWebSocketUrl('ws://localhost:8080/socket')).toBe('ws://localhost:8080/socket');
    expect(normalizeWebSocketUrl(' wss://example.com/ws ')).toBe('wss://example.com/ws');
  });

  test('rejects http(s), empty and broken URLs', () => {
    expect(() => normalizeWebSocketUrl('http://example.com')).toThrow('ws://');
    expect(() => normalizeWebSocketUrl('')).toThrow('Укажите');
    expect(() => normalizeWebSocketUrl('not a url')).toThrow('Некорректный');
  });
});

describe('formatWebSocketData', () => {
  test('formats strings, ArrayBuffer and typed arrays', () => {
    expect(formatWebSocketData('hello')).toBe('hello');
    expect(formatWebSocketData(new TextEncoder().encode('abc').buffer)).toBe('abc');
    expect(formatWebSocketData(new TextEncoder().encode('xyz'))).toBe('xyz');
  });

  test('reads Blob-like objects asynchronously', async () => {
    const blob = { text: async () => 'from blob' };
    await expect(formatWebSocketData(blob)).resolves.toBe('from blob');
  });
});

describe('createWebSocketClient', () => {
  test('connects, sends and reports incoming messages', () => {
    const events = [];
    const client = createWebSocketClient({
      WebSocketImpl: FakeSocket,
      url: 'ws://test',
      onOpen: () => events.push('open'),
      onMessage: (data) => events.push('message:' + data),
      onClose: (event, byUser) => events.push(`close:${event.code}:${byUser}`),
    });
    const socket = FakeSocket.instance;
    expect(client.state).toBe('connecting');
    socket.open();
    expect(client.state).toBe('open');
    client.send('hello');
    expect(socket.sent).toEqual(['hello']);
    socket.message('echo');
    socket.close();
    expect(events).toEqual(['open', 'message:echo', 'close:1000:false']);
    expect(client.state).toBe('closed');
  });

  test('close() marks the close as user initiated', () => {
    let byUser = null;
    const client = createWebSocketClient({
      WebSocketImpl: FakeSocket,
      url: 'ws://test',
      onClose: (event, initiated) => {
        byUser = initiated;
      },
    });
    client.close();
    expect(byUser).toBe(true);
  });

  test('send fails before the socket is open', () => {
    const client = createWebSocketClient({ WebSocketImpl: FakeSocket, url: 'ws://test' });
    expect(() => client.send('x')).toThrow('не открыто');
  });

  test('reports socket errors', () => {
    const errors = [];
    createWebSocketClient({
      WebSocketImpl: FakeSocket,
      url: 'ws://test',
      onError: () => errors.push('error'),
    });
    FakeSocket.instance.error();
    expect(errors).toEqual(['error']);
  });
});
