import { describe, expect, it } from 'vitest';
import { combatLevel } from './combatLevel';

const levels = { health: 100, accuracy: 100, strength: 100, defense: 100, magic: 100, archery: 100 };

describe('combatLevel', () => {
  it('全部相同時 magic、archery 都除以 6', () => {
    expect(combatLevel(levels)).toBeCloseTo(100 + 100 / 6 + 100 / 6);
  });

  it('magic 超過其餘五項總和 / 4 時除以 4', () => {
    // magic：500 / 4 = 125 <= 130 → 130 / 4；archery：530 / 4 > 100 → 100 / 6
    expect(combatLevel({ ...levels, magic: 130 })).toBeCloseTo(100 + 130 / 4 + 100 / 6);
  });

  it('archery 超過其餘五項總和 / 4 時除以 4', () => {
    expect(combatLevel({ ...levels, archery: 130 })).toBeCloseTo(100 + 100 / 6 + 130 / 4);
  });

  it('剛好等於門檻時除以 4', () => {
    expect(combatLevel({ ...levels, magic: 125 })).toBeCloseTo(100 + 125 / 4 + 100 / 6);
  });

  it('全 0 為 0', () => {
    expect(combatLevel({ health: 0, accuracy: 0, strength: 0, defense: 0, magic: 0, archery: 0 })).toBe(0);
  });
});
