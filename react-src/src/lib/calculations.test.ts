import { beforeAll, describe, expect, it } from 'vitest';
import type { ReleaseData } from '../types';
import { profitPerXp } from './profit';
import { loadReleaseForTest } from '../test/loadRelease';
import { breedingPlanProfit, breedingRows, carpentryCostRows, enchantPlanProfit, enchantRows, fletchingCostRows, flattenPattern, isCarpentryCraftable, isRecycleExcluded, forgeCostRows, formulaLevelSkill, recycleRows, sequenceChanceRows } from './calculations';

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

describe('enchantRows 依方案的利潤（合成資料）', () => {
  // 物品 10（slot 2）附魔成 11；卷軸 20 基礎成功率 0.5；被附魔道具本身 100、卷軸 200、幸運石 593 為 50、成品 1000
  const synthetic = {
    itemBase: [{ b_i: 10, params: { enchant_id: 11, slot: 2, min_defense: 5 } }],
    npcBase: [],
    forge: { enchantingChancesArmor: { 20: () => 0.5 } },
  } as unknown as ReleaseData;
  const prices: Array<[number, number, number, number]> = [
    [10, 0, 0, 100],
    [20, 0, 0, 200],
    [593, 0, 0, 50],
    [11, 0, 0, 1000],
  ];

  it('方案 expectedCost 600、成品價 1000：利潤 400', () => {
    const [row] = enchantRows(synthetic, prices);
    const plan = row.plans.find((entry) => entry.chance === 0.5)!;
    expect(plan.expectedCost).toBe(600);
    expect(enchantPlanProfit(row, plan).profit).toBe(400);
    expect(enchantPlanProfit(row, plan).missingPrice).toBe(false);
  });

  it('利潤跟著所選方案：每個方案的利潤 = 成品價 − 該方案 expectedCost', () => {
    const [row] = enchantRows(synthetic, prices);
    expect(row.plans.length).toBeGreaterThan(1);
    const profits = row.plans.map((plan) => enchantPlanProfit(row, plan).profit);
    row.plans.forEach((plan, index) => expect(profits[index]).toBe(1000 - plan.expectedCost));
    expect(new Set(profits).size).toBe(row.plans.length);
  });

  it('成品來源為 none：利潤為空值且標為缺價格', () => {
    const [row] = enchantRows(synthetic, prices.filter(([id]) => id !== 11));
    expect(row.productSource).toBe('none');
    const result = enchantPlanProfit(row, row.plans[0]);
    expect(result.profit).toBeNull();
    expect(result.missingPrice).toBe(true);
  });

  it('方案材料（卷軸）來源為 none：利潤為空值', () => {
    const [row] = enchantRows(synthetic, prices.filter(([id]) => id !== 20));
    expect(enchantPlanProfit(row, row.plans[0]).profit).toBeNull();
  });

  it('只有用到幸運石的方案才受幸運石缺價格影響', () => {
    const [row] = enchantRows(synthetic, prices.filter(([id]) => id !== 593));
    const withoutLucky = row.plans.find((plan) => plan.combo[1] === 0)!;
    const withLucky = row.plans.find((plan) => plan.combo[1] > 0)!;
    expect(enchantPlanProfit(row, withoutLucky).missingPrice).toBe(false);
    expect(enchantPlanProfit(row, withLucky).missingPrice).toBe(true);
  });
});

describe('breedingRows 依方案的利潤（合成資料）', () => {
  // 寵物 1、2 互為配對：保險價 200（道具價 25% 較高時取保險價）、沒有食物，所以成本 = 200 + 200 = 400
  // 配對回報寵物 3（道具 30，售價自訂 1000）：base_chance 0.5、max_chance 0.7，adjustment 0..20
  const pet = (id: number, extra: Record<string, unknown> = {}) => ({
    b_i: id,
    name: `pet${id}`,
    params: { item_id: 100 + id, insurance_cost: [200, 1], ...extra },
  });
  const synthetic = {
    itemBase: [],
    npcBase: [],
    pets: [
      undefined,
      pet(1, { likes: [{ pet_id: 2, xp: 10, returns: [{ pet_id: 3, base_chance: 0.5, max_chance: 0.7 }] }] }),
      pet(2),
      pet(3),
    ],
  } as unknown as ReleaseData;
  const prices: Array<[number, number, number, number]> = [
    [101, 0, 0, 1000],
    [102, 0, 0, 1000],
    [103, 0, 0, 1000],
  ];

  it('方案 totalValue 500、cost 200：利潤 300', () => {
    expect(breedingPlanProfit({ cost: 200, costMissingPrice: false }, { totalValue: 500, missingPrice: false }).profit).toBe(300);
  });

  it('利潤跟著所選方案：每個方案的利潤 = 該方案 totalValue − cost', () => {
    const [row] = breedingRows(synthetic, prices);
    expect(row.cost).toBe(400);
    expect(row.plans.length).toBeGreaterThan(1);
    const profits = row.plans.map((plan) => breedingPlanProfit(row, plan).profit);
    row.plans.forEach((plan, index) => expect(profits[index]).toBe(plan.totalValue - 400));
    expect(new Set(profits).size).toBe(row.plans.length);
  });

  it('方案回報的道具來源為 none：該方案利潤為空值', () => {
    const [row] = breedingRows(synthetic, prices.filter(([id]) => id !== 103));
    const result = breedingPlanProfit(row, row.plans[0]);
    expect(result.profit).toBeNull();
    expect(result.missingPrice).toBe(true);
  });

  it('父代道具來源為 none：成本缺價格，所有方案利潤為空值', () => {
    const [row] = breedingRows(synthetic, prices.filter(([id]) => id !== 101));
    expect(row.costMissingPrice).toBe(true);
    row.plans.forEach((plan) => expect(breedingPlanProfit(row, plan).profit).toBeNull());
  });
});

