import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { itemDisplayText, itemName } from '../components/ItemDisplay';
import { LookCanvas } from '../components/LookCanvas';
import { MimicryPanel } from '../components/MimicryPanel';
import { useAppContext } from '../context/AppContext';
import {
  SLOT_DEFS,
  baseChoices,
  buildCatalog,
  composeLook,
  decodeState,
  defaultBase,
  findBlankOptions,
  optionId,
  emptyEquipment,
  emptyTints,
  encodeState,
  facialHairChoices,
  genderOfHead,
  isTwoHanded,
  loadSheetStore,
  lookToHash,
  normalizeEquipment,
  randomEquipment,
  randomTints,
  sanitizeState,
  unselectableChoices,
  visibleKey,
  type BaseLook,
  type PlayerVisionState,
  type RenderEnv,
  type SheetStore,
  type SlotDef,
  type SlotId,
  type Tint,
  type Visible,
  type VisualOption,
} from '../lib/playerLook';
import type { ReleaseData } from '../types';
import { Page } from './common';

const CURRENT_KEY = 'playerVision.current';
const SAVED_KEY = 'playerVision.saved';
const PAGE_SIZE = 120;
// 預覽 2 倍（原 5 倍的 40%）；縮圖 1.6 倍（先縮到 0.8 倍，再放大 2 倍）
const PREVIEW_SCALE = 2;
const THUMB_SCALE = 1.6;

interface SavedLook {
  name: string;
  code: string;
}

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // 無痕模式或容量已滿時不影響操作，只是不會被記住
  }
}

function readSaved(): SavedLook[] {
  const raw = readStorage(SAVED_KEY);
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is SavedLook =>
        !!entry && typeof entry.name === 'string' && typeof entry.code === 'string' && decodeState(entry.code) !== null,
    );
  } catch {
    return [];
  }
}

function initialState(data: ReleaseData): PlayerVisionState {
  const fromUrl = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('look');
  for (const code of [fromUrl, readStorage(CURRENT_KEY)]) {
    const decoded = code ? decodeState(code) : null;
    if (decoded) return sanitizeState(decoded, data);
  }
  return { base: defaultBase(data, 0), equipment: emptyEquipment(), tints: emptyTints(), hidden: {} };
}

interface OptionThumbProps {
  base: BaseLook;
  slotId: SlotId;
  option: VisualOption;
  env: RenderEnv;
  selected: boolean;
  disabled: boolean;
  blank: boolean;
  tint: Tint | undefined;
  title: string;
  onPick: (slotId: SlotId, visible: Visible) => void;
}

/** 單一視覺選項：用目前的基礎外觀與該部位的染色只穿這一件，畫出縮圖 */
const OptionThumb = memo(function OptionThumb({
  base,
  slotId,
  option,
  env,
  selected,
  disabled,
  blank,
  tint,
  title,
  onPick,
}: OptionThumbProps) {
  const look = useMemo(
    () =>
      composeLook(
        { base, equipment: { ...emptyEquipment(), [slotId]: option.visible }, tints: tint ? { [slotId]: tint } : emptyTints() },
        env.data,
      ),
    [base, slotId, option, tint, env],
  );
  return (
    <button
      type="button"
      className={`pv-option ${selected ? 'is-selected' : ''} ${blank ? 'is-blank' : ''}`}
      title={title}
      disabled={disabled}
      aria-pressed={selected}
      onClick={() => onPick(slotId, option.visible)}
    >
      <LookCanvas look={look} env={env} scale={THUMB_SCALE} smooth />
    </button>
  );
});

