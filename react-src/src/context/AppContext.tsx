import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { loadLatestReleaseData, loadSharedLists } from '../data/releaseData';
import { readPriceRows } from '../data/priceStore';
import {
  createTranslator,
  loadLanguageOptions,
  loadRemoteTranslation,
  loadUiTranslation,
  resolveLanguage,
  type LanguageOption,
} from '../lib/i18n';
import type { PriceRow, ReleaseData, SharedLists } from '../types';

interface AppContextValue {
  data: ReleaseData | null;
  sharedLists: SharedLists | null;
  loading: boolean;
  error: string | null;
  priceRows: PriceRow[];
  setPriceRows: (rows: PriceRow[]) => void;
  /** 就地調價彈窗正在編輯的物品 id；沒開時為 null */
  priceEditorItemId: number | null;
  openPriceEditor: (itemId: number) => void;
  closePriceEditor: () => void;
  languages: LanguageOption[];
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
  const [priceEditorItemId, setPriceEditorItemId] = useState<number | null>(null);
  const [languages, setLanguages] = useState<LanguageOption[]>([]);
  const [language, setLanguage] = useState(() => localStorage.getItem('selectedLanguage') ?? 'en');
  const [remoteTranslations, setRemoteTranslations] = useState<Record<string, string>>({});
  const [uiTranslations, setUiTranslations] = useState<Record<string, string>>({});
  const [theme, setThemeState] = useState(() => localStorage.getItem('theme') ?? 'light');
  // 清單載入前就要記下「原本有沒有存過語言」：下面的 persist effect 會在清單回來前
  // 先把初始值寫進 localStorage，屆時已分不出首次造訪與舊的選擇
  const storedLanguageOnMount = useRef(localStorage.getItem('selectedLanguage'));

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('selectedLanguage', language);
    loadRemoteTranslation(language).then(setRemoteTranslations);
    loadUiTranslation(language).then(setUiTranslations);
  }, [language]);

  useEffect(() => {
    let mounted = true;
    loadLanguageOptions().then((options) => {
      if (!mounted) return;
      setLanguages(options);
      // 存過但已不在清單中的語言會讓下拉顯示空值，統一退回 en 並寫回 localStorage
      setLanguage(resolveLanguage(storedLanguageOnMount.current, options.map((option) => option.code)));
    });
    return () => {
      mounted = false;
    };
  }, []);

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

  const t = useMemo(
    () => createTranslator(language, remoteTranslations, uiTranslations),
    [language, remoteTranslations, uiTranslations],
  );

  return (
    <AppContext.Provider
      value={{
        data,
        sharedLists,
        loading,
        error,
        priceRows,
        setPriceRows,
        priceEditorItemId,
        openPriceEditor: setPriceEditorItemId,
        closePriceEditor: () => setPriceEditorItemId(null),
        languages,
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

