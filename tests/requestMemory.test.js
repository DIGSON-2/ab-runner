import {
  rememberRequestData,
  getRequestMemory,
  clearRequestMemory,
  formatMemoryPreview,
  REQUEST_MEMORY_LIMIT,
} from '../src/renderer/requestMemory.js';

describe('request memory', () => {
  test('stores newest first and ignores invalid/oversized data', () => {
    const step = {};
    expect(rememberRequestData(step, '{"id":1}', 'Send', 100)).toBe(true);
    expect(rememberRequestData(step, '{"id":2}', 'Runner', 200)).toBe(true);
    expect(getRequestMemory(step).map((e) => e.data)).toEqual(['{"id":2}', '{"id":1}']);
    expect(getRequestMemory(step)[0].source).toBe('Runner');
    expect(rememberRequestData(step, null)).toBe(false);
    expect(rememberRequestData(step, '')).toBe(false);
  });

  test('deduplicates equivalent JSON and moves it to the front', () => {
    const step = {};
    rememberRequestData(step, '{"a":1,"b":2}', 'Send', 100);
    rememberRequestData(step, '{"b":2,"a":1}', 'Runner', 200);
    expect(getRequestMemory(step)).toHaveLength(1);
    expect(getRequestMemory(step)[0].source).toBe('Runner');
    expect(getRequestMemory(step)[0].timestamp).toBe(200);
  });

  test('caps memory at the limit', () => {
    const step = {};
    for (let i = 0; i < REQUEST_MEMORY_LIMIT + 5; i += 1) {
      rememberRequestData(step, JSON.stringify({ i }), 'Send', i);
    }
    const memory = getRequestMemory(step);
    expect(memory).toHaveLength(REQUEST_MEMORY_LIMIT);
    expect(JSON.parse(memory[0].data)).toEqual({ i: REQUEST_MEMORY_LIMIT + 4 });
  });

  test('clears memory', () => {
    const step = {};
    rememberRequestData(step, '{"x":1}', 'Send', 1);
    clearRequestMemory(step);
    expect(getRequestMemory(step)).toEqual([]);
  });

  test('formats preview pretty JSON and truncates long data', () => {
    expect(formatMemoryPreview('{"a":1}')).toBe('{\n  "a": 1\n}');
    expect(formatMemoryPreview('x'.repeat(20), 5)).toContain('…');
  });
});
