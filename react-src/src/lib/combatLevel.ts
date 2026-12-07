import { type COMBAT_SKILLS } from './playerProfile';

export type CombatSkill = (typeof COMBAT_SKILLS)[number];
export type CombatLevels = Record<CombatSkill, number>;

/**
 * 公式取自 https://rpg-mo.fandom.com/wiki/Combat_Level（未與遊戲本體核對）。
 * magic、archery 的除數：高於（或等於）其餘五項平均時為 4，否則為 6。不做取整。
 */
export function combatLevel({ health, accuracy, strength, defense, magic, archery }: CombatLevels): number {
  const base = accuracy + strength + defense + health;
  const magicDivider = (base + archery) / 5 > magic ? 6 : 4;
  const archeryDivider = (base + magic) / 5 > archery ? 6 : 4;
  return base / 4 + magic / magicDivider + archery / archeryDivider;
}
