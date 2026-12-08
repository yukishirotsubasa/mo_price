import { describe, expect, it } from 'vitest';
import { applyFilters, type TableFilter } from './tableFilters';

describe('applyFilters', () => {
  const rows = [
    { profit: 10, priced: true },
    { profit: -5, priced: true },
    { profit: 20, priced: false },
    { profit: 30, priced: true },
  ];
  const filters: TableFilter<(typeof rows)[number]>[] = [
    { id: 'profit', label: 'Profit only', predicate: (row) => row.profit > 0 },
    { id: 'priced', label: 'Hide missing', predicate: (row) => row.priced },
  ];
  const all = [0, 1, 2, 3];

  it('開關全關：不過濾', () => {
    expect(applyFilters(all, rows, filters, new Set())).toEqual(all);
  });
  it('單一開關', () => {
    expect(applyFilters(all, rows, filters, new Set(['profit']))).toEqual([0, 2, 3]);
  });
  it('多個開關同時開為且（AND）', () => {
    expect(applyFilters(all, rows, filters, new Set(['profit', 'priced']))).toEqual([0, 3]);
  });
  it('同一 group 為或，與其他開關仍為且', () => {
    const grouped: typeof filters = [
      ...filters,
      { id: 'loss', label: 'Loss', group: 'kind', predicate: (row) => row.profit < 0 },
      { id: 'big', label: 'Big', group: 'kind', predicate: (row) => row.profit >= 20 },
    ];
    expect(applyFilters(all, rows, grouped, new Set(['loss', 'big']))).toEqual([1, 2, 3]);
    expect(applyFilters(all, rows, grouped, new Set(['loss', 'big', 'priced']))).toEqual([1, 3]);
  });
  it('沿用傳入的順序與子集', () => {
    expect(applyFilters([3, 0], rows, filters, new Set(['profit']))).toEqual([3, 0]);
  });
  it('沒有定義 filters：不過濾', () => {
    expect(applyFilters(all, rows, [], new Set(['profit']))).toEqual(all);
  });
});
