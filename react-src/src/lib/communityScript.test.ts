// apps-script/Code.js 在假的 Apps Script 服務上跑，不連 Google
import { createHmac, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';

const source = readFileSync(path.resolve(__dirname, '../../../apps-script/Code.js'), 'utf-8');

function createFakes() {
  const table: unknown[][] = [];
  let maxRows = 3;
  const properties = new Map<string, string>();
  const cache = new Map<string, string>();
  const lock = { busy: false, held: false };
  const sheet = {
    getLastRow: () => table.length,
    getMaxRows: () => maxRows,
    insertRowsAfter: (_after: number, count: number) => {
      maxRows += count;
    },
    setFrozenRows: () => {},
    getRange: (row: number, col: number, numRows: number, numCols: number) => {
      if (row + numRows - 1 > maxRows) throw new Error('out of bounds');
      return {
        getValues: () => table.slice(row - 1, row - 1 + numRows).map((line) => line.slice(col - 1, col - 1 + numCols)),
        setValues: (values: unknown[][]) => {
          values.forEach((line, i) => {
            table[row - 1 + i] = [...line];
          });
        },
      };
    },
  };
  const spreadsheet = { getId: () => 'sheet-1', getSheetByName: () => sheet, insertSheet: () => sheet };
  const globals = {
    SpreadsheetApp: { getActiveSpreadsheet: () => spreadsheet, openById: () => spreadsheet, flush: () => {} },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (key: string) => properties.get(key) ?? null,
        setProperty: (key: string, value: string) => properties.set(key, value),
      }),
    },
    CacheService: {
      getScriptCache: () => ({ get: (key: string) => cache.get(key) ?? null, put: (key: string, value: string) => cache.set(key, value) }),
    },
    LockService: {
      getScriptLock: () => ({
        tryLock: () => {
          if (lock.busy) return false;
          lock.held = true;
          return true;
        },
        releaseLock: () => {
          lock.held = false;
        },
      }),
    },
    Utilities: {
      Charset: { UTF_8: 'utf-8' },
      getUuid: () => randomUUID(),
      // Apps Script 回傳有號位元組
      computeHmacSha256Signature: (value: string, key: string) =>
        [...new Int8Array(createHmac('sha256', key).update(value, 'utf-8').digest())],
    },
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput: (text: string) => ({ setMimeType: () => ({ text }) }),
    },
  };
  return { globals, table, cache, lock };
}

function load() {
  const fakes = createFakes();
  const names = Object.keys(fakes.globals);
  const script = new Function(...names, `${source}\nreturn { setup, doPost, handleRequest };`)(
    ...names.map((name) => fakes.globals[name as keyof typeof fakes.globals]),
  ) as {
    setup: () => void;
    doPost: (e: unknown) => { text: string };
    handleRequest: (request: unknown, now: number) => any;
  };
  return { ...fakes, script };
}

const ALICE = 'alice-7k2qm9';
const BOB = 'bob-93fdhx';

describe('apps-script/Code.js', () => {
  let env: ReturnType<typeof load>;
  const save = (name: string, items: unknown[], now = 1000) => {
    env.cache.clear();
    return env.script.handleRequest({ action: 'save', name, items }, now);
  };
  const code = (name: unknown) => env.script.handleRequest({ action: 'code', name }, 1);

  beforeEach(() => {
    env = load();
    env.script.setup();
  });

  it('setup 之前回 not_ready', () => {
    expect(load().script.handleRequest({ action: 'code', name: ALICE }, 1)).toEqual({ ok: false, error: 'not_ready' });
  });

  it('code：大小寫、全形、頭尾空白視為同名，中文前綴彼此不同', () => {
    const { saverId } = code(ALICE);
    expect(saverId).toMatch(/^s_[0-9a-f]{32}$/);
    expect(code(' ＡＬＩＣＥ-7K2QM9 ').saverId).toBe(saverId);
    expect(code('小明-7k2qm9').saverId).not.toBe(code('小華-7k2qm9').saverId);
  });

  it('不是「前綴-6 碼」的名稱一律拒收', () => {
    for (const name of ['alice', 'alice-7k2q', '-7k2qm9', 'alice-111111', `${'x'.repeat(21)}-7k2qm9`, 5]) {
      expect(code(name)).toEqual({ ok: false, error: 'invalid' });
      expect(save(name as string, [[1, 1, 1]])).toEqual({ ok: false, error: 'invalid' });
    }
    expect(env.table).toHaveLength(1);
  });

  it('用讀取代碼寫不進原本的人', () => {
    const { saverId } = save(ALICE, [[5, 100, 0]]);
    expect(save(saverId, [[5, 1, 0]])).toEqual({ ok: false, error: 'invalid' });
    expect(save(`${saverId.slice(0, 10)}-7k2qm9`, [[5, 1, 0]]).saverId).not.toBe(saverId);
    expect(env.table[1][2]).toBe(100);
  });

  it('save 只寫代碼，不寫名稱', () => {
    const result = save(ALICE, [[5, 100, 0]], 1000);
    expect(result).toMatchObject({ ok: true, updatedAt: 1000, saved: 1 });
    expect(result.saverId).toBe(code(ALICE).saverId);
    expect(env.table[1]).toEqual([5, result.saverId, 100, 1000, '', '']);
    expect(JSON.stringify(env.table).toLowerCase()).not.toContain('alice');
  });

  it('同人同道具一筆；新蓋舊，0 不蓋舊值與舊時間', () => {
    save(ALICE, [[5, 100, 200]], 1000);
    save(ALICE, [[5, 0, 250]], 2000);
    expect(env.table).toHaveLength(2);
    expect(env.table[1].slice(2)).toEqual([100, 1000, 250, 2000]);
  });

  it('不同人同道具各一筆；超過目前列數時先插入列', () => {
    save(ALICE, [[5, 1, 0], [6, 2, 0]]);
    save(BOB, [[5, 3, 0], [7, 4, 0]]);
    save(ALICE, [[6, 9, 0]]);
    expect(env.table).toHaveLength(5);
    expect(env.table.slice(1).map((row) => [row[0], row[2]])).toEqual([[5, 1], [6, 9], [5, 3], [7, 4]]);
  });

  it('買賣都是 0 的道具不新增列', () => {
    expect(save(ALICE, [[5, 0, 0]])).toMatchObject({ ok: true, saved: 0 });
    expect(env.table).toHaveLength(1);
  });

  it('格式不合回 invalid', () => {
    const bad = [[[5, -1, 0]], [[5, '10', 0]], [[1.5, 1, 1]], [[5, Number.NaN, 0]], 'x', Array(501).fill([1, 1, 1])];
    for (const items of bad) expect(save(ALICE, items as unknown[])).toEqual({ ok: false, error: 'invalid' });
    expect(env.table).toHaveLength(1);
  });

  it('同名冷卻、鎖被占用', () => {
    save(ALICE, [[5, 1, 0]]);
    expect(env.script.handleRequest({ action: 'save', name: ALICE, items: [[5, 2, 0]] }, 2)).toEqual({ ok: false, error: 'cooldown' });
    expect(env.lock.held).toBe(false);
    env.lock.busy = true;
    expect(save(ALICE, [[5, 2, 0]])).toEqual({ ok: false, error: 'busy' });
  });

  it('doPost：不是 JSON 回 invalid', () => {
    expect(JSON.parse(env.script.doPost({ postData: { contents: '{' } }).text)).toEqual({ ok: false, error: 'invalid' });
  });
});
