import { describe, expect, it } from 'vitest';
import { combatLevel } from './combatLevel';

const levels = { health: 100, accuracy: 100, strength: 100, defense: 100, magic: 100, archery: 100 };

describe('combatLevel', () => {
  it('全部相同時 magic、archery 都除以 4', () => {
    expect(combatLevel(levels)).toBe(150);
  });

  it('低於其餘五項平均的 magic 除以 6', () => {
    // magic：平均 100 > 60 → 60/6；archery：平均 92 <= 100 → 100/4
    expect(combatLevel({ ...levels, magic: 60 })).toBe(135);
  });

  it('低於其餘五項平均的 archery 除以 6', () => {
    expect(combatLevel({ ...levels, archery: 60 })).toBe(135);
  });

  it('全 0 為 0', () => {
    expect(combatLevel({ health: 0, accuracy: 0, strength: 0, defense: 0, magic: 0, archery: 0 })).toBe(0);
  });
});
