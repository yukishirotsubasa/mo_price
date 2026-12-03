import { DataTable } from '../components/DataTable';
import { useAppContext } from '../context/AppContext';
import { carpentryCostRows } from '../lib/calculations';
import { formatNumber } from '../lib/format';
import { Page, itemCell, materialList } from './common';

export function CarpentryCostPage() {
  const { data, t } = useAppContext();
  if (!data) return null;
  return (
    <Page title="Carpentry Cost">
      <DataTable
        headers={[t('Image'), t('level'), t('pattern'), t('cost'), t('sell price')]}
        rows={carpentryCostRows(data)}
        renderRow={(row) => [itemCell(data, t, row.itemId), row.level, materialList(data, t, row.materials), formatNumber(row.cost), formatNumber(row.sellPrice)]}
      />
    </Page>
  );
}
