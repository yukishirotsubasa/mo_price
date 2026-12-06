import { beforeAll, describe, expect, it } from 'vitest';
import type { ReleaseData } from '../types';
import { loadReleaseForTest } from '../test/loadRelease';
import { farmingSeedLevels, gatherRows, isGathering, levelRangeText } from './gatherRows';
import { buildRecipes, type Recipe, type RecipeReturn } from './recipes';

const ret = (partial: Partial<RecipeReturn>): RecipeReturn => ({ id: 1, level: 1, xp: 0, count: 1, ...partial });
const recipe = (partial: Partial<Recipe>): Recipe => ({
  skill: 'woodcutting',
  objectIndex: 1,
  objectName: 'tree',
  resultIndex: 0,
  requires: [],
  consumes: [],
  returns: [],
  ...partial,
});

describe('levelRangeText', () => {
  it('最低與最高不同：最低~最高', () => {
    expect(levelRangeText({ min: 1, max: 20 })).toBe('1~20');
  });
  it('相同：只顯示一個數字', () => {
    expect(levelRangeText({ min: 10, max: 10 })).toBe('10');
  });
  it('沒有 return：空字串', () => {
    expect(levelRangeText(null)).toBe('');
  });
});

describe('farmingSeedLevels', () => {
  const item = (b_i: number, params?: Record<string, unknown>) => ({ b_i, name: 'x', params }) as never;
  it('farming_id 對應物件、取 min_farming；同物件多個種子取最低；缺任一欄位略過', () => {
    const levels = farmingSeedLevels([
      item(1, { farming_id: 306, min_farming: 5 }),
      item(2, { farming_id: 306, min_farming: 2 }),
      item(3, { min_farming: 20 }),
      item(4, { farming_id: 400 }),
      item(5),
    ]);
    expect([...levels]).toEqual([[306, 2]]);
  });
  it('level 為 0 的種子也算', () => {
    expect(farmingSeedLevels([item(1, { farming_id: 7, min_farming: 0 })]).get(7)).toBe(0);
  });
});

describe('gatherRows（合成資料）', () => {
  const data = { itemBase: [], npcBase: [] } as unknown as Pick<ReleaseData, 'itemBase' | 'npcBase'>;
  // 物品 1 售價 100、物品 2 售價 10（自訂價）；物品 3 沒有價格
  const prices: Array<[number, number, number, number]> = [
    [1, 0, 0, 100],
    [2, 0, 0, 10],
  ];

  it('期望產值為 Σ 實際機率 × 售價，期望經驗只在成功時給', () => {
    const [row] = gatherRows(
      [
        recipe({
          returns: [
            ret({ id: 1, level: 1, baseChance: 0.25, maxChance: 0.97, xp: 5 }),
            ret({ id: 2, level: 1, baseChance: 0.5, maxChance: 0.5, xp: 7 }),
          ],
        }),
      ],
      'woodcutting',
      data,
      prices,
      51,
    );
    // 第一項 min(0.25 + 0.5, 0.97) = 0.75；第二項實際機率 0.25 × 0.5
    expect(row.expectedValue).toBeCloseTo(0.75 * 100 + 0.25 * 0.5 * 10);
    expect(row.value.expectedXp).toBeCloseTo(0.75 * 5 + 0.25 * 0.5 * 7);
  });

  it('任一產出缺價格：期望產值為 null', () => {
    const [row] = gatherRows([recipe({ returns: [ret({ id: 3, chance: 1 })] })], 'woodcutting', data, prices);
    expect(row.missingPrice).toBe(true);
    expect(row.expectedValue).toBeNull();
  });

  it('只取指定技能', () => {
    const rows = gatherRows(
      [recipe({ returns: [ret({ id: 1, chance: 1 })] }), recipe({ skill: 'mining', resultIndex: 1 })],
      'woodcutting',
      data,
      prices,
    );
    expect(rows).toHaveLength(1);
  });

  it('isGathering：有 consumes 的不是採集', () => {
    expect(isGathering(recipe({}))).toBe(true);
    expect(isGathering(recipe({ consumes: [{ id: 1, count: 1 }] }))).toBe(false);
  });
});

