import { useCallback, useEffect, useMemo, useState } from 'react';
import { DataTable } from '../components/DataTable';
import { ItemDisplay } from '../components/ItemDisplay';
import { useAppContext } from '../context/AppContext';
import {
  EQUIP_SLOTS,
  RAW_KEYS,
  REQUIREMENT_KEYS,
  RIGHT_HAND_SLOT,
  STAT_KEYS,
  STAT_SOURCE,
  buildSets,
  convertStats,
  decodeLoadout,
  defaultChecks,
  levelsFromSkills,
  parseLevelInput,
  encodeLoadout,
  equipItem,
  equipSet,
  hasTwoHandedDisable,
  isEquippable,
  isSetEquipped,
  levelValue,
  passesFilter,
  passesSetFilter,
  requirementOf,
  sanitizeLoadout,
  setRequirement,
  sumRaw,
  unenchantedIds,
  unequipSet,
  unequipSlot,
  type EquipSet,
  type EquipSlot,
  type Loadout,
  type RequirementChecks,
  type RequirementKey,
  type StatKey,
} from '../lib/equipment';
import { formatNumber } from '../lib/format';
import { readStorage, writeStorage } from '../lib/storage';
import type { ItemBaseItem, ReleaseData } from '../types';
import { Page } from './common';

const CURRENT_KEY = 'equipment.current';
const SAVED_KEY = 'equipment.saved';

interface SavedLoadout {
  name: string;
  items: Loadout;
}

