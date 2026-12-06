import { formatNumber, percent } from '../lib/format';
import { profitSign, sortValue, type ProfitSign } from '../lib/profit';

const EMPTY_TEXT = '—';

function signMark(sign: ProfitSign) {
  if (sign === 'positive') return '▲ +';
  if (sign === 'negative') return '▼ ';
  return '';
}

/**
 * 利潤與 ROI 的儲存格。刻意是回傳單一 <span> 的一般函式而非元件：
 * DataTable 取搜尋／排序文字時只看元素的 props，包成元件會讀不到文字與 data-sort。
 * 正用綠色加 ▲、負用警示色加 ▼、零不上色、空值顯示 `—`；排序一律以 data-sort 的數值為準。
 */
function signedCell(value: number | null | undefined, text: (value: number) => string) {
  const sign = profitSign(value);
  return (
    <span className={`profit-cell profit-${sign}`} data-sort={sortValue(value)}>
      {sign === 'empty' ? EMPTY_TEXT : `${signMark(sign)}${text(value as number)}`}
    </span>
  );
}

export function profitCell(profit: number | null | undefined) {
  return signedCell(profit, (value) => formatNumber(value, 2));
}

export function roiCell(roi: number | null | undefined) {
  return signedCell(roi, (value) => percent(value, 1));
}
