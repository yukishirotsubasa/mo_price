import { useMemo } from 'react';
import { DataTable } from '../components/DataTable';
import { LevelCell } from '../components/LevelCell';
import { profitCell, profitPerXpCell } from '../components/ProfitCell';
import { SourceBadge } from '../components/SourceBadge';
import { useAppContext } from '../context/AppContext';
import { recycleRows } from '../lib/calculations';
import { formatNumber, percent } from '../lib/format';
import { profitFilters } from '../lib/profitFilters';
import { skillFilters } from '../lib/skillFilters';
import type { TableFilter } from '../lib/tableFilters';
import { Page, itemCell, materialList } from './common';

// Id 欄（索引 0）預設隱藏，可從欄位選單打開
const DEFAULT_HIDDEN = [0];
const FILTERS: TableFilter<ReturnType<typeof recycleRows>[number]>[] = [...skillFilters, ...profitFilters];

export function RecyclePage() {
  const { data, priceRows, t } = useAppContext();
  const rows = useMemo(() => (data ? recycleRows(data, priceRows) : []), [data, priceRows]);
  if (!data) return null;
  return (
    <Page title={t('Recycle')}>
      <DataTable
        headers={[t('Id'), t('Image'), t('level'), t('pattern'), t('Chance'), t('price'), t('worth'), t('Difference'), t('Expected XP'), t('Cost per XP')]}
        rows={rows}
        filters={FILTERS}
        defaultHidden={DEFAULT_HIDDEN}
        renderRow={(row) => [
          row.id,
          itemCell(data, t, row.itemId),
          row.levelSkill ? <LevelCell level={Number(row.level)} skill={row.levelSkill} /> : row.level,
          materialList(data, t, row.materials),
          percent(row.chance),
          <span data-sort={row.price}>
            {formatNumber(row.price)} <SourceBadge source={row.priceSource} translate={t} itemId={row.itemId} />
          </span>,
          formatNumber(row.worth, 2),
          profitCell(row.profit),
          formatNumber(row.expectedXp, 2),
          profitPerXpCell(row.profitPerXp),
        ]}
      />
    </Page>
  );
}
