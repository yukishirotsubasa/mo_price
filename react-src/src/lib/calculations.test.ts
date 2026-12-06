import { beforeAll, describe, expect, it } from 'vitest';
import type { ReleaseData } from '../types';
import { loadReleaseForTest } from '../test/loadRelease';
import { carpentryCostRows, flattenPattern, isCarpentryCraftable, isRecycleExcluded, forgeCostRows, formulaLevelSkill, recycleRows, sequenceChanceRows } from './calculations';

describe('forgeCostRows 新欄位（合成資料）', () => {
  // 物品 1 為材料（自訂價 40）、物品 2 為成品（自訂價 100）；材料經驗 1 號 = 100
  const synthetic = (formula: Record<string, unknown>) =>
    ({
      forgeFormulas: { 7: { item_id: 2, pattern: [1], level: 5, chance: 0.5, ...formula } },
      itemBase: [],
      npcBase: [],
      forgeMaterialXp: { 1: 100 },
    }) as unknown as ReleaseData;
  const prices: Array<[number, number, number, number]> = [
    [1, 0, 0, 40],
    [2, 0, 0, 100],
  ];

  it('材料價 40、成功率 0.5、售價 100：期望成本 80、利潤 20', () => {
    const [row] = forgeCostRows(synthetic({}), prices);
    expect(row.cost).toBe(80);
    expect(row.profit).toBe(20);
    expect(row.missingPrice).toBe(false);
    expect(row.sellSource).toBe('custom');
    expect(row.materialLines).toEqual([{ itemId: 1, count: 1, unitPrice: 40, source: 'custom' }]);
  });

  it('經驗 100、成功率 0.5：期望經驗 75', () => {
    const [row] = forgeCostRows(synthetic({}), prices);
    expect(row.expectedXp).toBe(75);
  });

  it('每經驗花費：每次嘗試的期望利潤（0.5 × 20）÷ 期望經驗 75', () => {
    const [row] = forgeCostRows(synthetic({}), prices);
    expect(row.profitPerXp).toBeCloseTo(10 / 75);
  });

  it('任一材料來源為 none：利潤與每經驗花費為空值', () => {
    const [row] = forgeCostRows(synthetic({}), [[2, 0, 0, 100]]);
    expect(row.missingPrice).toBe(true);
    expect(row.profit).toBeNull();
    expect(row.profitPerXp).toBeNull();
  });

  it('成品查不到價格：利潤為空值', () => {
    const [row] = forgeCostRows(synthetic({}), [[1, 0, 0, 40]]);
    expect(row.missingPrice).toBe(true);
    expect(row.profit).toBeNull();
  });

  it('level、fletching_level、wizardry_level 各對應正確技能', () => {
    expect(formulaLevelSkill({ level: 1 })).toBe('forging');
    expect(formulaLevelSkill({ fletching_level: 1 })).toBe('fletching');
    expect(formulaLevelSkill({ wizardry_level: 1 })).toBe('wizardry');
    expect(formulaLevelSkill({})).toBeNull();
    const [fletch] = forgeCostRows(synthetic({ level: undefined, fletching_level: 9 }), prices);
    expect(fletch.levelSkill).toBe('fletching');
    expect(fletch.level).toBe(9);
    const [wiz] = forgeCostRows(synthetic({ level: undefined, wizardry_level: 3 }), prices);
    expect(wiz.levelSkill).toBe('wizardry');
    const [forge] = forgeCostRows(synthetic({}), prices);
    expect(forge.levelSkill).toBe('forging');
  });
});

describe('carpentryCostRows 排除與新欄位（合成資料）', () => {
  const synthetic = (formulas: Array<Record<string, unknown>>) =>
    ({
      carpentryFormulas: { floors: [], furniture: formulas, walls: [] },
      itemBase: [],
      npcBase: [],
      carpentryMaterialXp: { 1: 10, 2: 5 },
    }) as unknown as ReleaseData;
  const prices: Array<[number, number, number, number]> = [
    [1, 0, 0, 30],
    [2, 0, 0, 20],
    [9, 0, 0, 100],
  ];

  it('consumes 缺或 craftable 為 false 任一成立即排除', () => {
    const consumes = [{ id: 1, count: 1 }];
    expect(isCarpentryCraftable({ consumes })).toBe(true);
    expect(isCarpentryCraftable({ consumes, craftable: true })).toBe(true);
    expect(isCarpentryCraftable({ consumes, craftable: false })).toBe(false);
    expect(isCarpentryCraftable({})).toBe(false);
    expect(isCarpentryCraftable({ consumes: [] })).toBe(false);
    const rows = carpentryCostRows(
      synthetic([
        { item_id: 9, level: 1, consumes },
        { item_id: 9, level: 2, consumes, craftable: false },
        { item_id: 9, level: 3 },
      ]),
      prices,
    );
    expect(rows.map((row) => row.level)).toEqual([1]);
  });

  it('利潤等於售價減材料價；期望經驗等於材料經驗加總', () => {
    const [row] = carpentryCostRows(
      synthetic([
        {
          item_id: 9,
          level: 4,
          consumes: [
            { id: 1, count: 2 },
            { id: 2, count: 3 },
          ],
        },
      ]),
      prices,
    );
    expect(row.cost).toBe(120);
    expect(row.profit).toBe(-20);
    expect(row.expectedXp).toBe(35);
    expect(row.profitPerXp).toBeCloseTo(-20 / 35);
    expect(row.missingPrice).toBe(false);
    expect(row.sellSource).toBe('custom');
  });

  it('缺價格：利潤與每經驗花費為空值', () => {
    const [row] = carpentryCostRows(synthetic([{ item_id: 9, level: 4, consumes: [{ id: 77, count: 1 }] }]), prices);
    expect(row.missingPrice).toBe(true);
    expect(row.profit).toBeNull();
    expect(row.profitPerXp).toBeNull();
  });
});