function readJson(key: string): unknown {
  const raw = readStorage(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function copyText(text: string): Promise<boolean> {
  if (!navigator.clipboard) return Promise.resolve(false);
  return navigator.clipboard.writeText(text).then(
    () => true,
    () => false,
  );
}

/** 部位下拉中代表「整箱套裝」的值 */
const SET_FILTER = 'set';

/** 需求欄：顯示全部需求；排序只看其中最高的數值（data-sort），沒有需求的留空排在最後 */
function requiresCell(required: (key: RequirementKey) => number | null, t: (key: string) => string) {
  const entries = REQUIREMENT_KEYS.flatMap((key) => {
    const value = required(key);
    return value === null ? [] : [{ key, value }];
  });
  return (
    <span className="nowrap" data-sort={entries.length > 0 ? Math.max(...entries.map((entry) => entry.value)) : ''}>
      {entries.map((entry) => `${t(entry.key)} ${entry.value}`).join(', ')}
    </span>
  );
}

/** 總和大字；小字為 `= 玩家數值 + 裝備加成（換算前原值）` */
function statValue(total: number, yours: number, bonus: number, raw: number, rawTitle: string) {
  return (
    <span className="stat-value">
      <span className="stat-big">{formatNumber(total, 2)}</span>
      <span className="stat-raw" title={rawTitle}>
        {` = ${formatNumber(yours, 2)} + ${formatNumber(bonus, 2)} (${formatNumber(raw, 2)})`}
      </span>
    </span>
  );
}

export function EquipmentPage() {
  const { data, t } = useAppContext();
  if (!data) return null;
  return <Equipment data={data} t={t} />;
}

function Equipment({ data, t }: { data: ReleaseData; t: (key: string) => string }) {
  const itemById = useMemo(() => {
    const index = new Map<number, ItemBaseItem>();
    for (const item of data.itemBase) if (item && !index.has(item.b_i)) index.set(item.b_i, item);
    return (id: number) => index.get(id);
  }, [data.itemBase]);

  // 我的數值由目前玩家供應，輸入寫回該玩家；需求勾選與部位篩選仍是頁面內 state
  const { activePlayer, setSkillLevel } = useAppContext();
  const levels = useMemo(() => levelsFromSkills(activePlayer.skills), [activePlayer.skills]);
  const [checks, setChecks] = useState<RequirementChecks>(defaultChecks);
  const [slot, setSlot] = useState<number | typeof SET_FILTER | null>(null);
  const [hidePriceOne, setHidePriceOne] = useState(true);
  const [showUnenchanted, setShowUnenchanted] = useState(false);
  const [loadout, setLoadout] = useState<Loadout>(() => {
    // 網址的 ?eq= 優先於上次的配裝
    const fromUrl = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('eq');
    const decoded = fromUrl ? decodeLoadout(fromUrl, itemById) : null;
    return decoded ?? sanitizeLoadout(readJson(CURRENT_KEY), itemById);
  });
  const [saveName, setSaveName] = useState('');
  const [importText, setImportText] = useState('');
  const [status, setStatus] = useState('');
  const [saved, setSaved] = useState<SavedLoadout[]>(() => {
    const raw = readJson(SAVED_KEY);
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((entry): entry is { name: string; items: unknown } => !!entry && typeof entry.name === 'string')
      .map((entry) => ({ name: entry.name, items: sanitizeLoadout(entry.items, itemById) }));
  });

  useEffect(() => {
    writeStorage(CURRENT_KEY, JSON.stringify(loadout));
  }, [loadout]);

  const allItems = useMemo(
    () => data.itemBase.filter(isEquippable).sort((a, b) => a.b_i - b.b_i),
    [data.itemBase],
  );
  const allSets = useMemo(() => buildSets(data.itemBase, itemById), [data.itemBase, itemById]);
  const showSets = slot === SET_FILTER;
  const unenchanted = useMemo(() => unenchantedIds(data.itemBase), [data.itemBase]);
  const filter = useMemo(
    () => ({
      levels,
      checks,
      slot: typeof slot === 'number' ? slot : null,
      hidePriceOne,
      hiddenUnenchanted: showUnenchanted ? null : unenchanted,
    }),
    [levels, checks, slot, hidePriceOne, showUnenchanted, unenchanted],
  );
  const rows = useMemo(() => allItems.filter((item) => passesFilter(item, filter)), [allItems, filter]);
  const setRows = useMemo(() => allSets.filter((entry) => passesSetFilter(entry, filter)), [allSets, filter]);

  const equippedItems = useMemo(
    () => EQUIP_SLOTS.flatMap((def) => (loadout[def.slot] === undefined ? [] : [itemById(loadout[def.slot])])).filter((item): item is ItemBaseItem => !!item),
    [loadout, itemById],
  );
  const raw = useMemo(() => sumRaw(equippedItems), [equippedItems]);
  const bonus = useMemo(() => convertStats(raw, equippedItems.length > 0), [raw, equippedItems.length]);
  const twoHanded = equippedItems.some(hasTwoHandedDisable);
  // 玩家數值只有 Health 以外的五項會進總和；Speed 沒有對應輸入，當 0
  const yours = (key: StatKey) => (key === 'speed' ? 0 : levelValue(levels[key]));

  // 不同部位的翻譯可能相同（zh-tw 的 pants 與 legs 都是「褲子」），重複時補上英文部位名
  const slotLabel = (def: EquipSlot) => {
    const text = t(def.label);
    return EQUIP_SLOTS.filter((other) => t(other.label) === text).length > 1 ? `${text} (${def.label})` : text;
  };
  const slotName = (slotId: unknown) => {
    const def = EQUIP_SLOTS.find((entry) => entry.slot === slotId);
    return def ? slotLabel(def) : '';
  };

  const setLevel = (key: RequirementKey, text: string) => {
    const parsed = parseLevelInput(text);
    if (parsed.ok) setSkillLevel(key, parsed.level);
  };
  const setCheck = (key: RequirementKey, value: boolean) => setChecks((prev) => ({ ...prev, [key]: value }));

  const toggleItem = useCallback(
    (item: ItemBaseItem) =>
      setLoadout((prev) =>
        prev[item.params?.slot as number] === item.b_i ? unequipSlot(prev, item.params?.slot as number) : equipItem(prev, item, itemById),
      ),
    [itemById],
  );

  const toggleSet = useCallback(
    (entry: EquipSet) =>
      setLoadout((prev) => (isSetEquipped(prev, entry) ? unequipSet(prev, entry) : equipSet(prev, entry, itemById))),
    [itemById],
  );

  const code = useMemo(() => encodeLoadout(loadout), [loadout]);
  const shareLink = `${window.location.origin}${window.location.pathname}#/equipment?eq=${encodeURIComponent(code)}`;
  const copy = async (text: string) => setStatus((await copyText(text)) ? t('Copied') : t('Copy failed'));
  const applyCode = (text: string) => {
    const decoded = decodeLoadout(text, itemById);
    if (!decoded) {
      setStatus(t('Invalid code!'));
      return false;
    }
    setLoadout(decoded);
    setStatus('');
    return true;
  };

  const saveCurrent = () => {
    const name = saveName.trim();
    if (!name) return;
    const next = [...saved.filter((entry) => entry.name !== name), { name, items: loadout }];
    setSaved(next);
    writeStorage(SAVED_KEY, JSON.stringify(next));
    setSaveName('');
  };
  const removeSaved = (name: string) => {
    const next = saved.filter((entry) => entry.name !== name);
    setSaved(next);
    writeStorage(SAVED_KEY, JSON.stringify(next));
  };

  const statHeaders = RAW_KEYS.map((key) => t(key.charAt(0).toUpperCase() + key.slice(1)));
  const headers = [t('Item'), t('Name'), t('Slot'), t('Requires'), ...statHeaders, ''];
  // 套裝清單：第三欄改列箱內裝備，數值為整套合計
  const setHeaders = [t('Item'), t('Name'), t('Equipment'), t('Requires'), ...statHeaders, ''];

  const renderRow = useCallback(
    (item: ItemBaseItem) => {
      const slotId = item.params?.slot as number;
      const equipped = loadout[slotId] === item.b_i;
      const disabled = slotId === RIGHT_HAND_SLOT && twoHanded && !equipped;
      return [
        <ItemDisplay itemId={item.b_i} data={data} translate={t} />,
        <span className="nowrap">{t(item.name)}</span>,
        slotName(slotId),
        requiresCell((key) => requirementOf(item, key), t),
        ...RAW_KEYS.map((key) => item.params?.[key] ?? ''),
        <button
          className={`button nowrap ${equipped ? 'primary' : ''}`}
          type="button"
          disabled={disabled}
          title={disabled ? t('Disabled by the equipped two-handed weapon') : undefined}
          onClick={() => toggleItem(item)}
        >
          {equipped ? t('Unequip') : t('Equip')}
        </button>,
      ];
    },
    // slotName 只依賴 t；loadout／twoHanded 變動時整列重算
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, t, loadout, twoHanded, toggleItem],
  );

  const renderSetRow = useCallback(
    (entry: EquipSet) => {
      const equipped = isSetEquipped(loadout, entry);
      const totals = sumRaw(entry.items);
      return [
        <ItemDisplay itemId={entry.box.b_i} data={data} translate={t} />,
        <span className="nowrap">{t(entry.box.name)}</span>,
        <span className="nowrap">
          {entry.items.map((item) => (
            <ItemDisplay key={item.b_i} itemId={item.b_i} data={data} translate={t} />
          ))}
        </span>,
        requiresCell((key) => setRequirement(entry, key), t),
        ...RAW_KEYS.map((key) => totals[key] || ''),
        <button className={`button nowrap ${equipped ? 'primary' : ''}`} type="button" onClick={() => toggleSet(entry)}>
          {equipped ? t('Unequip') : t('Equip')}
        </button>,
      ];
    },
    [data, t, loadout, toggleSet],
  );

  return (
    <Page title={t('Equipment')}>
      <div className="stack eq-page">
        <section className="panel panel-pad stack">
          <h2 className="pv-heading">{t('Saved loadouts')}</h2>
          <div className="control-row">
            <input
              className="input pv-grow"
              placeholder={t('Name')}
              aria-label={t('Name')}
              value={saveName}
              onChange={(event) => setSaveName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') saveCurrent();
              }}
            />
            <button className="button" type="button" disabled={!saveName.trim()} onClick={saveCurrent}>
              {t('Save')}
            </button>
          </div>
          {saved.length === 0 ? <div className="muted">{t('No saved loadouts')}</div> : null}
          {saved.map((entry) => (
            <div className="control-row" key={entry.name}>
              <span className="pv-grow">{entry.name}</span>
              <button className="button" type="button" onClick={() => setLoadout(entry.items)}>
                {t('Load')}
              </button>
              <button className="button danger" type="button" onClick={() => removeSaved(entry.name)}>
                {t('Delete')}
              </button>
            </div>
          ))}
          <div className="field">
            <label htmlFor="eq-code">{t('Share code')}</label>
            <input id="eq-code" className="input" readOnly value={code} onFocus={(event) => event.target.select()} />
          </div>
          <div className="button-list">
            <button className="button" type="button" onClick={() => copy(code)}>
              {t('Copy code')}
            </button>
            <button className="button" type="button" onClick={() => copy(shareLink)}>
              {t('Copy link')}
            </button>
          </div>
          <div className="control-row">
            <input
              className="input pv-grow"
              placeholder={t('Paste code')}
              aria-label={t('Paste code')}
              value={importText}
              onChange={(event) => setImportText(event.target.value)}
            />
            <button
              className="button"
              type="button"
              disabled={!importText.trim()}
              onClick={() => {
                if (applyCode(importText)) setImportText('');
              }}
            >
              {t('Apply')}
            </button>
          </div>
          {status ? <div className="muted" role="status">{status}</div> : null}
        </section>

        <section className="panel panel-pad stack">
          <div className="eq-stats">
            {STAT_KEYS.map((key) => (
              <div className="eq-stat" key={key}>
                <span className="muted">{t(key)}</span>
                {statValue(yours(key) + bonus[key], yours(key), bonus[key], raw[STAT_SOURCE[key]], t('Before conversion'))}
              </div>
            ))}
          </div>
        </section>

        <section className="panel panel-pad stack">
          <div className="control-row eq-actions">
            <button className="button" type="button" disabled={equippedItems.length === 0} onClick={() => setLoadout({})}>
              {t('Unequip all')}
            </button>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t('Slot')}</th>
                  <th>{t('Item')}</th>
                  <th>{t('Name')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {EQUIP_SLOTS.map((def) => {
                  const id = loadout[def.slot];
                  const item = id === undefined ? undefined : itemById(id);
                  const disabledByTwoHanded = def.slot === RIGHT_HAND_SLOT && twoHanded;
                  return (
                    <tr key={def.slot}>
                      <td className="nowrap">{slotLabel(def)}</td>
                      <td>{item ? <ItemDisplay itemId={item.b_i} data={data} translate={t} /> : '-'}</td>
                      <td>{item ? t(item.name) : disabledByTwoHanded ? <span className="muted">{t('Disabled by the equipped two-handed weapon')}</span> : '-'}</td>
                      <td>
                        {item ? (
                          <button className="button" type="button" onClick={() => setLoadout((prev) => unequipSlot(prev, def.slot))}>
                            {t('Unequip')}
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel panel-pad">
          <div className="eq-levels">
            {REQUIREMENT_KEYS.map((key) => (
              <div className="eq-level" key={key}>
                <div className="eq-level-head">
                  <label htmlFor={`eq-level-${key}`}>{t(key)}</label>
                  <input
                    type="checkbox"
                    checked={checks[key]}
                    title={t('Only items with this requirement')}
                    aria-label={`${t(key)}: ${t('Only items with this requirement')}`}
                    onChange={(event) => setCheck(key, event.target.checked)}
                  />
                </div>
                <input
                  id={`eq-level-${key}`}
                  className="input eq-level-input"
                  type="number"
                  min={0}
                  inputMode="numeric"
                  placeholder="-"
                  value={levels[key]}
                  onChange={(event) => setLevel(key, event.target.value)}
                />
              </div>
            ))}
          </div>
        </section>

        <div className="stack">
          <div className="control-row">
            <label htmlFor="eq-slot">{t('Slot')}:</label>
            <select
              id="eq-slot"
              className="select"
              value={slot === null ? '' : String(slot)}
              onChange={(event) => {
                const { value } = event.target;
                setSlot(value === '' ? null : value === SET_FILTER ? SET_FILTER : Number(value));
              }}
            >
              <option value="">{t('All')}</option>
              {/* 整箱套裝；固定顯示 box，不翻譯 */}
              <option value={SET_FILTER}>box</option>
              {EQUIP_SLOTS.map((def) => (
                <option key={def.slot} value={def.slot}>
                  {slotLabel(def)}
                </option>
              ))}
            </select>
            <label className="eq-check">
              <input type="checkbox" checked={hidePriceOne} onChange={(event) => setHidePriceOne(event.target.checked)} />
              {t('Hide wiki price 1')}
            </label>
            <label className="eq-check">
              <input type="checkbox" checked={showUnenchanted} onChange={(event) => setShowUnenchanted(event.target.checked)} />
              {t('Show unenchanted')}
            </label>
          </div>
          {showSets ? (
            <DataTable
              key="sets"
              storageKey="tableHiddenColumns:equipment:sets"
              headers={setHeaders}
              rows={setRows}
              renderRow={renderSetRow}
              rowKey={(entry) => entry.box.b_i}
              virtual
              toolbar
            />
          ) : (
            <DataTable key="items" headers={headers} rows={rows} renderRow={renderRow} rowKey={(item) => item.b_i} virtual toolbar />
          )}
        </div>
      </div>
    </Page>
  );
}
