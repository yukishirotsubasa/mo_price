import type { SkillName } from './playerProfile';
import type { TableFilter } from './tableFilters';

/** FORGE_FORMULAS 的列混有三種技能（依需求等級欄位判斷） */
export interface SkillFilterRow {
  levelSkill: SkillName | null;
}

const SKILLS = [
  ['forging', 'Forging'],
  ['fletching', 'Fletching'],
  ['wizardry', 'Wizardry'],
] as const;

/** 技能種類開關，可複選（彼此為或）；模組常數，引用穩定 */
export const skillFilters: TableFilter<SkillFilterRow>[] = SKILLS.map(([skill, label]) => ({
  id: skill,
  label,
  group: 'skill',
  predicate: (row) => row.levelSkill === skill,
}));
