import type { ItemBaseItem, NpcBaseItem, PriceRow, ReleaseData } from '../types';

const CACHE_KEY = 'price_data';
const LAST_SHEET_KEY = 'lastSuccessfulGoogleSheetUrl';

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

export function mergePriceRows(newRows: PriceRow[], oldRows: PriceRow[], useNewConflicts: boolean): PriceRow[] {
  const oldMap = new Map(oldRows.map((row) => [row[0], row]));
  const newMap = new Map(newRows.map((row) => [row[0], row]));
  const finalRows: PriceRow[] = [];

  for (const oldRow of oldRows) {
    if (!newMap.has(oldRow[0])) finalRows.push(oldRow);
  }

  for (const newRow of newRows) {
    const oldRow = oldMap.get(newRow[0]);
    if (!oldRow) {
      finalRows.push(newRow);
      continue;
    }
    const changed = JSON.stringify(oldRow.slice(1)) !== JSON.stringify(newRow.slice(1));
    finalRows.push(changed ? (useNewConflicts ? newRow : oldRow) : oldRow);
  }

  writePriceRows(finalRows);
  return finalRows;
}

function findItem(itemBase: ItemBaseItem[], itemId: number) {
  return itemBase.find((item) => item?.b_i === itemId) ?? itemBase[itemId];
}

/** 取價結果的來源：custom 自訂價、market 市場價、base wiki 價、npc50／npc40 wiki 價 ×0.5／×0.4、none 查不到 */
export type PriceSource = 'custom' | 'market' | 'base' | 'npc50' | 'npc40' | 'none';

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
    if (row[1] > 0) return { price: row[1], source: 'market' };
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
    if (row[2] > 0) return { price: row[2], source: 'market' };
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
