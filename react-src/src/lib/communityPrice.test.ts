import { describe, expect, it } from 'vitest';
import { resolveMaterialPrice, resolveSellPrice } from '../data/priceStore';
import type { ItemBaseItem, ReleaseData } from '../types';
import {
  aggregate,
  applyOwnSave,
  buildQuery,
  composePriceRows,
  createWriteName,
  defaultSettings,
  effectivePriceRows,
  emptyCache,
  mergeCache,
  missingScope,
  needsRefresh,
  normalizeWriteName,
  parseCache,
  parseSettings,
  parseShareString,
  replaceCache,
  shareString,
  uploadItems,
  withSelf,
  toCommunityRows,
  type CommunityRow,
  type CommunitySettings,
} from './communityPrice';

const A = `s_${'a'.repeat(32)}`;
const B = `s_${'b'.repeat(32)}`;
const C = `s_${'c'.repeat(32)}`;

const settings = (patch: Partial<CommunitySettings> = {}): CommunitySettings => ({
  ...defaultSettings(),
  whitelistOnly: true,
  whitelist: [
    { name: 'a', id: A },
    { name: 'b', id: B },
  ],
  ...patch,
});

const rows: CommunityRow[] = [
  [1, A, 0, 0, 100, 10],
  [1, B, 50, 20, 300, 5],
  [1, C, 90, 30, 1000, 30],
];

describe('parseSettings／parseCache', () => {
  it('沒存過或壞掉時用預設', () => {
    expect(parseSettings(null)).toEqual(defaultSettings());
    expect(parseSettings('{')).toEqual(defaultSettings());
    expect(parseCache('{')).toEqual(emptyCache());
  });
  it('不合法的欄位各自退回預設，其他保留', () => {
    const parsed = parseSettings(
      JSON.stringify({
        enabled: true,
        order: ['market', 'market', 'custom'],
        method: 'x',
        readCode: 'nope',
        whitelist: [{ name: 'a', id: A }, { name: 'b' }, { id: B }],
      }),
    );
    expect(parsed.enabled).toBe(true);
    expect(parsed.order).toEqual(['custom', 'market', 'community']);
    expect(parsed.method).toBe('median');
    expect(parsed.readCode).toBe('');
    expect(parsed.whitelist).toEqual([{ name: 'a', id: A }]);
  });
});

describe('白名單的自己與上傳內容', () => {
  it('預設不限白名單', () => {
    expect(defaultSettings().whitelistOnly).toBe(false);
  });
  it('有讀取代碼時白名單一定有自己；已在清單中就保留位置', () => {
    const added = withSelf(settings({ writeName: 'me-7k2qm9', readCode: C }));
    expect(added.whitelist[0]).toEqual({ name: 'me', id: C });
    const kept = settings({ readCode: B });
    expect(withSelf(kept)).toBe(kept);
    expect(parseSettings(JSON.stringify({ writeName: 'me-7k2qm9', readCode: C, whitelist: [] })).whitelist).toEqual([{ name: 'me', id: C }]);
  });
  it('只上傳買賣價：自訂價、不合法的值與全 0 列略過', () => {
    expect(uploadItems([[1, 10, 0, 99], [2, 0, 0, 50], [3, -5, 7, 0], [4, 1e13, 0, 0]])).toEqual([
      [1, 10, 0],
      [3, 0, 7],
    ]);
  });
});

describe('aggregate', () => {
  const price = (patch: Partial<CommunitySettings>) => aggregate(rows, settings(patch)).get(1);

  it('只看白名單時排除其他人；買賣各自取', () => {
    expect(price({ method: 'median' })).toEqual({ buy: 50, sell: 200, savers: 2 });
    expect(price({ method: 'average' })).toEqual({ buy: 50, sell: 200, savers: 2 });
  });
  it('priority：第一人沒有的那一邊往下找', () => {
    expect(price({ method: 'priority' })).toEqual({ buy: 50, sell: 100, savers: 2 });
  });
  it('latest：取更新時間最新的', () => {
    expect(price({ method: 'latest' })).toEqual({ buy: 50, sell: 100, savers: 2 });
  });
  it('不看白名單時用所有人，priority 當作中位數', () => {
    expect(price({ method: 'priority', whitelistOnly: false })).toEqual({ buy: 70, sell: 300, savers: 3 });
  });
  it('白名單是空的就沒有社群價', () => {
    expect(aggregate(rows, settings({ whitelist: [] })).size).toBe(0);
  });
});

