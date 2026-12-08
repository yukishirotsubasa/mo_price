import { useMemo } from 'react';
import { DataTable } from '../components/DataTable';
import { LevelCell } from '../components/LevelCell';
import { MaterialDetailCell } from '../components/MaterialDetailCell';
import { profitCell, profitPerXpCell } from '../components/ProfitCell';
import { SourceBadge } from '../components/SourceBadge';
import { useAppContext } from '../context/AppContext';
import { forgeCostRows } from '../lib/calculations';
import { formatNumber, percent } from '../lib/format';
import { profitFilters } from '../lib/profitFilters';
import { skillFilters } from '../lib/skillFilters';
import type { TableFilter } from '../lib/tableFilters';
import { Page, itemCell, materialList } from './common';

type AnvilRow = ReturnType<typeof forgeCostRows>[number];

// Id 欄（索引 0）預設隱藏，可從欄位選單打開
const DEFAULT_HIDDEN = [0];

const FILTERS: TableFilter<AnvilRow>[] = [...skillFilters, ...profitFilters];

export function AnvilPage() {
  const { data, priceRows, t } = useAppContext();
  const rows = useMemo(() => (data ? forgeCostRows(data, priceRows) : []), [data, priceRows]);
  if (!data) return null;
  return (
    <Page title={t('Anvil')}>
      <DataTable
        headers={[
          t('Id'),
          t('Image'),
          t('level'),
          t('pattern'),
          t('material price'),
          t('Chance'),
          t('cost'),
          t('sell price'),
          t('Profit'),
          t('Expected XP'),
          t('Cost per XP'),
        ]}
        rows={rows}
        filters={FILTERS}
        defaultHidden={DEFAULT_HIDDEN}
        renderRow={(row: AnvilRow) => [
          row.id,
          itemCell(data, t, row.itemId),
          row.levelSkill ? <LevelCell level={Number(row.level)} skill={row.levelSkill} /> : row.level,
          <MaterialDetailCell data={data} translate={t} materials={row.materialLines}>
            {materialList(data, t, row.materials)}
          </MaterialDetailCell>,
          formatNumber(row.materialPrice),
          percent(row.chance),
          formatNumber(row.cost, 2),
          <span data-sort={row.sellPrice}>
            {formatNumber(row.sellPrice)} <SourceBadge source={row.sellSource} translate={t} itemId={row.itemId} />
          </span>,
          profitCell(row.profit),
          formatNumber(row.expectedXp, 2),
          profitPerXpCell(row.profitPerXp),
        ]}
      />
    </Page>
  );
}
