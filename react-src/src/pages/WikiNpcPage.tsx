import { DataTable } from '../components/DataTable';
import { NpcImage, useNpcRenderEnv } from '../components/NpcImage';
import { useAppContext } from '../context/AppContext';
import { percent } from '../lib/format';
import { type DropEntry } from '../types';
import { Page, itemCell } from './common';

export function WikiNpcPage() {
  const { data, t } = useAppContext();
  const env = useNpcRenderEnv(data);
  if (!data) return null;
  return (
    <Page title={t('npc')}>
      <DataTable
        headers={[
          t('Id'),
          t('Name'),
          t('Image'),
          t('health'),
          t('accuracy'),
          t('strength'),
          t('defense'),
          t('magic'),
          t('Melee Block'),
          t('Magic Block'),
          t('Archery Block'),
          t('drops'),
        ]}
        rows={data.npcBase}
        renderRow={(npc) => [
          npc.b_i,
          t(npc.name),
          <NpcImage npc={npc} data={data} env={env} />,
          npc.temp?.health ?? '',
          npc.temp?.total_accuracy ?? '',
          npc.temp?.total_strength ?? '',
          npc.temp?.total_defense ?? '',
          npc.temp?.magic ?? '',
          // 三個 block 欄比照舊版 npcTable.js：falsy（含 0）一律留白
          npc.temp?.melee_block || '',
          npc.temp?.magic_block || '',
          npc.temp?.archery_block || '',
          <div className="drops-cell wide">
            {(npc.params?.drops ?? []).map((drop: DropEntry, dropIndex) => (
              // 同一 npc 可能對同一物品有多筆掉落（例如 842 的 5281 有 10% 與 100% 兩筆），key 需帶索引
              <span key={`${npc.b_i}-${drop.id}-${dropIndex}`}>
                {itemCell(data, t, drop.id)} ({percent(drop.chance, 6)})
              </span>
            ))}
          </div>,
        ]}
      />
    </Page>
  );
}
