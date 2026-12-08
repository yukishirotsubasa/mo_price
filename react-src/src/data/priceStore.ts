import type { ItemBaseItem, NpcBaseItem, PriceRow, ReleaseData } from '../types';

const CACHE_KEY = 'price_data';
const LAST_SHEET_KEY = 'lastSuccessfulGoogleSheetUrl';
/** 價格資料最後一次由新站寫入的毫秒時間戳；舊站不寫這個 key */
const UPDATED_AT_KEY = 'price_data_updated_at';

function parseNumericField(value: unknown): number | null {
  if (value === '' || value === null || value === undefined) return 0;
  const num = Number(String(value).replace(/,/g, ''));
  return Number.isNaN(num) ? null : num;
}

export function processRawData(rawData: unknown[][]): PriceRow[] {
  const rows: PriceRow[] = [];
  for (const row of rawData) {
    if (!Array.isArray(row) || row.length < 4) continue;
    const id = parseNumericField(row[0]);
    const marketBuy = parseNumericField(row[1]);
    const marketSell = parseNumericField(row[2]);
    const customPrice = parseNumericField(row[3]);
    if (id === null || marketBuy === null || marketSell === null || customPrice === null) continue;
    if (marketBuy === 0 && marketSell === 0 && customPrice === 0) continue;
    rows.push([id, marketBuy, marketSell, customPrice]);
  }
  return rows;
}

export function readPriceRows(): PriceRow[] {
  const raw = localStorage.getItem(CACHE_KEY);
  if (!raw) return [];
  try {
    return processRawData(JSON.parse(raw) as unknown[][]);
  } catch {
    return [];
  }
}

export function writePriceRows(rows: PriceRow[]) {
  const filtered = rows.filter((row) => row[1] !== 0 || row[2] !== 0 || row[3] !== 0);
  localStorage.setItem(CACHE_KEY, JSON.stringify(filtered));
  localStorage.setItem(UPDATED_AT_KEY, String(Date.now()));
}

