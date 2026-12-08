import type { NpcBaseItem } from '../types';

/** 「我的價格」編輯器的比對：id 全等，或原名／譯名包含字詞；空字詞不回任何結果 */
export function searchByName<T extends { b_i: number; name: string }>(entries: T[], search: string, t: (key: string) => string): T[] {
  const term = search.trim().toLowerCase();
  if (!term) return [];
  return entries.filter(
    (entry) => String(entry.b_i) === term || entry.name.toLowerCase().includes(term) || t(entry.name).toLowerCase().includes(term),
  );
}

/** 只回有掉落物的怪物 */
export function searchMonsters(npcBase: NpcBaseItem[], search: string, t: (key: string) => string) {
  return searchByName(npcBase, search, t).filter((monster) => monster.params?.drops?.length);
}

/** 掉落物 id，同一物品多筆掉落只列一次 */
export function monsterDropIds(monster: NpcBaseItem | undefined) {
  return [...new Set(monster?.params?.drops?.map((drop) => drop.id) ?? [])];
}
