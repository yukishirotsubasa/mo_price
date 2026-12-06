import type { TableFilter } from './tableFilters';

/** 有利潤與缺價格旗標的列；利潤頁共用的工具列開關以此為條件 */
export interface ProfitFilterRow {
  profit: number | null;
  missingPrice: boolean;
}

/** 「只看有賺」：利潤大於 0；利潤為空值（缺價格）的列不會命中 */
export const profitableOnlyFilter: TableFilter<ProfitFilterRow> = {
  id: 'profitable',
  label: 'Profitable only',
  predicate: (row) => row.profit !== null && Number.isFinite(row.profit) && row.profit > 0,
};

/** 「隱藏缺價格」：濾掉任一材料或成品查不到價格的列 */
export const hideMissingPriceFilter: TableFilter<ProfitFilterRow> = {
  id: 'hide-missing-price',
  label: 'Hide missing prices',
  predicate: (row) => !row.missingPrice,
};

/** 給 DataTable 的 `filters`；模組常數，引用穩定 */
export const profitFilters: TableFilter<ProfitFilterRow>[] = [profitableOnlyFilter, hideMissingPriceFilter];