/** 讀不到或不是正整數時回傳 null（頁面留白） */
export function readPriceUpdatedAt(): number | null {
  try {
    const value = Number(localStorage.getItem(UPDATED_AT_KEY));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

export function readLastSheetUrl() {
  return localStorage.getItem(LAST_SHEET_KEY) ?? '';
}

export function writeLastSheetUrl(url: string) {
  localStorage.setItem(LAST_SHEET_KEY, url);
}

export function upsertPriceRow(rows: PriceRow[], next: PriceRow): PriceRow[] {
  const index = rows.findIndex((row) => row[0] === next[0]);
  const merged = [...rows];
  if (index >= 0) merged[index] = next;
  else merged.push(next);
  writePriceRows(merged);
  return merged;
}

export function deletePriceRow(rows: PriceRow[], itemId: number): PriceRow[] {
  const next = rows.filter((row) => row[0] !== itemId);
  writePriceRows(next);
  return next;
}

/**
 * 就地調價輸入框的文字 → 數字：空白當 0、允許千分位逗號；
 * 不是數字或為負數回傳 null（呼叫端據此擋下儲存）。
 */
export function parsePriceInput(text: string): number | null {
  const value = parseNumericField(text);
  return value === null || value < 0 ? null : value;
}

/** 把就地調價的三個欄位組成價格列：[物品 id, 市場買價, 市場賣價, 自訂價] */
export function priceRowFromInputs(
  itemId: number,
  inputs: { marketBuy: number; marketSell: number; customPrice: number },
): PriceRow {
  return [itemId, inputs.marketBuy, inputs.marketSell, inputs.customPrice];
}

/**
 * 儲存就地調價：三欄全為 0 時移除該物品的列（與 writePriceRows 濾掉全 0 列一致，記憶體內也一併移除），
 * 否則覆蓋該物品既有的列（沒有就新增）。與市價頁相同，寫入 localStorage 後回傳新的價格列。
 */
export function savePriceEdit(rows: PriceRow[], next: PriceRow): PriceRow[] {
  if (next[1] === 0 && next[2] === 0 && next[3] === 0) return deletePriceRow(rows, next[0]);
  return upsertPriceRow(rows, next);
}

export function parseCsv(csv: string): PriceRow[] {
  const raw = csv
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => {
      const cells: string[] = [];
      let current = '';
      let quoted = false;
      for (let i = 0; i < line.length; i += 1) {
        const char = line[i];
        if (char === '"' && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else if (char === '"') {
          quoted = !quoted;
        } else if (char === ',' && !quoted) {
          cells.push(current.trim());
          current = '';
        } else {
          current += char;
        }
      }
      cells.push(current.trim());
      return cells;
    });
  return processRawData(raw);
}

export function rowsToCsv(rows: PriceRow[]) {
  const escape = (value: unknown) => {
    const text = String(value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return [['item_id', 'market_buy', 'market_sell', 'custom_price'], ...rows]
    .map((row) => row.map(escape).join(','))
    .join('\n');
}

/** 同一物品新舊價格列不同：買價、賣價、自訂價任一不同才算；新增或只在舊資料的列不算 */
export interface PriceConflict {
  itemId: number;
  oldRow: PriceRow;
  newRow: PriceRow;
}

export function findPriceConflicts(newRows: PriceRow[], oldRows: PriceRow[]): PriceConflict[] {
  const oldMap = new Map(oldRows.map((row) => [row[0], row]));
  const conflicts: PriceConflict[] = [];
  for (const newRow of newRows) {
    const oldRow = oldMap.get(newRow[0]);
    if (!oldRow) continue;
    if (oldRow[1] !== newRow[1] || oldRow[2] !== newRow[2] || oldRow[3] !== newRow[3]) {
      conflicts.push({ itemId: newRow[0], oldRow, newRow });
    }
  }
  return conflicts;
}

/**
 * 逐筆合併（不寫入）：只在舊資料的列保留、只在新資料的列加入、
 * 沒有衝突的列保留舊列、衝突的列依 `useNew(itemId)` 取新或舊。
 */
export function resolvePriceRows(newRows: PriceRow[], oldRows: PriceRow[], useNew: (itemId: number) => boolean): PriceRow[] {
  const oldMap = new Map(oldRows.map((row) => [row[0], row]));
  const newMap = new Map(newRows.map((row) => [row[0], row]));
  const finalRows: PriceRow[] = [];

  for (const oldRow of oldRows) {
    if (!newMap.has(oldRow[0])) finalRows.push(oldRow);
  }

  const conflictIds = new Set(findPriceConflicts(newRows, oldRows).map((conflict) => conflict.itemId));
  for (const newRow of newRows) {
    const oldRow = oldMap.get(newRow[0]);
    if (!oldRow) {
      finalRows.push(newRow);
      continue;
    }
    finalRows.push(conflictIds.has(newRow[0]) && useNew(newRow[0]) ? newRow : oldRow);
  }
  return finalRows;
}

/** 全部套用新的（`useNewConflicts`）或全部保留舊的，並寫入 localStorage */
export function mergePriceRows(newRows: PriceRow[], oldRows: PriceRow[], useNewConflicts: boolean): PriceRow[] {
  const finalRows = resolvePriceRows(newRows, oldRows, () => useNewConflicts);
  writePriceRows(finalRows);
  return finalRows;
}

/** 依逐筆選擇合併（`choices[itemId]` 為 'new' 才用新值，其餘保留舊值），並寫入 localStorage */
export function mergePriceRowsByChoice(newRows: PriceRow[], oldRows: PriceRow[], choices: Record<number, 'old' | 'new'>): PriceRow[] {
  const finalRows = resolvePriceRows(newRows, oldRows, (itemId) => choices[itemId] === 'new');
  writePriceRows(finalRows);
  return finalRows;
}

function findItem(itemBase: ItemBaseItem[], itemId: number) {
  return itemBase.find((item) => item?.b_i === itemId) ?? itemBase[itemId];
}

/** 取價結果的來源：custom 自訂價、market 市場價、community 社群價、base wiki 價、npc50／npc40 wiki 價 ×0.5／×0.4、none 查不到 */
export type PriceSource = 'custom' | 'market' | 'community' | 'base' | 'npc50' | 'npc40' | 'none';

/** 合成價格列（併入社群價後）每一邊的實際來源 */
export interface SideSources {
  buy?: 'custom' | 'market' | 'community';
  sell?: 'custom' | 'market' | 'community';
}

const sideSources = new WeakMap<PriceRow, SideSources>();

export function tagPriceSources(row: PriceRow, sources: SideSources) {
  sideSources.set(row, sources);
}

export interface PriceResult {
  price: number;
  source: PriceSource;
}

/** 以物品 id 為鍵的價格列；同一 id 有多列時留第一列，與線性查找一致 */
export type PriceMap = Map<number, PriceRow>;

/** 計算與取價函式接受的價格列：原始陣列（線性查找）或建好的 Map */
export type PriceInput = PriceRow[] | PriceMap;

export function buildPriceMap(rows: PriceRow[]): PriceMap {
  const map: PriceMap = new Map();
  for (const row of rows) {
    const id = Number(row[0]);
    if (!map.has(id)) map.set(id, row);
  }
  return map;
}

const specialIdCache = new WeakMap<NpcBaseItem[], Set<number>>();

/** NPC 指定收購的物品 id；依 npcBase 陣列快取，每份資料只掃一次 */
function specialItemIds(npcBase: NpcBaseItem[]) {
  const cached = specialIdCache.get(npcBase);
  if (cached) return cached;
  const ids = new Set<number>();
  npcBase.forEach((npc) => {
    const content = npc.temp?.content;
    if (!Array.isArray(content)) return;
    content.forEach((entry: any) => {
      if (entry?.spawn === true && typeof entry.id === 'number') ids.add(entry.id);
    });
  });
  specialIdCache.set(npcBase, ids);
  return ids;
}

function priceRowFor(rows: PriceInput, itemId: number) {
  if (rows instanceof Map) return rows.get(itemId);
  return rows.find((row) => Number(row[0]) === itemId);
}

/** 材料價：自訂價 > 市場買價 > wiki 價 ×100% */
export function resolveMaterialPrice(itemId: number | string, itemBase: ItemBaseItem[], rows: PriceInput): PriceResult {
  const numericId = Number(itemId);
  const row = priceRowFor(rows, numericId);
  if (row) {
    if (row[3] > 0) return { price: row[3], source: 'custom' };
    if (row[1] > 0) return { price: row[1], source: sideSources.get(row)?.buy ?? 'market' };
  }
  const item = findItem(itemBase, numericId);
  const price = Number(item?.params?.price) || 0;
  return price ? { price, source: 'base' } : { price: 0, source: 'none' };
}

/** 成品價：自訂價 > 市場賣價 > wiki 價 ×0.5（NPC 指定收購）或 ×0.4 */
export function resolveSellPrice(
  itemId: number | string,
  data: Pick<ReleaseData, 'itemBase' | 'npcBase'>,
  rows: PriceInput,
): PriceResult {
  const numericId = Number(itemId);
  const row = priceRowFor(rows, numericId);
  if (row) {
    if (row[3] > 0) return { price: row[3], source: 'custom' };
    if (row[2] > 0) return { price: row[2], source: sideSources.get(row)?.sell ?? 'market' };
  }
  const item = findItem(data.itemBase, numericId);
  const price = Number(item?.params?.price) || 0;
  if (!price) return { price: 0, source: 'none' };
  return specialItemIds(data.npcBase).has(numericId)
    ? { price: price * 0.5, source: 'npc50' }
    : { price: price * 0.4, source: 'npc40' };
}

export function getMaterialPrice(itemId: number | string, itemBase: ItemBaseItem[], rows: PriceInput) {
  return resolveMaterialPrice(itemId, itemBase, rows).price;
}

export function getItemSellPrice(itemId: number | string, data: Pick<ReleaseData, 'itemBase' | 'npcBase'>, rows: PriceInput) {
  return resolveSellPrice(itemId, data, rows).price;
}
