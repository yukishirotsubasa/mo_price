import { beforeEach, describe, expect, it } from 'vitest';
import type { ItemBaseItem, NpcBaseItem, PriceRow } from '../types';
import {
  buildPriceMap,
  findPriceConflicts,
  getItemSellPrice,
  getMaterialPrice,
  mergePriceRows,
  mergePriceRowsByChoice,
  parsePriceInput,
  priceRowFromInputs,
  readPriceUpdatedAt,
  resolveMaterialPrice,
  resolveSellPrice,
  resolvePriceRows,
  savePriceEdit,
  writePriceRows,
} from './priceStore';

const itemBase = [
  { b_i: 0, name: 'zero', params: {} },
  { b_i: 1, name: 'priced', params: { price: 100 } },
  { b_i: 2, name: 'free', params: {} },
  { b_i: 3, name: 'spawned', params: { price: 200 } },
] as unknown as ItemBaseItem[];

const npcBase = [
  { b_i: 10, name: 'npc', temp: { content: [{ spawn: true, id: 3 }, { spawn: false, id: 1 }] } },
] as unknown as NpcBaseItem[];

const data = { itemBase, npcBase };

describe('getMaterialPrice', () => {
  it('自訂價 > 0 時優先於市場買價與 item_base 價格', () => {
    const rows: PriceRow[] = [[1, 50, 60, 70]];
    expect(getMaterialPrice(1, itemBase, rows)).toBe(70);
  });

  it('自訂價為 0 時用市場買價', () => {
    const rows: PriceRow[] = [[1, 50, 60, 0]];
    expect(getMaterialPrice(1, itemBase, rows)).toBe(50);
  });

  it('自訂價與買價都是 0 時退回 item_base 價格（不看賣價）', () => {
    const rows: PriceRow[] = [[1, 0, 60, 0]];
    expect(getMaterialPrice(1, itemBase, rows)).toBe(100);
  });

  it('沒有價格列時用 item_base 價格，不套任何倍率', () => {
    expect(getMaterialPrice(1, itemBase, [])).toBe(100);
    expect(getMaterialPrice(3, itemBase, [])).toBe(200);
  });

  it('item_base 沒有價格或找不到物品時為 0', () => {
    expect(getMaterialPrice(2, itemBase, [])).toBe(0);
    expect(getMaterialPrice(999, itemBase, [])).toBe(0);
  });

  it('id 可為字串', () => {
    expect(getMaterialPrice('1', itemBase, [[1, 0, 0, 7]])).toBe(7);
  });
});

describe('getItemSellPrice', () => {
  it('自訂價 > 0 時優先於市場賣價', () => {
    const rows: PriceRow[] = [[1, 50, 60, 70]];
    expect(getItemSellPrice(1, data, rows)).toBe(70);
  });

  it('自訂價為 0 時用市場賣價（不看買價）', () => {
    const rows: PriceRow[] = [[1, 50, 60, 0]];
    expect(getItemSellPrice(1, data, rows)).toBe(60);
  });

  it('自訂價與賣價都是 0 時退回 item_base 價格 ×0.4', () => {
    const rows: PriceRow[] = [[1, 50, 0, 0]];
    expect(getItemSellPrice(1, data, rows)).toBeCloseTo(40);
    expect(getItemSellPrice(1, data, [])).toBeCloseTo(40);
  });

  it('npc_base 中 spawn === true 的物品退回價格改為 ×0.5', () => {
    expect(getItemSellPrice(3, data, [])).toBeCloseTo(100);
  });

  it('spawn 不是 true 的 npc 內容不算特殊物品', () => {
    expect(getItemSellPrice(1, data, [])).toBeCloseTo(40);
  });

  it('item_base 價格為 0 或找不到物品時為 0', () => {
    expect(getItemSellPrice(2, data, [])).toBe(0);
    expect(getItemSellPrice(999, data, [])).toBe(0);
  });
});

