import type { CSSProperties } from 'react';
import type { ImageSheetInfo, ItemBaseItem, ReleaseData } from '../types';

function findItem(itemBase: ItemBaseItem[], itemId: number) {
  return itemBase.find((item) => item?.b_i === itemId) ?? itemBase[itemId];
}

function resolveSheet(data: Pick<ReleaseData, 'imageSheet'>, key: string | number | undefined): ImageSheetInfo | null {
  if (key === undefined) return null;
  let current: unknown = data.imageSheet[String(key)];
  const seen = new Set<string>();
  while (typeof current === 'string' && !seen.has(current)) {
    seen.add(current);
    current = data.imageSheet[current];
  }
  if (current && typeof current === 'object' && 'url' in current) return current as ImageSheetInfo;
  return null;
}

function arrowStyle(itemId: number, data: Pick<ReleaseData, 'fletchingFormulas' | 'arrowMaterialImg' | 'imageSheet'>): CSSProperties | null {
  const formulas = data.fletchingFormulas ?? {};
  const foundFormula = Object.values(formulas).find((formula: any) => formula?.item_id === itemId && Array.isArray(formula.pattern)) as
    | { pattern?: number[] }
    | undefined;
  const pattern = foundFormula?.pattern ?? null;
  if (!pattern || pattern.length !== 3) return null;
  const ordered = [pattern[1], pattern[0], pattern[2]];
  const backgrounds: string[] = [];
  ordered.forEach((materialId) => {
    const material = data.arrowMaterialImg?.[materialId];
    const sheet = resolveSheet(data, material?.sheet);
    if (!material || !sheet) return;
    const tileWidth = sheet.tile_width || 32;
    const tileHeight = sheet.tile_height || 32;
    backgrounds.push(`url('../${sheet.url.toLowerCase()}') ${-(material.x * tileWidth)}px ${-(material.y * tileHeight)}px no-repeat`);
  });
  if (!backgrounds.length) return null;
  return {
    width: 32,
    height: 32,
    background: backgrounds.join(', '),
  };
}

export function ItemDisplay({
  itemId,
  data,
  translate,
  showId = false,
}: {
  itemId: number;
  data: Pick<ReleaseData, 'itemBase' | 'imageSheet' | 'fletchingFormulas' | 'arrowMaterialImg'>;
  translate: (key: string) => string;
  showId?: boolean;
}) {
  const item = findItem(data.itemBase, itemId);
  if (!item) return <span className="item-fallback" title={translate('unknown_item')}>[{itemId}]</span>;
  const name = translate(item.name);
  let style: CSSProperties | null = null;
  const sheet = resolveSheet(data, item.img?.sheet);
  if (sheet && item.img?.x !== undefined && item.img?.y !== undefined) {
    const tileWidth = sheet.tile_width || 32;
    const tileHeight = sheet.tile_height || 32;
    style = {
      width: tileWidth,
      height: tileHeight,
      backgroundImage: `url('../${sheet.url.toLowerCase()}')`,
      backgroundPosition: `${-(item.img.x * tileWidth)}px ${-(item.img.y * tileHeight)}px`,
    };
  } else if (item.img?.arrow === true) {
    style = arrowStyle(itemId, data);
  }

  // 與舊版一致：有圖時只顯示圖片，名稱走原生 title tooltip；
  // 名稱文字以視覺隱藏的 item-search-text 保留（供瀏覽器 Ctrl+F 搜尋）。
  // 無圖時退回顯示名稱的 fallback 小標籤。
  if (!style) {
    return (
      <span className="item-fallback" title={name}>
        {name}
        {showId ? ` #${itemId}` : ''}
      </span>
    );
  }
  return (
    <span className="item-container">
      <span className="item-image" title={name} data-item-id={itemId} style={style} />
      <span className="item-search-text">{`${name} ${item.name}${showId ? ` #${itemId}` : ''}`}</span>
    </span>
  );
}
