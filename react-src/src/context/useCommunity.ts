/** 社群價的狀態與抓取時機；由 AppProvider 使用，頁面經 useAppContext().community 取得 */
import { useEffect, useRef, useState } from 'react';
import {
  fetchCommunityRows,
  fetchReadCode,
  loadCommunityConfig,
  readCache,
  readSettings,
  submitPrices,
  writeCache,
  writeSettings,
  type CommunityConfig,
} from '../data/communityStore';
import {
  AUTO_REFRESH_MS,
  MANUAL_COOLDOWN_MS,
  applyOwnSave,
  mergeCache,
  missingScope,
  parseShareString,
  replaceCache,
  requiredScope,
  whitelistIds,
  type CommunityCache,
  type CommunitySettings,
} from '../lib/communityPrice';

export type AddCodeResult = 'ok' | 'invalid' | 'duplicate';

export interface Community {
  /** undefined：還在讀設定檔；null：未設定 */
  config: CommunityConfig | null | undefined;
  settings: CommunitySettings;
  cache: CommunityCache;
  fetching: boolean;
  error: string;
  updateSettings: (patch: Partial<CommunitySettings>) => void;
  /** 加入白名單；shared 是對方給的 `暱稱#代碼` 或代碼，nickname 有填就用它 */
  addCode: (shared: string, nickname: string) => AddCodeResult;
  /** 設定（或清空）寫入名稱，並向腳本換讀取代碼 */
  setWriteName: (writeName: string) => Promise<void>;
  /** 重新換取目前寫入名稱的讀取代碼 */
  fetchMyCode: () => Promise<void>;
  /** 手動重抓；冷卻中不做事 */
  refresh: () => Promise<void>;
  refreshIfStale: () => Promise<void>;
  submit: (items: Array<[number, number, number]>) => Promise<{ saverId: string; saved: number }>;
}

const message = (err: unknown) => (err instanceof Error ? err.message : String(err));

export function useCommunity(): Community {
  const [config, setConfig] = useState<CommunityConfig | null | undefined>(undefined);
  const [settings, setSettings] = useState(readSettings);
  const [cache, setCache] = useState(readCache);
  const [pending, setPending] = useState(0);
  const [error, setError] = useState('');
  // 非同步結果要接在最新狀態上，不能用發出請求當下的快照
  const configRef = useRef<CommunityConfig | null>(null);
  const settingsRef = useRef(settings);
  const cacheRef = useRef(cache);
  const fullFetch = useRef<Promise<void> | null>(null);

  const commitSettings = (next: CommunitySettings) => {
    settingsRef.current = next;
    setSettings(next);
    writeSettings(next);
  };
  const commitCache = (next: CommunityCache) => {
    cacheRef.current = next;
    setCache(next);
    writeCache(next);
  };

  const run = async (task: () => Promise<void>) => {
    setPending((count) => count + 1);
    setError('');
    try {
      await task();
    } catch (err) {
      setError(message(err));
    } finally {
      setPending((count) => count - 1);
    }
  };

  /** 只補抓目前設定需要、快取卻沒有的部分 */
  const ensureCoverage = async () => {
    const current = configRef.current;
    const scope = missingScope(cacheRef.current, settingsRef.current);
    if (!current || !scope) return;
    await run(async () => {
      const rows = await fetchCommunityRows(current, scope);
      commitCache(mergeCache(cacheRef.current, scope, rows, Date.now()));
    });
  };

  const fetchAll = () => {
    const current = configRef.current;
    const scope = requiredScope(settingsRef.current);
    if (!current || (scope !== 'all' && !scope.length)) return Promise.resolve();
    fullFetch.current ??= (async () => {
      commitCache({ ...cacheRef.current, attemptedAt: Date.now() });
      await run(async () => {
        const rows = await fetchCommunityRows(current, scope);
        commitCache(replaceCache(cacheRef.current, scope, rows, Date.now()));
        // 抓取期間白名單可能又多了人
        await ensureCoverage();
      });
      fullFetch.current = null;
    })();
    return fullFetch.current;
  };

  const refresh = async () => {
    if (Date.now() - cacheRef.current.attemptedAt < MANUAL_COOLDOWN_MS) return;
    await fetchAll();
  };

  const refreshIfStale = async () => {
    if (Date.now() - cacheRef.current.fetchedAt > AUTO_REFRESH_MS) await fetchAll();
  };

  const fetchMyCode = async () => {
    const current = configRef.current;
    const { writeName, readCode } = settingsRef.current;
    if (!current || !writeName || readCode) return;
    await run(async () => {
      const code = await fetchReadCode(current, writeName);
      // 等回應時使用者可能已經換了名稱
      if (settingsRef.current.writeName === writeName) commitSettings({ ...settingsRef.current, readCode: code });
    });
  };

  useEffect(() => {
    let mounted = true;
    loadCommunityConfig().then(async (loaded) => {
      if (!mounted) return;
      configRef.current = loaded;
      setConfig(loaded);
      if (settingsRef.current.enabled) await refreshIfStale();
    });
    return () => {
      mounted = false;
    };
  }, []);

  // 白名單或「只看白名單」變動後，補抓缺的人
  const scopeKey = settings.whitelistOnly ? whitelistIds(settings).join(',') : 'all';
  useEffect(() => {
    void ensureCoverage();
  }, [config, scopeKey]);

  return {
    config,
    settings,
    cache,
    fetching: pending > 0,
    error,
    updateSettings: (patch) => commitSettings({ ...settingsRef.current, ...patch }),
    addCode: (shared, nickname) => {
      const parsed = parseShareString(shared);
      if (!parsed) return 'invalid';
      const { whitelist } = settingsRef.current;
      if (whitelist.some((entry) => entry.id === parsed.id)) return 'duplicate';
      const name = nickname.trim() || parsed.name || parsed.id.slice(0, 10);
      commitSettings({ ...settingsRef.current, whitelist: [...whitelist, { name, id: parsed.id }] });
      return 'ok';
    },
    setWriteName: async (writeName) => {
      commitSettings({ ...settingsRef.current, writeName, readCode: '' });
      await fetchMyCode();
    },
    fetchMyCode,
    refresh,
    refreshIfStale,
    submit: async (items) => {
      const current = configRef.current;
      if (!current) throw new Error('not_ready');
      const { writeName } = settingsRef.current;
      const result = await submitPrices(current, writeName, items);
      if (settingsRef.current.writeName === writeName) commitSettings({ ...settingsRef.current, readCode: result.saverId });
      commitCache(applyOwnSave(cacheRef.current, result.saverId, items, result.updatedAt));
      return result;
    },
  };
}
