// Parses Runner data from JSON, JSONL/NDJSON or CSV. Pure and unit-tested.

export function detectDelimiter(line) {
  const candidates = [',', ';', '\t'];
  let best = ',';
  let bestCount = -1;
  let inQuotes = false;
  const counts = { ',': 0, ';': 0, '\t': 0 };
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') i += 1;
      else inQuotes = !inQuotes;
      continue;
    }
    if (inQuotes) continue;
    if (counts[char] !== undefined) counts[char] += 1;
  }
  candidates.forEach((candidate) => {
    if (counts[candidate] > bestCount) {
      bestCount = counts[candidate];
      best = candidate;
    }
  });
  return best;
}

export function parseCsv(text, delimiter) {
  const source = String(text == null ? '' : text);
  const sep = delimiter || detectDelimiter(source.replace(/^\uFEFF/, '').split(/\r?\n/)[0] || '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (inQuotes) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') {
      inQuotes = true;
    } else if (char === sep) {
      row.push(field);
      field = '';
    } else if (char === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (char !== '\r') {
      field += char;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  const cleaned = rows.filter((cells) => cells.some((cell) => String(cell).trim() !== ''));
  if (cleaned.length === 0) throw new Error('CSV пуст');
  const header = cleaned[0].map((cell, index) => String(cell).trim() || `column_${index + 1}`);
  if (cleaned.length === 1) throw new Error('В CSV нет строк данных');
  return cleaned.slice(1).map((cells) => {
    const item = {};
    header.forEach((key, index) => {
      item[key] = cells[index] == null ? '' : cells[index];
    });
    return item;
  });
}

export function parseJsonLines(text) {
  const lines = String(text == null ? '' : text)
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '');
  if (lines.length === 0) throw new Error('JSONL пуст');
  const items = [];
  lines.forEach((line, index) => {
    let parsed;
    try {
      parsed = JSON.parse(line);
    } catch (e) {
      throw new Error(`JSONL, строка ${index + 1}: ${e.message}`);
    }
    if (Array.isArray(parsed)) items.push(...parsed);
    else items.push(parsed);
  });
  return items;
}

/**
 * Detects the format and returns an array of objects for Runner.
 * @param {string} text
 * @param {{ fileName?: string }} [options]
 */
export function parseDataText(text, options = {}) {
  const source = String(text == null ? '' : text).replace(/^\uFEFF/, '').trim();
  if (!source) throw new Error('Данные не заполнены');
  const fileName = String(options.fileName || '');
  const isJsonLinesFile = /\.(jsonl|ndjson)$/i.test(fileName);

  if (isJsonLinesFile) return parseJsonLines(source);

  const lines = source.split(/\r?\n/).filter((line) => line.trim() !== '');
  if (lines.length > 1 && lines.every((line) => line.trim().startsWith('{'))) {
    return parseJsonLines(source);
  }

  if (source.startsWith('[') || source.startsWith('{')) {
    let parsed;
    try {
      parsed = JSON.parse(source);
    } catch (e) {
      throw new Error('Ошибка JSON: ' + e.message);
    }
    if (Array.isArray(parsed)) return parsed;
    return [parsed];
  }

  return parseCsv(source);

}
