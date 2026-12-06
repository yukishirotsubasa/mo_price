import { useMemo, useState } from 'react';
import { DataTable } from '../components/DataTable';
import { SummaryBar } from '../components/SummaryBar';
import { useAppContext } from '../context/AppContext';
import { formatNumber } from '../lib/format';
import { buildPriceMap, getItemSellPrice } from '../data/priceStore';
import { Page, itemCell } from './common';

export function PresentPage() {
  const { data, sharedLists, priceRows, t } = useAppContext();
  const presentTargetIds = sharedLists?.present.targetItemIds ?? [];
  const [selected, setSelected] = useState(presentTargetIds[0]);
  const priceMap = useMemo(() => buildPriceMap(priceRows), [priceRows]);
  if (!data || !sharedLists) return null;
  const maxPrice = data.items?.presents?.max_prices?.[selected];
  const minPrice = data.items?.presents?.min_prices?.[selected];
  const rows =
    maxPrice === undefined || minPrice === undefined
      ? []
      : data.itemBase.filter((item) => item.params?.price >= minPrice && item.params?.price <= maxPrice && item.params?.no_present !== true);
  const avg = rows.reduce((sum, item) => sum + getItemSellPrice(item.b_i, data, priceMap), 0) / Math.max(1, rows.length);
  return (
    <Page title={t('Present')}>
      <div className="stack">
        <div className="button-list">
          {presentTargetIds.map((itemId) => (
            <button className={`button icon-button ${itemId === selected ? 'selected' : ''}`} type="button" key={itemId} onClick={() => setSelected(itemId)}>
              {itemCell(data, t, itemId)}
            </button>
          ))}
        </div>
        <DataTable
          headers={[t('Name'), t('Value'), t('price')]}
          rows={rows}
          renderRow={(item) => [itemCell(data, t, item.b_i), formatNumber(item.params?.price), formatNumber(getItemSellPrice(item.b_i, data, priceMap))]}
        />
        <SummaryBar label="avg" value={formatNumber(avg, 2)} />
      </div>
    </Page>
  );
}
