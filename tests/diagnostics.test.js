const fs = require('fs');
const os = require('os');
const path = require('path');
const { createFileLogger, sanitizeLogText, formatDiagnosticsReport } = require('../src/shared/diagnostics');

describe('sanitizeLogText', () => {
  test('redacts common secret assignments', () => {
    expect(sanitizeLogText('token=abc123')).toBe('token=••••');
    expect(sanitizeLogText('Authorization: Bearer xyz')).toBe('Authorization: ••••');
    expect(sanitizeLogText('password: "secret value"')).toContain('••••');
  });

  test('keeps ordinary text and truncates long lines', () => {
    expect(sanitizeLogText('GET /health 200')).toBe('GET /health 200');
    expect(sanitizeLogText('x'.repeat(5000)).length).toBe(2000);
  });
});

describe('createFileLogger', () => {
  let dir;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ab-logger-'));
  });
  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('writes ordered lines and reads them back', () => {
    const logger = createFileLogger({ dir, fileName: 'test.log' });
    logger.info('App start', { version: '1.0.0' });
    logger.warn('Something', 'happened');
    logger.error(new Error('boom'));
    const tail = logger.readTail(10);
    expect(tail.length).toBe(3);
    expect(tail[0]).toContain('[INFO] App start');
    expect(tail[1]).toContain('[WARN] Something happened');
    expect(tail[2]).toContain('[ERROR] Error: boom');
  });

  test('redacts secrets in log lines', () => {
    const logger = createFileLogger({ dir, fileName: 'test.log' });
    logger.info('request token=supersecret');
    expect(fs.readFileSync(logger.filePath, 'utf8')).toContain('token=••••');
    expect(fs.readFileSync(logger.filePath, 'utf8')).not.toContain('supersecret');
  });

  test('rotates the file when it exceeds maxBytes', () => {
    const logger = createFileLogger({ dir, fileName: 'test.log', maxBytes: 200, maxFiles: 2 });
    for (let i = 0; i < 20; i += 1) logger.info(`line ${i}`, 'x'.repeat(40));
    expect(fs.existsSync(logger.filePath)).toBe(true);
    expect(fs.existsSync(`${logger.filePath}.1`)).toBe(true);
  });

  test('readTail returns an empty list for a missing file', () => {
    const logger = createFileLogger({ dir, fileName: 'missing.log' });
    expect(logger.readTail()).toEqual([]);
  });
});

describe('formatDiagnosticsReport', () => {
  test('contains environment and log sections', () => {
    const text = formatDiagnosticsReport({ version: '1.2.3', platform: 'win32' }, ['[INFO] hello']);
    expect(text).toContain('AB Runner diagnostics');
    expect(text).toContain('version: 1.2.3');
    expect(text).toContain('platform: win32');
    expect(text).toContain('[INFO] hello');
  });

  test('renders an empty log tail', () => {
    expect(formatDiagnosticsReport({}, [])).toContain('(empty)');
  });
});
