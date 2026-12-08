import type { PriceSource } from '../data/priceStore';
import { useAppContext } from '../context/AppContext';

/** 來源 → 徽章文字的翻譯 key（同時是 ui_translations 內的 key） */
export const sourceLabelKey: Record<PriceSource, string> = {
  custom: 'Custom',
  market: 'Market',
  community: 'Community',
  base: 'Wiki',
  npc50: 'NPC 50%',
  npc40: 'NPC 40%',
  none: 'No price',
};

/**
 * 價格來源徽章。
 * 傳入 itemId：點徽章開啟該物品的就地調價彈窗；傳入 onClick：改由呼叫端處理點擊（優先於 itemId）；
 * 兩者都沒有則是純文字徽章。
 */
export function SourceBadge({
  source,
  translate,
  itemId,
  onClick,
}: {
  source: PriceSource;
  translate: (key: string) => string;
  itemId?: number;
  onClick?: () => void;
}) {
  const { openPriceEditor } = useAppContext();
  const label = translate(sourceLabelKey[source]);
  const className = `source-badge source-${source}`;
  if (!onClick && itemId !== undefined) onClick = () => openPriceEditor(itemId);
  if (onClick) {
    return (
      <button className={`${className} is-clickable`} type="button" title={label} onClick={onClick}>
        {label}
      </button>
    );
  }
  return <span className={className}>{label}</span>;
}
