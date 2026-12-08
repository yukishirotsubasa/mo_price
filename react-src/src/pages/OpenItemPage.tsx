import { useMemo, useState } from 'react';
import { DataTable } from '../components/DataTable';
import { SourceBadge } from '../components/SourceBadge';
import { SummaryBar } from '../components/SummaryBar';
import { useAppContext } from '../context/AppContext';
import { sequenceChanceRows } from '../lib/calculations';
import { asArray, formatNumber, percent } from '../lib/format';
import { buildPriceMap, resolveSellPrice } from '../data/priceStore';
import { Page, itemCell } from './common';

export function OpenItemPage() {
  const { data, sharedLists, priceRows, t } = useAppContext();
  const boxItemIds = sharedLists?.openItem.boxItemIds ?? [];
  const [selected, setSelected] = useState(boxItemIds[0]);
  const rows = useMemo(() => {
    if (!data) return [];
    const item = data.itemBase[selected] ?? data.itemBase.find((entry) => entry.b_i === selected);
    const returns = asArray<any>(item?.params?.results).flatMap((result) => asArray<any>(result.returns));
    const prices = buildPriceMap(priceRows);
    return sequenceChanceRows(returns).map(({ item: ret, actualChance, chance }) => ({
      itemId: ret.id,
      baseChance: chance,
      actualChance,
      ...resolveSellPrice(ret.id, data, prices),
    }));
  }, [data, selected, priceRows]);
  if (!data || !sharedLists) return null;
  const total = rows.reduce((sum, row) => sum + row.price * row.actualChance, 0);
  return (
    <Page title="Open Item">
      <div className="stack">
        <div className="button-list">
          {boxItemIds.filter((id) => data.itemBase[id]).map((id) => (
            <button className={`button icon-button ${id === selected ? 'selected' : ''}`} key={id} type="button" onClick={() => setSelected(id)}>
              {itemCell(data, t, id)}
            </button>
          ))}
        </div>
        <DataTable
          headers={[t('Image'), t('base chance'), t('real chance'), t('price')]}
          rows={rows}
          renderRow={(row) => [
            itemCell(data, t, row.itemId),
            percent(row.baseChance),
            percent(row.actualChance),
            <>
              {formatNumber(row.price)} <SourceBadge source={row.source} translate={t} itemId={row.itemId} />
            </>,
          ]}
        />
        <SummaryBar label="total" value={formatNumber(total, 2)} />
      </div>
    </Page>
  );
}
