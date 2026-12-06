import { describe, expect, it } from 'vitest';
import { applyFilters, buildCsv, escapeCsvCell, routeFileBase, type TableFilter } from './tableExport';

describe('escapeCsvCell', () => {
  it('一般文字不加引號', () => {
    expect(escapeCsvCell('Iron Sword')).toBe('Iron Sword');
  });
  it('逗號、雙引號、換行都會被包住並跳脫', () => {
    expect(escapeCsvCell('a,b')).toBe('"a,b"');
    expect(escapeCsvCell('say "hi"')).toBe('"say ""hi"""');
    expect(escapeCsvCell('line1\nline2')).toBe('"line1\nline2"');
    expect(escapeCsvCell('a\rb')).toBe('"a\rb"');
  });
});

describe('buildCsv', () => {
  it('開頭有 BOM，標題在第一行，欄位依傳入順序', () => {
    const csv = buildCsv(['名稱', 'ID'], [['鐵劍', '1'], ['木盾', '2']]);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv.slice(1)).toBe('名稱,ID\r\n鐵劍,1\r\n木盾,2');
  });
  it('含特殊字元的儲存格被跳脫', () => {
    const csv = buildCsv(['a', 'b'], [['x,y', 'he said "ok"\nnext']]);
    expect(csv.slice(1)).toBe('a,b\r\n"x,y","he said ""ok""\nnext"');
  });
  it('沒有資料列時只有標題', () => {
    expect(buildCsv(['a'], []).slice(1)).toBe('a');
  });
});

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
  it('沿用傳入的順序與子集', () => {
    expect(applyFilters([3, 0], rows, filters, new Set(['profit']))).toEqual([3, 0]);
  });
  it('沒有定義 filters：不過濾', () => {
    expect(applyFilters(all, rows, [], new Set(['profit']))).toEqual(all);
  });
});

describe('routeFileBase', () => {
  it('取路由名稱，去掉查詢字串', () => {
    expect(routeFileBase('#/item')).toBe('item');
    expect(routeFileBase('#/forging-cost?x=1')).toBe('forging-cost');
  });
  it('巢狀路徑的斜線換成連字號', () => {
    expect(routeFileBase('#/craft/fletching')).toBe('craft-fletching');
  });
  it('空 hash 為 home', () => {
    expect(routeFileBase('')).toBe('home');
    expect(routeFileBase('#/')).toBe('home');
  });
});
