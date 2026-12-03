/**
 * 表格下方的合計／平均列：貼在視窗底部（sticky），表格再長也看得到結果。
 * 值變動（切換箱子、禮物種類）時用 aria-live 通知螢幕閱讀器。
 */
export function SummaryBar({ label, value }: { label: string; value: string }) {
  return (
    <div className="summary-bar" role="status" aria-live="polite">
      <span className="summary-label">{label}</span>
      <strong className="summary-value">{value}</strong>
    </div>
  );
}
