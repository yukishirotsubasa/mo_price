import { useAppContext } from '../context/AppContext';
import { isLevelShort, type SkillName } from '../lib/playerProfile';

/** 需求等級格：目前玩家該技能等級低於需求時以警示色顯示；沒有資料時不變色。只變色，不加文字與 title */
export function LevelCell({ level, skill }: { level: number | null | undefined; skill: SkillName }) {
  const { activePlayer } = useAppContext();
  const short = isLevelShort(activePlayer.skills, skill, level);
  return <span className={short ? 'level-short' : undefined}>{level ?? ''}</span>;
}
