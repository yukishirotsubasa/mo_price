import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { loadLatestReleaseData, loadSharedLists } from '../data/releaseData';
import { readPriceRows } from '../data/priceStore';
import { createTranslator, loadRemoteTranslation } from '../lib/i18n';
import type { PriceRow, ReleaseData, SharedLists } from '../types';

interface AppContextValue {
  data: ReleaseData | null;
  sharedLists: SharedLists | null;
  loading: boolean;
  error: string | null;
  priceRows: PriceRow[];
  setPriceRows: (rows: PriceRow[]) => void;
  language: string;
  setLanguage: (language: string) => void;
  t: (key: string) => string;
  theme: string;
  setTheme: (theme: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<ReleaseData | null>(null);
  const [sharedLists, setSharedLists] = useState<SharedLists | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [priceRows, setPriceRows] = useState<PriceRow[]>(() => readPriceRows());
  const [language, setLanguage] = useState(() => localStorage.getItem('selectedLanguage') ?? 'en');
  const [remoteTranslations, setRemoteTranslations] = useState<Record<string, string>>({});
  const [theme, setThemeState] = useState(() => localStorage.getItem('theme') ?? 'light');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('selectedLanguage', language);
    loadRemoteTranslation(language).then(setRemoteTranslations);
  }, [language]);

  useEffect(() => {
    let mounted = true;
    // 共用清單與 release 資料同階段載入，全站只發一次請求；
    // 任一邊失敗都走同一條錯誤路徑，頁面不渲染
    Promise.all([loadLatestReleaseData(), loadSharedLists()])
      .then(([nextData, nextSharedLists]) => {
        if (!mounted) return;
        setData(nextData);
        setSharedLists(nextSharedLists);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!mounted) return;
        setError(err instanceof Error ? err.message : String(err));
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const t = useMemo(() => createTranslator(language, remoteTranslations), [language, remoteTranslations]);

  return (
    <AppContext.Provider
      value={{
        data,
        sharedLists,
        loading,
        error,
        priceRows,
        setPriceRows,
        language,
        setLanguage,
        t,
        theme,
        setTheme: setThemeState,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  const context = useContext(AppContext);
  if (!context) throw new Error('AppContext not initialized');
  return context;
}