describe('價格來源', () => {
  it('材料：custom、market、base、none', () => {
    expect(resolveMaterialPrice(1, itemBase, [[1, 50, 60, 70]])).toEqual({ price: 70, source: 'custom' });
    expect(resolveMaterialPrice(1, itemBase, [[1, 50, 60, 0]])).toEqual({ price: 50, source: 'market' });
    expect(resolveMaterialPrice(1, itemBase, [[1, 0, 60, 0]])).toEqual({ price: 100, source: 'base' });
    expect(resolveMaterialPrice(2, itemBase, [])).toEqual({ price: 0, source: 'none' });
  });

  it('成品：custom、market、npc50、npc40、none', () => {
    expect(resolveSellPrice(1, data, [[1, 50, 60, 70]])).toEqual({ price: 70, source: 'custom' });
    expect(resolveSellPrice(1, data, [[1, 50, 60, 0]])).toEqual({ price: 60, source: 'market' });
    expect(resolveSellPrice(3, data, [])).toEqual({ price: 100, source: 'npc50' });
    expect(resolveSellPrice(1, data, [])).toEqual({ price: 40, source: 'npc40' });
    expect(resolveSellPrice(2, data, [])).toEqual({ price: 0, source: 'none' });
  });
});

describe('Map 查價與線性查價', () => {
  const rows: PriceRow[] = [
    [1, 50, 60, 0],
    [1, 999, 999, 999],
    [3, 0, 0, 5],
    [2, 0, 0, 0],
  ];

  it('同一 id 有多列時兩者都取第一列', () => {
    expect(buildPriceMap(rows).get(1)).toBe(rows[0]);
  });

  it('所有物品的材料價、成品價、來源都相同', () => {
    const map = buildPriceMap(rows);
    for (const id of [0, 1, 2, 3, 999]) {
      expect(resolveMaterialPrice(id, itemBase, map)).toEqual(resolveMaterialPrice(id, itemBase, rows));
      expect(resolveSellPrice(id, data, map)).toEqual(resolveSellPrice(id, data, rows));
    }
  });
});

describe('就地調價：輸入值轉價格列', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('parsePriceInput：空白為 0、千分位可解析、非數字或負數為 null', () => {
    expect(parsePriceInput('')).toBe(0);
    expect(parsePriceInput(' 1,234 ')).toBe(1234);
    expect(parsePriceInput('12.5')).toBe(12.5);
    expect(parsePriceInput('abc')).toBeNull();
    expect(parsePriceInput('-1')).toBeNull();
  });

  it('priceRowFromInputs 依序為 id、買價、賣價、自訂價', () => {
    expect(priceRowFromInputs(7, { marketBuy: 1, marketSell: 2, customPrice: 3 })).toEqual([7, 1, 2, 3]);
  });

  it('新物品加在最後，並寫入 localStorage', () => {
    const rows: PriceRow[] = [[1, 5, 6, 0]];
    const next = savePriceEdit(rows, [2, 10, 20, 0]);
    expect(next).toEqual([
      [1, 5, 6, 0],
      [2, 10, 20, 0],
    ]);
    expect(JSON.parse(localStorage.getItem('price_data') ?? '[]')).toEqual(next);
  });

  it('既有列被覆蓋而不是重複', () => {
    const rows: PriceRow[] = [
      [1, 5, 6, 0],
      [2, 1, 1, 1],
    ];
    const next = savePriceEdit(rows, [1, 0, 0, 99]);
    expect(next).toEqual([
      [1, 0, 0, 99],
      [2, 1, 1, 1],
    ]);
    expect(next.filter((row) => row[0] === 1)).toHaveLength(1);
  });

  it('三欄全為 0 時該物品被移除（狀態與 localStorage 都沒有）', () => {
    const rows: PriceRow[] = [
      [1, 5, 6, 0],
      [2, 1, 1, 1],
    ];
    const next = savePriceEdit(rows, [1, 0, 0, 0]);
    expect(next).toEqual([[2, 1, 1, 1]]);
    expect(JSON.parse(localStorage.getItem('price_data') ?? '[]')).toEqual([[2, 1, 1, 1]]);
  });

  it('本來就沒有的物品存全 0：不新增', () => {
    expect(savePriceEdit([[2, 1, 1, 1]], [9, 0, 0, 0])).toEqual([[2, 1, 1, 1]]);
  });
});

