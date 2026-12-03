import { DataTable } from '../components/DataTable';
import { useAppContext } from '../context/AppContext';
import { Page, itemCell } from './common';

export function MonsterBookPage() {
  const { data, t } = useAppContext();
  if (!data) return null;
  const rows = Object.entries(data.monsterBook?.sacrifices ?? {}).map(([npcId, sacrifice]: [string, any]) => ({
    npcId,
    ...sacrifice,
  }));
  return (
    <Page title="MonsterBook">
      <DataTable
        headers={[t('Name'), t('Kill counts'), t('Item'), t('Count'), t('drops')]}
        rows={rows}
        renderRow={(row) => {
          const npc = data.npcBase.find((entry) => String(entry.b_i) === row.npcId);
          return [
            npc ? t(npc.name) : row.npcId,
            row.kills,
            itemCell(data, t, row.item_id),
            row.sacrifices,
            <div className="cell-list">
              {(npc?.params?.drops ?? [])
                .filter((drop) => drop.mon_book_only === true)
                .map((drop) => (
                  <span key={drop.id}>{itemCell(data, t, drop.id)}</span>
                ))}
            </div>,
          ];
        }}
      />
    </Page>
  );
}
