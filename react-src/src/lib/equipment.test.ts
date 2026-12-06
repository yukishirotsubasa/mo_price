import { describe, expect, it } from 'vitest';
import { REQUIREMENT_KEYS, emptyLevels, levelsFromSkills, parseLevelInput } from './equipment';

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
