import { useEffect, useMemo, useState } from 'react';
import {
  LOOK_HEIGHT,
  LOOK_WIDTH,
  hashToLook,
  loadSheetStore,
  resolveSheet,
  type RenderEnv,
  type SheetStore,
} from '../lib/playerLook';
import type { NpcBaseItem, NpcImageFrame, ReleaseData } from '../types';
import { LookCanvas } from './LookCanvas';

/** 單格圖高度超過這個值（boss 的 64×96）就縮成一半，避免表格列被撐得太高；其餘（≤54）維持原尺寸 */
const SHRINK_ABOVE_HEIGHT = 64;

/** 多幀時只取第一幀（靜態顯示） */
export function npcFrame(npc: Pick<NpcBaseItem, 'img'>): NpcImageFrame | undefined {
  const img = npc.img;
  return Array.isArray(img) ? img[0] : img;
}

/** 這個 npc 的圖是用 hash 組出人形（需要 BODY_PARTS 的圖片載入完成） */
export function npcUsesHash(npc: Pick<NpcBaseItem, 'img'>): boolean {
  return typeof npcFrame(npc)?.hash === 'string';
}

const storeCache = new WeakMap<ReleaseData, Promise<SheetStore>>();

/**
 * 載入 hash 組圖需要的 BODY_PARTS 圖片；資料裡沒有 hash 型 npc（或 data 還沒到）時不載入。
 * 載入完成前回 null，NpcImage 會先佔位。
 */
export function useNpcRenderEnv(data: ReleaseData | null): RenderEnv | null {
  const [loaded, setLoaded] = useState<{ data: ReleaseData; sheets: SheetStore } | null>(null);
  const enabled = useMemo(() => !!data && data.npcBase.some(npcUsesHash), [data]);
  useEffect(() => {
    if (!data || !enabled) return;
    let alive = true;
    let promise = storeCache.get(data);
    if (!promise) {
      promise = loadSheetStore(data);
      storeCache.set(data, promise);
    }
    promise.then((sheets) => {
      if (alive) setLoaded({ data, sheets });
    });
    return () => {
      alive = false;
    };
  }, [data, enabled]);
  return useMemo(() => (data && loaded?.data === data ? { data, sheets: loaded.sheets } : null), [loaded, data]);
}

function SheetSprite({ frame, data }: { frame: NpcImageFrame; data: ReleaseData }) {
  const sheet = resolveSheet(data.imageSheet, frame.sheet);
  if (!sheet || frame.x === undefined || frame.y === undefined) return null;
  const tileWidth = sheet.info.tile_width ?? 32;
  const tileHeight = sheet.info.tile_height ?? 32;
  const scale = tileHeight > SHRINK_ABOVE_HEIGHT ? 0.5 : 1;
  return (
    <span className="npc-img" style={{ width: tileWidth * scale, height: tileHeight * scale }}>
      <span
        style={{
          width: tileWidth,
          height: tileHeight,
          backgroundImage: `url('../${sheet.info.url.toLowerCase()}')`,
          backgroundPosition: `${-frame.x * tileWidth}px ${-frame.y * tileHeight}px`,
          transform: scale < 1 ? `scale(${scale})` : undefined,
        }}
      />
    </span>
  );
}

function HashLook({ hash, data, env }: { hash: string; data: ReleaseData; env: RenderEnv | null }) {
  const look = useMemo(() => hashToLook(hash, data), [hash, data]);
  if (!env) return <span className="npc-img" style={{ width: LOOK_WIDTH, height: LOOK_HEIGHT }} />;
  return <LookCanvas look={look} env={env} scale={1} />;
}

/**
 * npc 圖片：`sheet/x/y` 直接以 IMAGE_SHEET 的格子裁切；`hash` 以玩家外觀組圖（同 Player Vision，站立姿勢）。
 * `pos` 偏移（遊戲內繪製位置微調）不套用，表格縮圖用不到。
 */
export function NpcImage({ npc, data, env }: { npc: NpcBaseItem; data: ReleaseData; env: RenderEnv | null }) {
  const frame = npcFrame(npc);
  if (!frame) return null;
  if (typeof frame.hash === 'string') return <HashLook hash={frame.hash} data={data} env={env} />;
  return <SheetSprite frame={frame} data={data} />;
}
