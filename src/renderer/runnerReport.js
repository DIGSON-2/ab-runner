// Runner report helpers: summary, JSON report, CSV export and failed-only rerun.

import { maskUrl } from './redact.js';

function parseResponseData(value) {
  if (!value) return {};
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return {};
  }
}

export function summarizeResults(results) {
  const list = Array.isArray(results) ? results : [];
  const passed = list.filter((item) => item?.success).length;
  const failed = list.length - passed;
  const durations = list
    .map((item) => Number(item?.requestDuration))
    .filter((value) => Number.isFinite(value) && value >= 0);
  const totalDurationMs = durations.reduce((sum, value) => sum + value, 0);
  return {
    total: list.length,
    passed,
    failed,
    totalDurationMs,
    avgDurationMs: durations.length ? Math.round(totalDurationMs / durations.length) : 0,
    successRate: list.length ? Math.round((passed / list.length) * 100) : 0,
  };
}

export function summarizeTests(results) {
  const list = Array.isArray(results) ? results : [];
  let total = 0;
  let passed = 0;
  list.forEach((entry) => {
    const response = parseResponseData(entry?.responseData);
    const tests = Array.isArray(response.tests) ? response.tests : Array.isArray(entry?.responseTests) ? entry.responseTests : [];
    tests.forEach((test) => {
      total += 1;
      if (test?.passed) passed += 1;
    });
  });
  return { total, passed, failed: total - passed };
}
export function buildRunnerReport(results, meta = {}) {
  const list = Array.isArray(results) ? results : [];
  const rows = list.map((entry) => {
    const response = parseResponseData(entry?.responseData);
    return {
      timestamp: entry?.timestamp || '',
      item: entry?.item || '',
      step: entry?.stepName || '',
      success: Boolean(entry?.success),
      status: entry?.status ?? response.status ?? '',
      error: entry?.error || '',
      durationMs: Number(entry?.requestDuration) || Number(response.durationMs) || 0,
      sizeBytes: Number(response.sizeBytes) || 0,
      url: maskUrl(response.url || response.finalUrl || ''),
      redirects: Number(response.redirectCount) || 0,
    };
  });
  return {
    generatedAt: new Date().toISOString(),
    collection: meta.collection || '',
    startedAt: meta.startedAt || '',
    finishedAt: meta.finishedAt || '',
    environment: meta.environment || '',
    summary: summarizeResults(list),
    rows,
  };
}

function csvCell(value) {
  const text = value == null ? '' : String(value);
  if (/[",\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function reportToCsv(report) {
  const rows = Array.isArray(report?.rows) ? report.rows : [];
  const header = [
    'timestamp',
    'item',
    'step',
    'success',
    'status',
    'error',
    'duration_ms',
    'size_bytes',
    'url',
    'redirects',
  ];
  const lines = [header.join(',')];
  rows.forEach((row) => {
    lines.push(
      [
        row.timestamp,
        row.item,
        row.step,
        row.success ? 'true' : 'false',
        row.status,
        row.error,
        row.durationMs,
        row.sizeBytes,
        row.url,
        row.redirects,
      ]
        .map(csvCell)
        .join(','),
    );
  });
  return `${lines.join('\r\n')}\r\n`;
}

/**
 * Returns the original data items that had at least one failed result.
 * Falls back to parsing the stored item JSON when the original list is gone.
 */
export function selectFailedItems(results, items) {
  const list = Array.isArray(results) ? results : [];
  const failedKeys = new Set(list.filter((entry) => !entry?.success).map((entry) => String(entry?.item ?? '')));
  if (failedKeys.size === 0) return [];
  const source = Array.isArray(items) ? items : [];
  const selected = source.filter((item) => failedKeys.has(JSON.stringify(item)));
  if (selected.length > 0) return selected;
  const seen = new Set();
  const parsed = [];
  failedKeys.forEach((key) => {
    if (seen.has(key)) return;
    seen.add(key);
    try {
      parsed.push(JSON.parse(key));
    } catch {
      /* not JSON */
    }
  });
  return parsed;
}

export function reportFileName(collectionName, extension) {
  const safe = String(collectionName || 'report')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 60);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  return `${safe || 'report'}-${stamp}.${extension}`;
}
