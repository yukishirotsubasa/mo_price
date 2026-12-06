import { describe, expect, it } from 'vitest';
import { applyFilters } from './tableFilters';
import { hideMissingPriceFilter, profitFilters, profitableOnlyFilter, type ProfitFilterRow } from './profitFilters';

const rows: ProfitFilterRow[] = [
  { profit: 10, missingPrice: false },
  { profit: -5, missingPrice: false },
  { profit: 0, missingPrice: false },
  { profit: null, missingPrice: true },
];

describe('利潤工具列開關', () => {
  it('只看有賺：只留利潤大於 0，缺價格不命中', () => {
    expect(applyFilters([0, 1, 2, 3], rows, profitFilters, new Set([profitableOnlyFilter.id]))).toEqual([0]);
  });

  it('隱藏缺價格：濾掉缺價格的列', () => {
    expect(applyFilters([0, 1, 2, 3], rows, profitFilters, new Set([hideMissingPriceFilter.id]))).toEqual([0, 1, 2]);
  });

  it('全關不過濾', () => {
    expect(applyFilters([0, 1, 2, 3], rows, profitFilters, new Set())).toEqual([0, 1, 2, 3]);
  });
});
