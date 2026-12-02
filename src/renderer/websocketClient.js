// Small WebSocket client wrapper used by the WebSocket tool. The WebSocket
// implementation is injectable so the lifecycle can be unit tested.

export function normalizeWebSocketUrl(raw) {
  const value = String(raw || '').trim();
  if (!value) throw new Error('Укажите WebSocket URL');
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error('Некорректный WebSocket URL');
  }
  if (parsed.protocol !== 'ws:' && parsed.protocol !== 'wss:') {
    throw new Error('URL должен начинаться с ws:// или wss://');
  }
  return parsed.href;
}

export function formatWebSocketData(data) {
  if (typeof data === 'string') return data;
  if (data instanceof ArrayBuffer) return new TextDecoder().decode(data);
  if (ArrayBuffer.isView(data)) return new TextDecoder().decode(data);
  if (data && typeof data.text === 'function') return data.text();
  return String(data);
}

export function createWebSocketClient(options = {}) {
  const Impl = options.WebSocketImpl || globalThis.WebSocket;
  if (!Impl) throw new Error('WebSocket недоступен в этом окружении');
  const socket = new Impl(options.url, options.protocols);
  let closedByUser = false;
  const client = {
    socket,
    state: 'connecting',
    send(text) {
      if (socket.readyState !== 1) throw new Error('Соединение не открыто');
      socket.send(text);
    },
    close() {
      closedByUser = true;
      try {
        socket.close();
      } catch {
        /* ignore */
      }
    },
  };

  socket.onopen = () => {
    client.state = 'open';
    options.onOpen?.();
  };
  socket.onmessage = (event) => {
    const data = formatWebSocketData(event.data);
    if (data && typeof data.then === 'function') {
      data.then((resolved) => options.onMessage?.(resolved, event));
      return;
    }
    options.onMessage?.(data, event);
  };
  socket.onerror = (event) => {
    options.onError?.(event);
  };
  socket.onclose = (event) => {
    client.state = 'closed';
    options.onClose?.(event, closedByUser);
  };

  return client;
}
