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

/**
 * 種植需求：種子／孢子物品 `item_base[].params.<技能>_id` 指向 object_base 的物件，
 * `min_<技能>` 是種這個物件要的等級。回傳 物件 id → 種子；同一物件有多個種子時取需求最低的。
 * 沒有對應物品的採收物件（海藻、莓果、蜂巢等）不在表內。
 */
export function plantSeeds(
  itemBase: ReleaseData['itemBase'],
  skill: 'farming' | 'fungiculture',
): Map<number, { itemId: number; level: number }> {
  const seeds = new Map<number, { itemId: number; level: number }>();
  for (const item of itemBase) {
    const target = item?.params?.[`${skill}_id`];
    const required = item?.params?.[`min_${skill}`];
    if (target == null || required == null) continue;
    const objectId = Number(target);
    const level = Number(required);
    if (!Number.isFinite(objectId) || !Number.isFinite(level)) continue;
    const known = seeds.get(objectId);
    if (known === undefined || level < known.level) seeds.set(objectId, { itemId: item.b_i, level });
  }
  return seeds;
}

/** farming 物件 id → 種植需求等級 */
export function farmingSeedLevels(itemBase: ReleaseData['itemBase']): Map<number, number> {
  return new Map([...plantSeeds(itemBase, 'farming')].map(([objectId, seed]) => [objectId, seed.level]));
}

/**
 * 某技能的採集配方轉成頁面列；skillLevel 為目前玩家該技能的等級，沒有時成功率為 base_chance。
 * levelOverrides（物件 id → 需求等級）有該物件時，需求等級欄改用它，沒有則用 return 的 level。
 */
export function gatherRows(
  recipes: Recipe[],
  skill: string,
  data: Pick<ReleaseData, 'itemBase' | 'npcBase'>,
  priceRows: PriceInput,
  skillLevel?: number,
  levelOverrides?: ReadonlyMap<number, number>,
): GatherRow[] {
  return craftRows(recipes, skill, data, priceRows, skillLevel).map((row) => {
    const override = levelOverrides?.get(row.recipe.objectIndex);
    return {
      ...row,
      levelRange: override === undefined ? row.levelRange : { min: override, max: override },
      expectedValue: row.missingPrice ? null : row.value.expectedValue,
    };
  });
}

/** 只收沒有消耗材料的配方（採集）；有 consumes 的同技能配方是製作，屬於 craft 頁 */
export const isGathering = (recipe: Pick<Recipe, 'consumes'>) => !hasConsumes(recipe);
