import { useEffect, useMemo, useState } from 'react';
import { DataTable } from '../components/DataTable';
import { itemName } from '../components/ItemDisplay';
import { SourceBadge } from '../components/SourceBadge';
import { useAppContext } from '../context/AppContext';
import { keyWorthSummaryColumns } from '../lib/calculations';
import { asArray, formatNumber, percent } from '../lib/format';
import { Page, itemCell } from './common';
import { keyValueRows, keyWorthSummary } from './keyShared';

export function RareKeyPage() {
  const { data, sharedLists, priceRows, t } = useAppContext();
  const rareKeyObjectId = sharedLists?.rareKey.objectId;
  const targetObject = rareKeyObjectId === undefined ? undefined : data?.objectBase[rareKeyObjectId];
  const requirements = useMemo(() => {
    const map = new Map<number, any[]>();
    asArray<any>(targetObject?.params?.results).forEach((result) => {
      asArray<number>(result.requires_one_from).forEach((itemId) => {
        map.set(itemId, [...(map.get(itemId) ?? []), result]);
      });
    });
    return map;
  }, [targetObject]);
  const first = [...requirements.keys()][0];
  const [selected, setSelected] = useState<number | undefined>(first);
  useEffect(() => {
    if (selected === undefined && first !== undefined) setSelected(first);
  }, [first, selected]);
  const returns = useMemo(() => {
    const results = selected === undefined ? [] : requirements.get(selected) ?? [];
    return results.flatMap((result) =>
      asArray<any>(result.returns).filter((ret) => asArray<any>(ret.consumes).some((consume) => consume.id === selected)),
    );
  }, [requirements, selected]);
  const rows = useMemo(() => (data ? keyValueRows(data, returns, priceRows) : []), [data, returns, priceRows]);
  const summaryColumns = useMemo(
    () => (data ? keyWorthSummaryColumns(data, returns, priceRows) : []),
    [data, returns, priceRows],
  );
  if (!data || !sharedLists) return null;
  return (
    <Page title="Rare Key">
      <div className="stack">
        <div className="button-list">
          {[...requirements.keys()].map((itemId) => (
            // 各把鑰匙圖示相同，比照舊版用名稱當按鈕文字
            <button className={`button ${itemId === selected ? 'selected' : ''}`} type="button" key={itemId} aria-pressed={itemId === selected} onClick={() => setSelected(itemId)}>
              {itemName(itemId, data, t)}
            </button>
          ))}
        </div>
        {keyWorthSummary(summaryColumns)}
        <DataTable
          headers={[t('HP'), t('Image'), t('base chance'), t('real chance'), t('price')]}
          rows={rows}
          renderRow={(row) => [
            row.level,
            itemCell(data, t, row.itemId),
            percent(row.baseChance),
            percent(row.actualChance),
            <>
              {formatNumber(row.price)} <SourceBadge source={row.source} translate={t} itemId={row.itemId} />
            </>,
          ]}
        />
      </div>
    </Page>
  );
}
