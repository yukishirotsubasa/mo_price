import { describe, expect, it } from 'vitest';
import { loadReleaseForTest } from '../test/loadRelease';
import type { NpcBaseItem } from '../types';
import { towerFloor, towerMonsters, towerTotals } from './tower';

const npc = (b_i: number, health: number, params: Record<string, number> = {}): NpcBaseItem => ({
  b_i,
  name: `npc ${b_i}`,
  temp: { health },
  params,
});

describe('towerMonsters', () => {
  it('沿 next_cathedral_npc_id 串接，不依 id 順序', () => {
    const data = {
      npcBase: [npc(1, 10), npc(2, 20, { next_cathedral_npc_id: 1 }), npc(3, 30, { next_cathedral_npc_id: 2 })],
      tower: { start_monster: { tower_ice: 3 } },
    };
    expect(towerMonsters(data, 'tower_ice').map((m) => m.b_i)).toEqual([3, 2, 1]);
  });

  it('資料成環時停止；沒有起始怪時回空陣列', () => {
    const data = {
      npcBase: [npc(1, 10, { next_cathedral_npc_id: 1 })],
      tower: { start_monster: { tower_ice: 1 } },
    };
    expect(towerMonsters(data, 'tower_ice')).toHaveLength(1);
    expect(towerMonsters(data, 'tower_fire')).toEqual([]);
  });
});

describe('towerTotals', () => {
  it('總生命不含最後一隻', () => {
    expect(towerTotals([npc(1, 100, { additional_xp: 5 }), npc(2, 200, { additional_xp: 7 }), npc(3, 1000)])).toEqual({
      health: 300,
      bonusExp: 12,
    });
  });

  it('只算到指定層，中間層的生命要計入', () => {
    const monsters = [npc(1, 100, { additional_xp: 5 }), npc(2, 200, { additional_xp: 7 }), npc(3, 1000)];
    expect(towerTotals(monsters, 1)).toEqual({ health: 100, bonusExp: 5 });
    expect(towerTotals(monsters, 2)).toEqual({ health: 300, bonusExp: 12 });
    expect(towerTotals(monsters, 3)).toEqual({ health: 300, bonusExp: 12 });
  });
});

describe('towerFloor', () => {
  it.each([
    [null, 45],
    ['', 45],
    ['abc', 45],
    ['10', 10],
    ['10.7', 10],
    ['0', 1],
    ['999', 45],
  ])('%s → %i', (text, expected) => {
    expect(towerFloor(text, 45)).toBe(expected);
  });
});

describe('7649 的三座塔', () => {
  const data = loadReleaseForTest();

  it.each([
    ['tower_nature', 45, 490, 44 * 400],
    ['tower_ice', 66, 535, 19 * 750 + 36 * 1500 + 10 * 2000],
    ['tower_fire', 89, 601, 16 * 1000 + 52 * 2500 + 20 * 3500],
  ] as const)('%s', (key, floors, firstId, bonusExp) => {
    const monsters = towerMonsters(data, key);
    expect(monsters).toHaveLength(floors);
    expect(monsters[0].b_i).toBe(firstId);
    expect(towerTotals(monsters).bonusExp).toBe(bonusExp);
  });
});