/** 染色控制：色相／飽和度滑桿（遊戲色碼 0–100 一階）與色塊；色塊只是近似預覽，實際以角色圖為準 */
function DyeControl({
  tint,
  label,
  t,
  onChange,
}: {
  tint: Tint | undefined;
  label: string;
  t: (key: string) => string;
  onChange: (tint: Tint | null) => void;
}) {
  if (!tint) {
    return (
      <button className="button" type="button" onClick={() => onChange({ hue: 0, sat: 100 })}>
        {t('Dye')}
      </button>
    );
  }
  const degrees = Math.round(3.6 * tint.hue);
  return (
    <div className="pv-dye">
      <div className="pv-dye-head">
        <span className="pv-swatch" style={{ background: `hsl(${degrees}, ${tint.sat}%, 50%)` }} aria-hidden="true" />
        <button className="button" type="button" onClick={() => onChange(null)}>
          {t('Clear dye')}
        </button>
      </div>
      <label className="pv-slider">
        <span>{t('Hue')} {degrees}°</span>
        <input
          type="range"
          min={0}
          max={100}
          value={tint.hue}
          aria-label={`${label} ${t('Hue')}`}
          onChange={(event) => onChange({ ...tint, hue: Number(event.target.value) })}
        />
      </label>
      <label className="pv-slider">
        <span>{t('Saturation')} {tint.sat}</span>
        <input
          type="range"
          min={0}
          max={100}
          value={tint.sat}
          aria-label={`${label} ${t('Saturation')}`}
          onChange={(event) => onChange({ ...tint, sat: Number(event.target.value) })}
        />
      </label>
    </div>
  );
}

/**
 * 基礎外觀的下拉。`usable` 是玩家能選的清單（BODY_PARTS 的 available 旗標，等同 GENDER_* 清單），排在最前面；
 * `unselectable` 是畫得出來但兩個性別都選不到的編號（npc 專用的頭／身體／褲），接在後面並標紅。
 * 目前值不在 `usable` 時（含複製來的 npc 外觀）下拉框本身也標紅。
 */
function BaseSelect({
  id,
  label,
  value,
  usable,
  unselectable = [],
  hint,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  usable: number[];
  unselectable?: number[];
  hint: string;
  onChange: (value: number) => void;
}) {
  const invalid = !usable.includes(value);
  // 目前值不在任何清單內（另一性別的可選項、鬍子不在該頭的清單）時仍要有對應選項，否則下拉會顯示空白
  const unusable = invalid && !unselectable.includes(value) ? [...unselectable, value].sort((a, b) => a - b) : unselectable;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        className={`select ${invalid ? 'is-invalid' : ''}`}
        value={value}
        title={invalid ? hint : undefined}
        onChange={(event) => onChange(Number(event.target.value))}
      >
        {usable.map((optionId) => (
          <option key={optionId} value={optionId}>{`#${optionId}`}</option>
        ))}
        {unusable.map((optionId) => (
          <option key={optionId} value={optionId} className="pv-invalid" title={hint}>{`#${optionId}`}</option>
        ))}
      </select>
    </div>
  );
}

function copyText(text: string): Promise<boolean> {
  if (!navigator.clipboard) return Promise.resolve(false);
  return navigator.clipboard.writeText(text).then(
    () => true,
    () => false,
  );
}

export function PlayerVisionPage() {
  const { data, t } = useAppContext();
  if (!data) return null;
  return <PlayerVision data={data} t={t} />;
}

