import { beforeAll, describe, expect, it } from 'vitest';
import type { ReleaseData } from '../types';
import { loadReleaseForTest } from '../test/loadRelease';
import { costPerXp, craftRows, hasConsumes } from './craftRows';
import { plantingRecipes } from './plantingRecipes';
import { buildRecipes, type Recipe, type RecipeReturn } from './recipes';

const ret = (partial: Partial<RecipeReturn>): RecipeReturn => ({ id: 1, level: 10, xp: 0, count: 1, ...partial });
const recipe = (partial: Partial<Recipe>): Recipe => ({
  skill: 'jewelry',
  objectIndex: 1,
  objectName: 'obj',
  resultIndex: 0,
  requires: [],
  consumes: [],
  returns: [],
  ...partial,
});

describe('每經驗花費', () => {
  it('淨利 100、期望經驗 4 得 25', () => {
    expect(costPerXp(100, 4)).toBe(25);
  });
  it('期望經驗 0 得空值', () => {
    expect(costPerXp(100, 0)).toBeNull();
  });
  it('淨利為空值得空值', () => {
    expect(costPerXp(null, 4)).toBeNull();
    expect(costPerXp(undefined, 4)).toBeNull();
  });
  it('負淨利得負值', () => {
    expect(costPerXp(-8, 4)).toBe(-2);
  });
});

describe('craftRows（合成資料）', () => {
  // 物品 1 售價 100（自訂價）、物品 2 材料價 10（自訂價）
  const data = { itemBase: [], npcBase: [] } as unknown as Pick<ReleaseData, 'itemBase' | 'npcBase'>;
  const prices: Array<[number, number, number, number]> = [
    [1, 0, 0, 100],
    [2, 0, 0, 10],
  ];

  it('只取指定技能；淨利 100、期望經驗 4 的列每經驗花費為 25', () => {
    const rows = craftRows(
      [
        recipe({ resultIndex: 0, returns: [ret({ id: 1, chance: 1, xp: 4 })] }),
        recipe({ skill: 'alchemy', resultIndex: 1, returns: [ret({ id: 1, chance: 1, xp: 4 })] }),
      ],
      'jewelry',
      data,
      prices,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].profit).toBe(100);
    expect(rows[0].value.expectedXp).toBe(4);
    expect(rows[0].profitPerXp).toBe(25);
    expect(rows[0].key).toBe('1-0');
  });

  it('期望經驗 0：每經驗花費為空值；缺價格列的淨利與每經驗花費為空值', () => {
    const [noXp, missing] = craftRows(
      [
        recipe({ returns: [ret({ id: 1, chance: 1, xp: 0 })] }),
        recipe({ resultIndex: 1, consumes: [{ id: 999, count: 1 }], returns: [ret({ id: 1, chance: 1, xp: 4 })] }),
      ],
      'jewelry',
      data,
      prices,
    );
    expect(noXp.profitPerXp).toBeNull();
    expect(missing.missingPrice).toBe(true);
    expect(missing.profit).toBeNull();
    expect(missing.profitPerXp).toBeNull();
  });

  it('成功率文字：沒有玩家等級為 base~max，有等級為該等級的成功率', () => {
    const r = recipe({ returns: [ret({ id: 1, level: 10, baseChance: 0.5, maxChance: 0.9, xp: 1 })] });
    expect(craftRows([r], 'jewelry', data, prices)[0].chanceTexts).toEqual(['50%~90%']);
    expect(craftRows([r], 'jewelry', data, prices, 20)[0].chanceTexts).toEqual(['60%']);
  });
});

describe('7649 資料的 Jewelry 列', () => {
  let raw: ReleaseData;
  let recipes: Recipe[];
  beforeAll(() => {
    raw = loadReleaseForTest();
    recipes = buildRecipes(raw.objectBase);
  });

  it('235 列，其中 Magma Furnace 2 列', () => {
    const rows = craftRows(recipes, 'jewelry', raw, []);
    expect(rows).toHaveLength(235);
    expect(rows.filter((row) => row.recipe.objectName === 'Magma Furnace')).toHaveLength(2);
  });

  it('玩家等級比需求高 10 時成功率加 10 個百分點（不超過上限）', () => {
    const row = craftRows(recipes, 'jewelry', raw, [])[0];
    const entry = row.recipe.returns[0];
    const level = entry.level + 10;
    const withLevel = craftRows([row.recipe], 'jewelry', raw, [], level)[0];
    const expected = Math.min((entry.baseChance ?? entry.chance ?? 0) + (entry.baseChance !== undefined ? 0.1 : 0), entry.maxChance ?? 1);
    expect(withLevel.value.returns[0].chance).toBeCloseTo(expected);
  });
});

