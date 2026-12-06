import type { PriceInput } from '../data/priceStore';
import type { ReleaseData } from '../types';
import { craftRows, hasConsumes, type CraftRow } from './craftRows';
import type { Recipe } from './recipes';

/** gather 技能頁（woodcutting、mining…）的一列：一個採集物件，每次採集的期望值，沒有材料成本與利潤 */
export interface GatherRow extends CraftRow {
  /** 每次採集的期望產值；任一產出查不到價格時為 null（頁面顯示 `—`） */
  expectedValue: number | null;
}

/** 需求等級欄文字：最低與最高相同時只顯示一個數字，否則 `最低~最高`；沒有 return 時為空字串 */
export function levelRangeText(range: { min: number; max: number } | null): string {
  if (!range) return '';
  return range.min === range.max ? String(range.min) : `${range.min}~${range.max}`;
}

/** 某技能的採集配方轉成頁面列；skillLevel 為目前玩家該技能的等級，沒有時成功率為 base_chance */
export function gatherRows(
  recipes: Recipe[],
  skill: string,
  data: Pick<ReleaseData, 'itemBase' | 'npcBase'>,
  priceRows: PriceInput,
  skillLevel?: number,
): GatherRow[] {
  return craftRows(recipes, skill, data, priceRows, skillLevel).map((row) => ({
    ...row,
    expectedValue: row.missingPrice ? null : row.value.expectedValue,
  }));
}

/** 只收沒有消耗材料的配方（採集）；有 consumes 的同技能配方是製作，屬於 craft 頁 */
export const isGathering = (recipe: Pick<Recipe, 'consumes'>) => !hasConsumes(recipe);
