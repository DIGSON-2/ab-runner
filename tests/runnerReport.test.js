import {
  summarizeResults,
  buildRunnerReport,
  reportToCsv,
  selectFailedItems,
  reportFileName,
  summarizeTests,
} from '../src/renderer/runnerReport.js';

const results = [
  {
    timestamp: '2026-12-02T10:00:00.000Z',
    item: '{"id":1}',
    stepName: 'Login',
    success: true,
    status: 200,
    error: null,
    requestDuration: 120,
    responseData: JSON.stringify({ status: 200, url: 'https://x.test/login', sizeBytes: 300, redirectCount: 0 }),
  },
  {
    timestamp: '2026-12-02T10:00:01.000Z',
    item: '{"id":2}',
    stepName: 'Login',
    success: false,
    status: 500,
    error: 'boom',
    requestDuration: 80,
    responseData: JSON.stringify({ status: 500, url: 'https://x.test/login', sizeBytes: 50, redirectCount: 2 }),
  },
];

describe('summarizeResults', () => {
  test('counts passed/failed and durations', () => {
    expect(summarizeResults(results)).toEqual({
      total: 2,
      passed: 1,
      failed: 1,
      totalDurationMs: 200,
      avgDurationMs: 100,
      successRate: 50,
    });
  });

  test('handles empty input', () => {
    expect(summarizeResults([])).toEqual({
      total: 0,
      passed: 0,
      failed: 0,
      totalDurationMs: 0,
      avgDurationMs: 0,
      successRate: 0,
    });
  });
});

describe('buildRunnerReport', () => {
  test('builds rows from stored results and response metadata', () => {
    const report = buildRunnerReport(results, { collection: 'Demo', startedAt: 'start', finishedAt: 'end' });
    expect(report.collection).toBe('Demo');
    expect(report.summary.failed).toBe(1);
    expect(report.rows).toHaveLength(2);
    expect(report.rows[0]).toMatchObject({
      item: '{"id":1}',
      step: 'Login',
      success: true,
      status: 200,
      durationMs: 120,
      sizeBytes: 300,
      url: 'https://x.test/login',
    });
    expect(report.rows[1]).toMatchObject({ success: false, status: 500, error: 'boom', redirects: 2 });
  });

  test('tolerates broken responseData', () => {
    const report = buildRunnerReport([{ item: 'x', success: false, responseData: 'not json' }]);
    expect(report.rows[0].status).toBe('');
    expect(report.rows[0].sizeBytes).toBe(0);
  });
});

describe('reportToCsv', () => {
  test('writes a header and escapes commas, quotes and newlines', () => {
    const csv = reportToCsv(
      buildRunnerReport(
        [
          {
            item: '{"id":1}',
            stepName: 'A,B',
            success: true,
            status: 200,
            error: 'say "hi"',
            requestDuration: 10,
            responseData: JSON.stringify({ url: 'https://x.test/a?b=1', sizeBytes: 5 }),
          },
        ],
        { collection: 'Demo' },
      ),
    );
    expect(csv.split('\r\n')[0]).toContain('timestamp,item,step,success,status,error');
    expect(csv).toContain('"A,B"');
    expect(csv).toContain('"say ""hi"""');
  });

  test('ends with a newline and survives an empty report', () => {
    expect(reportToCsv(buildRunnerReport([]))).toMatch(/\r\n$/);
  });
});

describe('selectFailedItems', () => {
  test('returns unique original items with failures', () => {
    const items = [{ id: 1 }, { id: 2 }, { id: 3 }];
    expect(selectFailedItems(results, items)).toEqual([{ id: 2 }]);
  });

  test('returns an empty list when everything passed', () => {
    expect(selectFailedItems([results[0]], [{ id: 1 }])).toEqual([]);
  });

  test('falls back to parsing stored item JSON', () => {
    expect(selectFailedItems(results, undefined)).toEqual([{ id: 2 }]);
  });

  test('deduplicates repeated failed items', () => {
    const repeated = [results[1], results[1]];
    expect(selectFailedItems(repeated, [{ id: 1 }, { id: 2 }])).toEqual([{ id: 2 }]);
  });
});

describe('reportFileName', () => {
  test('sanitizes the collection name and adds a timestamp', () => {
    const name = reportFileName('My/Collection: test', 'csv');
    expect(name).toMatch(/^My-Collection-test-\d{4}-\d{2}-\d{2}T.*\.csv$/);
    expect(name).not.toContain('/');
    expect(name).not.toContain(':');
  });
});

describe('summarizeTests', () => {
  test('counts pm.test results from response data', () => {
    const withTests = [
      { responseData: JSON.stringify({ tests: [{ passed: true }, { passed: false }] }) },
      { responseData: JSON.stringify({ tests: [{ passed: true }] }) },
      { responseData: JSON.stringify({}) },
    ];
    expect(summarizeTests(withTests)).toEqual({ total: 3, passed: 2, failed: 1 });
  });

  test('returns zeros without tests', () => {
    expect(summarizeTests([])).toEqual({ total: 0, passed: 0, failed: 0 });
  });
});