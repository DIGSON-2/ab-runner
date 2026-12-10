// Per-step memory of data used in previous sends/runs. Stored on the step so it
// lives next to the request, survives restarts and stays out of the sidebar UI.

export const REQUEST_MEMORY_LIMIT = 20;
export const REQUEST_MEMORY_MAX_CHARS = 50000;

function stableValue(value) {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === 'object') {
    const result = {};
    Object.keys(value)
      .sort()
      .forEach((key) => {
        result[key] = stableValue(value[key]);
      });
    return result;
  }
  return value;
}

function canonical(text) {
  try {
    return JSON.stringify(stableValue(JSON.parse(text)));
  } catch {
    return text;
  }
}

export function rememberRequestData(step, data, source = '', now = Date.now()) {
  if (!step || data == null) return false;
  const text = typeof data === 'string' ? data.trim() : JSON.stringify(data);
  if (!text || text.length > REQUEST_MEMORY_MAX_CHARS) return false;
  if (!Array.isArray(step.dataMemory)) step.dataMemory = [];
  const key = canonical(text);
  const existingIndex = step.dataMemory.findIndex((entry) => canonical(entry.data) === key);
  const entry = {
    id: `memory-${now}-${Math.random().toString(36).slice(2, 8)}`,
    data: text,
    source: source || 'request',
    timestamp: now,
  };
  if (existingIndex !== -1) {
    const [previous] = step.dataMemory.splice(existingIndex, 1);
    entry.id = previous.id || entry.id;
    step.dataMemory.unshift(entry);
  } else {
    step.dataMemory.unshift(entry);
  }
  if (step.dataMemory.length > REQUEST_MEMORY_LIMIT) {
    step.dataMemory.length = REQUEST_MEMORY_LIMIT;
  }
  return true;
}

export function getRequestMemory(step) {
  return Array.isArray(step?.dataMemory) ? step.dataMemory.filter((entry) => entry && typeof entry.data === 'string') : [];
}

export function clearRequestMemory(step) {
  if (!step) return;
  step.dataMemory = [];
}

export function formatMemoryData(data) {
  const text = String(data == null ? '' : data);
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}

export function formatMemoryPreview(data, maxChars = 600) {
  const text = formatMemoryData(data);
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars).trimEnd()}\n…`;
}
