import { useState } from 'react';
import { useAppContext } from '../context/AppContext';
import { combatLevel, type CombatLevels, type CombatSkill } from '../lib/combatLevel';
import { levelValue, parseLevelInput } from '../lib/equipment';
import { formatNumber } from '../lib/format';
import { MANUAL_PLAYER } from '../lib/playerProfile';
import { Page } from './common';

// 表格列的顯示順序
const SKILLS: readonly CombatSkill[] = ['accuracy', 'strength', 'defense', 'health', 'magic', 'archery'];

const toLevels = (value: (skill: CombatSkill) => number) =>
  Object.fromEntries(SKILLS.map((skill) => [skill, value(skill)])) as CombatLevels;

const signed = (value: number) => `${value > 0 ? '+' : ''}${formatNumber(value, 2)}`;

export function CombatLevelPage() {
  const { activePlayer } = useAppContext();
  // 換玩家就丟掉手動調整
  return <CombatLevelSimulator key={activePlayer.name} />;
}

function CombatLevelSimulator() {
  const { t, activePlayer } = useAppContext();
  // 只存手動改過的欄位，其餘跟著玩家資料走（抓取完成後自動帶入）；不寫回玩家
  const [overrides, setOverrides] = useState<Partial<Record<CombatSkill, string>>>({});

  const text = (skill: CombatSkill) => overrides[skill] ?? String(activePlayer.skills[skill] ?? '');
  const current = combatLevel(toLevels((skill) => activePlayer.skills[skill] ?? 0));
  const adjusted = combatLevel(toLevels((skill) => levelValue(text(skill))));

  return (
    <Page
      title={t('Combat level')}
      tools={
        <button className="button" type="button" disabled={Object.keys(overrides).length === 0} onClick={() => setOverrides({})}>
          {t('Reset')}
        </button>
      }
    >
      <div className="panel panel-pad combat-level">
        <p className="muted">{activePlayer.name === MANUAL_PLAYER ? t('Manual') : activePlayer.name}</p>
        <table>
          <thead>
            <tr>
              <th />
              <th>{t('Current level')}</th>
              <th>{t('Adjusted level')}</th>
              <th>{t('Difference')}</th>
            </tr>
          </thead>
          <tbody>
            {SKILLS.map((skill) => (
              <tr key={skill}>
                <th scope="row">{t(skill)}</th>
                <td>{activePlayer.skills[skill] ?? '—'}</td>
                <td>
                  <input
                    className="input"
                    type="number"
                    min={0}
                    step={1}
                    aria-label={t(skill)}
                    value={text(skill)}
                    onChange={(event) => {
                      const value = event.target.value;
                      if (parseLevelInput(value).ok) setOverrides((prev) => ({ ...prev, [skill]: value }));
                    }}
                  />
                </td>
                <td>{signed(levelValue(text(skill)) - (activePlayer.skills[skill] ?? 0))}</td>
              </tr>
            ))}
          </tbody>
          <tfoot aria-live="polite">
            <tr>
              <th scope="row">{t('Combat level')}</th>
              <td>{formatNumber(current, 2)}</td>
              <td>{formatNumber(adjusted, 2)}</td>
              <td>{signed(adjusted - current)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </Page>
  );
}
