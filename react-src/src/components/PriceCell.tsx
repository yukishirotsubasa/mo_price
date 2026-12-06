import { useRef, useState } from 'react';
import { parsePriceInput } from '../data/priceStore';
import { formatNumber } from '../lib/format';

/**
 * 表格內可直接編輯的價格儲存格。
 * 平常顯示千分位數字；聚焦後改成純文字輸入，離開（blur）或按 Enter 時寫入，Esc 取消。
 * 輸入不是數字或為負數時標紅，離開時退回原值（與舊站儲存格編輯一致）。
 */
export function PriceCell({ value, label, onCommit }: { value: number; label: string; onCommit: (value: number) => void }) {
  // null 代表沒在編輯，顯示 value；編輯中以文字保存輸入
  const [draft, setDraft] = useState<string | null>(null);
  const cancelled = useRef(false);

  const commit = () => {
    if (cancelled.current) {
      cancelled.current = false;
      setDraft(null);
      return;
    }
    if (draft !== null) {
      const parsed = parsePriceInput(draft);
      if (parsed !== null && parsed !== value) onCommit(parsed);
    }
    setDraft(null);
  };

  return (
    <input
      className={`input price-cell ${draft !== null && parsePriceInput(draft) === null ? 'is-invalid' : ''}`}
      type="text"
      inputMode="decimal"
      aria-label={label}
      value={draft ?? formatNumber(value)}
      onFocus={(event) => {
        setDraft(String(value));
        event.target.select();
      }}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur();
        if (event.key === 'Escape') {
          cancelled.current = true;
          event.currentTarget.blur();
        }
      }}
    />
  );
}
