import type { CSSProperties } from 'react';
import type { ImageSheetInfo, ItemBaseItem, ReleaseData } from '../types';

// 每個 itemBase 陣列只建一次 b_i → item 索引；原本每格 Array.find 為 O(n)，Item 頁 5612 列會被放大
const itemIndexCache = new WeakMap<ItemBaseItem[], Map<number, ItemBaseItem>>();

function findItem(itemBase: ItemBaseItem[], itemId: number) {
  let index = itemIndexCache.get(itemBase);
  if (!index) {
    index = new Map();
    for (const item of itemBase) {
      if (item && !index.has(item.b_i)) index.set(item.b_i, item);
    }
    itemIndexCache.set(itemBase, index);
  }
  return index.get(itemId) ?? itemBase[itemId];
}

/** 翻譯後的物品名稱；找不到物品時退回 `Item <id>`（與舊版 rareKeyWorth.js 按鈕文字一致） */
export function itemName(itemId: number, data: Pick<ReleaseData, 'itemBase'>, translate: (key: string) => string) {
  const item = findItem(data.itemBase, itemId);
  return item ? translate(item.name) : `Item ${itemId}`;
}

/** 供表格搜尋／排序取用的純文字 */
export function itemDisplayText(
  itemId: number,
  data: Pick<ReleaseData, 'itemBase'>,
  translate: (key: string) => string,
  showId = false,
) {
  const item = findItem(data.itemBase, itemId);
  if (!item) return `[${itemId}]`;
  // 與隱藏的 item-search-text 同源：翻譯名稱 + 原始英文名，兩種語言都搜得到
  return `${translate(item.name)} ${item.name}${showId ? ` #${itemId}` : ''}`;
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
  priceEdit = true,
}: {
  itemId: number;
  data: Pick<ReleaseData, 'itemBase' | 'imageSheet' | 'fletchingFormulas' | 'arrowMaterialImg'>;
  translate: (key: string) => string;
  showId?: boolean;
  /** 右鍵改價入口：`data-item-id` 供全站的 contextmenu 監聽辨識 */
  priceEdit?: boolean;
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

  const title = priceEdit ? `${name}\n${translate('Right click')}: ${translate('Edit price')}` : name;
  const priceEditId = priceEdit ? itemId : undefined;

  // 與舊版一致：有圖時只顯示圖片，名稱走原生 title tooltip；
  // 名稱文字以視覺隱藏的 item-search-text 保留（供瀏覽器 Ctrl+F 搜尋）。
  // 無圖時退回顯示名稱的 fallback 小標籤。
  if (!style) {
    return (
      <span className="item-fallback" title={title} data-item-id={priceEditId}>
        {name}
        {showId ? ` #${itemId}` : ''}
      </span>
    );
  }
  return (
    <span className="item-container">
      <span className="item-image" title={title} data-item-id={priceEditId} style={style} />
      <span className="item-search-text">{`${name} ${item.name}${showId ? ` #${itemId}` : ''}`}</span>
    </span>
  );
}
