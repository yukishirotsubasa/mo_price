import { useState, type ReactNode } from 'react';
import type { PriceSource } from '../data/priceStore';
import type { MaterialLineInput } from '../lib/profit';
import type { ReleaseData } from '../types';
import { MaterialBreakdown } from './MaterialBreakdown';

type ItemData = Pick<ReleaseData, 'itemBase' | 'imageSheet' | 'fletchingFormulas' | 'arrowMaterialImg'>;

/**
 * 材料欄：預設顯示摘要（children，也是 DataTable 搜尋與排序取字的來源），點按鈕展開材料明細表。
 * 明細內的來源徽章可點，開啟該材料的就地調價彈窗。
 */
export function MaterialDetailCell({
  data,
  translate,
  materials,
  children,
  onPriceClick,
}: {
  data: ItemData;
  translate: (key: string) => string;
  materials: MaterialLineInput[];
  children: ReactNode;
  onPriceClick?: (itemId: number, source: PriceSource) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="material-detail-cell">
      <div className="material-detail-summary">
        {children}
        <button
          className="button material-detail-toggle"
          type="button"
          aria-expanded={open}
          title={translate('Material details')}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? '▲' : '▼'}
        </button>
      </div>
      {open ? <MaterialBreakdown data={data} translate={translate} materials={materials} onPriceClick={onPriceClick} /> : null}
    </div>
  );
}
