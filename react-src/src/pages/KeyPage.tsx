import { useMemo, useState } from 'react';
import { DataTable } from '../components/DataTable';
import { SourceBadge } from '../components/SourceBadge';
import { useAppContext } from '../context/AppContext';
import { keyWorthSummaryColumns } from '../lib/calculations';
import { asArray, formatNumber, percent } from '../lib/format';
import { Page, itemCell } from './common';
import { keyValueRows, keyWorthSummary } from './keyShared';

export function KeyPage() {
  const { data, sharedLists, priceRows, t } = useAppContext();
  const keyObjectIds = sharedLists?.keyWorth.objectIds ?? [];
  const [selected, setSelected] = useState(keyObjectIds[0]);
  const returns = useMemo(() => {
    if (!data) return [];
    const object = data.objectBase.find((entry) => entry?.b_i === selected) ?? data.objectBase[selected];
    return asArray<any>(object?.params?.results).flatMap((result) => asArray<any>(result.returns));
  }, [data, selected]);
  const rows = useMemo(() => (data ? keyValueRows(data, returns, priceRows) : []), [data, returns, priceRows]);
  // Key Worth 排除 shared_lists.json 的 excludedLevels（13 / 132），Rare Key 不排除：舊版兩頁既有的差異
  const summaryColumns = useMemo(
    () => (data && sharedLists ? keyWorthSummaryColumns(data, returns, priceRows, sharedLists.keyWorth.excludedLevels) : []),
    [data, sharedLists, returns, priceRows],
  );
  if (!data || !sharedLists) return null;
  return (
    <Page title="Key Worth">
      <div className="stack">
        <div className="button-list">
          {keyObjectIds.map((id) => (
            <button className={`button ${id === selected ? 'selected' : ''}`} type="button" key={id} onClick={() => setSelected(id)}>
              {t(String((data.objectBase.find((entry) => entry?.b_i === id) ?? data.objectBase[id])?.name ?? id))}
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
