import type { CarpentryFormula, Formula, MaterialXpTable } from '../types';
import { flattenPattern } from './calculations';

/** 材料 id × 數量；用 [id, count] 配對表示，與 flattenPattern 的結果同形 */
export type MaterialCount = readonly [itemId: number, count: number];

/** 單一材料的經驗；不在表中（或不是有限數字）視為 0 */
export function materialXp(table: MaterialXpTable, itemId: number | string) {
  const value = Number(table[String(itemId)]);
  return Number.isFinite(value) ? value : 0;
}

/** 材料經驗加總：Σ(表[材料 id] × 數量) */
export function materialXpTotal(materials: Iterable<MaterialCount>, table: MaterialXpTable) {
  let total = 0;
  for (const [itemId, count] of materials) total += materialXp(table, itemId) * count;
  return total;
}

/** FORGE_FORMULAS 的經驗值（成功時） */
export function forgeFormulaXp(formula: Pick<Formula, 'pattern'>, table: MaterialXpTable) {
  return materialXpTotal(flattenPattern(formula.pattern), table);
}

/** FORGE_FORMULAS 每次嘗試的期望經驗：失敗拿一半，經驗 × (1 + 成功率) ÷ 2 */
export function forgeExpectedXp(formula: Pick<Formula, 'pattern' | 'chance'>, table: MaterialXpTable) {
  const chance = Number(formula.chance ?? 0);
  return (forgeFormulaXp(formula, table) * (1 + chance)) / 2;
}

/** Fletching 公式的經驗值（成功時）；材料為 pattern 內的 id */
export function fletchingFormulaXp(formula: Pick<Formula, 'pattern'>, table: MaterialXpTable) {
  return materialXpTotal(flattenPattern(formula.pattern), table);
}

/** Fletching 每次嘗試的期望經驗：成功才拿，經驗 × 成功率 */
export function fletchingExpectedXp(formula: Pick<Formula, 'pattern' | 'chance'>, table: MaterialXpTable) {
  return fletchingFormulaXp(formula, table) * Number(formula.chance ?? 0);
}

/** Carpentry 公式的經驗值：consumes 的材料加總 */
export function carpentryFormulaXp(formula: Pick<CarpentryFormula, 'consumes'>, table: MaterialXpTable) {
  return materialXpTotal((formula.consumes ?? []).map((m) => [m.id, m.count] as const), table);
}

/** Carpentry 沒有失敗機制，期望經驗等於經驗值 */
export function carpentryExpectedXp(formula: Pick<CarpentryFormula, 'consumes'>, table: MaterialXpTable) {
  return carpentryFormulaXp(formula, table);
}

/**
 * Recycle 的期望經驗：回收成功率 × 產出材料（該 FORGE_FORMULAS 公式的 pattern）的經驗加總。
 * 成功率沿用 recycle_chance，沒有就 50%。
 */
export function recycleExpectedXp(formula: Pick<Formula, 'pattern' | 'recycle_chance'>, table: MaterialXpTable) {
  const chance = formula.recycle_chance ?? 0.5;
  return chance * materialXpTotal(flattenPattern(formula.pattern), table);
}
