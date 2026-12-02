import { parseDataText, parseCsv, parseJsonLines, detectDelimiter } from '../src/renderer/dataImport.js';

describe('detectDelimiter', () => {
  test('picks comma, semicolon or tab', () => {
    expect(detectDelimiter('a,b,c')).toBe(',');
    expect(detectDelimiter('a;b;c')).toBe(';');
    expect(detectDelimiter('a\tb\tc')).toBe('\t');
    expect(detectDelimiter('"a,b";c')).toBe(';');
  });
});

describe('parseCsv', () => {
  test('parses header and rows', () => {
    expect(parseCsv('id,name\n1,Alice\n2,Bob')).toEqual([
      { id: '1', name: 'Alice' },
      { id: '2', name: 'Bob' },
    ]);
  });

  test('handles quoted commas, escaped quotes and newlines', () => {
    const csv = 'id,note\n1,"a,b"\n2,"line1\nline2"\n3,"say ""hi"""';
    expect(parseCsv(csv)).toEqual([
      { id: '1', note: 'a,b' },
      { id: '2', note: 'line1\nline2' },
      { id: '3', note: 'say "hi"' },
    ]);
  });

  test('supports semicolon, tab, BOM and CRLF', () => {
    expect(parseCsv('\uFEFFid;name\r\n1;A\r\n')).toEqual([{ id: '1', name: 'A' }]);
    expect(parseCsv('id\tname\n1\tA')).toEqual([{ id: '1', name: 'A' }]);
  });

  test('fills missing cells and skips empty lines', () => {
    expect(parseCsv('a,b\n1\n\n2,3')).toEqual([
      { a: '1', b: '' },
      { a: '2', b: '3' },
    ]);
  });

  test('rejects empty CSV and header-only CSV', () => {
    expect(() => parseCsv('')).toThrow('CSV пуст');
    expect(() => parseCsv('a,b')).toThrow('нет строк данных');
  });
});

describe('parseJsonLines', () => {
  test('parses one object per line and flattens arrays', () => {
    expect(parseJsonLines('{"id":1}\n{"id":2}')).toEqual([{ id: 1 }, { id: 2 }]);
    expect(parseJsonLines('[{"id":1},{"id":2}]')).toEqual([{ id: 1 }, { id: 2 }]);
  });

  test('reports the broken line number', () => {
    expect(() => parseJsonLines('{"id":1}\nnope')).toThrow('строка 2');
  });
});

describe('parseDataText', () => {
  test('parses JSON arrays and single objects', () => {
    expect(parseDataText('[{"id":1}]')).toEqual([{ id: 1 }]);
    expect(parseDataText('{"id":1}')).toEqual([{ id: 1 }]);
  });

  test('parses JSONL by extension and by content', () => {
    expect(parseDataText('{"id":1}\n{"id":2}', { fileName: 'data.jsonl' })).toEqual([{ id: 1 }, { id: 2 }]);
    expect(parseDataText('{"id":1}\n{"id":2}')).toEqual([{ id: 1 }, { id: 2 }]);
  });

  test('falls back to CSV', () => {
    expect(parseDataText('id,name\n1,A')).toEqual([{ id: '1', name: 'A' }]);
  });

  test('rejects empty input and broken JSON', () => {
    expect(() => parseDataText('   ')).toThrow('не заполнены');
    expect(() => parseDataText('[{"id":1}')).toThrow('Ошибка JSON');
  });
});
