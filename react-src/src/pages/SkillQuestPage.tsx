import { useState } from 'react';
import { DataTable } from '../components/DataTable';
import { useAppContext } from '../context/AppContext';
import { asArray } from '../lib/format';
import { Page, itemCell } from './common';

export function SkillQuestPage() {
  const { data, t } = useAppContext();
  const [difficulty, setDifficulty] = useState('0');
  const [skill, setSkill] = useState('');
  if (!data) return null;
  const skillQuest = (data.skillQuest ?? {}) as Record<string, any>;
  const quests = asArray<any>(skillQuest.quests);
  // GRADE_TO_NAME / ITEM_MULTIPLIER 可能不在資料裡，比照舊版退回預設清單與 multiplier 1
  const gradeOptions = (skillQuest.GRADE_TO_NAME ?? { 0: 'Common', 1: 'Rare', 2: 'Legendary' }) as Record<string, string>;
  const itemMultiplier = Number(skillQuest.ITEM_MULTIPLIER?.[difficulty]) || 1;
  const uniqueSkills = [...new Set(quests.map((quest) => String(quest.skill)))];
  const rows = skill ? quests.filter((quest) => String(quest.skill) === skill) : quests;
  return (
    <Page title={t('Skill Quest')}>
      <div className="stack">
        <div className="control-row">
          <label>{t('Difficulty')}:</label>
          <div className="button-list">
            {Object.entries(gradeOptions).map(([grade, name]) => (
              <button
                className={`button ${grade === difficulty ? 'selected' : ''}`}
                key={grade}
                type="button"
                onClick={() => setDifficulty(grade)}
              >
                {t(name)}
              </button>
            ))}
          </div>
          <label htmlFor="skill-select">{t('Skills')}:</label>
          <select
            className="select"
            id="skill-select"
            value={skill}
            onChange={(event) => setSkill(event.target.value)}
          >
            <option value="">{t('All')}</option>
            {uniqueSkills.map((name) => (
              <option key={name} value={name}>{t(name)}</option>
            ))}
          </select>
        </div>
        <DataTable
          headers={[
            t('Id'),
            t('Skills'),
            t('request point'),
            t('Requires'),
            t('Count'),
            t('experience'),
            t('coins'),
            t('mos'),
            t('Reward'),
            t('Points'),
          ]}
          rows={rows}
          renderRow={(quest, index) => [
            index + 1,
            t(String(quest.skill ?? '')),
            quest.min_qp,
            itemCell(data, t, quest.item_id),
            Math.round(Number(quest.amount) * itemMultiplier),
            // experience / coins / mos / Points 在新版資料需要另算，舊版同樣留白，維持空字串
            '',
            '',
            '',
            quest.reward_item ? itemCell(data, t, quest.reward_item) : t('none'),
            '',
          ]}
        />
      </div>
    </Page>
  );
}
