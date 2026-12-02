// Pure helpers for the command palette and context-menu positioning.

export function filterCommandItems(items, query) {
  const list = Array.isArray(items) ? items : [];
  const needle = String(query || '').trim().toLowerCase();
  if (!needle) return list;
  return list.filter((item) => {
    const haystack = [item.label, item.hint, item.group, item.keywords].filter(Boolean).join(' ').toLowerCase();
    return haystack.includes(needle);
  });
}

export function clampContextMenuPosition({ x, y, width, height, viewportWidth, viewportHeight, margin = 8 }) {
  const maxLeft = Math.max(margin, Number(viewportWidth) - Number(width) - margin);
  const maxTop = Math.max(margin, Number(viewportHeight) - Number(height) - margin);
  return {
    left: Math.min(Math.max(Number(x) || 0, margin), maxLeft),
    top: Math.min(Math.max(Number(y) || 0, margin), maxTop),
  };
}

export function movePaletteSelection(index, delta, length) {
  if (!Number.isFinite(length) || length <= 0) return 0;
  const next = (Number(index) || 0) + delta;
  return ((next % length) + length) % length;
}