describe('價格衝突與逐筆合併', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  const oldRows: PriceRow[] = [
    [1, 100, 0, 0],
    [2, 5, 6, 7],
    [3, 1, 1, 1],
  ];

  it('新增列不算衝突；與舊列完全相同也不算', () => {
    expect(findPriceConflicts([[9, 1, 1, 1], [2, 5, 6, 7]], oldRows)).toEqual([]);
  });

  it('買價、賣價、自訂價任一不同才算衝突', () => {
    expect(findPriceConflicts([[2, 9, 6, 7]], oldRows)).toHaveLength(1);
    expect(findPriceConflicts([[2, 5, 9, 7]], oldRows)).toHaveLength(1);
    expect(findPriceConflicts([[2, 5, 6, 9]], oldRows)).toHaveLength(1);
  });

  it('衝突列同時帶舊列與新列', () => {
    expect(findPriceConflicts([[1, 999, 0, 0]], oldRows)).toEqual([
      { itemId: 1, oldRow: [1, 100, 0, 0], newRow: [1, 999, 0, 0] },
    ]);
  });

  const incoming: PriceRow[] = [
    [1, 999, 0, 0],
    [2, 50, 6, 7],
    [9, 4, 4, 4],
  ];

  it('逐筆選擇：選新的用新值、選舊的保留舊值，新增列加入，只在舊資料的列保留', () => {
    const merged = resolvePriceRows(incoming, oldRows, (id) => id === 1);
    expect(merged).toEqual([
      [3, 1, 1, 1],
      [1, 999, 0, 0],
      [2, 5, 6, 7],
      [9, 4, 4, 4],
    ]);
  });

  it('全部套用新的、全部保留舊的與逐筆全選結果相同', () => {
    expect(mergePriceRows(incoming, oldRows, true)).toEqual(
      mergePriceRowsByChoice(incoming, oldRows, { 1: 'new', 2: 'new' }),
    );
    expect(mergePriceRows(incoming, oldRows, false)).toEqual(
      mergePriceRowsByChoice(incoming, oldRows, { 1: 'old', 2: 'old' }),
    );
    expect(mergePriceRows(incoming, oldRows, false)).toEqual([[3, 1, 1, 1], [1, 100, 0, 0], [2, 5, 6, 7], [9, 4, 4, 4]]);
  });

  it('未列在選擇裡的衝突列保留舊值', () => {
    const merged = mergePriceRowsByChoice(incoming, oldRows, { 2: 'new' });
    expect(merged.find((row) => row[0] === 1)).toEqual([1, 100, 0, 0]);
    expect(merged.find((row) => row[0] === 2)).toEqual([2, 50, 6, 7]);
  });

  it('三欄全 0 的列依 writePriceRows 既有行為被濾掉', () => {
    writePriceRows([[1, 5, 5, 5], [2, 0, 0, 0]]);
    expect(JSON.parse(localStorage.getItem('price_data') ?? '[]')).toEqual([[1, 5, 5, 5]]);
    const merged = mergePriceRowsByChoice([[2, 0, 0, 0], [1, 0, 0, 3]], [[1, 5, 5, 5]], { 1: 'new' });
    expect(merged).toContainEqual([2, 0, 0, 0]);
    expect(JSON.parse(localStorage.getItem('price_data') ?? '[]')).toEqual([[1, 0, 0, 3]]);
  });
});

describe('price_data_updated_at', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('沒寫入過為 null', () => {
    expect(readPriceUpdatedAt()).toBeNull();
  });

  it('writePriceRows 寫入毫秒時間戳', () => {
    const before = Date.now();
    writePriceRows([[1, 1, 1, 1]]);
    const stored = Number(localStorage.getItem('price_data_updated_at'));
    expect(stored).toBeGreaterThanOrEqual(before);
    expect(readPriceUpdatedAt()).toBe(stored);
  });

  it('值壞掉時為 null', () => {
    localStorage.setItem('price_data_updated_at', 'abc');
    expect(readPriceUpdatedAt()).toBeNull();
  });
});
