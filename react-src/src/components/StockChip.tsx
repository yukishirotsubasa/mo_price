import { useEffect, useRef, useState, type ReactNode } from 'react';
import { parseLevelInput } from '../lib/equipment';
import { formatNumber } from '../lib/format';

/**
 * 材料用量與持有量：平常是按鈕「圖示 × 用量（/ 持有）」，點下去原地變成輸入框。
 * Enter 或移開焦點才送出（路徑不會隨每個按鍵重算），Esc 取消；清空代表不限。
 */
export function StockChip({
  icon,
  label,
  used,
  owned,
  onChange,
}: {
  icon: ReactNode;
  label: string;
  used: number;
  owned: number | undefined;
  onChange: (owned: number | null) => void;
}) {
  // null 代表沒在編輯
  const [draft, setDraft] = useState<string | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  // 用鍵盤結束編輯時把焦點還給按鈕；滑鼠點別處結束時不搶焦點
  const refocus = useRef(false);
  useEffect(() => {
    if (draft !== null || !refocus.current) return;
    refocus.current = false;
    buttonRef.current?.focus();
  }, [draft]);

  const commit = (text: string) => {
    const parsed = parseLevelInput(text);
    if (parsed.ok && (parsed.level ?? undefined) !== owned) onChange(parsed.level);
    setDraft(null);
  };

  if (draft !== null) {
    return (
      <span className="training-stock">
        {icon}
        <input
          className="input"
          type="number"
          min={0}
          step={1}
          autoFocus
          aria-label={label}
          value={draft}
          onFocus={(event) => event.target.select()}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => commit(draft)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' && event.key !== 'Escape') return;
            event.preventDefault();
            refocus.current = true;
            if (event.key === 'Enter') commit(draft);
            else setDraft(null);
          }}
        />
      </span>
    );
  }
  return (
    <button ref={buttonRef} className="button training-stock" type="button" aria-label={label} onClick={() => setDraft(String(owned ?? ''))}>
      {icon}
      <span className={owned !== undefined && used >= owned ? 'level-short' : undefined}>
        × {formatNumber(used)}
        {owned !== undefined ? ` / ${formatNumber(owned)}` : ''}
      </span>
    </button>
  );
}
