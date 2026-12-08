import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { queryGoogleSheet } from './googleSheet';

// 元件載好後會一直沿用同一個物件，所以用旗標切換行為，不能換掉整個 google
function fakeGoogle(options: { loads: boolean; replies: boolean }) {
  (window as any).google = {
    charts: {
      load() {},
      setOnLoadCallback(callback: () => void) {
        if (options.loads) setTimeout(callback, 0);
      },
    },
    visualization: {
      Query: class {
        send(callback: (response: unknown) => void) {
          if (!options.replies) return;
          callback({ isError: () => false, getDataTable: () => ({ getNumberOfRows: () => 1, getValue: (_r: number, c: number) => c }) });
        }
      },
    },
  };
}

describe('queryGoogleSheet 逾時', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    delete (window as any).google;
  });

  const expectTimeout = async () => {
    const expectation = expect(queryGoogleSheet('id', 'sheet=x', 2)).rejects.toThrow('timeout');
    // 元件載入的回呼本身佔一點假時間，多推一秒
    await vi.advanceTimersByTimeAsync(21_000);
    await expectation;
  };

  it('元件載不起來、查詢沒回應都會逾時，之後可以重試成功', async () => {
    const behaviour = { loads: false, replies: true };
    fakeGoogle(behaviour);
    await expectTimeout();

    Object.assign(behaviour, { loads: true, replies: false });
    await expectTimeout();

    behaviour.replies = true;
    const result = queryGoogleSheet('id', 'sheet=x', 2);
    await vi.advanceTimersByTimeAsync(0);
    await expect(result).resolves.toEqual([[0, 1]]);
  });
});