function PlayerVision({ data, t }: { data: ReleaseData; t: (key: string) => string }) {
  const [state, setState] = useState<PlayerVisionState>(() => initialState(data));
  const [sheets, setSheets] = useState<SheetStore | null>(null);
  const [tab, setTab] = useState<'equipment' | 'mimicry'>('equipment');
  const [slotId, setSlotId] = useState<SlotId>('head');
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [importText, setImportText] = useState('');
  const [status, setStatus] = useState('');
  const [saveName, setSaveName] = useState('');
  const [saved, setSaved] = useState<SavedLook[]>(() => readSaved());

  const catalog = useMemo(() => buildCatalog(data.itemBase), [data.itemBase]);
  const env = useMemo<RenderEnv | null>(() => (sheets ? { data, sheets } : null), [data, sheets]);
  // 畫不出東西的視覺（Invisible 系列、本機圖檔缺漏）：不參與隨機，清單中淡化標示
  const blank = useMemo(() => (env ? findBlankOptions(catalog, env) : new Set<string>()), [catalog, env]);
  const look = useMemo(() => composeLook(state, data), [state, data]);
  const code = useMemo(() => encodeState(state), [state]);
  const twoHanded = isTwoHanded(state.equipment);
  const equippedSlots = SLOT_DEFS.filter((def) => state.equipment[def.id]);
  const allVisible = equippedSlots.length > 0 && equippedSlots.every((def) => !state.hidden?.[def.id]);
  const gender = genderOfHead(data, state.base.head);
  const choices = useMemo(() => baseChoices(data, gender), [data, gender]);
  const beards = useMemo(() => facialHairChoices(data, state.base.head), [data, state.base.head]);
  const unselectable = useMemo(() => unselectableChoices(data, gender), [data, gender]);
  const notSelectable = t('Not selectable by players');

  useEffect(() => {
    let alive = true;
    loadSheetStore(data).then((store) => {
      if (alive) setSheets(store);
    });
    return () => {
      alive = false;
    };
  }, [data]);

  useEffect(() => {
    writeStorage(CURRENT_KEY, code);
  }, [code]);

  useEffect(() => {
    setLimit(PAGE_SIZE);
  }, [slotId, query]);

  const searchText = useMemo(() => {
    const map = new Map<string, string>();
    for (const def of SLOT_DEFS) {
      for (const option of catalog[def.id]) {
        const names = option.itemIds.map((id) => itemDisplayText(id, data, t)).join(' ');
        map.set(`${def.id}|${option.key}`, `${names} ${option.key}`.toLowerCase());
      }
    }
    return map;
  }, [catalog, data, t]);

  // 不同部位的翻譯可能相同（zh-tw 的 pants 與 legs 都是「褲子」），重複時補上英文部位名
  const slotLabel = (def: SlotDef) => {
    const text = t(def.label);
    return SLOT_DEFS.filter((other) => t(other.label) === text).length > 1 ? `${text} (${def.label})` : text;
  };

  const namesOf = (option: VisualOption) => option.itemIds.map((id) => itemName(id, data, t));

  const setBase = (patch: Partial<BaseLook>) => setState((prev) => ({ ...prev, base: { ...prev.base, ...patch } }));
  const setGender = (next: number) => setState((prev) => ({ ...prev, base: defaultBase(data, next) }));
  const setHead = (head: number) => {
    // 換頭後鬍子選項可能不同，不在新清單內就回到 0
    const nextBeards = facialHairChoices(data, head);
    setState((prev) => ({
      ...prev,
      base: { ...prev.base, head, facialHair: nextBeards.includes(prev.base.facialHair) ? prev.base.facialHair : 0 },
    }));
  };
  // 穩定參照：OptionThumb 以 memo 避免每次操作重畫數百個縮圖
  const pick = useCallback(
    // 重新選裝備（或移除）時該部位一律回到可見
    (id: SlotId, visible: Visible | null) =>
      setState((prev) => ({
        ...prev,
        equipment: normalizeEquipment({ ...prev.equipment, [id]: visible }),
        hidden: { ...prev.hidden, [id]: false },
      })),
    [],
  );
  const randomAll = () =>
    setState((prev) => {
      const equipment = randomEquipment(catalog, Math.random, blank);
      return { ...prev, equipment, tints: randomTints(equipment), hidden: {} };
    });
  const randomEquip = () => setState((prev) => ({ ...prev, equipment: randomEquipment(catalog, Math.random, blank), tints: emptyTints(), hidden: {} }));
  const randomDye = () => setState((prev) => ({ ...prev, tints: randomTints(prev.equipment), hidden: {} }));
  const clearAll = () => setState((prev) => ({ ...prev, equipment: emptyEquipment(), tints: emptyTints(), hidden: {} }));
  const setHidden = (id: SlotId, hidden: boolean) =>
    setState((prev) => ({ ...prev, hidden: { ...prev.hidden, [id]: hidden } }));
  // 表頭總開關：只作用在有裝備的部位
  const setAllHidden = (hidden: boolean) =>
    setState((prev) => {
      const next = { ...prev.hidden };
      for (const def of SLOT_DEFS) if (prev.equipment[def.id]) next[def.id] = hidden;
      return { ...prev, hidden: next };
    });
  const setTint = (id: SlotId, tint: Tint | null) =>
    setState((prev) => {
      const tints = { ...prev.tints };
      if (tint) tints[id] = tint;
      else delete tints[id];
      return { ...prev, tints };
    });
  const clearDye = () => setState((prev) => ({ ...prev, tints: emptyTints() }));

  const applyCode = (text: string) => {
    const decoded = decodeState(text);
    if (!decoded) {
      setStatus(t('Invalid code!'));
      return false;
    }
    setState(sanitizeState(decoded, data));
    setStatus('');
    return true;
  };

  const copy = async (text: string) => setStatus((await copyText(text)) ? t('Copied') : t('Copy failed'));

  const shareLink = `${window.location.origin}${window.location.pathname}#/player-vision?look=${encodeURIComponent(code)}`;

  const saveCurrent = () => {
    const name = saveName.trim();
    if (!name) return;
    const next = [...saved.filter((entry) => entry.name !== name), { name, code }];
    setSaved(next);
    writeStorage(SAVED_KEY, JSON.stringify(next));
    setSaveName('');
  };
  const removeSaved = (name: string) => {
    const next = saved.filter((entry) => entry.name !== name);
    setSaved(next);
    writeStorage(SAVED_KEY, JSON.stringify(next));
  };

  const activeDef = SLOT_DEFS.find((def) => def.id === slotId) as SlotDef;
  const options = catalog[slotId];
  const needle = query.trim().toLowerCase();
  const filtered = needle ? options.filter((option) => searchText.get(`${slotId}|${option.key}`)?.includes(needle)) : options;
  const visibleOptions = filtered.slice(0, limit);
  const currentKey = state.equipment[slotId] ? visibleKey(activeDef, state.equipment[slotId] as Visible) : null;
  const slotDisabled = slotId === 'rightHand' && twoHanded;

  return (
    <Page title={t('Player Vision')}>
      <div className="pv-layout">
        <div className="stack">
          <section className="panel panel-pad stack">
            <div className="pv-preview">{env ? <LookCanvas look={look} env={env} scale={PREVIEW_SCALE} /> : <span className="muted">{t('Loading images...')}</span>}</div>
            <div className="button-list">
              <button className="button primary" type="button" onClick={randomAll}>
                {t('Random all')}
              </button>
              <button className="button" type="button" onClick={randomEquip}>
                {t('Random equipment')}
              </button>
              <button className="button" type="button" onClick={randomDye}>
                {t('Random dye')}
              </button>
              <button className="button" type="button" onClick={clearAll}>
                {t('Unequip all')}
              </button>
              <button className="button" type="button" onClick={clearDye}>
                {t('Clear dye')}
              </button>
            </div>
            <div className="pv-base">
              <div className="field">
                <label htmlFor="pv-gender">{t('Gender')}</label>
                <select id="pv-gender" className="select" value={gender} onChange={(event) => setGender(Number(event.target.value))}>
                  <option value={0}>{t('Male')}</option>
                  <option value={1}>{t('Female')}</option>
                </select>
              </div>
              <BaseSelect id="pv-head" label={t('Head')} value={state.base.head} usable={choices.heads} unselectable={unselectable.heads} hint={notSelectable} onChange={setHead} />
              <BaseSelect
                id="pv-beard"
                label={t('Facial hair')}
                value={state.base.facialHair}
                usable={beards}
                hint={notSelectable}
                onChange={(facialHair) => setBase({ facialHair })}
              />
              <BaseSelect
                id="pv-body"
                label={t('Body')}
                value={state.base.body}
                usable={choices.bodies}
                unselectable={unselectable.bodies}
                hint={notSelectable}
                onChange={(body) => setBase({ body })}
              />
              <BaseSelect
                id="pv-pants"
                label={t('Pants')}
                value={state.base.pants}
                usable={choices.pants}
                unselectable={unselectable.pants}
                hint={notSelectable}
                onChange={(pants) => setBase({ pants })}
              />
            </div>
            <div className="muted pv-hash" title="head facial_hair body pants cape left_hand right_hand shield weapon helmet boots hands ground_effect gender">
              hash: {lookToHash(look)}
            </div>
          </section>

          <section className="panel panel-pad stack">
            <h2 className="pv-heading">{t('Share')}</h2>
            <div className="field">
              <label htmlFor="pv-code">{t('Share code')}</label>
              <input id="pv-code" className="input" readOnly value={code} onFocus={(event) => event.target.select()} />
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
            <h2 className="pv-heading">{t('Saved looks')}</h2>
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
            {saved.length === 0 ? <div className="muted">{t('No saved looks')}</div> : null}
            {saved.map((entry) => (
              <div className="control-row" key={entry.name}>
                <span className="pv-grow">{entry.name}</span>
                <button className="button" type="button" onClick={() => applyCode(entry.code)}>
                  {t('Load')}
                </button>
                <button className="button danger" type="button" onClick={() => removeSaved(entry.name)}>
                  {t('Delete')}
                </button>
              </div>
            ))}
          </section>
        </div>

        <div className="stack">
          <section className="panel panel-pad stack">
            <h2 className="pv-heading">{t('Equipped')}</h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>{t('Slot')}</th>
                    <th>
                      <label className="pv-visible-head">
                        <input
                          type="checkbox"
                          checked={allVisible}
                          disabled={equippedSlots.length === 0}
                          onChange={(event) => setAllHidden(!event.target.checked)}
                        />
                        {t('Visible')}
                      </label>
                    </th>
                    <th>{t('Item')}</th>
                    <th>{t('Dye')}</th>
                  </tr>
                </thead>
                <tbody>
                  {SLOT_DEFS.map((def) => {
                    const visible = state.equipment[def.id];
                    const key = visible ? visibleKey(def, visible) : null;
                    const option = key ? catalog[def.id].find((entry) => entry.key === key) : undefined;
                    return (
                      <tr key={def.id}>
                        <td className="nowrap">{slotLabel(def)}</td>
                        <td>
                          {key ? (
                            <input
                              type="checkbox"
                              checked={!state.hidden?.[def.id]}
                              aria-label={`${slotLabel(def)} ${t('Visible')}`}
                              onChange={(event) => setHidden(def.id, !event.target.checked)}
                            />
                          ) : (
                            '-'
                          )}
                        </td>
                        <td className="pv-item-cell">{!key ? '-' : option ? namesOf(option).join(', ') : t('Not in this version')}</td>
                        <td>
                          {key ? (
                            <DyeControl tint={state.tints[def.id]} label={slotLabel(def)} t={t} onChange={(tint) => setTint(def.id, tint)} />
                          ) : (
                            '-'
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel panel-pad stack">
            <div className="pv-tabs pv-main-tabs" role="tablist">
              {(['equipment', 'mimicry'] as const).map((id) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={id === tab}
                  className={`button ${id === tab ? 'primary' : ''}`}
                  onClick={() => setTab(id)}
                >
                  {t(id === 'equipment' ? 'Equipment' : 'Mimicry')}
                </button>
              ))}
            </div>
            {tab === 'mimicry' ? (
              <MimicryPanel data={data} catalog={catalog} env={env} t={t} currentCode={code} onPick={setState} />
            ) : (
              <>
                <div className="pv-tabs" role="tablist">
                  {SLOT_DEFS.map((def) => (
                    <button
                      key={def.id}
                      type="button"
                      role="tab"
                      aria-selected={def.id === slotId}
                      className={`button ${def.id === slotId ? 'primary' : ''}`}
                      onClick={() => setSlotId(def.id)}
                    >
                      {slotLabel(def)} ({catalog[def.id].length})
                    </button>
                  ))}
                </div>
                <div className="control-row">
                  <input
                    className="input pv-grow"
                    type="search"
                    placeholder={t('Search item name')}
                    aria-label={t('Search item name')}
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                  />
                  <button className="button" type="button" disabled={!state.equipment[slotId]} onClick={() => pick(slotId, null)}>
                    {t('Unequip')}
                  </button>
                  <span className="muted">
                    {filtered.length} / {options.length}
                  </span>
                </div>
                {slotDisabled ? <div className="notice">{t('Disabled by the equipped two-handed weapon')}</div> : null}
                {!env ? (
                  <div className="muted">{t('Loading images...')}</div>
                ) : (
                  <div className="pv-grid">
                    {visibleOptions.map((option) => (
                      <OptionThumb
                        key={option.key}
                        base={state.base}
                        slotId={slotId}
                        option={option}
                        env={env}
                        selected={option.key === currentKey}
                        disabled={slotDisabled}
                        blank={blank.has(optionId(slotId, option))}
                        tint={state.tints[slotId]}
                        title={`${namesOf(option).join('\n')}${blank.has(optionId(slotId, option)) ? `\n(${t('Nothing to draw')})` : ''}`}
                        onPick={pick}
                      />
                    ))}
                  </div>
                )}
                {filtered.length > visibleOptions.length ? (
                  <button className="button" type="button" onClick={() => setLimit((prev) => prev + PAGE_SIZE)}>
                    {t('Show more')} ({filtered.length - visibleOptions.length})
                  </button>
                ) : null}
              </>
            )}
          </section>
        </div>
      </div>
    </Page>
  );
}
