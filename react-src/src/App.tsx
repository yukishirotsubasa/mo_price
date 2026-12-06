import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { AppProvider, useAppContext } from './context/AppContext';
import { PriceEditorModal } from './components/PriceEditorModal';
import { useHashRoute } from './hooks/useHashRoute';
const BreedingPage = lazy(() => import('./pages/BreedingPage').then((m) => ({ default: m.BreedingPage })));
const CarpentryCostPage = lazy(() => import('./pages/CarpentryCostPage').then((m) => ({ default: m.CarpentryCostPage })));
const EnchantPage = lazy(() => import('./pages/EnchantPage').then((m) => ({ default: m.EnchantPage })));
const EquipmentPage = lazy(() => import('./pages/EquipmentPage').then((m) => ({ default: m.EquipmentPage })));
const ExplanationPage = lazy(() => import('./pages/ExplanationPage').then((m) => ({ default: m.ExplanationPage })));
const FirelordSetPage = lazy(() => import('./pages/FirelordSetPage').then((m) => ({ default: m.FirelordSetPage })));
const ForgingCostPage = lazy(() => import('./pages/ForgingCostPage').then((m) => ({ default: m.ForgingCostPage })));
const KeyPage = lazy(() => import('./pages/KeyPage').then((m) => ({ default: m.KeyPage })));
const MarketPricePage = lazy(() => import('./pages/MarketPricePage').then((m) => ({ default: m.MarketPricePage })));
const MonsterBookDebuffPage = lazy(() => import('./pages/MonsterBookDebuffPage').then((m) => ({ default: m.MonsterBookDebuffPage })));
const MonsterBookPage = lazy(() => import('./pages/MonsterBookPage').then((m) => ({ default: m.MonsterBookPage })));
const MonsterWorthPage = lazy(() => import('./pages/MonsterWorthPage').then((m) => ({ default: m.MonsterWorthPage })));
const MosMarketPage = lazy(() => import('./pages/MosMarketPage').then((m) => ({ default: m.MosMarketPage })));
const ObjectBasePage = lazy(() => import('./pages/ObjectBasePage').then((m) => ({ default: m.ObjectBasePage })));
const OpenItemPage = lazy(() => import('./pages/OpenItemPage').then((m) => ({ default: m.OpenItemPage })));
const PresentPage = lazy(() => import('./pages/PresentPage').then((m) => ({ default: m.PresentPage })));
const RareKeyPage = lazy(() => import('./pages/RareKeyPage').then((m) => ({ default: m.RareKeyPage })));
const RecyclePage = lazy(() => import('./pages/RecyclePage').then((m) => ({ default: m.RecyclePage })));
const SkillQuestPage = lazy(() => import('./pages/SkillQuestPage').then((m) => ({ default: m.SkillQuestPage })));
const PlayerVisionPage = lazy(() => import('./pages/PlayerVisionPage').then((m) => ({ default: m.PlayerVisionPage })));
const PriceComparisonPage = lazy(() => import('./pages/PriceComparisonPage').then((m) => ({ default: m.PriceComparisonPage })));
const VersionComparisonPage = lazy(() => import('./pages/VersionComparisonPage').then((m) => ({ default: m.VersionComparisonPage })));
const WikiCarpentryPage = lazy(() => import('./pages/WikiCarpentryPage').then((m) => ({ default: m.WikiCarpentryPage })));
const WikiForgePage = lazy(() => import('./pages/WikiForgePage').then((m) => ({ default: m.WikiForgePage })));
const WikiItemPage = lazy(() => import('./pages/WikiItemPage').then((m) => ({ default: m.WikiItemPage })));
const WikiNpcPage = lazy(() => import('./pages/WikiNpcPage').then((m) => ({ default: m.WikiNpcPage })));
const WikiPetsPage = lazy(() => import('./pages/WikiPetsPage').then((m) => ({ default: m.WikiPetsPage })));

interface RouteItem {
  path: string;
  label: string;
  element: JSX.Element;
}

const priceRoutes: RouteItem[] = [
  // 舊版側欄 Price 群組第一項就是「說明」，順序與之對齊
  { path: 'explanation', label: 'explanation', element: <ExplanationPage /> },
  { path: 'market', label: 'Market Price Integration', element: <MarketPricePage /> },
  { path: 'forging-cost', label: 'forging', element: <ForgingCostPage /> },
  { path: 'carpentry-cost', label: 'Carpentry', element: <CarpentryCostPage /> },
  { path: 'monster-worth', label: 'monster worth', element: <MonsterWorthPage /> },
  { path: 'enchanting-cost', label: 'Enchanting', element: <EnchantPage /> },
  { path: 'open-item', label: 'Open Item', element: <OpenItemPage /> },
  { path: 'key', label: 'Key', element: <KeyPage /> },
  { path: 'rare-key', label: 'Rare Key', element: <RareKeyPage /> },
  { path: 'present', label: 'Present', element: <PresentPage /> },
  { path: 'breeding', label: 'Breeding', element: <BreedingPage /> },
  { path: 'recycle', label: 'Recycle', element: <RecyclePage /> },
  { path: 'firelord-set', label: 'Firelord Set', element: <FirelordSetPage /> },
  { path: 'mos-market', label: 'MOS Market', element: <MosMarketPage /> },
];

