import { useAppContext } from '../context/AppContext';
import { type SkillName } from '../lib/playerProfile';
import { Modal } from './Modal';

// 兩欄並排，依列交錯排出：每列左欄一項、右欄一項（右欄少一項，最後一列右側留空）
const LEFT_SKILLS: readonly SkillName[] = [
  'accuracy',
  'defense',
  'health',
  'woodcutting',
  'mining',
  'fishing',
  'cooking',
  'farming',
  'alchemy',
  'fungiculture',
];
const RIGHT_SKILLS: readonly SkillName[] = [
  'strength',
  'magic',
  'archery',
  'forging',
  'wizardry',
  'fletching',
  'jewelry',
  'breeding',
  'carpentry',
];
const DISPLAY_ORDER: SkillName[] = LEFT_SKILLS.flatMap((left, index) =>
  index < RIGHT_SKILLS.length ? [left, RIGHT_SKILLS[index]] : [left],
);

/** 編輯等級彈窗：19 項技能的數字輸入，修改即寫回目前玩家；清空代表沒有資料；點彈窗外也會關閉 */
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
      ariaLabel={t('Edit levels')}
      onClose={onClose}
      closeOnBackdrop
      actions={
        <button className="button" type="button" onClick={onClose}>
          {t('Close')}
        </button>
      }
    >
      <p className="muted">{activePlayer.name === 'manual' ? t('Manual') : activePlayer.name}</p>
      <div className="level-grid">
        {DISPLAY_ORDER.map((skill) => (
          <label className="level-field" key={skill}>
            <span>{t(skill)}</span>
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
    </Modal>
  );
}
