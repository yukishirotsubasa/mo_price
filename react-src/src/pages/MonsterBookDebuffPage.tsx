import { DataTable } from '../components/DataTable';
import { Accordion } from '../components/Accordion';
import { useAppContext } from '../context/AppContext';
import { Page, itemCell } from './common';

export function MonsterBookDebuffPage() {
  const { data, t } = useAppContext();
  if (!data) return null;
  const scrolls = data.monsterBook?.scrolls ?? {};
  return (
    <Page title="Monster Book Debuff">
      <div className="stack">
        {Object.entries(scrolls)
          .filter(([key, value]: [string, any]) => key !== 'item_ids' && Array.isArray(value?.item_ids))
          .map(([debuffType, value]: [string, any]) => {
            const rows: Array<{ itemId: number; min?: unknown; max?: unknown }> = value.item_ids
              .map((itemId: number) => ({ itemId, ...(value[String(itemId)] ?? {}) }))
              .filter((row: any) => row.min !== undefined || row.max !== undefined);
            return (
              <Accordion key={debuffType} title={t(debuffType)}>
                <DataTable
                  headers={[t('Item'), t('Min Value'), t('Max Value')]}
                  rows={rows}
                  renderRow={(row) => [itemCell(data, t, row.itemId), String(row.min ?? ''), String(row.max ?? '')]}
                />
              </Accordion>
            );
          })}
      </div>
    </Page>
  );
}
