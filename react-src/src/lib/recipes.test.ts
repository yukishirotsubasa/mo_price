import { beforeAll, describe, expect, it } from 'vitest';
import type { ReleaseData } from '../types';
import { loadReleaseForTest } from '../test/loadRelease';
import {
  actualChances,
  buildRecipes,
  evaluateRecipe,
  recipeChanceText,
  recipeLevelRange,
  returnChance,
  returnChanceRange,
  type Recipe,
  type RecipeReturn,
} from './recipes';

const ret = (partial: Partial<RecipeReturn>): RecipeReturn => ({ id: 1, level: 10, xp: 0, count: 1, ...partial });

describe('成功率', () => {
  it('只有 base_chance：技能高於需求時上限為 1', () => {
    const entry = ret({ baseChance: 0.9 });
    expect(returnChance(entry, 10)).toBeCloseTo(0.9);
    expect(returnChance(entry, 15)).toBeCloseTo(0.95);
    expect(returnChance(entry, 50)).toBe(1);
  });

  it('有 max_chance：不超過 max_chance', () => {
    const entry = ret({ baseChance: 0.7, maxChance: 0.9 });
    expect(returnChance(entry, 20)).toBeCloseTo(0.8);
    expect(returnChance(entry, 40)).toBeCloseTo(0.9);
    expect(returnChance(entry, 99)).toBeCloseTo(0.9);
  });

  it('只有 chance：固定值，與技能等級無關', () => {
    const entry = ret({ chance: 0.35 });
    expect(returnChance(entry, 1)).toBe(0.35);
    expect(returnChance(entry, 99)).toBe(0.35);
    expect(returnChance(entry)).toBe(0.35);
  });

  it('技能等級遠低於需求使算式為負時，下限為 0', () => {
    expect(returnChance(ret({ baseChance: 0.3, level: 80 }), 1)).toBe(0);
    expect(returnChance(ret({ baseChance: 0.3, maxChance: 0.5, level: 80 }), 1)).toBe(0);
  });

  it('沒有技能等級：以 level 計算，等於 base_chance', () => {
    expect(returnChance(ret({ baseChance: 0.7, maxChance: 0.9, level: 33 }))).toBe(0.7);
    expect(returnChance(ret({ baseChance: 0.7, maxChance: 0.9, level: 33 }), Number.NaN)).toBe(0.7);
  });

  it('顯示範圍：max 大於 base 才顯示 base～max', () => {
    expect(returnChanceRange(ret({ baseChance: 0.7, maxChance: 0.9 }))).toEqual({ min: 0.7, max: 0.9 });
    expect(returnChanceRange(ret({ baseChance: 0.7, maxChance: 0.7 }))).toEqual({ min: 0.7, max: null });
    expect(returnChanceRange(ret({ baseChance: 0.7 }))).toEqual({ min: 0.7, max: null });
    expect(returnChanceRange(ret({ chance: 0.4 }))).toEqual({ min: 0.4, max: null });
  });
});

describe('顯示文字', () => {
  it('沒有技能等級：base_chance，有 max 時顯示 base~max', () => {
    expect(recipeChanceText(ret({ baseChance: 0.4 }))).toBe('40%');
    expect(recipeChanceText(ret({ baseChance: 0.4, maxChance: 0.9 }))).toBe('40%~90%');
    expect(recipeChanceText(ret({ chance: 0.25 }))).toBe('25%');
    // 採集的稀有產出：小數最多 3 位，尾端的 0 去掉
    expect(recipeChanceText(ret({ chance: 0.0015 }))).toBe('0.15%');
    expect(recipeChanceText(ret({ chance: 0.00008 }))).toBe('0.008%');
    expect(recipeChanceText(ret({ chance: 0.00058 }))).toBe('0.058%');
  });

  it('有技能等級：該等級的成功率；等級 60、level 40、base 0.4 為 60%', () => {
    expect(recipeChanceText(ret({ baseChance: 0.4, level: 40 }), 60)).toBe('60%');
    expect(recipeChanceText(ret({ baseChance: 0.4, level: 40 }), 30)).toBe('30%');
  });

  it('需求等級範圍取各 return 的最低到最高', () => {
    const recipe = { returns: [ret({ level: 40 }), ret({ level: 10 }), ret({ level: 25 })] } as unknown as Recipe;
    expect(recipeLevelRange(recipe)).toEqual({ min: 10, max: 40 });
    expect(recipeLevelRange({ returns: [] } as unknown as Recipe)).toBeNull();
  });
});

