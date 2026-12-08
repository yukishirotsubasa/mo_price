/** 社群價格的純函式：設定、快取判斷、多人取價、與本機價格合成 */
import { tagPriceSources, type SideSources } from '../data/priceStore';
import type { PriceRow } from '../types';
import type { UploadItem } from './uploadQueue';

export type CommunitySource = 'custom' | 'market' | 'community';
export type CommunityMethod = 'priority' | 'median' | 'average' | 'latest';

export const COMMUNITY_METHODS: CommunityMethod[] = ['priority', 'median', 'average', 'latest'];
const DEFAULT_ORDER: CommunitySource[] = ['custom', 'market', 'community'];

export const PREFIX_MAX_LENGTH = 20;
const SUFFIX_LENGTH = 6;
/** 不含容易看錯的 i、l、o、0、1；與 apps-script/Code.js 的 WRITE_NAME_PATTERN 一致 */
const SUFFIX_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const WRITE_NAME_PATTERN = new RegExp(`^.{1,${PREFIX_MAX_LENGTH}}-[${SUFFIX_ALPHABET}]{${SUFFIX_LENGTH}}$`, 'u');
const SAVER_ID = /^s_[0-9a-f]{32}$/;
export const MANUAL_COOLDOWN_MS = 60_000;
export const AUTO_REFRESH_MS = 24 * 60 * 60 * 1000;

export interface WhitelistEntry {
  /** 只存在本機的暱稱 */
  name: string;
  /** 對方分享的讀取代碼 */
  id: string;
}

export interface CommunitySettings {
  enabled: boolean;
  order: CommunitySource[];
  whitelistOnly: boolean;
  method: CommunityMethod;
  /** 寫入名稱：等同密碼，不分享 */
  writeName: string;
  /** writeName 對應的讀取代碼；還沒換到是空字串 */
  readCode: string;
  /** 順序即優先序 */
  whitelist: WhitelistEntry[];
}

/** 試算表的一列；沒回報過的價格與時間為 0 */
export type CommunityRow = [itemId: number, saverId: string, buy: number, buyAt: number, sell: number, sellAt: number];

export interface CommunityCache {
  rows: CommunityRow[];
  /** 這份快取抓過哪些人 */
  coverage: 'all' | string[];
  attemptedAt: number;
  fetchedAt: number;
}

export interface CommunityPrice {
  buy: number;
  sell: number;
  /** 回報這個道具的人數 */
  savers: number;
}

export function defaultSettings(): CommunitySettings {
  return { enabled: false, order: [...DEFAULT_ORDER], whitelistOnly: false, method: 'median', writeName: '', readCode: '', whitelist: [] };
}

export function emptyCache(): CommunityCache {
  return { rows: [], coverage: [], attemptedAt: 0, fetchedAt: 0 };
}

/** 與腳本 normalizeName 相同的規則；格式不是「前綴-6 碼」回 null */
export function normalizeWriteName(name: string): string | null {
  const normalized = name.normalize('NFKC').trim().toLowerCase();
  return WRITE_NAME_PATTERN.test(normalized) ? normalized : null;
}

const randomByte = () => crypto.getRandomValues(new Uint8Array(1))[0];

/** 前綴接 6 碼亂數；沒填前綴用 mo */
export function createWriteName(prefix: string, nextByte: () => number = randomByte): string {
  // 超過整數倍的位元組丟掉，各字元機率才相同
  const limit = 256 - (256 % SUFFIX_ALPHABET.length);
  let suffix = '';
  while (suffix.length < SUFFIX_LENGTH) {
    const byte = nextByte();
    if (byte < limit) suffix += SUFFIX_ALPHABET[byte % SUFFIX_ALPHABET.length];
  }
  const head = Array.from(prefix.normalize('NFKC').trim()).slice(0, PREFIX_MAX_LENGTH).join('').trim();
  return `${head || 'mo'}-${suffix}`;
}

/** 寫入名稱去掉亂數尾碼；可以顯示或分享 */
export function writeNamePrefix(writeName: string): string {
  return writeName.trim().slice(0, -(SUFFIX_LENGTH + 1));
}

