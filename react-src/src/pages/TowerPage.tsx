import { useMemo, useState } from 'react';
import { DataTable } from '../components/DataTable';
import { NpcImage, useNpcRenderEnv } from '../components/NpcImage';
import { SummaryBar } from '../components/SummaryBar';
import { useAppContext } from '../context/AppContext';
import { formatNumber } from '../lib/format';
import { TOWER_KEYS, towerFloor, towerMonsters, towerTotals, type TowerKey } from '../lib/tower';
import { Page } from './common';

export function TowerPage() {
  const { data, t } = useAppContext();
  const env = useNpcRenderEnv(data);
  const [selected, setSelected] = useState<TowerKey>(TOWER_KEYS[0]);
  // 「算到第幾層」的輸入框文字；null＝最後一層
  const [floorText, setFloorText] = useState<string | null>(null);
  const monsters = useMemo(() => (data ? towerMonsters(data, selected) : []), [data, selected]);
  if (!data) return null;
  const floor = towerFloor(floorText, monsters.length);
  const totals = towerTotals(monsters, floor);
  return (
    <Page title={t('Tower')}>
      <div className="button-list">
        {TOWER_KEYS.map((key) => (
          <button
            className={`button ${key === selected ? 'selected' : ''}`}
            type="button"
            key={key}
            aria-pressed={key === selected}
            onClick={() => {
              setSelected(key);
              setFloorText(null);
            }}
          >
            {t(data.tower.obj_names?.[key] ?? key)}
          </button>
        ))}
      </div>
      <DataTable
        // 換塔時排序回到預設
        key={selected}
        sortOnly
        defaultSort={{ col: 0, dir: 'asc' }}
        headers={[t('Id'), t('Image'), t('health'), t('accuracy'), t('strength'), t('defense'), t('Bonus Exp')]}
        rows={monsters}
        rowKey={(npc) => npc.b_i}
        onRowClick={(_, index) => setFloorText(String(index + 1))}
        // 預設算到最後一層時不上底色，否則整張表都是色塊
        rowClassName={(_, index) => (floor < monsters.length && index < floor ? 'row-in-range' : undefined)}
        // index 是樓層順序（rows 的原始索引），排序、搜尋後不變
        renderRow={(npc, index) => [
          index + 1,
          <span title={t(npc.name)}>
            <NpcImage npc={npc} data={data} env={env} />
          </span>,
          npc.temp?.health ?? '',
          npc.temp?.total_accuracy ?? '',
          npc.temp?.total_strength ?? '',
          npc.temp?.total_defense ?? '',
          npc.params?.additional_xp ?? '',
        ]}
      />
      <SummaryBar
        label={t('total health')}
        value={formatNumber(totals.health)}
        extra={[{ label: t('total bonus exp'), value: formatNumber(totals.bonusExp) }]}
      >
        <label className="summary-floor">
          {t('Up to floor')}
          <input
            className="input"
            type="number"
            min={1}
            max={monsters.length}
            value={floorText ?? String(monsters.length)}
            onChange={(event) => setFloorText(event.target.value)}
            // 離開時把超出範圍或空白的輸入改回實際採用的層數
            onBlur={() => setFloorText(floor < monsters.length ? String(floor) : null)}
          />
        </label>
      </SummaryBar>
    </Page>
  );
}
