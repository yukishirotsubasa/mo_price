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
  const renderGroup = (title: string, routes: RouteItem[]) => (
    <div className="route-group">
      <p className="route-group-title">{t(title)}</p>
      <div className="nav-list">
        {routes.map((item) => (
          <a className={`nav-link ${route === item.path ? 'active' : ''}`} href={`#/${item.path}`} key={item.path}>
            {t(item.label)}
          </a>
        ))}
      </div>
    </div>
  );

  return (
    <aside className="sidebar">
      <div className="brand">
        <div>
          <div className="brand-title">MO Price</div>
          <div className="brand-subtitle">React static</div>
        </div>
      </div>
      <div className="top-actions">
        <select className="select" value={language} onChange={(event) => setLanguage(event.target.value)}>
          {languageOptions.map((option) => (
            <option key={option.code} value={option.code}>
              {option.name}
            </option>
          ))}
        </select>
        <button className="button" type="button" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
          {theme === 'dark' ? 'Light' : 'Dark'}
        </button>
      </div>
      <a className={`nav-link ${route === rootRoute.path ? 'active' : ''}`} href={`#/${rootRoute.path}`}>
        {t(rootRoute.label)}
      </a>
      {renderGroup('Price Calculator', priceRoutes)}
      {renderGroup('Wiki', wikiRoutes)}
      <div className="route-group">
        <p className="route-group-title">Legacy</p>
        <a className="nav-link" href="../index.html">Legacy Version</a>
      </div>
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

