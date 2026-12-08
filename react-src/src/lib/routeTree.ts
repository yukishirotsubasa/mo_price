/** 側邊欄選單樹：只描述結構（路徑與標籤），頁面元件由 App.tsx 依路徑對應；hash 路徑不隨層級改變 */

export interface NavPage {
  kind: 'page';
  path: string;
  /** 陣列時各段分別翻譯再以空格接起（官方翻譯只有單詞、沒有整句時用） */
  label: string | string[];
}

export interface NavGroup {
  kind: 'group';
  /** 展開狀態用的識別，整棵樹內唯一 */
  id: string;
  label: string;
  children: NavNode[];
}

export type NavNode = NavPage | NavGroup;

export const translateLabel = (label: string | string[], t: (key: string) => string) => [label].flat().map(t).join(' ');

const page = (path: string, label: NavPage['label']): NavPage => ({ kind: 'page', path, label });
const group = (id: string, label: string, children: NavNode[]): NavGroup => ({ kind: 'group', id, label, children });

/** 頂層連結：版本比較與其下方的 Wiki Price 比較 */
export const TOP_PAGES: NavPage[] = [
  page('version-comparison', 'Version Comparison'),
  page('price-comparison', 'Wiki Price Comparison'),
];

export const NAV_TREE: NavGroup[] = [
  group('price', 'Price Calculator', [
    group('price-config', 'Price Settings', [
      page('explanation', 'Guide and settings'),
      page('community-price', 'Community Price'),
      page('market', 'My prices'),
    ]),
    page('monster-worth', 'monster worth'),
    group('price-lottery', 'lottery', [
      page('open-item', 'Open Item'),
      page('key', 'Key'),
      page('rare-key', 'Rare Key'),
      page('present', 'Present'),
    ]),
    group('price-craft', 'craft', [
      page('anvil', 'Anvil'),
      page('forging-furnace', ['forging', 'Furnace']),
      page('carpentry-cost', 'Carpentry'),
      page('enchanting-cost', 'Enchanting'),
      page('recycle', 'Recycle'),
      page('firelord-set', 'Firelord Set'),
      page('craft-fletching', 'Fletching'),
      page('craft-jewelry', 'Jewelry'),
      page('craft-fungiculture', 'Fungiculture'),
      page('craft-wizardry', 'Wizardry'),
      page('craft-cooking', 'Cooking'),
      page('craft-alchemy', 'Alchemy'),
    ]),
    group('price-gather', 'gather', [
      page('gather-woodcutting', 'woodcutting'),
      page('gather-mining', 'Mining'),
      page('gather-fishing', 'Fishing'),
      page('gather-farming', 'Farming'),
      page('gather-fungiculture', 'Fungiculture'),
    ]),
    page('breeding', 'Breeding'),
    page('mos-market', 'MOS Market'),
  ]),
  group('wiki', 'Wiki', [
    page('item', 'Item'),
    page('carpentry', 'carpentry'),
    page('forging', 'forging'),
    page('npc', 'npc'),
    page('pet', 'Pet'),
    page('skill-quest', 'Skill Quest'),
    page('objects', 'objects'),
    page('monster-book', 'Monster Book'),
    page('monster-book-debuff', 'Monster Book Debuff'),
  ]),
  group('emulator', 'Emulator', [
    page('player-vision', 'Player Vision'),
    page('equipment', 'Equipment'),
    page('combat-level', 'Combat level'),
    page('tower', 'Tower'),
    page('skill-training', 'Skill Training'),
  ]),
];

/** 改過路徑的頁面：舊路徑 → 新路徑，已分享的連結不失效 */
export const ROUTE_ALIASES: Record<string, string> = { 'forging-cost': 'anvil', 'gather-mushroom': 'gather-fungiculture' };

/** 樹中所有頁面，依選單順序攤平 */
export function flattenPages(nodes: NavNode[]): NavPage[] {
  return nodes.flatMap((node) => (node.kind === 'page' ? [node] : flattenPages(node.children)));
}

/** 某路徑的所有上層群組 id，由外到內；路徑不存在時回空陣列 */
export function ancestorGroupIds(nodes: NavNode[], path: string): string[] {
  for (const node of nodes) {
    if (node.kind === 'page') continue;
    if (node.children.some((child) => child.kind === 'page' && child.path === path)) return [node.id];
    const inner = ancestorGroupIds(node.children, path);
    if (inner.length > 0) return [node.id, ...inner];
  }
  return [];
}
