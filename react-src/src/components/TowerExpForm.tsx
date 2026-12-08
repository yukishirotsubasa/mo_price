import { FIGHTING_MODES, MAX_SPELLS, type FightingMode } from '../lib/towerExp';
import { formatNumber } from '../lib/format';
import type { ReleaseData } from '../types';

/** 表單的原始文字；空字串代表沒填 */
export interface TowerExpFields {
  mode: FightingMode;
  accuracy: string;
  strength: string;
  magic: string;
  cooldownReduction: string;
  /** 固定 MAX_SPELLS 格的法術 id；'' 代表空格 */
  spellIds: string[];
}

export const emptyTowerExpFields = (): TowerExpFields => ({
  mode: 'controlled',
  accuracy: '',
  strength: '',
  magic: '',
  cooldownReduction: '',
  spellIds: Array<string>(MAX_SPELLS).fill(''),
});

/** 欄位、官方翻譯 key、單位後綴 */
const NUMBER_FIELDS = [
  ['accuracy', 'accuracy', ''],
  ['strength', 'strength', ''],
  ['magic', 'magic', ''],
  ['cooldownReduction', 'cooldown', ' (%)'],
] as const;

/** 可選法術，依需求魔法等級排序 */
function spellOptions(data: ReleaseData) {
  return Object.entries(data.magic)
    .filter(([, entry]) => entry.params?.basic_damage !== undefined)
    .map(([id, entry]) => {
      const item = data.itemBase[entry.params?.item_id ?? -1];
      return { id, name: entry.name ?? id, level: Number(item?.params?.min_magic) || 0 };
    })
    .sort((a, b) => a.level - b.level);
}

export function TowerExpForm({
  data,
  t,
  fields,
  onChange,
  casts,
}: {
  data: ReleaseData;
  t: (key: string) => string;
  fields: TowerExpFields;
  onChange: (fields: TowerExpFields) => void;
  /** 法術 id → 施放次數；能力值沒填齊時為 null */
  casts: Map<string, number> | null;
}) {
  const options = spellOptions(data);
  return (
    <div className="panel panel-pad tower-form">
      <div className="control-row">
        <div className="field">
          <label htmlFor="tower-mode">{t('Fighting mode')}</label>
          <select
            className="select"
            id="tower-mode"
            value={fields.mode}
            onChange={(event) => onChange({ ...fields, mode: event.target.value as FightingMode })}
          >
            {FIGHTING_MODES.map((mode) => (
              <option key={mode} value={mode}>
                {t(mode)}
              </option>
            ))}
          </select>
        </div>
        {NUMBER_FIELDS.map(([key, label, unit]) => (
          <div className="field" key={key}>
            <label htmlFor={`tower-${key}`}>
              {t(label)}
              {unit}
            </label>
            <input
              className="input"
              id={`tower-${key}`}
              type="number"
              min={0}
              value={fields[key]}
              onChange={(event) => onChange({ ...fields, [key]: event.target.value })}
            />
          </div>
        ))}
      </div>
      <div className="control-row">
        {fields.spellIds.map((selected, slot) => (
          <div className="field" key={slot}>
            <label htmlFor={`tower-spell-${slot}`}>
              {t('magic slots')} {slot + 1}
            </label>
            <select
              className="select"
              id={`tower-spell-${slot}`}
              value={selected}
              onChange={(event) => onChange({ ...fields, spellIds: fields.spellIds.map((id, i) => (i === slot ? event.target.value : id)) })}
            >
              <option value="">—</option>
              {options
                // 遊戲規定不可裝相同法術
                .filter((option) => option.id === selected || !fields.spellIds.includes(option.id))
                .map((option) => (
                  <option key={option.id} value={option.id}>
                    {t(option.name)} ({option.level})
                  </option>
                ))}
            </select>
            <span className="muted">
              {selected && casts ? `${t('casts')} ${formatNumber(casts.get(selected) ?? 0, 0)}` : ' '}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
