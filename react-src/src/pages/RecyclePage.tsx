import { useMemo } from 'react';
import { DataTable } from '../components/DataTable';
import { useAppContext } from '../context/AppContext';
import { recycleRows } from '../lib/calculations';
import { formatNumber, percent } from '../lib/format';
import { Page, itemCell, materialList } from './common';

export function RecyclePage() {
  const { data, sharedLists, priceRows, t } = useAppContext();
  const rows = useMemo(
    () => (data && sharedLists ? recycleRows(data, sharedLists.recycle.exceptionFormulaIds, priceRows) : []),
    [data, sharedLists, priceRows],
  );
  if (!data || !sharedLists) return null;
  return (
    <Page title={t('Recycle')}>
      <DataTable
        headers={[t('Id'), t('Image'), t('level'), t('pattern'), t('Chance'), t('price'), t('worth')]}
        rows={rows}
        renderRow={(row) => [
          row.id,
          itemCell(data, t, row.itemId),
          row.level,
          materialList(data, t, row.materials),
          percent(row.chance),
          formatNumber(row.price),
          formatNumber(row.worth, 2),
        ]}
      />
    </Page>
  );
}
