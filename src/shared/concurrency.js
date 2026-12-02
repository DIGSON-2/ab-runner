// Small concurrency pool: runs tasks with a limit, optionally stopping after
// the first failed task. Kept framework-free for unit tests.

async function mapWithConcurrency(tasks, limit, worker, options = {}) {
  const list = Array.isArray(tasks) ? tasks : [];
  const max = Math.max(1, Math.floor(Number(limit) || 1));
  const signal = options.signal;
  const stopOnError = options.stopOnError === true;
  let index = 0;
  let executed = 0;
  let stopped = false;

  const runWorker = async () => {
    while (!stopped) {
      if (signal?.aborted) return;
      const current = index;
      index += 1;
      if (current >= list.length) return;
      let result;
      try {
        result = await worker(list[current], current);
      } catch {
        executed += 1;
        if (stopOnError) {
          stopped = true;
          return;
        }
        continue;
      }
      executed += 1;
      if (stopOnError && result && result.success === false) {
        stopped = true;
        return;
      }
    }
  };

  const workerCount = Math.min(max, list.length);
  const workers = [];
  for (let i = 0; i < workerCount; i += 1) workers.push(runWorker());
  await Promise.all(workers);
  return { executed, stopped, total: list.length };
}

module.exports = { mapWithConcurrency };