/** 給朋友的字串：`前綴#讀取代碼`，對方貼上就帶出暱稱。不含亂數尾碼 */
export function shareString(writeName: string, readCode: string): string {
  const prefix = writeNamePrefix(writeName);
  return prefix ? `${prefix}#${readCode}` : readCode;
}

/** 接受 `暱稱#代碼` 或只有代碼；沒有代碼回 null */
export function parseShareString(text: string): { name: string; id: string } | null {
  const match = text.trim().match(/^(?:(.*)#)?\s*(s_[0-9a-f]{32})$/i);
  return match ? { name: (match[1] ?? '').trim(), id: match[2].toLowerCase() } : null;
}

/** 壞掉或缺少的欄位各自退回預設 */
export function parseSettings(raw: string | null): CommunitySettings {
  const settings = defaultSettings();
  let value: any;
  try {
    value = JSON.parse(raw ?? 'null');
  } catch {
    return settings;
  }
  if (!value || typeof value !== 'object') return settings;
  if (typeof value.enabled === 'boolean') settings.enabled = value.enabled;
  if (typeof value.whitelistOnly === 'boolean') settings.whitelistOnly = value.whitelistOnly;
  if (COMMUNITY_METHODS.includes(value.method)) settings.method = value.method;
  if (typeof value.writeName === 'string') settings.writeName = value.writeName;
  if (typeof value.readCode === 'string' && SAVER_ID.test(value.readCode)) settings.readCode = value.readCode;
  if (
    Array.isArray(value.order) &&
    value.order.length === DEFAULT_ORDER.length &&
    DEFAULT_ORDER.every((source) => value.order.includes(source))
  ) {
    settings.order = value.order;
  }
  if (Array.isArray(value.whitelist)) {
    settings.whitelist = value.whitelist
      .filter((entry: any) => typeof entry?.name === 'string' && typeof entry.id === 'string' && SAVER_ID.test(entry.id))
      .map((entry: any) => ({ name: entry.name, id: entry.id }));
  }
  return withSelf(settings);
}

/** 白名單一定包含自己：有讀取代碼而清單裡沒有時加在最前面 */
export function withSelf(settings: CommunitySettings): CommunitySettings {
  const { readCode, writeName, whitelist } = settings;
  if (!readCode || whitelist.some((entry) => entry.id === readCode)) return settings;
  const name = writeNamePrefix(writeName) || readCode.slice(0, 10);
  return { ...settings, whitelist: [{ name, id: readCode }, ...whitelist] };
}

const MAX_ITEM_ID = 1_000_000;
const MAX_PRICE = 1_000_000_000_000;

/** 本機價格列 → 要上傳的買賣價。自訂價不上傳；腳本不收的值（負數、超出上限）當 0，買賣都是 0 的略過 */
export function uploadItems(rows: PriceRow[]): UploadItem[] {
  const value = (price: number) => (price > 0 && price <= MAX_PRICE ? price : 0);
  const items: UploadItem[] = [];
  for (const [itemId, buy, sell] of rows) {
    if (!Number.isInteger(itemId) || itemId < 0 || itemId > MAX_ITEM_ID) continue;
    if (value(buy) || value(sell)) items.push([itemId, value(buy), value(sell)]);
  }
  return items;
}

/** 腳本錯誤代碼 → 翻譯 key；其他（網路錯誤等）顯示「連線失敗」加原訊息 */
const ERROR_KEYS: Record<string, string> = {
  busy: 'Server busy, try again later',
  cooldown: 'Please wait before submitting again',
  full: 'Community sheet is full',
  not_ready: 'Community price is not set up',
  timeout: 'Google did not respond, try again later',
};

export function communityErrorText(t: (key: string) => string, error: unknown): string {
  const code = error instanceof Error ? error.message : String(error);
  return ERROR_KEYS[code] ? t(ERROR_KEYS[code]) : `${t('Request failed')}: ${code}`;
}

export function parseCache(raw: string | null): CommunityCache {
  try {
    const value = JSON.parse(raw ?? 'null');
    if (!value || !Array.isArray(value.rows)) return emptyCache();
    return {
      rows: value.rows,
      coverage: value.coverage === 'all' || Array.isArray(value.coverage) ? value.coverage : [],
      attemptedAt: Number(value.attemptedAt) || 0,
      fetchedAt: Number(value.fetchedAt) || 0,
    };
  } catch {
    return emptyCache();
  }
}

export function whitelistIds(settings: CommunitySettings): string[] {
  return settings.whitelist.map((entry) => entry.id).filter((id) => SAVER_ID.test(id));
}

/** 目前設定需要抓哪些人 */
export function requiredScope(settings: CommunitySettings): 'all' | string[] {
  return settings.whitelistOnly ? whitelistIds(settings) : 'all';
}

/** 需要但快取沒抓過的部分；回 null 代表不用補抓 */
export function missingScope(cache: CommunityCache, settings: CommunitySettings): 'all' | string[] | null {
  if (cache.coverage === 'all') return null;
  const scope = requiredScope(settings);
  if (scope === 'all') return 'all';
  const covered = new Set(cache.coverage);
  const missing = scope.filter((id) => !covered.has(id));
  return missing.length ? missing : null;
}

/** 查詢試算表用的 gviz 語法；代碼格式已由 whitelistIds 過濾，可直接放進字串 */
export function buildQuery(scope: 'all' | string[]): string {
  const select = 'select A,B,C,D,E,F';
  return scope === 'all' ? select : `${select} where ${scope.map((id) => `B='${id}'`).join(' or ')}`;
}

export function toCommunityRows(raw: unknown[][]): CommunityRow[] {
  const rows: CommunityRow[] = [];
  for (const line of raw) {
    const itemId = line[0];
    const saverId = line[1];
    if (typeof itemId !== 'number' || typeof saverId !== 'string' || !saverId) continue;
    const num = (value: unknown) => (typeof value === 'number' && value > 0 ? value : 0);
    rows.push([itemId, saverId, num(line[2]), num(line[3]), num(line[4]), num(line[5])]);
  }
  return rows;
}

/** 整份重抓：用新的取代 */
export function replaceCache(cache: CommunityCache, scope: 'all' | string[], rows: CommunityRow[], now: number): CommunityCache {
  return { ...cache, rows, coverage: scope, attemptedAt: now, fetchedAt: now };
}

/**
 * 只補抓缺的部分：併進現有快取。不動 attemptedAt，所以不吃手動重抓的冷卻；
 * fetchedAt 只在第一次抓到資料時設定，自動重抓仍以整份的時間為準。
 * 部分抓取回來時快取可能已經是整份的（另一個請求先完成），只能換掉那幾個人的列。
 */
export function mergeCache(cache: CommunityCache, scope: 'all' | string[], rows: CommunityRow[], now: number): CommunityCache {
  if (scope === 'all') return { ...cache, rows, coverage: 'all', fetchedAt: now };
  const fetched = new Set(scope);
  return {
    ...cache,
    rows: [...cache.rows.filter((row) => !fetched.has(row[1])), ...rows],
    coverage: cache.coverage === 'all' ? 'all' : [...new Set([...cache.coverage, ...scope])],
    fetchedAt: cache.fetchedAt || now,
  };
}

/** 進頁或開站時要不要整份重抓：超過 1 天，或快取裡什麼都沒有（空結果不該擋一整天） */
export function needsRefresh(cache: CommunityCache, now: number): boolean {
  return !cache.rows.length || now - cache.fetchedAt > AUTO_REFRESH_MS;
}

/** 自己送出成功後直接更新快取；快取沒涵蓋自己就不動 */
export function applyOwnSave(
  cache: CommunityCache,
  saverId: string,
  items: Array<[number, number, number]>,
  updatedAt: number,
): CommunityCache {
  if (cache.coverage !== 'all' && !cache.coverage.includes(saverId)) return cache;
  const rows = cache.rows.map((row) => [...row] as CommunityRow);
  const mine = new Map(rows.filter((row) => row[1] === saverId).map((row) => [row[0], row]));
  for (const [itemId, buy, sell] of items) {
    if (!buy && !sell) continue;
    let row = mine.get(itemId);
    if (!row) {
      row = [itemId, saverId, 0, 0, 0, 0];
      rows.push(row);
      mine.set(itemId, row);
    }
    if (buy > 0) {
      row[2] = buy;
      row[3] = updatedAt;
    }
    if (sell > 0) {
      row[4] = sell;
      row[5] = updatedAt;
    }
  }
  return { ...cache, rows };
}

/** 依「只看白名單」過濾 */
export function visibleRows(rows: CommunityRow[], settings: CommunitySettings): CommunityRow[] {
  if (!settings.whitelistOnly) return rows;
  const ids = new Set(whitelistIds(settings));
  return rows.filter((row) => ids.has(row[1]));
}

interface Quote {
  saverId: string;
  price: number;
  at: number;
}

function pick(quotes: Quote[], method: CommunityMethod, priority: string[]): number {
  if (!quotes.length) return 0;
  const round = (value: number) => Math.round(value * 100) / 100;
  if (method === 'priority') {
    for (const id of priority) {
      const found = quotes.find((quote) => quote.saverId === id);
      if (found) return found.price;
    }
    return 0;
  }
  if (method === 'latest') return quotes.reduce((best, quote) => (quote.at > best.at ? quote : best)).price;
  if (method === 'average') return round(quotes.reduce((sum, quote) => sum + quote.price, 0) / quotes.length);
  const sorted = quotes.map((quote) => quote.price).sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : round((sorted[middle - 1] + sorted[middle]) / 2);
}

/** 沒開白名單就沒有優先序可言，當作中位數 */
export function effectiveMethod(settings: CommunitySettings): CommunityMethod {
  return settings.method === 'priority' && !settings.whitelistOnly ? 'median' : settings.method;
}

/** 每個道具的社群價；買價與賣價各自取 */
export function aggregate(rows: CommunityRow[], settings: CommunitySettings): Map<number, CommunityPrice> {
  const grouped = new Map<number, CommunityRow[]>();
  for (const row of visibleRows(rows, settings)) {
    const list = grouped.get(row[0]);
    if (list) list.push(row);
    else grouped.set(row[0], [row]);
  }
  const method = effectiveMethod(settings);
  const priority = whitelistIds(settings);
  const result = new Map<number, CommunityPrice>();
  for (const [itemId, list] of grouped) {
    const side = (price: 2 | 4, at: 3 | 5) =>
      pick(
        list.filter((row) => row[price] > 0).map((row) => ({ saverId: row[1], price: row[price], at: row[at] })),
        method,
        priority,
      );
    result.set(itemId, { buy: side(2, 3), sell: side(4, 5), savers: list.length });
  }
  return result;
}

/** 計算用的價格列：優先序一律套用；沒勾「使用社群價」時只是沒有社群價這個來源 */
export function effectivePriceRows(
  ownRows: PriceRow[],
  community: Map<number, CommunityPrice>,
  settings: Pick<CommunitySettings, 'enabled' | 'order'>,
): PriceRow[] {
  return composePriceRows(ownRows, settings.enabled ? community : new Map(), settings.order);
}

/**
 * 依使用者排的順序合成計算用的價格列。自訂價欄一律 0（否則取價時永遠最優先），
 * 每個值的實際來源用 tagPriceSources 記在列上。結果只能拿來計算，不可寫回 price_data。
 */
export function composePriceRows(
  ownRows: PriceRow[],
  community: Map<number, CommunityPrice>,
  order: CommunitySource[],
): PriceRow[] {
  const own = new Map<number, PriceRow>();
  for (const row of ownRows) if (!own.has(row[0])) own.set(row[0], row);
  const result: PriceRow[] = [];
  for (const itemId of new Set([...own.keys(), ...community.keys()])) {
    const mine = own.get(itemId);
    const shared = community.get(itemId);
    const choose = (col: 1 | 2): [number, CommunitySource | undefined] => {
      for (const source of order) {
        const value =
          source === 'custom' ? mine?.[3] : source === 'market' ? mine?.[col] : col === 1 ? shared?.buy : shared?.sell;
        if (value && value > 0) return [value, source];
      }
      return [0, undefined];
    };
    const [buy, buySource] = choose(1);
    const [sell, sellSource] = choose(2);
    if (!buy && !sell) continue;
    const row: PriceRow = [itemId, buy, sell, 0];
    const sources: SideSources = { buy: buySource, sell: sellSource };
    tagPriceSources(row, sources);
    result.push(row);
  }
  return result;
}
