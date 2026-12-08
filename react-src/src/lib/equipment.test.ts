import { describe, expect, it } from 'vitest';
import {
  REQUIREMENT_KEYS,
  buildSets,
  defaultChecks,
  emptyLevels,
  equipSet,
  levelsFromSkills,
  parseLevelInput,
  passesSetFilter,
  unenchantedIds,
  type ItemFilter,
} from './equipment';
import type { ItemBaseItem } from '../types';

describe('levelsFromSkills', () => {
  it('玩家有 accuracy 100、沒有 defense：accuracy 為 "100"、defense 為 ""', () => {
    const levels = levelsFromSkills({ accuracy: 100 });
    expect(levels.accuracy).toBe('100');
    expect(levels.defense).toBe('');
  });

  it('沒有任何技能時等於 emptyLevels', () => {
    expect(levelsFromSkills({})).toEqual(emptyLevels());
  });

  it('等級 0 是有資料，不是空白', () => {
    expect(levelsFromSkills({ health: 0 }).health).toBe('0');
  });

  it('只取六項戰鬥技能，製作技能不影響', () => {
    const levels = levelsFromSkills({ forging: 99, strength: 80 });
    expect(Object.keys(levels).sort()).toEqual([...REQUIREMENT_KEYS].sort());
    expect(levels.strength).toBe('80');
  });
});

describe('parseLevelInput', () => {
  it('空白字串寫回為沒有資料', () => {
    expect(parseLevelInput('')).toEqual({ ok: true, level: null });
    expect(parseLevelInput('   ')).toEqual({ ok: true, level: null });
  });

  it('非負整數照寫', () => {
    expect(parseLevelInput('100')).toEqual({ ok: true, level: 100 });
    expect(parseLevelInput('0')).toEqual({ ok: true, level: 0 });
  });

  it('非數字、負數、小數被拒絕', () => {
    expect(parseLevelInput('abc')).toEqual({ ok: false });
    expect(parseLevelInput('-5')).toEqual({ ok: false });
    expect(parseLevelInput('2.5')).toEqual({ ok: false });
    expect(parseLevelInput('Infinity')).toEqual({ ok: false });
  });
});

const make = (b_i: number, params: Record<string, unknown>): ItemBaseItem => ({ b_i, name: `item${b_i}`, params });
const byIdOf = (items: ItemBaseItem[]) => (id: number) => items.find((item) => item.b_i === id);
const noFilter = (): ItemFilter => ({
  levels: emptyLevels(),
  checks: defaultChecks(),
  slot: null,
  hidePriceOne: false,
  hiddenUnenchanted: null,
});

describe('unenchantedIds', () => {
  it('只有「可附魔且不是附魔產物」的算未附魔；+N 中間階段、最終版、不能附魔的都不算', () => {
    // 1（原版）→ 2（+1）→ 3（+2），4 不能附魔
    const items = [make(1, { enchant_id: 2 }), make(2, { enchant_id: 3 }), make(3, {}), make(4, {})];
    expect([...unenchantedIds(items)]).toEqual([1]);
  });
});

describe('buildSets', () => {
  const helmet = make(1, { slot: 0, min_defense: 40, price: 10 });
  const body = make(2, { slot: 2, min_defense: 85, price: 10 });
  const otherHelmet = make(3, { slot: 0 });
  const food = make(4, { slot: 9 });

  const setsOf = (contains: number[]) => {
    const items = [helmet, body, otherHelmet, food, make(100, { slot: 9, contains })];
    return buildSets(items, byIdOf(items));
  };

  it('部位不重複且全部可配裝才算套裝', () => {
    expect(setsOf([1, 2])).toHaveLength(1);
    expect(setsOf([1, 3])).toHaveLength(0);
    expect(setsOf([1, 1])).toHaveLength(0);
    expect(setsOf([1, 4])).toHaveLength(0);
    expect(setsOf([1])).toHaveLength(0);
  });

  it('整套需求取最高值：任一件穿不了就整套隱藏', () => {
    const [set] = setsOf([1, 2]);
    expect(passesSetFilter(set, { ...noFilter(), levels: { ...emptyLevels(), defense: '84' } })).toBe(false);
    expect(passesSetFilter(set, { ...noFilter(), levels: { ...emptyLevels(), defense: '85' } })).toBe(true);
  });

  it('任一件被隱藏條件命中就整套隱藏', () => {
    const [set] = setsOf([1, 2]);
    expect(passesSetFilter(set, { ...noFilter(), hiddenUnenchanted: new Set([2]) })).toBe(false);
  });

  it('穿整套只覆蓋套裝的部位', () => {
    const items = [helmet, body, make(5, { slot: 8 }), make(100, { slot: 9, contains: [1, 2] })];
    const [set] = buildSets(items, byIdOf(items));
    expect(equipSet({ 8: 5, 0: 99 }, set, byIdOf(items))).toEqual({ 0: 1, 2: 2, 8: 5 });
  });

  it('套裝帶右手物品時，原本的雙手武器被卸下', () => {
    const items = [
      helmet,
      make(6, { slot: 3 }),
      make(7, { slot: 4, disable_slot: 3 }),
      make(100, { slot: 9, contains: [1, 6] }),
    ];
    const [set] = buildSets(items, byIdOf(items));
    expect(equipSet({ 4: 7 }, set, byIdOf(items))).toEqual({ 0: 1, 3: 6 });
  });
});
