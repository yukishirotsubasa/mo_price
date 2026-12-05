import { memo, useEffect, useMemo, useState } from 'react';
import {
  composeLook,
  encodeState,
  hashToLook,
  stateFromLook,
  type PlayerVisionState,
  type RenderEnv,
  type VisualCatalog,
} from '../lib/playerLook';
import type { NpcBaseItem, ReleaseData } from '../types';
import { LookCanvas } from './LookCanvas';
import { npcFrame } from './NpcImage';

const PAGE_SIZE = 120;
// 與 Player Vision 的配件縮圖同一個縮放（非整數倍，需平滑縮放）
const THUMB_SCALE = 1.6;

interface MimicryEntry {
  /** 這套配裝的分享字串，同時是去重與「目前是否選中」的依據 */
  code: string;
  state: PlayerVisionState;
  /** 外觀完全相同的 npc（hash 不同但還原後相同的也合併） */
  npcs: NpcBaseItem[];
}

/** 所有以 hash 組圖的 npc，外觀相同的合併成一筆；順序依 npc_base */
function buildMimicry(data: ReleaseData, catalog: VisualCatalog): MimicryEntry[] {
  const entries = new Map<string, MimicryEntry>();
  for (const npc of data.npcBase) {
    const hash = npcFrame(npc)?.hash;
    if (typeof hash !== 'string') continue;
    const state = stateFromLook(hashToLook(hash, data), data, catalog);
    const code = encodeState(state);
    const entry = entries.get(code);
    if (entry) entry.npcs.push(npc);
    else entries.set(code, { code, state, npcs: [npc] });
  }
  return [...entries.values()];
}

const MimicryThumb = memo(function MimicryThumb({
  entry,
  data,
  env,
  selected,
  title,
  onPick,
}: {
  entry: MimicryEntry;
  data: ReleaseData;
  env: RenderEnv;
  selected: boolean;
  title: string;
  onPick: (state: PlayerVisionState) => void;
}) {
  const look = useMemo(() => composeLook(entry.state, data), [entry, data]);
  return (
    <button type="button" className={`pv-option ${selected ? 'is-selected' : ''}`} title={title} aria-pressed={selected} onClick={() => onPick(entry.state)}>
      <LookCanvas look={look} env={env} scale={THUMB_SCALE} smooth />
    </button>
  );
});

/**
 * Mimicry 頁籤：列出所有 hash 型 npc 的外觀，點選即整套複製（沒穿的部位脫除、染色一併帶入）。
 * 縮圖畫的是複製後的結果（經 stateFromLook → composeLook），所以看到的就是點下去會得到的。
 */
export function MimicryPanel({
  data,
  catalog,
  env,
  t,
  currentCode,
  onPick,
}: {
  data: ReleaseData;
  catalog: VisualCatalog;
  env: RenderEnv | null;
  t: (key: string) => string;
  currentCode: string;
  onPick: (state: PlayerVisionState) => void;
}) {
  const entries = useMemo(() => buildMimicry(data, catalog), [data, catalog]);
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);

  useEffect(() => {
    setLimit(PAGE_SIZE);
  }, [query]);

  const searchText = useMemo(
    () => new Map(entries.map((entry) => [entry.code, entry.npcs.map((npc) => `${t(npc.name)} ${npc.name}`).join(' ').toLowerCase()])),
    [entries, t],
  );
  const needle = query.trim().toLowerCase();
  const filtered = needle ? entries.filter((entry) => searchText.get(entry.code)?.includes(needle)) : entries;
  const visible = filtered.slice(0, limit);

  return (
    <>
      <div className="control-row">
        <input
          className="input pv-grow"
          type="search"
          placeholder={t('Search NPC name')}
          aria-label={t('Search NPC name')}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <span className="muted">
          {filtered.length} / {entries.length}
        </span>
      </div>
      {!env ? (
        <div className="muted">{t('Loading images...')}</div>
      ) : (
        <div className="pv-grid">
          {visible.map((entry) => (
            <MimicryThumb
              key={entry.code}
              entry={entry}
              data={data}
              env={env}
              selected={entry.code === currentCode}
              title={entry.npcs.map((npc) => t(npc.name)).join('\n')}
              onPick={onPick}
            />
          ))}
        </div>
      )}
      {filtered.length > visible.length ? (
        <button className="button" type="button" onClick={() => setLimit((prev) => prev + PAGE_SIZE)}>
          {t('Show more')} ({filtered.length - visible.length})
        </button>
      ) : null}
    </>
  );
}
