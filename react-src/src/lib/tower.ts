import type { NpcBaseItem, ReleaseData } from '../types';

/** window.Tower 的 key；cathedral 沒有 additional_xp，不列入 */
export const TOWER_KEYS = ['tower_nature', 'tower_ice', 'tower_fire'] as const;
export type TowerKey = (typeof TOWER_KEYS)[number];

/**
 * 依樓層順序列出塔內怪物：由 Tower.start_monster 起沿 params.next_cathedral_npc_id 串接。
 * npc_base 本身沒有塔名標示，id 也不一定連號。最後一隻是出口的門。
 */
export function towerMonsters(data: Pick<ReleaseData, 'npcBase' | 'tower'>, key: TowerKey): NpcBaseItem[] {
  const byId = new Map(data.npcBase.map((npc) => [npc.b_i, npc]));
  // Set 保留插入順序，同時擋掉資料成環
  const floors = new Set<NpcBaseItem>();
  let npc = byId.get(data.tower.start_monster?.[key] ?? -1);
  while (npc && !floors.has(npc)) {
    floors.add(npc);
    npc = byId.get(npc.params?.next_cathedral_npc_id);
  }
  return [...floors];
}

/**
 * 輸入框文字轉成「算到第幾層」：夾在 1～floors；空白或不是數字視為最後一層。
 */
export function towerFloor(text: string | null, floors: number): number {
  const value = Math.floor(Number(text?.trim() || NaN));
  return Number.isFinite(value) ? Math.min(Math.max(value, 1), floors) : floors;
}

/**
 * 第 1～upTo 層的合計。總生命永遠不含整座塔的最後一隻（門）；bonus exp 全部加總（門沒有 additional_xp）。
 */
export function towerTotals(monsters: NpcBaseItem[], upTo = monsters.length) {
  const included = monsters.slice(0, upTo);
  return {
    health: included.slice(0, monsters.length - 1).reduce((sum, npc) => sum + (Number(npc.temp?.health) || 0), 0),
    bonusExp: included.reduce((sum, npc) => sum + (Number(npc.params?.additional_xp) || 0), 0),
  };
}
