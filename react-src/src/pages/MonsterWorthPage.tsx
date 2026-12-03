import { useState } from 'react';
import { DataTable } from '../components/DataTable';
import { useAppContext } from '../context/AppContext';
import { monsterWorthRows } from '../lib/calculations';
import { formatNumber, percent } from '../lib/format';
import { Page, itemCell } from './common';

export function MonsterWorthPage() {
  const { data, sharedLists, t } = useAppContext();
  const [filters, setFilters] = useState({ boss: true, rare: true, elite: true });
  if (!data || !sharedLists) return null;
  const rows = monsterWorthRows(data, filters, sharedLists.monsterWorth.hideNameKeywords);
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
          row.monster.temp?.health ?? '',
          row.monster.temp?.total_accuracy ?? '',
          row.monster.temp?.total_strength ?? '',
          row.monster.temp?.total_defense ?? '',
          // magic 與三個 block 欄比照舊版 monsterWorth.js：falsy（含 0）一律留白
          row.monster.temp?.magic || '',
          row.monster.temp?.melee_block || '',
          row.monster.temp?.magic_block || '',
          row.monster.temp?.archery_block || '',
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
