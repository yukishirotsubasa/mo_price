import { type COMBAT_SKILLS } from './playerProfile';

export type CombatSkill = (typeof COMBAT_SKILLS)[number];
export type CombatLevels = Record<CombatSkill, number>;

/**
 * 公式取自 https://rpg-mo.fandom.com/wiki/Combat_Level。
 * magic、archery 的除數：其餘五項總和 / 4（不是平均）大於該項時為 6，否則為 4。不做取整。
 */
export function combatLevel({ health, accuracy, strength, defense, magic, archery }: CombatLevels): number {
  const base = accuracy + strength + defense + health;
  const magicDivider = (base + archery) / 4 > magic ? 6 : 4;
  const archeryDivider = (base + magic) / 4 > archery ? 6 : 4;
  return base / 4 + magic / magicDivider + archery / archeryDivider;
}
