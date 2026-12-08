import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { loadLatestReleaseData, loadSharedLists } from '../data/releaseData';
import { readPriceRows } from '../data/priceStore';
import { aggregate, effectivePriceRows, type CommunityPrice } from '../lib/communityPrice';
import { useCommunity, type Community } from './useCommunity';
import {
  createTranslator,
  loadLanguageOptions,
  loadRemoteTranslation,
  loadUiTranslation,
  resolveLanguage,
  type LanguageOption,
} from '../lib/i18n';
import {
  addPlayer as addPlayerTo,
  applyFetchedSkills,
  fetchPlayerSkills,
  getActivePlayer,
  readProfiles,
  removePlayer as removePlayerFrom,
  setActive,
  setSkillLevel,
  setSkillXp,
  writeProfiles,
  MANUAL_PLAYER,
  type AddPlayerResult,
  type PlayerProfile,
  type ProfilesState,
  type SkillName,
} from '../lib/playerProfile';
import type { PriceRow, ReleaseData, SharedLists } from '../types';

interface AppContextValue {
  data: ReleaseData | null;
  sharedLists: SharedLists | null;
  loading: boolean;
  error: string | null;
  /** 計算用的價格列：依優先序合成的結果。只能讀，不可寫回 price_data */
  priceRows: PriceRow[];
  /** 本機原始價格列；任何寫入都要以它為基礎 */
  ownPriceRows: PriceRow[];
  setPriceRows: (rows: PriceRow[]) => void;
  community: Community;
  /** 依目前設定算出的社群價，以物品 id 為鍵 */
  communityPrices: Map<number, CommunityPrice>;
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
  /** 玩家清單（第一個固定是 manual） */
  players: PlayerProfile[];
  /** 目前玩家；永遠有值，沒選時為 manual */
  activePlayer: PlayerProfile;
  /** 新增並切換到新玩家；空白、重名或已滿 10 人時拒絕 */
  addPlayer: (name: string) => AddPlayerResult;
  /** 刪除命名玩家；manual 不可刪 */
  removePlayer: (name: string) => void;
  setActivePlayer: (name: string) => void;
  /** 設定目前玩家的單一技能等級；null 為清除 */
  setSkillLevel: (skill: SkillName, level: number | null) => void;
  /** 保存目前玩家單一技能的累積總經驗；null 為清除 */
  setSkillXp: (skill: SkillName, xp: number | null) => void;
  /** 向排行榜更新指定玩家（預設目前玩家）；冷卻中回 cooldown，失敗保留舊資料 */
  refreshPlayer: (name?: string) => Promise<'ok' | 'failed' | 'cooldown'>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<ReleaseData | null>(null);
  const [sharedLists, setSharedLists] = useState<SharedLists | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ownPriceRows, setPriceRows] = useState<PriceRow[]>(() => readPriceRows());
  const community = useCommunity();
  const { settings: communitySettings, cache: communityCache } = community;
  const communityPrices = useMemo(
    () => aggregate(communityCache.rows, communitySettings),
    [communityCache.rows, communitySettings],
  );
  const priceRows = useMemo(
    () => effectivePriceRows(ownPriceRows, communityPrices, communitySettings),
    [ownPriceRows, communityPrices, communitySettings.enabled, communitySettings.order],
  );
  const [priceEditorItemId, setPriceEditorItemId] = useState<number | null>(null);
  const [languages, setLanguages] = useState<LanguageOption[]>([]);
  const [profiles, setProfiles] = useState<ProfilesState>(() => readProfiles());
  // 非同步更新回來時要接在最新的狀態上，不能用發出請求當下的快照
  const profilesRef = useRef(profiles);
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

  // 只在使用者操作時才寫入，沒操作過不會憑空出現 player.profiles
  const commitProfiles = (next: ProfilesState) => {
    if (next === profilesRef.current) return;
    profilesRef.current = next;
    setProfiles(next);
    writeProfiles(next);
  };

  const addPlayer = (name: string) => {
    const result = addPlayerTo(profilesRef.current, name);
    if (result.ok) commitProfiles(result.state);
    return result;
  };

  const refreshPlayer = async (name?: string) => {
    const target = name ?? profilesRef.current.active;
    if (target === MANUAL_PLAYER) return 'failed' as const;
    const result = await fetchPlayerSkills(target);
    if (!result.ok) return result.reason;
    commitProfiles(applyFetchedSkills(profilesRef.current, target, result.skills, Date.now()));
    return 'ok' as const;
  };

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
        ownPriceRows,
        setPriceRows,
        community,
        communityPrices,
        priceEditorItemId,
        openPriceEditor: setPriceEditorItemId,
        closePriceEditor: () => setPriceEditorItemId(null),
        languages,
        language,
        setLanguage,
        t,
        theme,
        setTheme: setThemeState,
        players: profiles.players,
        activePlayer: getActivePlayer(profiles),
        addPlayer,
        removePlayer: (name) => commitProfiles(removePlayerFrom(profilesRef.current, name)),
        setActivePlayer: (name) => commitProfiles(setActive(profilesRef.current, name)),
        setSkillLevel: (skill, level) =>
          commitProfiles(setSkillLevel(profilesRef.current, profilesRef.current.active, skill, level)),
        setSkillXp: (skill, xp) => commitProfiles(setSkillXp(profilesRef.current, profilesRef.current.active, skill, xp)),
        refreshPlayer,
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

