// apps-script/Admin.js 與 Code.js 同一個全域範圍，在假的 Apps Script 服務上跑
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (file: string) => readFileSync(path.resolve(__dirname, '../../../apps-script', file), 'utf-8');
const code = read('Code.js');
const admin = read('Admin.js');

const A = `s_${'a'.repeat(32)}`;
const B = `s_${'b'.repeat(32)}`;
const C = `s_${'c'.repeat(32)}`;
const HEADER = ['item_id', 'saver_id', 'buy', 'buy_at', 'sell', 'sell_at'];

function load(rows: unknown[][], target: { code?: string; itemId?: string } = {}) {
  const table: unknown[][] = [[...HEADER], ...rows.map((row) => [...row])];
  const backup: unknown[][] = [];
  const log: string[] = [];
  const lock = { busy: false, held: false };
  const makeSheet = (data: unknown[][]) => {
    let maxRows = Math.max(data.length, 3);
    return {
      // 清空的列不算在最後一列
      getLastRow: () => data.reduce((last, row, i) => (row.some((cell) => cell !== '') ? i + 1 : last), 0),
      getMaxRows: () => maxRows,
      insertRowsAfter: (_after: number, count: number) => {
        maxRows += count;
      },
      setName: () => {},
      getRange: (row: number, col: number, numRows: number, numCols: number) => {
        if (numRows < 1 || row + numRows - 1 > maxRows) throw new Error('out of bounds');
        return {
          getValues: () => data.slice(row - 1, row - 1 + numRows).map((line) => line.slice(col - 1, col - 1 + numCols)),
          setValues: (values: unknown[][]) => {
            values.forEach((line, i) => {
              data[row - 1 + i] = [...line];
            });
          },
          clearContent: () => {
            for (let i = 0; i < numRows; i += 1) data[row - 1 + i] = Array(numCols).fill('');
          },
        };
      },
    };
  };
  const sheet = makeSheet(table);
  const globals = {
    SpreadsheetApp: {
      openById: () => ({ getSheetByName: () => sheet }),
      create: () => ({ getSheets: () => [makeSheet(backup)], getUrl: () => 'https://example/backup' }),
      flush: () => {},
    },
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => 'x' }) },
    LockService: {
      getScriptLock: () => ({
        tryLock: () => !lock.busy && (lock.held = true),
        releaseLock: () => {
          lock.held = false;
        },
      }),
    },
    Utilities: { formatDate: () => '2026-12-08 1200' },
    Session: { getScriptTimeZone: () => 'Asia/Taipei' },
    console: { log: (line: string) => log.push(line), error: () => {} },
  };
  let source = admin;
  if (target.code !== undefined) source = source.replace("const TARGET_CODE = '';", `const TARGET_CODE = ${JSON.stringify(target.code)};`);
  if (target.itemId !== undefined) source = source.replace('const TARGET_ITEM_ID = null;', `const TARGET_ITEM_ID = ${target.itemId};`);
  const names = Object.keys(globals);
  const script = new Function(
    ...names,
    `${code}\n${source}\nreturn { adminListSavers, adminPreviewDelete, adminDelete, adminBackup };`,
  )(...names.map((name) => globals[name as keyof typeof globals])) as Record<
    'adminListSavers' | 'adminPreviewDelete' | 'adminDelete' | 'adminBackup',
    () => void
  >;
  const data = () => table.slice(1).filter((row) => row[0] !== '').map((row) => [row[0], row[1]]);
  return { script, table, backup, log, lock, data };
}

const rows = [
  [1, A, 100, 10, 200, 10],
  [1, B, 110, 20, 210, 20],
  [1, C, 5000, 30, 2, 30],
  [2, A, 7, 40, '', ''],
  [2, C, 8, 50, '', ''],
];

describe('apps-script/Admin.js', () => {
  it('清單：可疑價格多的人排前面；三人以上時亂填值不會連累正常的人', () => {
    const env = load(rows);
    env.script.adminListSavers();
    const text = env.log.join('\n');
    expect(env.log[1]).toContain(C);
    expect(env.log[1]).toContain('可疑 2');
    expect(text).toContain('道具 1 買價 5000（比較基準 110）');
    expect(text).toContain('道具 1 賣價 2（比較基準 200）');
    expect(text).toContain(`${A}｜道具 2｜`);
    expect(env.log.filter((line) => line.includes('可疑 0'))).toHaveLength(2);
  });

  it('清單：只有兩人且差很多時兩邊都標出來', () => {
    const env = load([[1, A, 100, 1, '', ''], [1, B, 9000, 1, '', '']]);
    env.script.adminListSavers();
    expect(env.log.filter((line) => line.includes('可疑 1'))).toHaveLength(2);
  });

  it('預覽不改資料', () => {
    const env = load(rows, { code: C });
    env.script.adminPreviewDelete();
    expect(env.log[0]).toContain('符合 2 列');
    expect(env.data()).toHaveLength(5);
  });

  it('刪除某人：其他列往上補，鎖有放掉', () => {
    const env = load(rows, { code: `壞人#${C.toUpperCase()}` });
    env.script.adminDelete();
    expect(env.data()).toEqual([[1, A], [1, B], [2, A]]);
    expect(env.table.slice(4).every((row) => row.every((cell) => cell === ''))).toBe(true);
    expect(env.lock.held).toBe(false);
  });

  it('只填道具 id、或兩者同時指定', () => {
    const byItem = load(rows, { itemId: '1' });
    byItem.script.adminDelete();
    expect(byItem.data()).toEqual([[2, A], [2, C]]);
    const both = load(rows, { code: C, itemId: '2' });
    both.script.adminDelete();
    expect(both.data()).toEqual([[1, A], [1, B], [1, C], [2, A]]);
  });

  it('全部刪光也不出錯', () => {
    const env = load([[1, A, 1, 1, '', '']], { code: A });
    env.script.adminDelete();
    expect(env.data()).toEqual([]);
  });

  it('目標沒填、代碼打錯、道具 id 不是整數都拒絕，資料不動', () => {
    for (const target of [{}, { code: 's_123', itemId: '1' }, { itemId: "'1'" }]) {
      const env = load(rows, target);
      expect(() => env.script.adminDelete()).toThrow();
      expect(env.data()).toHaveLength(5);
    }
  });

  it('有人正在寫入時不動作', () => {
    const env = load(rows, { code: C });
    env.lock.busy = true;
    expect(() => env.script.adminDelete()).toThrow('正在寫入');
    expect(env.data()).toHaveLength(5);
  });

  it('備份含欄名，超過預設列數會先插列', () => {
    const env = load(rows);
    env.script.adminBackup();
    expect(env.backup).toHaveLength(6);
    expect(env.backup[0]).toEqual(HEADER);
    expect(env.log[0]).toContain('已備份 5 列');
  });
});
