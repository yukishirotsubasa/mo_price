import type { PriceSource } from '../data/priceStore';

/** 利潤；空值（null）代表缺價格或無法計算，顯示 `—`、排序排最後 */
export interface ProfitResult {
  profit: number | null;
}

/** 任一來源是 `none`（查不到價格）就算缺價格 */
export function hasMissingPrice(sources: Iterable<PriceSource>) {
  for (const source of sources) if (source === 'none') return true;
  return false;
}

/** 合併多組缺價格旗標（材料、成品、各層成本…）：任一為真即為真 */
export function mergeMissingPrice(...flags: boolean[]) {
  return flags.some(Boolean);
}

/**
 * 利潤 = 售價 − 期望成本。
 * 缺價格、售價或期望成本不是有限數字（例如成功率 0 時的 Infinity）時為空。
 */
export function computeProfit(sellPrice: number, expectedCost: number, missingPrice = false): ProfitResult {
  if (missingPrice || !Number.isFinite(sellPrice) || !Number.isFinite(expectedCost)) {
    return { profit: null };
  }
  return { profit: sellPrice - expectedCost };
}

/**
 * 每經驗花費 = 利潤 ÷ 經驗；兩者必須是同一基準（都是每次嘗試的期望值，或都是成功一件）。
 * 利潤為空值、經驗為 0 或兩者不是有限數字時為空。
 */
export function profitPerXp(profit: number | null | undefined, xp: number | null | undefined): number | null {
  if (profit === null || profit === undefined || xp === null || xp === undefined) return null;
  if (!Number.isFinite(profit) || !Number.isFinite(xp) || xp === 0) return null;
  return profit / xp;
}

/** 排序用數值：空值給空字串，DataTable 的排序會把空儲存格排最後 */
export function sortValue(value: number | null | undefined): number | '' {
  return value === null || value === undefined || !Number.isFinite(value) ? '' : value;
}

/** 數值比較，空值不論升降序都排最後 */
export function compareNullsLast(a: number | null | undefined, b: number | null | undefined, dir: 'asc' | 'desc' = 'asc') {
  const aEmpty = sortValue(a) === '';
  const bEmpty = sortValue(b) === '';
  if (aEmpty || bEmpty) return aEmpty === bEmpty ? 0 : aEmpty ? 1 : -1;
  const diff = (a as number) - (b as number);
  return dir === 'asc' ? diff : -diff;
}

export type ProfitSign = 'positive' | 'negative' | 'zero' | 'empty';

export function profitSign(value: number | null | undefined): ProfitSign {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'empty';
  if (value > 0) return 'positive';
  if (value < 0) return 'negative';
  return 'zero';
}

export interface MaterialLineInput {
  itemId: number;
  count: number;
  unitPrice: number;
  source: PriceSource;
}

export interface MaterialLine extends MaterialLineInput {
  subtotal: number;
  /** 佔材料總花費的比例（0–1）；總花費為 0 時全部為 0 */
  share: number;
  /** 花費最高的一項（並列時取第一項）；總花費為 0 時沒有 */
  isTop: boolean;
}

/** 材料明細：小計 = 單價 × 數量，佔比加總為 1，標出花費最高的一項 */
export function materialBreakdown(inputs: MaterialLineInput[]): { lines: MaterialLine[]; total: number } {
  const subtotals = inputs.map((line) => line.unitPrice * line.count);
  const total = subtotals.reduce((sum, value) => sum + value, 0);
  let topIndex = -1;
  if (total > 0) {
    subtotals.forEach((value, index) => {
      if (topIndex < 0 || value > subtotals[topIndex]) topIndex = index;
    });
  }
  const lines = inputs.map((line, index) => ({
    ...line,
    subtotal: subtotals[index],
    share: total > 0 ? subtotals[index] / total : 0,
    isTop: index === topIndex,
  }));
  return { lines, total };
}
