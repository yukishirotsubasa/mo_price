import { useMemo, useState } from 'react';
import { DataTable } from '../components/DataTable';
import { NpcImage, useNpcRenderEnv } from '../components/NpcImage';
import { SummaryBar } from '../components/SummaryBar';
import { TowerExpForm, emptyTowerExpFields } from '../components/TowerExpForm';
import { useAppContext } from '../context/AppContext';
import { formatNumber } from '../lib/format';
import { TOWER_KEYS, towerFloor, towerMonsters, towerTotals, type TowerKey } from '../lib/tower';
import { towerExp } from '../lib/towerExp';
import { Page } from './common';

export function TowerPage() {
  const { data, t } = useAppContext();
  const env = useNpcRenderEnv(data);
  const [selected, setSelected] = useState<TowerKey>(TOWER_KEYS[0]);
  // 「算到第幾層」的輸入框文字；null＝最後一層
  const [floorText, setFloorText] = useState<string | null>(null);
  const [fields, setFields] = useState(emptyTowerExpFields);
  const monsters = useMemo(() => (data ? towerMonsters(data, selected) : []), [data, selected]);
  if (!data) return null;
  const floor = towerFloor(floorText, monsters.length);
  const totals = towerTotals(monsters, floor);

  const spellIds = fields.spellIds.filter((id) => data.magic[id]);
  const result = towerExp(
    // 最後一隻是門，不打
    monsters.slice(0, Math.min(floor, monsters.length - 1)),
    {
      mode: fields.mode,
      accuracy: Number(fields.accuracy),
      strength: Number(fields.strength),
      magic: Number(fields.magic),
      cooldownReduction: Math.min(Math.max(Number(fields.cooldownReduction), 0), 100),
      spells: spellIds.map((id) => data.magic[id]),
    },
    totals.bonusExp,
  );
  // 經驗在只用近戰時與能力值無關；帶法術時近戰與魔法的占比要靠能力值
  const statsReady = fields.accuracy !== '' && fields.strength !== '' && fields.magic !== '';
  const expReady = spellIds.length === 0 || statsReady;
  const expText = (value: number) => (expReady ? formatNumber(value, 0) : '—');
  const expItem = (key: string, value: number) => ({ label: `${t(key)} ${t('experience')}`, value: expText(value) });
  // 模式至少有一個技能拿經驗，magic 排最後
  const [firstExp, ...restExp] = [...result.skillExp.map(({ skill, exp }) => expItem(skill, exp)), expItem('magic', result.magicExp)];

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
      <TowerExpForm
        data={data}
        t={t}
        fields={fields}
        onChange={setFields}
        casts={statsReady ? new Map(spellIds.map((id, i) => [id, result.casts[i]])) : null}
      />
      <div className="tower-table">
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
      </div>
      <SummaryBar
        lead={[
          { label: t('total health'), value: formatNumber(totals.health) },
          { label: t('total bonus exp'), value: formatNumber(totals.bonusExp) },
        ]}
        {...firstExp}
        extra={restExp}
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
