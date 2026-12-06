import { beforeAll, describe, expect, it } from 'vitest';
import type { Formula, MaterialXpTable, ReleaseData } from '../types';
import { loadReleaseForTest } from '../test/loadRelease';
import { flattenPattern } from './calculations';
import {
  carpentryExpectedXp,
  carpentryFormulaXp,
  fletchingExpectedXp,
  fletchingFormulaXp,
  forgeExpectedXp,
  forgeFormulaXp,
  materialXp,
  materialXpTotal,
  recycleExpectedXp,
} from './xp';

const table: MaterialXpTable = { 1: 10, 2: 30, 3: 0 };

describe('材料經驗加總', () => {
  it('材料不在表中視為 0', () => {
    expect(materialXp(table, 999)).toBe(0);
    expect(materialXpTotal([[999, 5]], table)).toBe(0);
  });

  it('數量倍乘後加總', () => {
    expect(
      materialXpTotal(
        [
          [1, 3],
          [2, 2],
          [999, 7],
        ],
        table,
      ),
    ).toBe(90);
  });

  it('表值不是有限數字時視為 0', () => {
    expect(materialXp({ 1: Number.NaN }, 1)).toBe(0);
  });
});

describe('Forging 期望經驗', () => {
  it('經驗為 pattern 各材料經驗 × 數量加總', () => {
    expect(forgeFormulaXp({ pattern: [[1, 1, -1], [2, 999]] }, table)).toBe(50);
  });

  it('失敗拿一半：成功率 0.5、經驗 100 時期望經驗 75', () => {
    const big: MaterialXpTable = { 1: 100 };
    expect(forgeExpectedXp({ pattern: [1], chance: 0.5 }, big)).toBe(75);
  });

  it('成功率 1 時等於經驗，成功率 0 時為經驗的一半', () => {
    expect(forgeExpectedXp({ pattern: [2], chance: 1 }, table)).toBe(30);
    expect(forgeExpectedXp({ pattern: [2], chance: 0 }, table)).toBe(15);
  });
});

describe('Fletching 與 Carpentry 期望經驗', () => {
  it('Fletching：成功才拿，經驗 × 成功率', () => {
    const formula = { pattern: [1, 2, 2], chance: 0.5 };
    expect(fletchingFormulaXp(formula, table)).toBe(70);
    expect(fletchingExpectedXp(formula, table)).toBe(35);
  });

  it('Carpentry：期望經驗等於經驗，數量倍乘、缺表視為 0', () => {
    const formula = {
      consumes: [
        { id: 1, count: 2 },
        { id: 2, count: 1 },
        { id: 999, count: 4 },
      ],
    };
    expect(carpentryFormulaXp(formula, table)).toBe(50);
    expect(carpentryExpectedXp(formula, table)).toBe(50);
    expect(carpentryExpectedXp({}, table)).toBe(0);
  });
});

describe('Recycle 期望經驗', () => {
  it('回收成功率 × 產出材料經驗加總', () => {
    expect(recycleExpectedXp({ pattern: [1, 2], recycle_chance: 0.25 }, table)).toBe(10);
  });

  it('沒有 recycle_chance 時用 50%', () => {
    expect(recycleExpectedXp({ pattern: [1, 2] }, table)).toBe(20);
  });
});

describe('7649 資料材料經驗覆蓋率', () => {
  let data: ReleaseData;

  beforeAll(() => {
    data = loadReleaseForTest();
  });

  /** 材料位置：pattern 內每個非 -1 的格子算一個（同一材料出現幾次就算幾個） */
  const patternPositions = (pattern: Formula['pattern']) =>
    [...flattenPattern(pattern).entries()].flatMap(([id, count]) => Array<number>(count).fill(id));

  const coverage = (materialIds: number[], xpTable: MaterialXpTable) => ({
    total: materialIds.length,
    missing: materialIds.filter((id) => xpTable[String(id)] === undefined).length,
  });

  it('Forging 材料位置 7059 個、缺 1829 個', () => {
    const ids = Object.values(data.forgeFormulas).flatMap((formula) => patternPositions(formula.pattern));
    expect(coverage(ids, data.forgeMaterialXp)).toEqual({ total: 7059, missing: 1829 });
  });

  it('Carpentry 297 個缺 12 個', () => {
    const formulas = [
      ...(data.carpentryFormulas.floors ?? []),
      ...(data.carpentryFormulas.furniture ?? []),
      ...(data.carpentryFormulas.walls ?? []),
    ];
    const ids = formulas.flatMap((formula) => (formula.consumes ?? []).map((m) => m.id));
    expect(coverage(ids, data.carpentryMaterialXp)).toEqual({ total: 297, missing: 12 });
  });

  it('Fletching 465 個缺 0 個', () => {
    const ids = Object.values(data.fletchingFormulas).flatMap((formula) => patternPositions(formula.pattern));
    expect(coverage(ids, data.fletchingMaterialXp)).toEqual({ total: 465, missing: 0 });
  });
});
