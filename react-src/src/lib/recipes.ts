import { resolveMaterialPrice, resolveSellPrice, type PriceInput, type PriceSource } from '../data/priceStore';
import type { ReleaseData } from '../types';
import { asArray, percent } from './format';
import { computeProfit, hasMissingPrice, materialBreakdown, profitPerXp, type MaterialLine } from './profit';

/** 配方內的一項物品：id 與數量 */
export interface RecipeItem {
  id: number;
  count: number;
}

/** 一個 return：成功率欄位三選一（base_chance 加 max_chance／只有 base_chance／只有 chance） */
export interface RecipeReturn {
  id: number;
  level: number;
  baseChance?: number;
  maxChance?: number;
  /** 只有 `chance` 的固定成功率 */
  chance?: number;
  xp: number;
  /** 成功時的產出數量，沒有則 1 */
  count: number;
}

/** 統一格式的配方列：object_base 一個物件的一個 result */
export interface Recipe {
  skill: string;
  /** 物件的 b_i（沒有時用陣列索引） */
  objectIndex: number;
  objectName: string;
  /** 該物件 results 內的順序 */
  resultIndex: number;
  /** 需要但不消耗，不計成本 */
  requires: RecipeItem[];
  /** 每次動作消耗的材料，沒有成功時全部消失 */
  consumes: RecipeItem[];
  returns: RecipeReturn[];
  /** 孢子種植列（由 plantingRecipes 組出，不是 object_base 的 result） */
  planting?: boolean;
}

function finiteOrUndefined(value: unknown) {
  if (value === undefined || value === null || value === '') return undefined;
  const num = Number(value);
  return Number.isFinite(num) ? num : undefined;
}

function toItems(value: unknown): RecipeItem[] {
  return asArray<unknown>(value).flatMap((entry) => {
    if (typeof entry === 'number') return [{ id: entry, count: 1 }];
    if (entry && typeof entry === 'object') {
      const record = entry as Record<string, unknown>;
      const id = finiteOrUndefined(record.id);
      if (id === undefined) return [];
      return [{ id, count: finiteOrUndefined(record.count) ?? 1 }];
    }
    return [];
  });
}

function toReturn(entry: Record<string, any>, resultCount: unknown): RecipeReturn {
  return {
    id: Number(entry.id),
    level: Number(entry.level) || 0,
    baseChance: finiteOrUndefined(entry.base_chance),
    maxChance: finiteOrUndefined(entry.max_chance),
    chance: finiteOrUndefined(entry.chance),
    xp: Number(entry.xp) || 0,
    count: finiteOrUndefined(entry.count) ?? finiteOrUndefined(resultCount) ?? 1,
  };
}

/** 消耗材料：寫在 result 上，或寫在 return 上（取第一個有 consumes 的 return；同一次動作只消耗一次） */
function resultConsumes(result: Record<string, any>, returns: Array<Record<string, any>>) {
  const own = toItems(result.consumes);
  if (own.length) return own;
  for (const entry of returns) {
    const items = toItems(entry?.consumes);
    if (items.length) return items;
  }
  return [];
}

/**
 * 把 `object_base[i].params.results[]` 轉成統一的配方列。
 * 活動限定（`we_only` 為 true）的 return 在這裡直接丟掉，之後的計算與顯示都看不到它。
 * 沒有 `skill` 的 result 不是配方，略過。
 */
export function buildRecipes(objectBase: ReleaseData['objectBase']): Recipe[] {
  const recipes: Recipe[] = [];
  objectBase.forEach((object, arrayIndex) => {
    if (!object) return;
    asArray<Record<string, any>>(object.params?.results).forEach((result, resultIndex) => {
      if (!result || typeof result.skill !== 'string' || !result.skill) return;
      const rawReturns = asArray<Record<string, any>>(result.returns);
      recipes.push({
        skill: result.skill,
        objectIndex: Number(object.b_i ?? arrayIndex),
        objectName: String(object.name ?? ''),
        resultIndex,
        requires: toItems(result.requires),
        consumes: resultConsumes(result, rawReturns),
        returns: rawReturns
          .filter((entry) => entry && entry.we_only !== true)
          .map((entry) => toReturn(entry, result.count)),
      });
    });
  });
  return recipes;
}

/**
 * 單一 return 的成功率（0–1）：
 * - base_chance 加 max_chance：min(base + (技能等級 − level) ÷ 100, max)
 * - 只有 base_chance：min(base + (技能等級 − level) ÷ 100, 1)
 * - 只有 chance：固定值
 * 結果下限為 0。沒有技能等級時以 level 計算（即 base_chance）。
 */
