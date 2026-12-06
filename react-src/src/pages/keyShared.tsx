import { DataTable } from '../components/DataTable';
import { keyWorthSummaryColumns } from '../lib/calculations';
import { buildPriceMap, getItemSellPrice } from '../data/priceStore';
import { type PriceRow, type ReleaseData } from '../types';

export function keyValueRows(data: ReleaseData, returns: any[], priceRows: PriceRow[]) {
  const prices = buildPriceMap(priceRows);
  let cumulative = 1;
  return returns.map((ret) => {
    const actualChance = cumulative * Number(ret.base_chance ?? 0);
    cumulative *= 1 - Number(ret.base_chance ?? 0);
    return {
      level: ret.level,
      itemId: ret.id,
      baseChance: Number(ret.base_chance ?? 0),
      actualChance,
      price: getItemSellPrice(ret.id, data, prices),
    };
  });
}

/**
 * 期望值彙總表：一列數值，欄序與分組順序相同，放在明細表之前（舊版 valueTableContainer 的位置）。
 * 欄位由 keyWorthSummaryColumns 算好，這裡只負責呈現。
 */
export function keyWorthSummary(columns: ReturnType<typeof keyWorthSummaryColumns>) {
  if (!columns.length) return null;
  return (
    <DataTable
      headers={columns.map((column) => `Level ${String(column.level)}`)}
      rows={[columns]}
      renderRow={(row) => row.map((column) => column.total.toFixed(2))}
    />
  );
}