describe('fletchingCostRows（合成資料）', () => {
  // 材料 1、2、3 各 10 / 20 / 30（自訂價），成品 9 售價 200；材料經驗 1、2、3 各 1 / 1 / 2
  const synthetic = (formula: Record<string, unknown>) =>
    ({
      fletchingFormulas: { 5: { item_id: 9, level: 3, chance: 1, pattern: [1, 2, 3], ...formula } },
      itemBase: [],
      npcBase: [],
      fletchingMaterialXp: { 1: 1, 2: 1, 3: 2 },
    }) as unknown as ReleaseData;
  const prices: Array<[number, number, number, number]> = [
    [1, 0, 0, 10],
    [2, 0, 0, 20],
    [3, 0, 0, 30],
    [9, 0, 0, 200],
  ];

  it('3 個材料、成功率 1：材料價 60、期望成本 60、利潤 140', () => {
    const [row] = fletchingCostRows(synthetic({}), prices);
    expect(row.materialPrice).toBe(60);
    expect(row.cost).toBe(60);
    expect(row.profit).toBe(140);
    expect(row.materialLines).toHaveLength(3);
  });

  it('成功率 0.5：期望成本為材料價 ÷ 成功率', () => {
    const [row] = fletchingCostRows(synthetic({ chance: 0.5 }), prices);
    expect(row.cost).toBe(120);
    expect(row.profit).toBe(80);
  });

  it('期望經驗 = 材料經驗加總 × 成功率；每經驗花費不乘成功率', () => {
    const [full] = fletchingCostRows(synthetic({}), prices);
    expect(full.expectedXp).toBe(4);
    expect(full.profitPerXp).toBe(140 / 4);
    const [half] = fletchingCostRows(synthetic({ chance: 0.5 }), prices);
    expect(half.expectedXp).toBe(2);
    expect(half.profitPerXp).toBe(80 / 4);
  });

  it('利潤 100、經驗加總 4 得 25；經驗加總 0 或利潤為空值得空值', () => {
    expect(profitPerXp(100, 4)).toBe(25);
    expect(profitPerXp(100, 0)).toBeNull();
    expect(profitPerXp(null, 4)).toBeNull();
    const noXp = { ...synthetic({}), fletchingMaterialXp: {} } as ReleaseData;
    expect(fletchingCostRows(noXp, prices)[0].profitPerXp).toBeNull();
    expect(fletchingCostRows(synthetic({}), prices.filter(([id]) => id !== 2))[0].profitPerXp).toBeNull();
  });

  it('重複材料合併為數量 2 以上', () => {
    const [row] = fletchingCostRows(synthetic({ pattern: [1, 1, 3] }), prices);
    expect(row.materials).toEqual([[1, 2], [3, 1]]);
    expect(row.materialPrice).toBe(50);
  });

  it('成品或材料來源為 none：缺價格、利潤為空值', () => {
    const [row] = fletchingCostRows(synthetic({}), prices.filter(([id]) => id !== 9));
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

  it('fletchingCostRows 155 列，期望經驗等於 FLETCHING_MATERIAL_XP 加總乘成功率', () => {
    const rows = fletchingCostRows(data, []);
    expect(rows).toHaveLength(155);
    const formulas = data.fletchingFormulas as Record<string, { pattern: number[]; chance: number }>;
    for (const row of rows) {
      const formula = formulas[row.id];
      const sum = formula.pattern.reduce((total, materialId) => total + (Number(data.fletchingMaterialXp[String(materialId)]) || 0), 0);
      expect(row.expectedXp).toBeCloseTo(sum * formula.chance);
    }
  });

  it('recycleRows 768 列（新排除規則）', () => {
    expect(recycleRows(data, [])).toHaveLength(768);
  });
});
