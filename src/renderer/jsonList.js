// Formats a plain list of values into quoted lines / a JSON array fragment.

export const QUOTE_CHARS = { double: '"', single: "'", none: '' };

function escapeValue(value, quote) {
  let result = String(value)
    .replace(/\\/g, '\\\\')
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(/\t/g, '\\t');
  if (quote === 'double') result = result.replace(/"/g, '\\"');
  if (quote === 'single') result = result.replace(/'/g, "\\'");
  return result;
}

export function buildValueList(input, options = {}) {
  const quote = QUOTE_CHARS[options.quote] === undefined ? 'double' : options.quote;
  const quoteChar = QUOTE_CHARS[quote];
  const escape = options.escape !== false;
  const trailingComma = options.trailingComma === true;
  const wrapArray = options.wrapArray === true;
  const keepEmpty = options.keepEmpty === true;
  const lines = String(input == null ? '' : input).split(/\r?\n/);
  const values = lines
    .map((line) => (options.trim === false ? line : line.trim()))
    .filter((line) => keepEmpty || line.length > 0);
  if (values.length === 0) return { text: '', count: 0 };

  const formatted = values.map((value) => {
    const body = escape ? escapeValue(value, quote) : value;
    const line = `${quoteChar}${body}${quoteChar}`;
    return trailingComma ? `${line},` : line;
  });

  const text = wrapArray ? `[\n${formatted.join('\n')}\n]` : formatted.join('\n');
  return { text, count: values.length };
}

export function listLineCount(input) {
  return String(input == null ? '' : input)
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0).length;
}
