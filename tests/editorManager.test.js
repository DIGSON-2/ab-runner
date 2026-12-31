import {
  HUGE_TEXT_LIMIT,
  LARGE_TEXT_LIMIT,
  getEditorFeatureOptions,
  isLargeEditorText,
} from '../src/renderer/editorManager.js';

describe('editor performance options', () => {
  test('detects large documents and long single lines', () => {
    expect(isLargeEditorText('x'.repeat(LARGE_TEXT_LIMIT))).toBe(false);
    expect(isLargeEditorText('x'.repeat(LARGE_TEXT_LIMIT + 1))).toBe(true);

    const longLine = getEditorFeatureOptions('x'.repeat(70_000), { name: 'javascript', json: true });
    expect(longLine.mode).toBe('text');
    expect(longLine.lineWrapping).toBe(false);
    expect(longLine.foldGutter).toBe(false);
    expect(longLine.matchBrackets).toBe(false);

    const normal = getEditorFeatureOptions('{\n  "a": 1\n}', { name: 'javascript', json: true });
    expect(normal.mode).toEqual({ name: 'javascript', json: true });
    expect(normal.lineWrapping).toBe(true);
    expect(normal.foldGutter).toBe(true);
  });

  test('huge text threshold is above the plain editor threshold', () => {
    expect(HUGE_TEXT_LIMIT).toBeGreaterThan(LARGE_TEXT_LIMIT);
  });
});
