// File logger and diagnostics report for the main process. Kept Electron-free
// so rotation and redaction can be unit tested.

const fs = require('fs');
const path = require('path');

function sanitizeLogText(value) {
  const text = String(value == null ? '' : value);
  return text
    .replace(/(authorization|cookie|set-cookie)(\s*[=:]\s*)[^\r\n]*/gi, '$1$2••••')
    .replace(/(token|password|passwd|secret|api[_-]?key)(\s*[=:]\s*)("[^"]*"|'[^']*'|[^\s&,;]+)/gi, '$1$2••••')
    .slice(0, 2000);
}

function formatArg(value) {
  if (value instanceof Error) return value.stack || value.message;
  if (value && typeof value === 'object') {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

function createFileLogger(options = {}) {
  const dir = options.dir;
  const fileName = options.fileName || 'ab-runner.log';
  const maxBytes = Number(options.maxBytes) || 2 * 1024 * 1024;
  const maxFiles = Math.max(1, Number(options.maxFiles) || 2);
  try {
    fs.mkdirSync(dir, { recursive: true });
  } catch {
    /* logging must not break the app */
  }
  const filePath = path.join(dir, fileName);
  let size = 0;
  try {
    size = fs.statSync(filePath).size;
  } catch {
    size = 0;
  }

  const rotate = () => {
    if (size <= maxBytes) return;
    try {
      for (let index = maxFiles - 1; index >= 1; index -= 1) {
        const from = `${filePath}.${index}`;
        const to = `${filePath}.${index + 1}`;
        if (fs.existsSync(from)) {
          try {
            fs.renameSync(from, to);
          } catch {
            /* ignore */
          }
        }
      }
      if (fs.existsSync(filePath)) {
        try {
          fs.renameSync(filePath, `${filePath}.1`);
        } catch {
          /* ignore */
        }
      }
    } finally {
      size = 0;
    }
  };

  const write = (level, args) => {
    const message = args.map(formatArg).join(' ');
    const line = `[${new Date().toISOString()}] [${level}] ${sanitizeLogText(message).replace(/\r?\n/g, ' | ')}\n`;
    try {
      rotate();
      fs.appendFileSync(filePath, line, 'utf8');
      size += Buffer.byteLength(line, 'utf8');
    } catch {
      /* logging must never break the app */
    }
  };

  return {
    dir,
    filePath,
    info: (...args) => write('INFO', args),
    warn: (...args) => write('WARN', args),
    error: (...args) => write('ERROR', args),
    readTail(limit = 200) {
      try {
        const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/).filter(Boolean);
        return lines.slice(-Math.max(1, limit));
      } catch {
        return [];
      }
    },
  };
}

function formatDiagnosticsReport(info, logTail = []) {
  const lines = [
    'AB Runner diagnostics',
    `generated: ${new Date().toISOString()}`,
    '',
    'Environment',
    ...Object.keys(info || {}).map((key) => `${key}: ${sanitizeLogText(typeof info[key] === 'object' ? JSON.stringify(info[key]) : info[key])}`),
    '',
    'Log tail',
    ...(Array.isArray(logTail) && logTail.length ? logTail : ['(empty)']),
    '',
  ];
  return lines.join('\n');
}

module.exports = { createFileLogger, sanitizeLogText, formatDiagnosticsReport };
