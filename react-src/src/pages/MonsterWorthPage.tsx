import { useMemo, useState } from 'react';
import { DataTable } from '../components/DataTable';
import { NpcImage, useNpcRenderEnv } from '../components/NpcImage';
import { useAppContext } from '../context/AppContext';
import { monsterWorthRows } from '../lib/calculations';
import { formatNumber, percent } from '../lib/format';
import { Page, itemCell } from './common';

/**
 * 100% 數值用大字，70%（無條件進位）以 CSS 疊在後面（data-alt），比照 skill-quest 的 rangeCell。
 * 70% 不放進 DOM 文字，避免 DataTable 排序／搜尋把「100 ~70」當成非數字。
 * 刻意是回傳 JSX 的一般函式而非元件，理由同 SkillQuestPage.rangeCell。
 * falsy（含 0）一律留白，比照舊版。
 */
function statCell(value: unknown) {
  const base = Number(value);
  if (!value || !Number.isFinite(base)) return '';
  // toFixed 先消除浮點誤差（如 10 * 0.7 = 7.000000000000001 會被 ceil 成 8）
  const seventy = Math.ceil(Number((base * 0.7).toFixed(6)));
  return (
    <span className="stat-cell">
      <span className="stat-main">{formatNumber(base)}</span>
      <span className="stat-alt" data-alt={formatNumber(seventy)} />
    </span>
  );
}

export function MonsterWorthPage() {
  const { data, sharedLists, priceRows, t } = useAppContext();
  const [filters, setFilters] = useState({ boss: true, rare: true, elite: true });
  const env = useNpcRenderEnv(data);
  const rows = useMemo(
    () => (data && sharedLists ? monsterWorthRows(data, filters, sharedLists.monsterWorth.hideNameKeywords, priceRows) : []),
    [data, sharedLists, filters, priceRows],
  );
  if (!data || !sharedLists) return null;
  return (
    <Page
      title={t('monster worth')}
      tools={
        <>
          {(['boss', 'rare', 'elite'] as const).map((key) => (
            <label key={key}>
              <input
                type="checkbox"
                checked={filters[key]}
                onChange={(event) => setFilters((current) => ({ ...current, [key]: event.target.checked }))}
              />{' '}
              {t('hide')} {key.charAt(0).toUpperCase() + key.slice(1)}
            </label>
          ))}
        </>
      }
    >
      <DataTable
        headers={[
          t('Name'),
          t('Image'),
          t('health'),
          t('accuracy'),
          t('strength'),
          t('defense'),
          t('magic'),
          t('Melee Block'),
          t('Magic Block'),
          t('Archery Block'),
          t('drops'),
          t('worth'),
        ]}
        rows={rows}
        renderRow={(row) => [
          <span className="nowrap">{t(row.monster.name)}</span>,
          <NpcImage npc={row.monster} data={data} env={env} />,
          row.monster.temp?.health ?? '',
          statCell(row.monster.temp?.total_accuracy),
          statCell(row.monster.temp?.total_strength),
          statCell(row.monster.temp?.total_defense),
          // magic 與三個 block 欄比照舊版 monsterWorth.js：falsy（含 0）一律留白
          statCell(row.monster.temp?.magic),
          statCell(row.monster.temp?.melee_block),
          statCell(row.monster.temp?.magic_block),
          statCell(row.monster.temp?.archery_block),
          <div className="drops-cell">
            {row.drops.map((drop, dropIndex) => (
              <span key={`${drop.itemId}-${dropIndex}`} className={drop.worth > row.worth * 0.1 ? 'significant' : ''}>
                {itemCell(data, t, drop.itemId)} ({percent(drop.actualChance, 3)})
              </span>
            ))}
          </div>,
          formatNumber(row.worth, 2),
        ]}
      />
    </Page>
  );
}