describe('recycleRows 排除與新欄位（合成資料）', () => {
  // 物品 0、1 為鍛造成品（1 有 no_smelt）；材料 5 賣價 100、6 賣價 60；成品 0 的買價 50
  const itemBase = [{ b_i: 0 }, { b_i: 1, params: { no_smelt: true } }] as unknown as ReleaseData['itemBase'];
  const synthetic = (formulas: Record<string, Record<string, unknown>>) =>
    ({ forgeFormulas: formulas, itemBase, npcBase: [], forgeMaterialXp: { 5: 10, 6: 20 } }) as unknown as ReleaseData;
  const prices: Array<[number, number, number, number]> = [
    [0, 50, 0, 0],
    [5, 0, 0, 100],
    [6, 0, 0, 60],
  ];

  it('三個排除條件各自生效：公式 only_smelt、公式 no_smelt、道具 no_smelt', () => {
    expect(isRecycleExcluded({ only_smelt: true }, undefined)).toBe(true);
    expect(isRecycleExcluded({ no_smelt: true }, undefined)).toBe(true);
    expect(isRecycleExcluded({}, { params: { no_smelt: true } } as any)).toBe(true);
    expect(isRecycleExcluded({}, { params: {} } as any)).toBe(false);
    const rows = recycleRows(
      synthetic({
        10: { item_id: 0, pattern: [5] },
        11: { item_id: 0, pattern: [5], only_smelt: true },
        12: { item_id: 0, pattern: [5], no_smelt: true },
        13: { item_id: 1, pattern: [5] },
      }),
      prices,
    );
    expect(rows.map((row) => row.id)).toEqual(['10']);
  });

  it('成功率沿用 recycle_chance、預設 50%；差額為 worth − price；期望經驗為成功率乘材料經驗', () => {
    const rows = recycleRows(
      synthetic({
        10: { item_id: 0, pattern: [5, 6] },
        11: { item_id: 0, pattern: [5, 6], recycle_chance: 0.25 },
      }),
      prices,
    );
    // 材料賣價 160；50%：worth 80、差額 30、期望經驗 15；25%：worth 40、差額 -10、期望經驗 7.5
    expect(rows[0]).toMatchObject({ chance: 0.5, worth: 80, price: 50, profit: 30, expectedXp: 15, missingPrice: false });
    expect(rows[1]).toMatchObject({ chance: 0.25, worth: 40, profit: -10, expectedXp: 7.5 });
    // 差額 ÷ 期望經驗，兩者皆為每次嘗試的期望值
    expect(rows[0].profitPerXp).toBeCloseTo(2);
    expect(rows[1].profitPerXp).toBeCloseTo(-10 / 7.5);
    expect(rows[0].priceSource).toBe('market');
  });

  it('缺價格：差額為空值', () => {
    const [row] = recycleRows(synthetic({ 10: { item_id: 0, pattern: [5, 99] } }), prices);
    expect(row.missingPrice).toBe(true);
    expect(row.profit).toBeNull();
  });
});

describe('flattenPattern', () => {
  it('攤平二維 pattern 並計次，略過 -1', () => {
    const counts = flattenPattern([[1, 2, -1], [1, -1, 3], 1]);
    expect([...counts.entries()]).toEqual([
      [1, 3],
      [2, 1],
      [3, 1],
    ]);
  });

  it('pattern 不是陣列時回傳空 Map', () => {
    expect(flattenPattern(undefined).size).toBe(0);
  });

  it('字串數字視為數字，非數字略過', () => {
    const counts = flattenPattern(['5', 'x', 5] as unknown as number[]);
    expect([...counts.entries()]).toEqual([[5, 2]]);
  });
});

describe('sequenceChanceRows', () => {
  it('依序抽：實際機率 = 前面都沒中的機率 × 本項機率', () => {
    const rows = sequenceChanceRows([{ chance: 0.5 }, { chance: 0.5 }, { chance: 1 }]);
    expect(rows.map((row) => row.chance)).toEqual([0.5, 0.5, 1]);
    expect(rows[0].actualChance).toBeCloseTo(0.5);
    expect(rows[1].actualChance).toBeCloseTo(0.25);
    expect(rows[2].actualChance).toBeCloseTo(0.25);
  });

  it('base_chance 優先於 chance，兩者都沒有時為 0', () => {
    const rows = sequenceChanceRows([{ base_chance: 0.2, chance: 0.9 }, {}]);
    expect(rows[0].chance).toBe(0.2);
    expect(rows[1].chance).toBe(0);
    expect(rows[1].actualChance).toBe(0);
  });
});

describe('7649 資料列數基準', () => {
  let data: ReleaseData;

  beforeAll(() => {
    data = loadReleaseForTest();
  });

  it('forgeCostRows 1247 列', () => {
    expect(forgeCostRows(data, [])).toHaveLength(1247);
  });

  it('carpentryCostRows 208 列（排除沒有 consumes 或 craftable 為 false 的 64 筆）', () => {
    expect(carpentryCostRows(data, [])).toHaveLength(208);
  });

  it('recycleRows 768 列（新排除規則）', () => {
    expect(recycleRows(data, [])).toHaveLength(768);
  });
});
