import { type ReactNode } from 'react';

/**
 * 表格下方的合計／平均列：貼在視窗底部（sticky），表格再長也看得到結果。
 * 值變動（切換箱子、禮物種類）時用 aria-live 通知螢幕閱讀器。
 * 多個合計放 extra，同一列顯示（各自一個 SummaryBar 會在 sticky 位置互相蓋住）。
 * children 是合計前的控制項，放在 live region 外，輸入時不會整列重念。
 */
export function SummaryBar({
  label,
  value,
  extra = [],
  children,
}: {
  label: string;
  value: string;
  extra?: Array<{ label: string; value: string }>;
  children?: ReactNode;
}) {
  return (
    <div className="summary-bar">
      {children}
      <div className="summary-values" role="status" aria-live="polite">
        {[{ label, value }, ...extra].map((item) => (
          <span className="summary-item" key={item.label}>
            <span className="summary-label">{item.label}</span>
            <strong className="summary-value">{item.value}</strong>
          </span>
        ))}
      </div>
    </div>
  );
}
