/** DataTable 的 CSV 組裝與工具列開關篩選；純函式，不碰 DOM */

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

/** 含逗號、雙引號、換行（含 CR）的儲存格以雙引號包住，內部雙引號重複一次 */
export function escapeCsvCell(text: string): string {
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const BOM = '\uFEFF';

/** 欄位順序即傳入的順序；開頭帶 UTF-8 BOM 讓 Excel 正確辨識中文，列以 CRLF 分隔 */
export function buildCsv(headers: string[], rows: string[][]): string {
  const lines = [headers, ...rows].map((cells) => cells.map(escapeCsvCell).join(','));
  return BOM + lines.join('\r\n');
}

/** 目前路由名稱（hash 去掉開頭 # / 與查詢字串）；空則為 home */
export function routeFileBase(hash: string): string {
  const route = hash.replace(/^#\/?/, '').split('?')[0].replace(/[\/:*?"<>|]+/g, '-').replace(/^-+|-+$/g, '');
  return route || 'home';
}
