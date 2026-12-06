/** DataTable 工具列開關篩選；純函式，不碰 DOM */

export interface TableFilter<T> {
  /** 開關的識別，同一表內不可重複 */
  id: string;
  /** 工具列顯示的標籤（會經過翻譯） */
  label: string;
  /** 該列要保留時回傳 true */
  predicate: (row: T, index: number) => boolean;
}

/** 開關全關不過濾；多個開關同時開為且（AND） */
export function applyFilters<T>(
  indices: number[],
  rows: T[],
  filters: TableFilter<T>[],
  active: ReadonlySet<string>,
): number[] {
  const on = filters.filter((filter) => active.has(filter.id));
  if (on.length === 0) return indices;
  return indices.filter((index) => on.every((filter) => filter.predicate(rows[index], index)));
}
