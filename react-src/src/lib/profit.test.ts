import { describe, expect, it } from 'vitest';
import {
  compareNullsLast,
  computeProfit,
  hasMissingPrice,
  materialBreakdown,
  mergeMissingPrice,
  profitPerXp,
  profitSign,
  sortValue,
} from './profit';

describe('computeProfit', () => {
  it('正：售價 150、成本 100 → 利潤 50', () => {
    expect(computeProfit(150, 100)).toEqual({ profit: 50 });
  });

  it('負：售價 80、成本 100 → 利潤 -20', () => {
    expect(computeProfit(80, 100)).toEqual({ profit: -20 });
  });

  it('零：售價等於成本 → 利潤 0', () => {
    expect(computeProfit(100, 100)).toEqual({ profit: 0 });
  });

  it('成本為 0：利潤照算', () => {
    expect(computeProfit(100, 0)).toEqual({ profit: 100 });
  });

  it('成本為 Infinity（成功率 0）：空值', () => {
    expect(computeProfit(100, Infinity)).toEqual({ profit: null });
  });

  it('缺價格：空值，即使數字看起來可算', () => {
    expect(computeProfit(150, 100, true)).toEqual({ profit: null });
  });
});

describe('profitPerXp', () => {
  it('利潤 100、經驗 4 → 25；負利潤照算', () => {
    expect(profitPerXp(100, 4)).toBe(25);
    expect(profitPerXp(-30, 3)).toBe(-10);
  });

  it('經驗為 0：空值', () => {
    expect(profitPerXp(100, 0)).toBeNull();
  });

  it('利潤為空值或不是有限數字：空值', () => {
    expect(profitPerXp(null, 4)).toBeNull();
    expect(profitPerXp(undefined, 4)).toBeNull();
    expect(profitPerXp(Infinity, 4)).toBeNull();
    expect(profitPerXp(100, null)).toBeNull();
    expect(profitPerXp(100, NaN)).toBeNull();
  });

  it('利潤為 0：結果為 0', () => {
    expect(profitPerXp(0, 5)).toBe(0);
  });
});

describe('缺價格旗標', () => {
  it('任一來源為 none 就缺價格', () => {
    expect(hasMissingPrice(['custom', 'market', 'base'])).toBe(false);
    expect(hasMissingPrice(['custom', 'none'])).toBe(true);
    expect(hasMissingPrice(['npc50', 'npc40'])).toBe(false);
    expect(hasMissingPrice([])).toBe(false);
  });

  it('合併：任一為真即為真', () => {
    expect(mergeMissingPrice(false, false)).toBe(false);
    expect(mergeMissingPrice(false, true, false)).toBe(true);
    expect(mergeMissingPrice()).toBe(false);
  });
});

describe('排序數值', () => {
  it('空值轉為空字串，數字原樣', () => {
    expect(sortValue(null)).toBe('');
    expect(sortValue(undefined)).toBe('');
    expect(sortValue(Number.NaN)).toBe('');
    expect(sortValue(0)).toBe(0);
    expect(sortValue(-3)).toBe(-3);
  });

  it('空值升降序都排最後', () => {
    const values = [5, null, -2, undefined, 9];
    const asc = [...values].sort((a, b) => compareNullsLast(a, b, 'asc'));
    const desc = [...values].sort((a, b) => compareNullsLast(a, b, 'desc'));
    expect(asc.slice(0, 3)).toEqual([-2, 5, 9]);
    expect(asc.slice(3).every((value) => value == null)).toBe(true);
    expect(desc.slice(0, 3)).toEqual([9, 5, -2]);
    expect(desc.slice(3).every((value) => value == null)).toBe(true);
  });

  it('正負零與空值的分類', () => {
    expect(profitSign(1)).toBe('positive');
    expect(profitSign(-1)).toBe('negative');
    expect(profitSign(0)).toBe('zero');
    expect(profitSign(null)).toBe('empty');
  });
});

describe('materialBreakdown', () => {
  const inputs = [
    { itemId: 1, count: 3, unitPrice: 10, source: 'market' as const },
    { itemId: 2, count: 1, unitPrice: 70, source: 'custom' as const },
    { itemId: 3, count: 2, unitPrice: 0, source: 'none' as const },
  ];

  it('小計 = 單價 × 數量，總計為小計加總', () => {
    const { lines, total } = materialBreakdown(inputs);
    expect(lines.map((line) => line.subtotal)).toEqual([30, 70, 0]);
    expect(total).toBe(100);
  });

  it('佔比加總為 100%（容許浮點誤差）', () => {
    const { lines } = materialBreakdown([
      { itemId: 1, count: 1, unitPrice: 1, source: 'base' },
      { itemId: 2, count: 1, unitPrice: 1, source: 'base' },
      { itemId: 3, count: 1, unitPrice: 1, source: 'base' },
    ]);
    const sum = lines.reduce((acc, line) => acc + line.share, 0);
    expect(sum * 100).toBeCloseTo(100, 9);
  });

  it('花費最高的一項標出，並列取第一項', () => {
    expect(materialBreakdown(inputs).lines.map((line) => line.isTop)).toEqual([false, true, false]);
    const tied = materialBreakdown([
      { itemId: 1, count: 1, unitPrice: 5, source: 'base' },
      { itemId: 2, count: 1, unitPrice: 5, source: 'base' },
    ]);
    expect(tied.lines.map((line) => line.isTop)).toEqual([true, false]);
  });

  it('總花費為 0 時佔比全 0、沒有標出的項目', () => {
    const { lines, total } = materialBreakdown([{ itemId: 1, count: 2, unitPrice: 0, source: 'none' }]);
    expect(total).toBe(0);
    expect(lines[0].share).toBe(0);
    expect(lines[0].isTop).toBe(false);
  });
});