describe('依序抽', () => {
  it('[0.5, 0.5, 1] 的實際機率為 0.5、0.25、0.25，總和 1', () => {
    const result = actualChances([0.5, 0.5, 1]);
    expect(result).toEqual([0.5, 0.25, 0.25]);
    expect(result.reduce((sum, value) => sum + value, 0)).toBe(1);
  });

  it('前一項成功率 0 時不影響後一項', () => {
    expect(actualChances([0, 0.4])).toEqual([0, 0.4]);
  });
});

describe('期望值', () => {
  // 物品 1 售價 100（自訂價）、物品 2 材料價 10（自訂價）
  const data = { itemBase: [], npcBase: [] } as unknown as Pick<ReleaseData, 'itemBase' | 'npcBase'>;
  const rows: Array<[number, number, number, number]> = [
    [1, 0, 0, 100],
    [2, 0, 0, 10],
    [3, 0, 0, 40],
  ];
  const recipe = (partial: Partial<Recipe>): Recipe => ({
    skill: 'test',
    objectIndex: 1,
    objectName: 'obj',
    resultIndex: 0,
    requires: [],
    consumes: [],
    returns: [],
    ...partial,
  });

  it('產值、成本、淨利、期望經驗與每經驗花費', () => {
    const value = evaluateRecipe(
      recipe({
        consumes: [{ id: 2, count: 3 }],
        returns: [ret({ id: 1, baseChance: 0.5, xp: 20 }), ret({ id: 3, baseChance: 1, xp: 10, count: 2 })],
      }),
      data,
      rows,
    );
    expect(value.materialCost).toBe(30);
    // 0.5 × 100 + 0.5 × 40 × 2 = 90
    expect(value.expectedValue).toBeCloseTo(90);
    expect(value.profit).toBeCloseTo(60);
    // 0.5 × 20 + 0.5 × 10
    expect(value.expectedXp).toBeCloseTo(15);
    expect(value.profitPerXp).toBeCloseTo(4);
    expect(value.missingPrice).toBe(false);
    expect(value.returns.map((entry) => entry.actualChance)).toEqual([0.5, 0.5]);
  });

  it('requires 不計成本', () => {
    const value = evaluateRecipe(
      recipe({ requires: [{ id: 2, count: 5 }], returns: [ret({ id: 1, baseChance: 1 })] }),
      data,
      rows,
    );
    expect(value.materialCost).toBe(0);
    expect(value.profit).toBe(100);
  });

  it('材料成本 0（採集）：淨利照算，沒有經驗時每經驗花費為空值', () => {
    const value = evaluateRecipe(recipe({ returns: [ret({ id: 1, chance: 0.25 })] }), data, rows);
    expect(value.materialCost).toBe(0);
    expect(value.expectedValue).toBe(25);
    expect(value.profit).toBe(25);
    expect(value.expectedXp).toBe(0);
    expect(value.profitPerXp).toBeNull();
  });

  it('玩家技能等級提高成功率', () => {
    const r = recipe({ returns: [ret({ id: 1, baseChance: 0.5, maxChance: 0.9, level: 10 })] });
    expect(evaluateRecipe(r, data, rows).expectedValue).toBeCloseTo(50);
    expect(evaluateRecipe(r, data, rows, 30).expectedValue).toBeCloseTo(70);
  });

  it('缺價格：旗標為真，淨利與每經驗花費為空值', () => {
    const value = evaluateRecipe(
      recipe({ consumes: [{ id: 999, count: 1 }], returns: [ret({ id: 1, baseChance: 1 })] }),
      data,
      rows,
    );
    expect(value.missingPrice).toBe(true);
    expect(value.profit).toBeNull();
    expect(value.profitPerXp).toBeNull();
  });
});

