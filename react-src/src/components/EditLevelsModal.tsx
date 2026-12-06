import { useAppContext } from '../context/AppContext';
import { COMBAT_SKILLS, CRAFT_SKILLS, GATHER_SKILLS, type SkillName } from '../lib/playerProfile';
import { Modal } from './Modal';

const GROUPS: { title: string; skills: readonly SkillName[] }[] = [
  { title: 'Combat', skills: COMBAT_SKILLS },
  { title: 'Crafting', skills: CRAFT_SKILLS },
  { title: 'Gathering', skills: GATHER_SKILLS },
];

/** 編輯等級彈窗：19 項技能的數字輸入，修改即寫回目前玩家；清空代表沒有資料 */
export function EditLevelsModal({ onClose }: { onClose: () => void }) {
  const { t, activePlayer, setSkillLevel } = useAppContext();

  const onChange = (skill: SkillName, text: string) => {
    if (text.trim() === '') {
      setSkillLevel(skill, null);
      return;
    }
    const value = Number(text);
    // 小數、負數不寫入；受控輸入會自己回到原值
    if (Number.isInteger(value) && value >= 0) setSkillLevel(skill, value);
  };

  return (
    <Modal
      title={t('Edit levels')}
      onClose={onClose}
      actions={
        <button className="button" type="button" onClick={onClose}>
          {t('Close')}
        </button>
      }
    >
      <p className="muted">{activePlayer.name === 'manual' ? t('Manual') : activePlayer.name}</p>
      {GROUPS.map((group) => (
        <fieldset className="level-group" key={group.title}>
          <legend>{t(group.title)}</legend>
          <div className="level-grid">
            {group.skills.map((skill) => (
              <label className="level-field" key={skill}>
                <span>{skill}</span>
                <input
                  className="input"
                  type="number"
                  min={0}
                  step={1}
                  value={activePlayer.skills[skill] ?? ''}
                  onChange={(event) => onChange(skill, event.target.value)}
                />
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </Modal>
  );
}
