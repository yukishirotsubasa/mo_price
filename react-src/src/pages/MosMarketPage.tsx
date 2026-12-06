import { useMemo } from 'react';
import { DataTable } from '../components/DataTable';
import { useAppContext } from '../context/AppContext';
import { asArray, formatNumber } from '../lib/format';
import { buildPriceMap, getItemSellPrice } from '../data/priceStore';
import { Page, itemCell } from './common';

export function MosMarketPage() {
  const { data, priceRows, t } = useAppContext();
  const priceMap = useMemo(() => buildPriceMap(priceRows), [priceRows]);
  if (!data) return null;
  const rows = data.itemPacks.filter((pack) => pack.enabled !== false && Number(pack.price_mos) > 0);
  return (
    <Page title="MOS Market">
      <DataTable
        headers={[t('Name'), t('Item'), t('mos'), t('price'), t('worth')]}
        rows={rows}
        renderRow={(pack) => {
          const total = asArray<any>(pack.items).reduce((sum, item) => sum + getItemSellPrice(item.id, data, priceMap) * Number(item.count ?? 1), 0);
          return [
            t(String(pack.name ?? '')),
            <div className="cell-list">
              {asArray<any>(pack.items).map((item) => (
                <span key={`${pack.name}-${item.id}`}>
                  {itemCell(data, t, item.id)} * {item.count}
                </span>
              ))}
            </div>,
            formatNumber(pack.price_mos),
            formatNumber(total),
            formatNumber(total / Number(pack.price_mos), 2),
          ];
        }}
      />
    </Page>
  );
}
