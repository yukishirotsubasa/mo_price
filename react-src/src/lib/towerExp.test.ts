import { describe, expect, it } from 'vitest';
import { loadReleaseWindowForTest } from '../test/loadRelease';
import type { MagicEntry, NpcBaseItem } from '../types';
import { magicBase, magicDamage, meleeDamage, spellCooldown, towerExp, type TowerExpInput, type TowerExpResult } from './towerExp';

const spell: MagicEntry = {
  name: 'Test Bolt',
  params: { basic_damage: 16, penetration: 10, cooldown: 6000, min_cooldown: 3000, xp: 50 },
};

const monster = (health: number, defense: number): NpcBaseItem => ({
  b_i: 1,
  name: 'target',
  temp: { health, total_defense: defense },
});

const input: TowerExpInput = {
  mode: 'aggressive',
  accuracy: 100,
  strength: 100,
  magic: 110,
  cooldownReduction: 0,
  spells: [],
};

describe('meleeDamage', () => {
  const game = loadReleaseWindowForTest() as unknown as {
    Math: Math;
    FIGHT: { calculate_damage: (str: number, acc: number, def: number, block: number) => number };
  };

  /** 以兩個亂數的中點格網呼叫遊戲函式，得到期望值 */
  function gameExpected(str: number, acc: number, def: number, block: number, grid = 300) {
    const original = game.Math.random;
    const queue: number[] = [];
    game.Math.random = () => queue.shift() as number;
    let sum = 0;
    for (let i = 0; i < grid; i++) {
      for (let j = 0; j < grid; j++) {
        queue.push((i + 0.5) / grid, (j + 0.5) / grid);
        sum += game.FIGHT.calculate_damage(str, acc, def, block);
      }
    }
    game.Math.random = original;
    return sum / (grid * grid);
  }

  it.each([
    [150, 200, 150, 0],
    [150, 200, 300, 0],
    [87, 120, 460, 0],
    [200, 180, 220, 25],
    [0, 100, 150, 0],
  ])('str %i acc %i def %i block %i 與遊戲函式的期望值一致', (str, acc, def, block) => {
    expect(meleeDamage(str, acc, def, block)).toBeCloseTo(gameExpected(str, acc, def, block), 1);
  });
});

describe('magicDamage / spellCooldown', () => {
  it('有效魔法超過防禦時為最大傷害的 62.5%', () => {
    expect(magicDamage(spell, 200, 150)).toBe(10);
  });

  it('低於防禦時按比例遞減，再扣 magic block', () => {
    // M = 140 + 10 = 150；150 / 300 = 0.5
    expect(magicDamage(spell, 140, 300)).toBeCloseTo(5);
    expect(magicDamage(spell, 140, 300, 50)).toBeCloseTo(2.5);
  });

  it('面板值扣掉已裝法術中最小的 penetration', () => {
    const strong: MagicEntry = { params: { penetration: 28 } };
    expect(magicBase(150, [strong, spell])).toBe(140);
    expect(magicBase(150, [strong])).toBe(122);
    expect(magicBase(150, [])).toBe(150);
  });

  it('冷卻套用減免但不低於 min_cooldown', () => {
    expect(spellCooldown(spell, 0)).toBe(6);
    expect(spellCooldown(spell, 25)).toBe(4.5);
    expect(spellCooldown(spell, 90)).toBe(3);
  });
});

/** 取整比較用 */
const rounded = (result: TowerExpResult) => Object.fromEntries(result.skillExp.map(({ skill, exp }) => [skill, Math.round(exp)]));

describe('towerExp', () => {
  it('只用近戰時，傷害等於總 health，與能力值無關', () => {
    const result = towerExp([monster(1000, 150), monster(2000, 300)], input, 0);
    expect(result.meleeDamage).toBeCloseTo(3000);
    expect(rounded(result)).toEqual({ strength: 6000, health: 3000 });
    expect(result.magicExp).toBe(0);
  });

  // 傷害 1000、bonus 900：bonus 按傷害經驗的比例拆分，總額維持 900
  it.each([
    ['controlled', { accuracy: 867, strength: 867, defense: 867, health: 1300 }],
    ['accurate', { accuracy: 2600, health: 1300 }],
    ['aggressive', { strength: 2600, health: 1300 }],
    ['defensive', { defense: 2600, health: 1300 }],
    ['cordial', { health: 2900 }],
  ] as const)('%s 模式的經驗分配', (mode, expected) => {
    expect(rounded(towerExp([monster(1000, 150)], { ...input, mode }, 900))).toEqual(expected);
  });

  it('魔法分走的 health 不給近戰經驗，施放次數＝時間 ÷ 冷卻', () => {
    const result = towerExp([monster(1000, 100)], { ...input, spells: [spell] }, 0);
    const meleeDps = meleeDamage(100, 100, 100) / 3;
    const magicDps = 10 / 6;
    const seconds = 1000 / (meleeDps + magicDps);
    expect(result.meleeDamage).toBeCloseTo(seconds * meleeDps);
    expect(result.casts[0]).toBeCloseTo(seconds / 6);
    expect(result.magicExp).toBeCloseTo((seconds / 6) * 50);
  });
});
