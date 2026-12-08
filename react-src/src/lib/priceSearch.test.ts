import { describe, expect, it } from 'vitest';
import { monsterDropIds, searchByName, searchMonsters } from './priceSearch';

const t = (key: string) => ({ Spider: '蜘蛛' })[key] ?? key;
const npcBase = [
  { b_i: 1, name: 'Spider', params: { drops: [{ id: 10, chance: 0.1 }, { id: 11, chance: 0.5 }, { id: 10, chance: 1 }] } },
  { b_i: 2, name: 'Spider Statue' },
  { b_i: 3, name: 'Chicken', params: { drops: [{ id: 12, chance: 1 }] } },
];

describe('searchByName', () => {
  it('原名、譯名、id 皆可命中', () => {
    expect(searchByName(npcBase, 'chick', t).map((npc) => npc.b_i)).toEqual([3]);
    expect(searchByName(npcBase, '蜘蛛', t).map((npc) => npc.b_i)).toEqual([1]);
    expect(searchByName(npcBase, ' 2 ', t).map((npc) => npc.b_i)).toEqual([2]);
  });

  it('空字詞不回結果', () => {
    expect(searchByName(npcBase, '  ', t)).toEqual([]);
  });
});

describe('searchMonsters', () => {
  it('排除沒有掉落物的 npc', () => {
    expect(searchMonsters(npcBase, 'spider', t).map((npc) => npc.b_i)).toEqual([1]);
  });
});

describe('monsterDropIds', () => {
  it('重複掉落只列一次；沒有怪物回空陣列', () => {
    expect(monsterDropIds(npcBase[0])).toEqual([10, 11]);
    expect(monsterDropIds(undefined)).toEqual([]);
  });
});