export function returnChance(entry: RecipeReturn, skillLevel?: number) {
  let chance: number;
  if (entry.baseChance !== undefined) {
    const level = skillLevel === undefined || !Number.isFinite(skillLevel) ? entry.level : skillLevel;
    chance = Math.min(entry.baseChance + (level - entry.level) / 100, entry.maxChance ?? 1);
  } else {
    chance = entry.chance ?? 0;
  }
  return Math.max(0, chance);
}

/** 依序抽：第 i 項實際機率 = 前面各項失敗率的連乘 × 第 i 項成功率 */
export function actualChances(chances: number[]) {
  let cumulativeFailure = 1;
  return chances.map((chance) => {
    const actual = cumulativeFailure * chance;
    cumulativeFailure *= 1 - chance;
    return actual;
  });
}

/** 成功率欄的顯示範圍：有 max_chance 且大於 base 時為 base～max，否則單一值（max 為 null） */
export function returnChanceRange(entry: RecipeReturn): { min: number; max: number | null } {
  if (entry.baseChance !== undefined) {
    const max = entry.maxChance !== undefined && entry.maxChance > entry.baseChance ? entry.maxChance : null;
    return { min: entry.baseChance, max };
  }
  return { min: entry.chance ?? 0, max: null };
}

export interface RecipeReturnValue {
  itemId: number;
  count: number;
  level: number;
  xp: number;
  chance: number;
  actualChance: number;
  sellPrice: number;
  source: PriceSource;
}

export interface RecipeValue {
  returns: RecipeReturnValue[];
  materials: MaterialLine[];
  materialCost: number;
  /** Σ 實際機率 × 售價 × 產出數量 */
  expectedValue: number;
  /** 期望產值 − 材料成本；缺價格為 null */
  profit: number | null;
  /** Σ 實際機率 × xp（成功才給經驗） */
  expectedXp: number;
  /** 淨利 ÷ 期望經驗（皆為每次動作的期望值）；淨利為空值或期望經驗為 0 為 null */
  profitPerXp: number | null;
  missingPrice: boolean;
}

/**
 * 一次動作的期望值。
 * @param skillLevel 玩家該技能的等級；沒有時以 return 的 level 計算
 */
export function evaluateRecipe(
  recipe: Recipe,
  data: Pick<ReleaseData, 'itemBase' | 'npcBase'>,
  rows: PriceInput,
  skillLevel?: number,
): RecipeValue {
  const materials = materialBreakdown(
    recipe.consumes.map((item) => {
      const { price, source } = resolveMaterialPrice(item.id, data.itemBase, rows);
      return { itemId: item.id, count: item.count, unitPrice: price, source };
    }),
  );
  const chances = recipe.returns.map((entry) => returnChance(entry, skillLevel));
  const actual = actualChances(chances);
  const returns = recipe.returns.map((entry, index): RecipeReturnValue => {
    const { price, source } = resolveSellPrice(entry.id, data, rows);
    return {
      itemId: entry.id,
      count: entry.count,
      level: entry.level,
      xp: entry.xp,
      chance: chances[index],
      actualChance: actual[index],
      sellPrice: price,
      source,
    };
  });
  const expectedValue = returns.reduce((sum, entry) => sum + entry.actualChance * entry.sellPrice * entry.count, 0);
  const expectedXp = returns.reduce((sum, entry) => sum + entry.actualChance * entry.xp, 0);
  const missingPrice = hasMissingPrice([...materials.lines.map((line) => line.source), ...returns.map((entry) => entry.source)]);
  const { profit } = computeProfit(expectedValue, materials.total, missingPrice);
  return {
    returns,
    materials: materials.lines,
    materialCost: materials.total,
    expectedValue,
    profit,
    expectedXp,
    profitPerXp: profitPerXp(profit, expectedXp),
    missingPrice,
  };
}

/** 配方所有 return 的需求等級範圍（最低到最高）；沒有 return 時為 null */
export function recipeLevelRange(recipe: Recipe): { min: number; max: number } | null {
  if (!recipe.returns.length) return null;
  const levels = recipe.returns.map((entry) => entry.level);
  return { min: Math.min(...levels), max: Math.max(...levels) };
}

/**
 * 成功率欄的文字：有玩家技能等級時為該等級的成功率；沒有時為 base_chance，
 * 有 max_chance 且大於 base 時顯示 `base~max`。
 * 小數 3 位：採集頁的稀有產出機率最細到 0.008%（7649 版實測，其餘頁最多 1 位），多餘的 0 由 percent 去掉。
 */
export function recipeChanceText(entry: RecipeReturn, skillLevel?: number) {
  if (skillLevel !== undefined && Number.isFinite(skillLevel)) return percent(returnChance(entry, skillLevel), 3);
  const { min, max } = returnChanceRange(entry);
  return max === null ? percent(min, 3) : `${percent(min, 3)}~${percent(max, 3)}`;
}
