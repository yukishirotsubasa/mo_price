import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { AppProvider, useAppContext } from './context/AppContext';
import { PlayerPanel } from './components/PlayerPanel';
import { PriceEditorModal } from './components/PriceEditorModal';
import { useHashRoute } from './hooks/useHashRoute';
import { NAV_TREE, TOP_PAGES, ancestorGroupIds, flattenPages, translateLabel, type NavGroup, type NavPage } from './lib/routeTree';
const BreedingPage = lazy(() => import('./pages/BreedingPage').then((m) => ({ default: m.BreedingPage })));
const CarpentryCostPage = lazy(() => import('./pages/CarpentryCostPage').then((m) => ({ default: m.CarpentryCostPage })));
const CommunityPricePage = lazy(() => import('./pages/CommunityPricePage').then((m) => ({ default: m.CommunityPricePage })));
const CombatLevelPage = lazy(() => import('./pages/CombatLevelPage').then((m) => ({ default: m.CombatLevelPage })));
const EnchantPage = lazy(() => import('./pages/EnchantPage').then((m) => ({ default: m.EnchantPage })));
const EquipmentPage = lazy(() => import('./pages/EquipmentPage').then((m) => ({ default: m.EquipmentPage })));
const ExplanationPage = lazy(() => import('./pages/ExplanationPage').then((m) => ({ default: m.ExplanationPage })));
const FletchingPage = lazy(() => import('./pages/FletchingPage').then((m) => ({ default: m.FletchingPage })));
const FirelordSetPage = lazy(() => import('./pages/FirelordSetPage').then((m) => ({ default: m.FirelordSetPage })));
const AnvilPage = lazy(() => import('./pages/AnvilPage').then((m) => ({ default: m.AnvilPage })));
const ForgingFurnacePage = lazy(() => import('./pages/ForgingFurnacePage').then((m) => ({ default: m.ForgingFurnacePage })));
const JewelryPage = lazy(() => import('./pages/JewelryPage').then((m) => ({ default: m.JewelryPage })));
const AlchemyPage = lazy(() => import('./pages/AlchemyPage').then((m) => ({ default: m.AlchemyPage })));
const CookingPage = lazy(() => import('./pages/CookingPage').then((m) => ({ default: m.CookingPage })));
const WizardryPage = lazy(() => import('./pages/WizardryPage').then((m) => ({ default: m.WizardryPage })));
const FungiculturePage = lazy(() => import('./pages/FungiculturePage').then((m) => ({ default: m.FungiculturePage })));
const WoodcuttingPage = lazy(() => import('./pages/WoodcuttingPage').then((m) => ({ default: m.WoodcuttingPage })));
const MiningPage = lazy(() => import('./pages/MiningPage').then((m) => ({ default: m.MiningPage })));
const FishingPage = lazy(() => import('./pages/FishingPage').then((m) => ({ default: m.FishingPage })));
const FarmingPage = lazy(() => import('./pages/FarmingPage').then((m) => ({ default: m.FarmingPage })));
const GatherFungiculturePage = lazy(() => import('./pages/GatherFungiculturePage').then((m) => ({ default: m.GatherFungiculturePage })));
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
const SkillTrainingPage = lazy(() => import('./pages/SkillTrainingPage').then((m) => ({ default: m.SkillTrainingPage })));
const TowerPage = lazy(() => import('./pages/TowerPage').then((m) => ({ default: m.TowerPage })));
const VersionComparisonPage =lazy(() => import('./pages/VersionComparisonPage').then((m) => ({ default: m.VersionComparisonPage })));
const WikiCarpentryPage = lazy(() => import('./pages/WikiCarpentryPage').then((m) => ({ default: m.WikiCarpentryPage })));
const WikiForgePage = lazy(() => import('./pages/WikiForgePage').then((m) => ({ default: m.WikiForgePage })));
const WikiItemPage = lazy(() => import('./pages/WikiItemPage').then((m) => ({ default: m.WikiItemPage })));
const WikiNpcPage = lazy(() => import('./pages/WikiNpcPage').then((m) => ({ default: m.WikiNpcPage })));
const WikiPetsPage = lazy(() => import('./pages/WikiPetsPage').then((m) => ({ default: m.WikiPetsPage })));

