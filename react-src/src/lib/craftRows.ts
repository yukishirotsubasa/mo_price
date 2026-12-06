import { buildPriceMap, type PriceInput } from '../data/priceStore';
import type { ReleaseData } from '../types';
import { profitPerXp } from './profit';
import {
  evaluateRecipe,
  recipeChanceText,
  recipeLevelRange,
  type Recipe,
  type RecipeValue,
} from './recipes';

/** craft 技能頁（Jewelry、Alchemy、Cooking…）的一列：一個物件的一個 result，每次動作的期望值 */
export interface CraftRow {
  /** 穩定 key：物件索引與 result 順序 */
  key: string;
  recipe: Recipe;
  value: RecipeValue;
  /** 各 return 的成功率欄文字，順序與 recipe.returns 相同 */
  chanceTexts: string[];
  /** 需求等級範圍（最低到最高）；沒有 return 時為 null */
  levelRange: { min: number; max: number } | null;
  profit: number | null;
  profitPerXp: number | null;
  missingPrice: boolean;
}

/**
 * 每經驗花費 = 淨利 ÷ 期望經驗（兩者皆為每次動作的期望值）。
 * 淨利為空值（缺價格）、期望經驗為 0 或不是有限數字時為空值。
 */
export function costPerXp(profit: number | null | undefined, expectedXp: number | null | undefined): number | null {
  return profitPerXp(profit, expectedXp);
}

/** 某技能的配方轉成頁面列；skillLevel 為目前玩家該技能的等級，沒有時成功率為 base_chance */
export function craftRows(
  recipes: Recipe[],
  skill: string,
  data: Pick<ReleaseData, 'itemBase' | 'npcBase'>,
  priceRows: PriceInput,
  skillLevel?: number,
): CraftRow[] {
  const prices = Array.isArray(priceRows) ? buildPriceMap(priceRows) : priceRows;
  return recipes
    .filter((recipe) => recipe.skill === skill)
    .map((recipe) => {
      const value = evaluateRecipe(recipe, data, prices, skillLevel);
      return {
        key: `${recipe.objectIndex}-${recipe.resultIndex}`,
        recipe,
        value,
        chanceTexts: recipe.returns.map((entry) => recipeChanceText(entry, skillLevel)),
        levelRange: recipeLevelRange(recipe),
        profit: value.profit,
        profitPerXp: costPerXp(value.profit, value.expectedXp),
        missingPrice: value.missingPrice,
      };
    });
}

/** 有消耗材料的配方（製作）；沒有 consumes 的同技能配方是採集，屬於 gather 頁 */
export function hasConsumes(recipe: Pick<Recipe, 'consumes'>) {
  return recipe.consumes.length > 0;
}
