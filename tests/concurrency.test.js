const { mapWithConcurrency } = require('../src/shared/concurrency');

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

describe('mapWithConcurrency', () => {
  test('runs all tasks and respects the concurrency limit', async () => {
    let active = 0;
    let maxActive = 0;
    const tasks = [1, 2, 3, 4, 5, 6];
    const result = await mapWithConcurrency(tasks, 2, async (task) => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await delay(10);
      active -= 1;
      return { success: true, task };
    });
    expect(result).toEqual({ executed: 6, stopped: false, total: 6 });
    expect(maxActive).toBe(2);
  });

  test('with limit 1 runs strictly sequentially', async () => {
    const order = [];
    await mapWithConcurrency([1, 2, 3], 1, async (task) => {
      order.push(task);
      await delay(5);
      return { success: true };
    });
    expect(order).toEqual([1, 2, 3]);
  });

  test('stops starting new tasks after a failure when stopOnError is set', async () => {
    const started = [];
    const result = await mapWithConcurrency(
      [1, 2, 3, 4, 5, 6],
      2,
      async (task) => {
        started.push(task);
        await delay(10);
        return { success: task !== 2 };
      },
      { stopOnError: true },
    );
    expect(result.stopped).toBe(true);
    expect(result.executed).toBeLessThan(6);
    expect(started.length).toBeLessThan(6);
  });

  test('keeps going after failures without stopOnError', async () => {
    let failures = 0;
    const result = await mapWithConcurrency(
      [1, 2, 3, 4],
      2,
      async (task) => {
        if (task % 2 === 0) {
          failures += 1;
          return { success: false };
        }
        return { success: true };
      },
      { stopOnError: false },
    );
    expect(result.executed).toBe(4);
    expect(result.stopped).toBe(false);
    expect(failures).toBe(2);
  });

  test('stops when the abort signal fires', async () => {
    const controller = new AbortController();
    const result = await mapWithConcurrency(
      [1, 2, 3, 4],
      2,
      async () => {
        controller.abort();
        await delay(5);
        return { success: true };
      },
      { signal: controller.signal },
    );
    expect(result.executed).toBeLessThan(4);
  });

  test('handles an empty task list', async () => {
    expect(await mapWithConcurrency([], 3, async () => ({ success: true }))).toEqual({
      executed: 0,
      stopped: false,
      total: 0,
    });
  });
});