describe('composePriceRows', () => {
  const itemBase = [{ b_i: 1, name: 'x', params: { price: 7 } }] as unknown as ItemBaseItem[];
  const data = { itemBase, npcBase: [] } as unknown as ReleaseData;
  const community = new Map([[1, { buy: 0, sell: 200, savers: 1 }]]);

  it('買賣各自照順序找第一個有值的來源', () => {
    const [row] = composePriceRows([[1, 10, 0, 30]], community, ['community', 'market', 'custom']);
    expect(resolveMaterialPrice(1, itemBase, [row])).toEqual({ price: 10, source: 'market' });
    expect(resolveSellPrice(1, data, [row])).toEqual({ price: 200, source: 'community' });
  });
  it('自訂價排第一時蓋過社群價', () => {
    const [row] = composePriceRows([[1, 10, 0, 30]], community, ['custom', 'market', 'community']);
    expect(resolveSellPrice(1, data, [row])).toEqual({ price: 30, source: 'custom' });
  });
  it('只有社群有的道具也會進來；都沒有的那一邊落到 wiki 價', () => {
    const [row] = composePriceRows([], community, ['custom', 'market', 'community']);
    expect(resolveSellPrice(1, data, [row]).source).toBe('community');
    expect(resolveMaterialPrice(1, itemBase, [row])).toEqual({ price: 7, source: 'base' });
  });
  it('沒勾使用社群價時仍照優先序，只是沒有社群價', () => {
    const order = ['community', 'market', 'custom'] as const;
    const [row] = effectivePriceRows([[1, 10, 0, 30]], community, { enabled: false, order: [...order] });
    expect(resolveMaterialPrice(1, itemBase, [row])).toEqual({ price: 10, source: 'market' });
    expect(resolveSellPrice(1, data, [row])).toEqual({ price: 30, source: 'custom' });
    const [on] = effectivePriceRows([[1, 10, 0, 30]], community, { enabled: true, order: [...order] });
    expect(resolveSellPrice(1, data, [on])).toEqual({ price: 200, source: 'community' });
  });
  it('不改動本機價格列', () => {
    const own: [number, number, number, number][] = [[1, 10, 0, 30]];
    composePriceRows(own, community, ['community', 'market', 'custom']);
    expect(own).toEqual([[1, 10, 0, 30]]);
  });
});

describe('快取', () => {
  it('missingScope 只回快取沒抓過的人', () => {
    const cache = replaceCache(emptyCache(), [A], [], 100);
    expect(missingScope(cache, settings())).toEqual([B]);
    expect(missingScope(cache, settings({ whitelistOnly: false }))).toBe('all');
    expect(missingScope(replaceCache(emptyCache(), 'all', [], 1), settings())).toBeNull();
    expect(missingScope(emptyCache(), settings({ whitelist: [] }))).toBeNull();
  });
  it('補抓併進現有快取，不動手動重抓的冷卻與整份的抓取時間', () => {
    const cache = replaceCache(emptyCache(), [A], [rows[0]], 100);
    const merged = mergeCache(cache, [B], [rows[1]], 200);
    expect(merged.rows).toEqual([rows[0], rows[1]]);
    expect(merged.coverage).toEqual([A, B]);
    expect(merged.attemptedAt).toBe(100);
    expect(merged.fetchedAt).toBe(100);
  });
  it('整份先回來、較慢的部分抓取後回來：只換掉那幾個人的列', () => {
    const full = mergeCache(emptyCache(), 'all', [rows[0], rows[1]], 100);
    const late = mergeCache(full, [B], [], 200);
    expect(late.rows).toEqual([rows[0]]);
    expect(late.coverage).toBe('all');
    expect(late.fetchedAt).toBe(100);
  });
  it('空的快取不擋一天；有資料時超過一天才重抓', () => {
    const day = 24 * 60 * 60 * 1000;
    expect(needsRefresh(replaceCache(emptyCache(), 'all', [], 1000), 2000)).toBe(true);
    const filled = replaceCache(emptyCache(), 'all', [rows[0]], 1000);
    expect(needsRefresh(filled, 1000 + day)).toBe(false);
    expect(needsRefresh(filled, 1001 + day)).toBe(true);
  });
  it('自己送出後更新快取：0 不蓋舊值', () => {
    const cache = replaceCache(emptyCache(), 'all', [rows[1]], 100);
    const next = applyOwnSave(cache, B, [[1, 0, 400], [2, 5, 0]], 500);
    expect(next.rows).toEqual([[1, B, 50, 20, 400, 500], [2, B, 5, 500, 0, 0]]);
    expect(cache.rows[0][4]).toBe(300);
    expect(applyOwnSave(replaceCache(emptyCache(), [A], [], 1), B, [[1, 1, 1]], 2).rows).toEqual([]);
  });
});

describe('其他', () => {
  it('查詢語法', () => {
    expect(buildQuery('all')).toBe('select A,B,C,D,E,F');
    expect(buildQuery([A, B])).toBe(`select A,B,C,D,E,F where B='${A}' or B='${B}'`);
  });
  it('試算表空白格是 null，轉成 0；沒有代碼的列丟掉', () => {
    expect(toCommunityRows([[1, A, null, null, 5, 9], [2, null, 1, 1, 1, 1]])).toEqual([[1, A, 0, 0, 5, 9]]);
  });
  it('寫入名稱：前綴加 6 碼，丟掉會造成偏差的位元組', () => {
    const bytes = [255, 248, 0, 1, 2, 3, 4, 30];
    expect(createWriteName('Bruce', () => bytes.shift()!)).toBe('Bruce-abcde9');
    expect(createWriteName('')).toMatch(/^mo-[a-hjkmnp-z2-9]{6}$/);
    expect(normalizeWriteName(createWriteName('很'.repeat(30)))).not.toBeNull();
  });
  it('寫入名稱格式', () => {
    expect(normalizeWriteName(' ＢＲＵＣＥ-7K2QM9 ')).toBe('bruce-7k2qm9');
    for (const bad of ['bruce', 'bruce-7k2q', '-7k2qm9', 'bruce-7k2qm0', `${'a'.repeat(21)}-7k2qm9`]) {
      expect(normalizeWriteName(bad)).toBeNull();
    }
  });
  it('分享字串不含寫入尾碼', () => {
    const shared = shareString('bruce-7k2qm9', A);
    expect(shared).toBe(`bruce#${A}`);
    expect(parseShareString(` ${shared} `)).toEqual({ name: 'bruce', id: A });
    expect(parseShareString(A.toUpperCase())).toEqual({ name: '', id: A });
    expect(parseShareString('bruce-7k2qm9')).toBeNull();
  });
});