describe('buildRecipes 轉換', () => {
  it('丟掉 we_only 的 return，保留其他欄位', () => {
    const recipes = buildRecipes([
      {
        b_i: 7,
        name: 'Tree',
        params: {
          results: [
            {
              skill: 'woodcutting',
              requires: [3],
              consumes: [{ id: 2, count: 4 }],
              returns: [
                { id: 1, level: 5, base_chance: 0.5, we_only: true, xp: 9 },
                { id: 2, level: 5, base_chance: 0.6, max_chance: 0.8, xp: 3, count: 2 },
              ],
            },
            { returns: [] },
          ],
        },
      },
      undefined as any,
    ]);
    expect(recipes).toEqual([
      {
        skill: 'woodcutting',
        objectIndex: 7,
        objectName: 'Tree',
        resultIndex: 0,
        requires: [{ id: 3, count: 1 }],
        consumes: [{ id: 2, count: 4 }],
        returns: [{ id: 2, level: 5, baseChance: 0.6, maxChance: 0.8, chance: undefined, xp: 3, count: 2 }],
      },
    ]);
  });
});

describe('buildRecipes consumes 與 count 的位置', () => {
  it('consumes 寫在 return 上時取第一個有 consumes 的 return；result 上的 count 補給沒有 count 的 return', () => {
    const [recipe] = buildRecipes([
      {
        b_i: 1,
        name: 'X',
        params: {
          results: [
            {
              skill: 'fungiculture',
              count: 2,
              returns: [{ id: 5, level: 1, base_chance: 1, consumes: [{ id: 9, count: 1 }] }],
            },
          ],
        },
      },
    ]);
    expect(recipe.consumes).toEqual([{ id: 9, count: 1 }]);
    expect(recipe.returns[0].count).toBe(2);
  });
});

describe('7649 資料的轉換筆數', () => {
  let recipes: Recipe[];
  let raw: ReleaseData;
  beforeAll(() => {
    raw = loadReleaseForTest();
    recipes = buildRecipes(raw.objectBase);
  });

  const countBySkill = (skill: string, predicate: (recipe: Recipe) => boolean = () => true) =>
    recipes.filter((recipe) => recipe.skill === skill && predicate(recipe)).length;

  it('各技能筆數', () => {
    expect(countBySkill('forging')).toBe(23);
    expect(countBySkill('jewelry')).toBe(235);
    expect(countBySkill('alchemy')).toBe(192);
    expect(countBySkill('cooking')).toBe(118);
    expect(countBySkill('wizardry')).toBe(29);
    expect(countBySkill('fungiculture')).toBe(48);
    expect(countBySkill('woodcutting')).toBe(16);
    expect(countBySkill('mining')).toBe(57);
    expect(countBySkill('fishing')).toBe(26);
    expect(countBySkill('farming')).toBe(54);
  });

  it('fungiculture：有 consumes 的 24 筆屬製作，其餘 24 筆屬採集', () => {
    expect(countBySkill('fungiculture', (recipe) => recipe.consumes.length > 0)).toBe(24);
    expect(countBySkill('fungiculture', (recipe) => recipe.consumes.length === 0)).toBe(24);
  });

  it('被丟掉的 we_only return 共 190 個，轉換後沒有殘留', () => {
    let weOnly = 0;
    raw.objectBase.forEach((object) => {
      (object?.params?.results ?? []).forEach((result: any) => {
        (result?.returns ?? []).forEach((entry: any) => {
          if (entry?.we_only === true) weOnly += 1;
        });
      });
    });
    expect(weOnly).toBe(190);
    const total = (list: Recipe[]) => list.reduce((sum, recipe) => sum + recipe.returns.length, 0);
    let before = 0;
    raw.objectBase.forEach((object) => {
      (object?.params?.results ?? []).forEach((result: any) => {
        if (typeof result?.skill === 'string' && result.skill) before += (result.returns ?? []).length;
      });
    });
    expect(before - total(recipes)).toBe(190);
  });
});
