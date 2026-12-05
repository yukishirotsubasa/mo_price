import { useState } from 'react';
import { DataTable } from '../components/DataTable';
import { useAppContext } from '../context/AppContext';
import { asArray, formatNumber } from '../lib/format';
import { questLevels, questPoints, questRewards, type Range } from '../lib/skillQuest';
import { Page, itemCell } from './common';

/**
 * 顯示 min，max 以 CSS 疊在後面（data-max）。
 * max 刻意不放進 DOM 文字：DataTable 的搜尋／排序是從 cell 文字取值，
 * 放進去會讓「1,234 ~1,850」變成非數字而無法數值排序。
 * 這是回傳 JSX 的一般函式而非元件：DataTable 只看 element 的 props.children 取文字，
 * 元件元素（`<RangeCell range=... />`）沒有 children，會被當成空白而排序／搜尋失效。
 */
function rangeCell(range: Range) {
  return (
    <span className="range-cell">
      {formatNumber(range.min)}
      {range.max !== range.min ? <span className="range-max" data-max={formatNumber(range.max)} /> : null}
    </span>
  );
}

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
            t('request level'),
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
          renderRow={(quest, index) => {
            // prepare() 失敗或欄位缺漏時 rewards 為 null，四欄留白（與舊版相同）
            const rewards = data.skillQuestReady ? questRewards(skillQuest, quest, difficulty) : null;
            const levels = data.skillQuestReady ? questLevels(skillQuest, quest) : null;
            // 需求點數不依賴 prepare()：沒有 eligible() 時 questPoints 只回傳 min，等同原本直接顯示 min_qp
            const points = questPoints(skillQuest, quest);
            return [
              index + 1,
              t(String(quest.skill ?? '')),
              levels ? rangeCell(levels) : '',
              points ? rangeCell(points) : quest.min_qp,
              itemCell(data, t, quest.item_id),
              Math.round(Number(quest.amount) * itemMultiplier),
              rewards ? rangeCell(rewards.exp) : '',
              rewards ? rangeCell(rewards.coins) : '',
              rewards ? rangeCell(rewards.mos) : '',
              quest.reward_item ? itemCell(data, t, quest.reward_item) : t('none'),
              rewards ? rangeCell(rewards.points) : '',
            ];
          }}
        />
      </div>
    </Page>
  );
}