describe('7649 資料的 Alchemy 列', () => {
  it('192 列：Alchemy Table 173、Kettle 11、Furnace 4、Water Well 4；需求等級最大 125', () => {
    const raw = loadReleaseForTest();
    const rows = craftRows(buildRecipes(raw.objectBase), 'alchemy', raw, []);
    const byObject = (name: string) => rows.filter((row) => row.recipe.objectName === name).length;
    expect(rows).toHaveLength(192);
    expect(byObject('Alchemy Table')).toBe(173);
    expect(byObject('Kettle')).toBe(11);
    expect(byObject('Furnace')).toBe(4);
    expect(byObject('Water Well')).toBe(4);
    expect(Math.max(...rows.map((row) => row.levelRange?.max ?? 0))).toBe(125);
  });
});

describe('7649 資料的 Cooking 列', () => {
  it('118 列：Campfire 75、Kettle 43', () => {
    const raw = loadReleaseForTest();
    const rows = craftRows(buildRecipes(raw.objectBase), 'cooking', raw, []);
    const byObject = (name: string) => rows.filter((row) => row.recipe.objectName === name).length;
    expect(rows).toHaveLength(118);
    expect(byObject('Campfire')).toBe(75);
    expect(byObject('Kettle')).toBe(43);
  });
});

describe('7649 資料的 Wizardry 列', () => {
  it('29 列，所有 return 都沒有 max_chance', () => {
    const raw = loadReleaseForTest();
    const rows = craftRows(buildRecipes(raw.objectBase), 'wizardry', raw, []);
    expect(rows).toHaveLength(29);
    const returns = rows.flatMap((row) => row.recipe.returns);
    expect(returns.filter((entry) => entry.maxChance === undefined)).toHaveLength(returns.length);
  });
});

describe('7649 資料的 Fungiculture 列', () => {
  it('只收有 consumes 的 24 筆；需求等級 1 的孢子配方成功率 90%、產出 2 個、期望經驗 1.8', () => {
    const raw = loadReleaseForTest();
    const recipes = buildRecipes(raw.objectBase).filter(hasConsumes);
    const noPrice = craftRows(recipes, 'fungiculture', raw, []);
    expect(noPrice).toHaveLength(24);
    const row = noPrice.find((r) => r.recipe.returns[0].id === 4239 && r.recipe.returns[0].level === 1)!;
    expect(row.recipe.consumes).toEqual([{ id: 4215, count: 1 }]);
    expect(row.chanceTexts).toEqual(['90%']);
    expect(row.recipe.returns[0].count).toBe(2);
    expect(row.value.expectedXp).toBeCloseTo(1.8);
    // 材料 4215 買價 50、產出 4239 售價 30：期望產值 0.9 × 2 × 30 = 54，淨利 4，每經驗花費 4 ÷ 1.8
    const priced = craftRows([row.recipe], 'fungiculture', raw, [[4215, 50, 0, 50], [4239, 0, 30, 30]]);
    expect(priced[0].value.materialCost).toBe(50);
    expect(priced[0].value.expectedValue).toBeCloseTo(54);
    expect(priced[0].profitPerXp).toBeCloseTo(4 / 1.8);
    // 玩家 fungiculture 11：成功率 100%
    expect(craftRows([row.recipe], 'fungiculture', raw, [], 11)[0].chanceTexts).toEqual(['100%']);
  });
});

describe('7649 資料的 Fungiculture 種植列', () => {
  it('24 種孢子各一列：消耗 1 個孢子、得 1 朵蘑菇，需求等級與蘑菇物件一致', () => {
    const raw = loadReleaseForTest();
    const all = buildRecipes(raw.objectBase);
    const planting = plantingRecipes(all, raw.itemBase);
    expect(planting).toHaveLength(24);
    expect(planting.every((r) => r.planting && r.consumes.length === 1 && r.consumes[0].count === 1)).toBe(true);
    // 孢子的 min_fungiculture 與蘑菇物件 return 的 level 相同
    for (const r of planting) {
      const mushroom = all.find((a) => a.objectIndex === r.objectIndex)!;
      expect(r.returns.map((e) => e.level)).toEqual(mushroom.returns.map((e) => e.level));
    }
    const first = planting.find((r) => r.consumes[0].id === 4239)!;
    expect(first.returns).toMatchObject([{ id: 4215, level: 1, count: 1, xp: 5 }]);
    // 孢子買價 20、蘑菇售價 30：淨利 10，每經驗花費 10 ÷ 5
    const [row] = craftRows([first], 'fungiculture', raw, [[4239, 20, 0, 20], [4215, 0, 30, 30]]);
    expect(row.profit).toBeCloseTo(10);
    expect(row.profitPerXp).toBeCloseTo(2);
  });
});
