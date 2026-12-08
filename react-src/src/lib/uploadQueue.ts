/**
 * 社群價的上傳佇列。腳本限制同一名稱兩次寫入的間隔，所以連點多個單項上傳時先排隊，
 * 間隔到了一次送出；超過單次上限就分批。
 */
export type UploadItem = [itemId: number, buy: number, sell: number];

interface Job<R> {
  ids: Set<number>;
  total: number;
  resolve: (result: R & { saved: number }) => void;
  reject: (error: unknown) => void;
}

export function createUploadQueue<R extends object>(options: {
  send: (items: UploadItem[]) => Promise<R>;
  gapMs: number;
  batchSize: number;
  /** 還沒送出的道具數有變化時呼叫 */
  onPending: (count: number) => void;
}) {
  const { send, gapMs, batchSize, onPending } = options;
  const pending = new Map<number, UploadItem>();
  let jobs: Job<R>[] = [];
  let sending = 0;
  let running = false;
  let lastSent = 0;
  const report = () => onPending(pending.size + sending);

  const drain = async () => {
    running = true;
    while (pending.size) {
      const wait = lastSent + gapMs - Date.now();
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
      const batch = [...pending.values()].slice(0, batchSize);
      if (!batch.length) break;
      batch.forEach(([id]) => pending.delete(id));
      sending = batch.length;
      try {
        const result = await send(batch);
        for (const job of jobs) {
          // 送出期間又被排進來的道具要等下一批
          for (const [id] of batch) if (!pending.has(id)) job.ids.delete(id);
        }
        jobs.filter((job) => !job.ids.size).forEach((job) => job.resolve({ ...result, saved: job.total }));
        jobs = jobs.filter((job) => job.ids.size);
      } catch (error) {
        const failed = jobs.filter((job) => batch.some(([id]) => job.ids.has(id)));
        jobs = jobs.filter((job) => !failed.includes(job));
        // 失敗工作剩下的道具不再送，除非別的工作也要
        for (const id of [...pending.keys()]) if (!jobs.some((job) => job.ids.has(id))) pending.delete(id);
        failed.forEach((job) => job.reject(error));
      }
      sending = 0;
      lastSent = Date.now();
      report();
    }
    running = false;
  };

  return {
    push(items: UploadItem[]): Promise<R & { saved: number }> {
      return new Promise((resolve, reject) => {
        if (!items.length) {
          reject(new Error('invalid'));
          return;
        }
        for (const [id, buy, sell] of items) {
          // 0 代表不更新那一邊，不能蓋掉佇列裡已有的值
          const queued = pending.get(id);
          pending.set(id, [id, buy || queued?.[1] || 0, sell || queued?.[2] || 0]);
        }
        const ids = new Set(items.map(([id]) => id));
        jobs.push({ ids, total: ids.size, resolve, reject });
        report();
        if (!running) void drain();
      });
    },
    /** 丟掉還沒送出的（換寫入名稱時用） */
    clear() {
      const dropped = jobs;
      jobs = [];
      pending.clear();
      report();
      dropped.forEach((job) => job.reject(new Error('cancelled')));
    },
  };
}