const pageElements: Record<string, JSX.Element> = {
  'version-comparison': <VersionComparisonPage />,
  'price-comparison': <PriceComparisonPage />,
  explanation: <ExplanationPage />,
  market: <MarketPricePage />,
  'community-price': <CommunityPricePage />,
  'monster-worth': <MonsterWorthPage />,
  'open-item': <OpenItemPage />,
  key: <KeyPage />,
  'rare-key': <RareKeyPage />,
  present: <PresentPage />,
  anvil: <AnvilPage />,
  'forging-furnace': <ForgingFurnacePage />,
  'carpentry-cost': <CarpentryCostPage />,
  'enchanting-cost': <EnchantPage />,
  recycle: <RecyclePage />,
  'firelord-set': <FirelordSetPage />,
  'craft-fletching': <FletchingPage />,
  'craft-jewelry': <JewelryPage />,
  'craft-fungiculture': <FungiculturePage />,
  'craft-wizardry': <WizardryPage />,
  'craft-cooking': <CookingPage />,
  'craft-alchemy': <AlchemyPage />,
  'gather-woodcutting': <WoodcuttingPage />,
  'gather-mining': <MiningPage />,
  'gather-fishing': <FishingPage />,
  'gather-farming': <FarmingPage />,
  'gather-fungiculture': <GatherFungiculturePage />,
  breeding: <BreedingPage />,
  'mos-market': <MosMarketPage />,
  item: <WikiItemPage />,
  carpentry: <WikiCarpentryPage />,
  forging: <WikiForgePage />,
  npc: <WikiNpcPage />,
  pet: <WikiPetsPage />,
  'skill-quest': <SkillQuestPage />,
  objects: <ObjectBasePage />,
  'monster-book': <MonsterBookPage />,
  'monster-book-debuff': <MonsterBookDebuffPage />,
  'player-vision': <PlayerVisionPage />,
  equipment: <EquipmentPage />,
  'combat-level': <CombatLevelPage />,
  tower: <TowerPage />,
  'skill-training': <SkillTrainingPage />,
};

interface RouteItem {
  path: string;
  label: NavPage['label'];
  element: JSX.Element;
}

const DEFAULT_ROUTE = 'explanation';
const allRoutes: RouteItem[] = [...TOP_PAGES, ...flattenPages(NAV_TREE)].map((item) => ({
  path: item.path,
  label: item.label,
  element: pageElements[item.path],
}));
const rootRoute = allRoutes.find((item) => item.path === DEFAULT_ROUTE) ?? allRoutes[0];

function Sidebar({ route }: { route: string }) {
  const { t, languages, language, setLanguage, theme, setTheme, data } = useAppContext();
  // 清單還沒回來時先放目前語言一項，避免下拉在載入期間顯示空值
  const languageOptions = languages.length > 0 ? languages : [{ code: language, name: language }];
  // 群組預設摺疊，點標題展開／收合；初始只展開目前頁的所有上層群組，之後的展開狀態不記住
  const [openGroups, setOpenGroups] = useState<Set<string>>(() => new Set(ancestorGroupIds(NAV_TREE, route)));
  // 換頁（網址列、上一頁／下一頁）後，把新頁的所有上層群組補展開；不收合使用者已展開的群組
  useEffect(() => {
    const ancestors = ancestorGroupIds(NAV_TREE, route);
    setOpenGroups((prev) => (ancestors.every((id) => prev.has(id)) ? prev : new Set([...prev, ...ancestors])));
  }, [route]);
  const toggleGroup = (id: string) =>
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const renderLink = (item: NavPage) => (
    <a className={`nav-link ${route === item.path ? 'active' : ''}`} href={`#/${item.path}`} key={item.path}>
      {translateLabel(item.label, t)}
    </a>
  );
  const renderGroup = (node: NavGroup) => {
    const open = openGroups.has(node.id);
    return (
      <div className="route-group" key={node.id}>
        <button
          className={`route-group-toggle ${open ? 'open' : ''}`}
          type="button"
          aria-expanded={open}
          onClick={() => toggleGroup(node.id)}
        >
          {t(node.label)}
        </button>
        {open ? (
          <div className="nav-list">
            {node.children.map((child) => (child.kind === 'group' ? renderGroup(child) : renderLink(child)))}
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
      <PlayerPanel />
      {TOP_PAGES.map(renderLink)}
      {NAV_TREE.map(renderGroup)}
      <a className="nav-link old-site-link" href="../index.html">old website</a>
      <div className="route-group meta">
        <div>{data?.versionLabel ?? ''}</div>
      </div>
    </aside>
  );
}

function AppContent() {
  const route = useHashRoute(DEFAULT_ROUTE);
  const { loading, error, t, priceEditorItemId, openPriceEditor } = useAppContext();
  const current = allRoutes.find((item) => item.path === route) ?? rootRoute;
  const mainRef = useRef<HTMLElement>(null);
  const firstRoute = useRef(true);
  const title = `${translateLabel(current.label, t)} - MO Price`;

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

  // 道具圖右鍵開調價彈窗。全站只掛一個監聽，其他地方與 Shift+右鍵保留瀏覽器原生選單
  useEffect(() => {
    const onContextMenu = (event: MouseEvent) => {
      if (event.shiftKey) return;
      const target = (event.target as Element).closest<HTMLElement>('[data-item-id]');
      if (!target) return;
      event.preventDefault();
      openPriceEditor(Number(target.dataset.itemId));
    };
    document.addEventListener('contextmenu', onContextMenu);
    return () => document.removeEventListener('contextmenu', onContextMenu);
  }, [openPriceEditor]);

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

