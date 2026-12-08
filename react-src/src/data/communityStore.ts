/** 社群價的 I/O：localStorage、設定檔、查試算表、呼叫 Apps Script */
import { buildQuery, parseCache, parseSettings, toCommunityRows, type CommunityCache, type CommunityRow, type CommunitySettings } from '../lib/communityPrice';
import { readStorage, writeStorage } from '../lib/storage';
import { queryGoogleSheet } from './googleSheet';
import { runtimePath } from './releaseData';

const SETTINGS_KEY = 'community.settings';
const CACHE_KEY = 'community.cache';

export interface CommunityConfig {
  sheetId: string;
  webAppUrl: string;
}

export const readSettings = () => parseSettings(readStorage(SETTINGS_KEY));
export const writeSettings = (settings: CommunitySettings) => writeStorage(SETTINGS_KEY, JSON.stringify(settings));
export const readCache = () => parseCache(readStorage(CACHE_KEY));
export const writeCache = (cache: CommunityCache) => writeStorage(CACHE_KEY, JSON.stringify(cache));

/** 讀不到或任一欄為空代表社群價未設定 */
export async function loadCommunityConfig(): Promise<CommunityConfig | null> {
  try {
    const response = await fetch(runtimePath('config/community_price.json'));
    if (!response.ok) return null;
    const config = (await response.json()) as Partial<CommunityConfig>;
    return config.sheetId && config.webAppUrl ? { sheetId: config.sheetId, webAppUrl: config.webAppUrl } : null;
  } catch {
    return null;
  }
}

export async function fetchCommunityRows(config: CommunityConfig, scope: 'all' | string[]): Promise<CommunityRow[]> {
  if (scope !== 'all' && !scope.length) return [];
  return toCommunityRows(await queryGoogleSheet(config.sheetId, 'sheet=prices&headers=1', 6, buildQuery(scope)));
}

/** Content-Type 用 text/plain：瀏覽器才不會先送 Apps Script 不處理的 preflight */
async function callScript<T>(config: CommunityConfig, body: unknown): Promise<T> {
  const response = await fetch(config.webAppUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const result = (await response.json()) as { ok: boolean; error?: string };
  if (!result.ok) throw new Error(result.error ?? 'server');
  return result as T;
}

export async function fetchReadCode(config: CommunityConfig, writeName: string): Promise<string> {
  const result = await callScript<{ saverId: string }>(config, { action: 'code', name: writeName });
  return result.saverId;
}

export function submitPrices(config: CommunityConfig, name: string, items: Array<[number, number, number]>) {
  return callScript<{ saverId: string; updatedAt: number; saved: number }>(config, { action: 'save', name, items });
}
