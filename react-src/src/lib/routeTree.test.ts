import { describe, expect, it } from 'vitest';
import { NAV_TREE, ROUTE_ALIASES, TOP_PAGES, ancestorGroupIds, flattenPages, type NavNode } from './routeTree';

describe('ancestorGroupIds', () => {
  it('兩層深的 anvil：Price Calculator 與 craft', () => {
    expect(ancestorGroupIds(NAV_TREE, 'anvil')).toEqual(['price', 'price-craft']);
  });
  it('forging-furnace 在 craft 群組內', () => {
    expect(ancestorGroupIds(NAV_TREE, 'forging-furnace')).toEqual(['price', 'price-craft']);
  });
  it('lottery 底下的頁面：Price Calculator 與 lottery', () => {
    expect(ancestorGroupIds(NAV_TREE, 'rare-key')).toEqual(['price', 'price-lottery']);
  });
  it('craft-fletching 在 craft 群組內', () => {
    expect(ancestorGroupIds(NAV_TREE, 'craft-fletching')).toEqual(['price', 'price-craft']);
  });
  it('craft-jewelry 在 craft 群組內', () => {
    expect(ancestorGroupIds(NAV_TREE, 'craft-jewelry')).toEqual(['price', 'price-craft']);
  });
  it('craft-alchemy 在 craft 群組內', () => {
    expect(ancestorGroupIds(NAV_TREE, 'craft-alchemy')).toEqual(['price', 'price-craft']);
  });
  it('craft-cooking 在 craft 群組內', () => {
    expect(ancestorGroupIds(NAV_TREE, 'craft-cooking')).toEqual(['price', 'price-craft']);
  });
  it('craft-wizardry 在 craft 群組內', () => {
    expect(ancestorGroupIds(NAV_TREE, 'craft-wizardry')).toEqual(['price', 'price-craft']);
  });
  it('craft-fungiculture 在 craft 群組內', () => {
    expect(ancestorGroupIds(NAV_TREE, 'craft-fungiculture')).toEqual(['price', 'price-craft']);
  });
  it('gather 頁在 gather 群組內', () => {
    for (const path of ['gather-woodcutting', 'gather-mining', 'gather-fishing', 'gather-farming', 'gather-fungiculture']) {
      expect(ancestorGroupIds(NAV_TREE, path)).toEqual(['price', 'price-gather']);
    }
  });
  it('直屬 Price Calculator 的頁面只回一層', () => {
    expect(ancestorGroupIds(NAV_TREE, 'breeding')).toEqual(['price']);
  });
  it('價格設定群組內的頁面', () => {
    for (const path of ['explanation', 'community-price', 'market']) {
      expect(ancestorGroupIds(NAV_TREE, path)).toEqual(['price', 'price-config']);
    }
  });
  it('Wiki 與 Emulator 頁面', () => {
    expect(ancestorGroupIds(NAV_TREE, 'item')).toEqual(['wiki']);
    expect(ancestorGroupIds(NAV_TREE, 'equipment')).toEqual(['emulator']);
  });
  it('頂層連結沒有上層群組', () => {
    expect(ancestorGroupIds(NAV_TREE, 'version-comparison')).toEqual([]);
  });
  it('不存在的路徑回空', () => {
    expect(ancestorGroupIds(NAV_TREE, 'no-such-page')).toEqual([]);
    expect(ancestorGroupIds(NAV_TREE, '')).toEqual([]);
  });
});

describe('選單樹結構', () => {
  const pages = [...TOP_PAGES, ...flattenPages(NAV_TREE)];

  it('同一路徑不會出現在兩個位置', () => {
    const paths = pages.map((p) => p.path);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it('群組 id 整棵樹唯一', () => {
    const ids: string[] = [];
    const walk = (nodes: NavNode[]) =>
      nodes.forEach((node) => {
        if (node.kind === 'group') {
          ids.push(node.id);
          walk(node.children);
        }
      });
    walk(NAV_TREE);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('既有 14 個價格頁路徑都還在', () => {
    const paths = new Set(pages.map((p) => p.path));
    for (const path of [
      'explanation', 'market', 'monster-worth', 'open-item', 'key', 'rare-key', 'present',
      'forging-cost', 'carpentry-cost', 'enchanting-cost', 'recycle', 'firelord-set', 'breeding', 'mos-market',
    ]) {
      expect(paths.has(ROUTE_ALIASES[path] ?? path)).toBe(true);
    }
  });
});
