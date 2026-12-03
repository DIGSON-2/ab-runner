import { buildValueList, listLineCount } from '../src/renderer/jsonList.js';

describe('buildValueList', () => {
  test('wraps each line in double quotes by default', () => {
    expect(buildValueList('a\nb')).toEqual({ text: '"a"\n"b"', count: 2 });
  });

  test('escapes backslashes, quotes and control characters', () => {
    const result = buildValueList('a\\b\n"quoted"\nline\twith\ttabs');
    expect(result.text).toBe('"a\\\\b"\n"\\"quoted\\""\n"line\\twith\\ttabs"');
  });

  test('supports single and no quotes', () => {
    expect(buildValueList("it's", { quote: 'single' }).text).toBe("'it\\'s'");
    expect(buildValueList('a\nb', { quote: 'none' }).text).toBe('a\nb');
  });

  test('adds a trailing comma to every line', () => {
    expect(buildValueList('a\nb', { trailingComma: true }).text).toBe('"a",\n"b",');
  });

  test('wraps the list in a JSON array', () => {
    expect(buildValueList('a\nb', { wrapArray: true }).text).toBe('[\n"a"\n"b"\n]');
    expect(buildValueList('a\nb', { wrapArray: true, trailingComma: true }).text).toBe('[\n"a",\n"b",\n]');
  });

  test('can disable escaping', () => {
    expect(buildValueList('a"b', { escape: false }).text).toBe('"a"b"');
  });

  test('skips empty lines and trims values', () => {
    expect(buildValueList('  a  \n\n b \n')).toEqual({ text: '"a"\n"b"', count: 2 });
  });

  test('can keep empty lines and skip trimming', () => {
    expect(buildValueList('a\n\n', { keepEmpty: true, trim: false }).count).toBe(3);
    expect(buildValueList(' a ', { trim: false }).text).toBe('" a "');
  });

  test('returns an empty result for empty input', () => {
    expect(buildValueList(' \n \n')).toEqual({ text: '', count: 0 });
  });
});

describe('listLineCount', () => {
  test('counts non-empty lines', () => {
    expect(listLineCount('a\n\n b \n')).toBe(2);
    expect(listLineCount('')).toBe(0);
  });
});
