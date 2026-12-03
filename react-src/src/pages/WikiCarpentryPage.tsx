import { DataTable } from '../components/DataTable';
import { useAppContext } from '../context/AppContext';
import { carpentryAll } from '../lib/calculations';
import { Page, itemCell, materialList } from './common';

export function WikiCarpentryPage() {
  const { data, t } = useAppContext();
  if (!data) return null;
  const rows = carpentryAll(data.carpentryFormulas);
  return (
    <Page title={t('carpentry')}>
      <DataTable
        headers={[t('Item'), t('pattern'), t('craftable'), t('level')]}
        rows={rows}
        renderRow={(row) => [
          itemCell(data, t, row.item_id),
          materialList(data, t, (row.consumes ?? []).map((m) => [m.id, m.count])),
          row.craftable ? 'yes' : 'no',
          row.level ?? '',
        ]}
      />
    </Page>
  );
}
