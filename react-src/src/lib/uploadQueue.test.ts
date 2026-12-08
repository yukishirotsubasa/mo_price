import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createUploadQueue, type UploadItem } from './uploadQueue';

describe('createUploadQueue', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
  });
  afterEach(() => vi.useRealTimers());

  const setup = (send = vi.fn(async (_items: UploadItem[]) => ({ ok: true }))) => {
    const counts: number[] = [];
    const queue = createUploadQueue({ send, gapMs: 11_000, batchSize: 2, onPending: (count) => counts.push(count) });
    return { send, queue, counts };
  };

  it('第一筆立刻送；間隔內的多次上傳併成一批', async () => {
    const { send, queue, counts } = setup();
    const first = queue.push([[1, 10, 0]]);
    await vi.advanceTimersByTimeAsync(0);
    expect(send).toHaveBeenCalledTimes(1);
    await expect(first).resolves.toMatchObject({ saved: 1 });

    const second = queue.push([[2, 5, 0]]);
    const third = queue.push([[2, 0, 7]]);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(send).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(send).toHaveBeenLastCalledWith([[2, 5, 7]]);
    await expect(second).resolves.toMatchObject({ saved: 1 });
    await expect(third).resolves.toMatchObject({ saved: 1 });
    expect(counts[counts.length - 1]).toBe(0);
  });

  it('超過單次上限分批，全部送完才算完成', async () => {
    const { send, queue } = setup();
    let done = false;
    const job = queue.push([[1, 1, 0], [2, 1, 0], [3, 1, 0]]).then((result) => {
      done = true;
      return result;
    });
    await vi.advanceTimersByTimeAsync(0);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(11_000);
    expect(send.mock.calls.map(([items]) => items.length)).toEqual([2, 1]);
    await expect(job).resolves.toMatchObject({ saved: 3 });
  });

  it('失敗時回報錯誤並丟掉同一工作剩下的道具', async () => {
    const { send, queue } = setup(vi.fn(async () => {
      throw new Error('busy');
    }));
    const job = queue.push([[1, 1, 0], [2, 1, 0], [3, 1, 0]]);
    const expectation = expect(job).rejects.toThrow('busy');
    await vi.advanceTimersByTimeAsync(30_000);
    await expectation;
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('clear 丟掉還沒送出的', async () => {
    const { send, queue } = setup();
    await vi.advanceTimersByTimeAsync(0);
    void queue.push([[1, 1, 0]]);
    await vi.advanceTimersByTimeAsync(0);
    const waiting = queue.push([[2, 1, 0]]);
    const expectation = expect(waiting).rejects.toThrow('cancelled');
    queue.clear();
    await vi.advanceTimersByTimeAsync(30_000);
    await expectation;
    expect(send).toHaveBeenCalledTimes(1);
  });
});
