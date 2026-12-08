/** DataTable 工具列開關篩選；純函式，不碰 DOM */

export interface TableFilter<T> {
  /** 開關的識別，同一表內不可重複 */
  id: string;
  /** 工具列顯示的標籤（會經過翻譯） */
  label: string;
  /** 同一 group 的開關彼此為或（OR），例如技能種類 */
  group?: string;
  /** 該列要保留時回傳 true */
  predicate: (row: T, index: number) => boolean;
}

/** 開關全關不過濾；同一 group 內為或（OR），不同 group 與沒有 group 的開關之間為且（AND） */
export function applyFilters<T>(
  indices: number[],
  rows: T[],
  filters: TableFilter<T>[],
  active: ReadonlySet<string>,
): number[] {
  const on = filters.filter((filter) => active.has(filter.id));
  if (on.length === 0) return indices;
  const clauses = new Map<string, TableFilter<T>[]>();
  on.forEach((filter) => {
    const key = filter.group === undefined ? `id:${filter.id}` : `group:${filter.group}`;
    clauses.set(key, [...(clauses.get(key) ?? []), filter]);
  });
  return indices.filter((index) =>
    [...clauses.values()].every((clause) => clause.some((filter) => filter.predicate(rows[index], index))),
  );
}