const wikiRoutes: RouteItem[] = [
  { path: 'item', label: 'Item', element: <WikiItemPage /> },
  { path: 'carpentry', label: 'carpentry', element: <WikiCarpentryPage /> },
  { path: 'forging', label: 'forging', element: <WikiForgePage /> },
  { path: 'npc', label: 'npc', element: <WikiNpcPage /> },
  { path: 'pet', label: 'Pet', element: <WikiPetsPage /> },
  { path: 'skill-quest', label: 'Skill Quest', element: <SkillQuestPage /> },
  { path: 'objects', label: 'objects', element: <ObjectBasePage /> },
  { path: 'monster-book', label: 'Monster Book', element: <MonsterBookPage /> },
  { path: 'monster-book-debuff', label: 'Monster Book Debuff', element: <MonsterBookDebuffPage /> },
];

const emulatorRoutes: RouteItem[] = [
  { path: 'player-vision', label: 'Player Vision', element: <PlayerVisionPage /> },
  { path: 'equipment', label: 'Equipment', element: <EquipmentPage /> },
];

const rootRoute: RouteItem = { path: 'version-comparison', label: 'Version Comparison', element: <VersionComparisonPage /> };
// 頂層連結：版本比較與其下方的 Wiki Price 比較
const priceComparisonRoute: RouteItem = { path: 'price-comparison', label: 'Wiki Price Comparison', element: <PriceComparisonPage /> };
const topRoutes = [rootRoute, priceComparisonRoute];
const allRoutes = [...topRoutes, ...priceRoutes, ...wikiRoutes, ...emulatorRoutes];

function Sidebar({ route }: { route: string }) {
  const { t, languages, language, setLanguage, theme, setTheme, data } = useAppContext();
  // 清單還沒回來時先放目前語言一項，避免下拉在載入期間顯示空值
  const languageOptions = languages.length > 0 ? languages : [{ code: language, name: language }];
  // 與舊版一致：群組預設摺疊，點標題展開／收合。
  // 例外：直接以網址進入群組內頁面時，該群組初始為展開，避免目前頁面藏在摺疊選單裡。
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => ({
    price: priceRoutes.some((item) => item.path === route),
    wiki: wikiRoutes.some((item) => item.path === route),
    emulator: emulatorRoutes.some((item) => item.path === route),
  }));
  const toggleGroup = (id: string) => setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  const renderGroup = (id: string, title: string, routes: RouteItem[]) => {
    const open = !!openGroups[id];
    return (
      <div className="route-group">
        <button
          className={`route-group-toggle ${open ? 'open' : ''}`}
          type="button"
          aria-expanded={open}
          onClick={() => toggleGroup(id)}
        >
          {t(title)}
        </button>
        {open ? (
          <div className="nav-list">
            {routes.map((item) => (
              <a className={`nav-link ${route === item.path ? 'active' : ''}`} href={`#/${item.path}`} key={item.path}>
                {t(item.label)}
              </a>
            ))}
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <aside className="sidebar">
      <div className="top-actions">
        <select className="select" value={language} onChange={(event) => setLanguage(event.target.value)}>
          {languageOptions.map((option) => (
            <option key={option.code} value={option.code}>
              {option.name}
            </option>
          ))}
        </select>
        {/* 與舊版一致：亮色顯示月亮、暗色顯示太陽，表示點擊後會切到的主題 */}
        <button
          className="theme-toggle"
          type="button"
          aria-label="Toggle theme"
          title="Switch between light and dark theme"
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        >
          {theme === 'dark' ? '☀️' : '🌙'}
        </button>
      </div>
      {topRoutes.map((item) => (
        <a className={`nav-link ${route === item.path ? 'active' : ''}`} href={`#/${item.path}`} key={item.path}>
          {t(item.label)}
        </a>
      ))}
      {renderGroup('price', 'Price Calculator', priceRoutes)}
      {renderGroup('wiki', 'Wiki', wikiRoutes)}
      {renderGroup('emulator', 'Emulator', emulatorRoutes)}
      <a className="nav-link old-site-link" href="../index.html">old website</a>
      <div className="route-group meta">
        <div>{data?.versionLabel ?? ''}</div>
      </div>
    </aside>
  );
}

function AppContent() {
  const route = useHashRoute(rootRoute.path);
  const { loading, error, t, priceEditorItemId } = useAppContext();
  const current = allRoutes.find((item) => item.path === route) ?? rootRoute;
  const mainRef = useRef<HTMLElement>(null);
  const firstRoute = useRef(true);
  const title = `${t(current.label)} - MO Price`;

  // 換頁時更新分頁標題；首次載入不搶焦點，之後換頁把焦點移到內容區，鍵盤／螢幕閱讀器使用者才知道頁面已切換
  useEffect(() => {
    document.title = title;
  }, [title]);
  useEffect(() => {
    if (firstRoute.current) {
      firstRoute.current = false;
      return;
    }
    mainRef.current?.focus({ preventScroll: true });
  }, [current.path]);

  return (
    <div className="app-shell">
      <Sidebar route={current.path} />
      <main className="main" ref={mainRef} tabIndex={-1}>
        {loading ? <div className="notice">Loading release data...</div> : null}
        {error ? <div className="notice">Error: {error}</div> : null}
        {!loading && !error ? <Suspense fallback={<div className="notice">Loading...</div>}>{current.element}</Suspense> : null}
      </main>
      {priceEditorItemId !== null ? <PriceEditorModal itemId={priceEditorItemId} /> : null}
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}

