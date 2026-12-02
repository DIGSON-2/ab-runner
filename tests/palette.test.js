import { filterCommandItems, clampContextMenuPosition, movePaletteSelection } from '../src/renderer/palette.js';

const items = [
  { label: 'Новый запрос', hint: 'Ctrl+N', group: 'Действия' },
  { label: 'История', group: 'Действия', keywords: 'history log' },
  { label: 'Коллекция: Report', group: 'Коллекции', keywords: 'report' },
];

describe('filterCommandItems', () => {
  test('returns everything for an empty query', () => {
    expect(filterCommandItems(items, '')).toEqual(items);
    expect(filterCommandItems(items, '   ')).toEqual(items);
  });

  test('matches label, hint, group and keywords case-insensitively', () => {
    expect(filterCommandItems(items, 'запрос')).toEqual([items[0]]);
    expect(filterCommandItems(items, 'ctrl')).toEqual([items[0]]);
    expect(filterCommandItems(items, 'ДЕЙСТВИЯ')).toEqual(items.slice(0, 2));
    expect(filterCommandItems(items, 'log')).toEqual([items[1]]);
  });

  test('returns an empty list when nothing matches', () => {
    expect(filterCommandItems(items, 'zzz')).toEqual([]);
  });
});

describe('clampContextMenuPosition', () => {
  test('keeps the menu inside the viewport', () => {
    expect(clampContextMenuPosition({ x: 10, y: 20, width: 100, height: 80, viewportWidth: 800, viewportHeight: 600 })).toEqual({
      left: 10,
      top: 20,
    });
    expect(clampContextMenuPosition({ x: 780, y: 590, width: 100, height: 80, viewportWidth: 800, viewportHeight: 600 })).toEqual({
      left: 692,
      top: 512,
    });
  });

  test('never goes negative on tiny viewports', () => {
    expect(clampContextMenuPosition({ x: -20, y: -5, width: 100, height: 80, viewportWidth: 90, viewportHeight: 70 })).toEqual({
      left: 8,
      top: 8,
    });
  });
});

describe('movePaletteSelection', () => {
  test('wraps around both ends', () => {
    expect(movePaletteSelection(0, 1, 3)).toBe(1);
    expect(movePaletteSelection(2, 1, 3)).toBe(0);
    expect(movePaletteSelection(0, -1, 3)).toBe(2);
  });

  test('handles an empty list', () => {
    expect(movePaletteSelection(0, 1, 0)).toBe(0);
  });
});
