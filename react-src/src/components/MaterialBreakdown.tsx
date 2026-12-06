import type { PriceSource } from '../data/priceStore';
import { formatNumber, percent } from '../lib/format';
import { materialBreakdown, type MaterialLineInput } from '../lib/profit';
import type { ReleaseData } from '../types';
import { ItemDisplay } from './ItemDisplay';
import { SourceBadge } from './SourceBadge';

type ItemData = Pick<ReleaseData, 'itemBase' | 'imageSheet' | 'fletchingFormulas' | 'arrowMaterialImg'>;

/**
 * 材料明細表：材料、單價（含來源徽章）、數量、小計、佔比；花費最高的一項標出。
 * 徽章預設可點，開啟該材料的就地調價彈窗；傳入 onPriceClick 時改由呼叫端處理。
 */
export function MaterialBreakdown({
  data,
  translate,
  materials,
  onPriceClick,
}: {
  data: ItemData;
  translate: (key: string) => string;
  materials: MaterialLineInput[];
  onPriceClick?: (itemId: number, source: PriceSource) => void;
}) {
  const { lines, total } = materialBreakdown(materials);
  return (
    <table className="material-breakdown">
      <thead>
        <tr>
          <th>{translate('Material')}</th>
          <th>{translate('Unit price')}</th>
          <th>{translate('Quantity')}</th>
          <th>{translate('Subtotal')}</th>
          <th>{translate('Cost share')}</th>
        </tr>
      </thead>
      <tbody>
        {lines.map((line, index) => (
          <tr key={`${line.itemId}-${index}`} className={line.isTop ? 'is-top-cost' : undefined}>
            <td>
              <ItemDisplay itemId={line.itemId} data={data} translate={translate} />
            </td>
            <td>
              {formatNumber(line.unitPrice, 2)}{' '}
              <SourceBadge
                source={line.source}
                translate={translate}
                itemId={line.itemId}
                onClick={onPriceClick ? () => onPriceClick(line.itemId, line.source) : undefined}
              />
            </td>
            <td>{line.count}</td>
            <td>{formatNumber(line.subtotal, 2)}</td>
            <td>{percent(line.share, 1)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <td colSpan={3} />
          <td>{formatNumber(total, 2)}</td>
          <td>{total > 0 ? percent(1, 1) : ''}</td>
        </tr>
      </tfoot>
    </table>
  );
}
