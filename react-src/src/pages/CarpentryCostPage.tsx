import { useMemo } from 'react';
import { DataTable } from '../components/DataTable';
import { LevelCell } from '../components/LevelCell';
import { MaterialDetailCell } from '../components/MaterialDetailCell';
import { profitCell, profitPerXpCell } from '../components/ProfitCell';
import { SourceBadge } from '../components/SourceBadge';
import { useAppContext } from '../context/AppContext';
import { carpentryCostRows } from '../lib/calculations';
import { formatNumber } from '../lib/format';
import { profitFilters } from '../lib/profitFilters';
import { Page, itemCell, materialList } from './common';

export function CarpentryCostPage() {
  const { data, priceRows, t } = useAppContext();
  const rows = useMemo(() => (data ? carpentryCostRows(data, priceRows) : []), [data, priceRows]);
  if (!data) return null;
  return (
    <Page title="Carpentry Cost">
      <DataTable
        headers={[t('Image'), t('level'), t('pattern'), t('cost'), t('sell price'), t('Profit'), t('Expected XP'), t('Cost per XP')]}
        rows={rows}
        filters={profitFilters}
        renderRow={(row) => [
          itemCell(data, t, row.itemId),
          row.level === '' ? '' : <LevelCell level={Number(row.level)} skill="carpentry" />,
          <MaterialDetailCell data={data} translate={t} materials={row.materialLines}>
            {materialList(data, t, row.materials)}
          </MaterialDetailCell>,
          formatNumber(row.cost),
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
