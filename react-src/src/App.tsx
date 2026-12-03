import { useState } from 'react';
import { AppProvider, useAppContext } from './context/AppContext';
import { useHashRoute } from './hooks/useHashRoute';
import {
  BreedingPage,
  CarpentryCostPage,
  EnchantPage,
  ExplanationPage,
  FirelordSetPage,
  ForgingCostPage,
  KeyPage,
  MarketPricePage,
  MonsterBookDebuffPage,
  MonsterBookPage,
  MonsterWorthPage,
  MosMarketPage,
  ObjectBasePage,
  OpenItemPage,
  PresentPage,
  RareKeyPage,
  RecyclePage,
  SkillQuestPage,
  VersionComparisonPage,
  WikiCarpentryPage,
  WikiForgePage,
  WikiItemPage,
  WikiNpcPage,
  WikiPetsPage,
} from './pages/Pages';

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

const rootRoute: RouteItem = { path: 'version-comparison', label: 'Version Comparison', element: <VersionComparisonPage /> };
const allRoutes = [rootRoute, ...priceRoutes, ...wikiRoutes];

function Sidebar({ route }: { route: string }) {
  const { t, languages, language, setLanguage, theme, setTheme, data } = useAppContext();
  // 清單還沒回來時先放目前語言一項，避免下拉在載入期間顯示空值
  const languageOptions = languages.length > 0 ? languages : [{ code: language, name: language }];
  // 與舊版一致：群組預設摺疊，點標題展開／收合。
  // 例外：直接以網址進入群組內頁面時，該群組初始為展開，避免目前頁面藏在摺疊選單裡。
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => ({
    price: priceRoutes.some((item) => item.path === route),
    wiki: wikiRoutes.some((item) => item.path === route),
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
      <a className={`nav-link ${route === rootRoute.path ? 'active' : ''}`} href={`#/${rootRoute.path}`}>
        {t(rootRoute.label)}
      </a>
      {renderGroup('price', 'Price Calculator', priceRoutes)}
      {renderGroup('wiki', 'Wiki', wikiRoutes)}
      <a className="nav-link old-site-link" href="../index.html">old website</a>
      <div className="route-group meta">
        <div>{data?.versionLabel ?? ''}</div>
      </div>
    </aside>
  );
}

function AppContent() {
  const route = useHashRoute(rootRoute.path);
  const { loading, error } = useAppContext();
  const current = allRoutes.find((item) => item.path === route) ?? rootRoute;

  return (
    <div className="app-shell">
      <Sidebar route={current.path} />
      <main className="main">
        {loading ? <div className="notice">Loading release data...</div> : null}
        {error ? <div className="notice">Error: {error}</div> : null}
        {!loading && !error ? current.element : null}
      </main>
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

