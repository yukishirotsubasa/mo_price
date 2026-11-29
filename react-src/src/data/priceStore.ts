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

function specialItemIds(npcBase: NpcBaseItem[]) {
  const ids = new Set<number>();
  npcBase.forEach((npc) => {
    const content = npc.temp?.content;
    if (!Array.isArray(content)) return;
    content.forEach((entry: any) => {
      if (entry?.spawn === true && typeof entry.id === 'number') ids.add(entry.id);
    });
  });
  return ids;
}

function priceRowFor(rows: PriceRow[], itemId: number) {
  return rows.find((row) => Number(row[0]) === Number(itemId));
}

export function getMaterialPrice(itemId: number | string, itemBase: ItemBaseItem[], rows = readPriceRows()) {
  const numericId = Number(itemId);
  const row = priceRowFor(rows, numericId);
  if (row) {
    if (row[3] > 0) return row[3];
    if (row[1] > 0) return row[1];
  }
  const item = findItem(itemBase, numericId);
  return Number(item?.params?.price) || 0;
}

export function getItemSellPrice(itemId: number | string, data: Pick<ReleaseData, 'itemBase' | 'npcBase'>, rows = readPriceRows()) {
  const numericId = Number(itemId);
  const row = priceRowFor(rows, numericId);
  if (row) {
    if (row[3] > 0) return row[3];
    if (row[2] > 0) return row[2];
  }
  const item = findItem(data.itemBase, numericId);
  const price = Number(item?.params?.price) || 0;
  if (!price) return 0;
  return specialItemIds(data.npcBase).has(numericId) ? price * 0.5 : price * 0.4;
}