describe('7649 資料的 gather 列', () => {
  let raw: ReleaseData;
  let recipes: Recipe[];
  beforeAll(() => {
    raw = loadReleaseForTest();
    recipes = buildRecipes(raw.objectBase).filter(isGathering);
  });

  it('woodcutting 16、mining 57、fishing 26、farming 54 列', () => {
    expect(gatherRows(recipes, 'woodcutting', raw, [])).toHaveLength(16);
    expect(gatherRows(recipes, 'mining', raw, [])).toHaveLength(57);
    expect(gatherRows(recipes, 'fishing', raw, [])).toHaveLength(26);
    expect(gatherRows(recipes, 'farming', raw, [])).toHaveLength(54);
  });

  it('mushroom：fungiculture 沒有 consumes 的 24 列，需求等級 1 至 115', () => {
    const rows = gatherRows(recipes, 'fungiculture', raw, []);
    expect(rows).toHaveLength(24);
    expect(Math.max(...rows.map((row) => row.levelRange?.max ?? 0))).toBe(115);
    expect(Math.min(...rows.map((row) => row.levelRange?.min ?? 0))).toBe(1);
  });

  it('不含活動限定：woodcutting 與 mining 都沒有 5594、5599、5600、5601 號產出', () => {
    const ids = new Set(
      [...gatherRows(recipes, 'woodcutting', raw, []), ...gatherRows(recipes, 'mining', raw, [])].flatMap((row) =>
        row.recipe.returns.map((entry) => entry.id),
      ),
    );
    for (const id of [5594, 5599, 5600, 5601]) expect(ids.has(id)).toBe(false);
  });

  it('woodcutting 第一列 Fir tree：玩家 51 級時第一項 75%、第二項 1.5%，期望經驗約 3.78', () => {
    const [row] = gatherRows(recipes, 'woodcutting', raw, [], 51);
    expect(row.recipe.objectIndex).toBe(0);
    expect(row.chanceTexts).toEqual(['75%', '1.5%']);
    expect(row.value.expectedXp).toBeCloseTo(0.75 * 5 + 0.25 * 0.015 * 7);
    expect(gatherRows(recipes, 'woodcutting', raw, [])[0].chanceTexts).toEqual(['25%~97%', '1.5%']);
  });

  it('fishing 第一列：1~20，id 8 在 30 級為 70%、id 12 為 45%', () => {
    const [row] = gatherRows(recipes, 'fishing', raw, [], 30);
    expect(levelRangeText(row.levelRange)).toBe('1~20');
    const byId = (id: number) => row.recipe.returns.findIndex((entry) => entry.id === id);
    expect(row.chanceTexts[byId(8)]).toBe('70%');
    expect(row.chanceTexts[byId(12)]).toBe('45%');
  });

  it('farming 需求等級取種子的 min_farming：41 個物件有種子，28 個與 return level 不同', () => {
    const seedLevels = farmingSeedLevels(raw.itemBase);
    const rows = gatherRows(recipes, 'farming', raw, [], undefined, seedLevels);
    const seeded = rows.filter((row) => seedLevels.has(row.recipe.objectIndex));
    expect(seeded).toHaveLength(41);
    const byObject = (id: number) => rows.find((row) => row.recipe.objectIndex === id)?.levelRange;
    expect(byObject(307)).toEqual({ min: 2, max: 2 });
    expect(byObject(317)).toEqual({ min: 45, max: 45 });
    expect(byObject(689)).toEqual({ min: 110, max: 110 });
    expect(byObject(655)).toEqual({ min: 120, max: 120 });
    // 沒有種子的物件仍用 return 的 level
    expect(byObject(639)).toEqual({ min: 50, max: 50 });
    expect(byObject(1020)).toEqual({ min: 1, max: 1 });
    const changed = seeded.filter((row) => {
      const original = gatherRows(recipes, 'farming', raw, []).find((r) => r.key === row.key)?.levelRange;
      return original?.min !== row.levelRange?.min;
    });
    expect(changed).toHaveLength(28);
  });

  it('farming 第一列只有 id 220，成功率 100%、期望經驗 5', () => {
    const [row] = gatherRows(recipes, 'farming', raw, []);
    expect(row.recipe.returns.map((entry) => entry.id)).toEqual([220]);
    expect(row.chanceTexts).toEqual(['100%']);
    expect(row.value.expectedXp).toBe(5);
  });
});
