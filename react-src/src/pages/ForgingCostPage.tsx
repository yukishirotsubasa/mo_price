import { useMemo } from 'react';
import { DataTable } from '../components/DataTable';
import { useAppContext } from '../context/AppContext';
import { forgeCostRows } from '../lib/calculations';
import { formatNumber, percent } from '../lib/format';
import { Page, itemCell, materialList } from './common';

export function ForgingCostPage() {
  const { data, priceRows, t } = useAppContext();
  const rows = useMemo(() => (data ? forgeCostRows(data, priceRows) : []), [data, priceRows]);
  if (!data) return null;
  return (
    <Page title="Forging Cost">
      <DataTable
        headers={[t('Id'), t('Image'), t('level'), t('pattern'), t('material price'), t('Chance'), t('cost'), t('sell price')]}
        rows={rows}
        renderRow={(row) => [
          row.id,
          itemCell(data, t, row.itemId),
          row.level,
          materialList(data, t, row.materials),
          formatNumber(row.materialPrice),
          percent(row.chance),
          formatNumber(row.cost, 2),
          formatNumber(row.sellPrice),
        ]}
      />
    </Page>
  );
}
