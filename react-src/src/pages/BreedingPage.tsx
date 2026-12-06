import { useMemo, useState } from 'react';
import { DataTable } from '../components/DataTable';
import { LevelCell } from '../components/LevelCell';
import { PlanAccordion } from '../components/PlanAccordion';
import { profitCell } from '../components/ProfitCell';
import { useAppContext } from '../context/AppContext';
import { breedingPlanProfit, breedingRows } from '../lib/calculations';
import { formatNumber, percent } from '../lib/format';
import { hideMissingPriceFilter, profitableOnlyFilter, type ProfitFilterRow } from '../lib/profitFilters';
import type { TableFilter } from '../lib/tableFilters';
import { buildPriceMap, getMaterialPrice } from '../data/priceStore';
import { Page, itemCell } from './common';

export function BreedingPage() {
  const { data, priceRows, t } = useAppContext();
  // 每列各自記住選到的 adjustment；未選過的用該列期望值最高的方案（舊版預設顯示 bestPlan）
  const [selectedPlans, setSelectedPlans] = useState<Record<string, number>>({});
  const rows = useMemo(() => (data ? breedingRows(data, priceRows) : []), [data, priceRows]);
  const priceMap = useMemo(() => buildPriceMap(priceRows), [priceRows]);
  type BreedingTableRow = (typeof rows)[number];
  // 利潤依「目前所選方案」；沒有方案的列利潤為空值
  const profitOf = (row: BreedingTableRow, selected: Record<string, number>): ProfitFilterRow => {
    const plan = row.plans[selected[row.key] ?? row.bestPlanIndex] ?? row.plans[row.bestPlanIndex];
    if (!plan) return { profit: null, missingPrice: false };
    const { profit, missingPrice } = breedingPlanProfit(row, plan);
    return { profit, missingPrice };
  };
  // 工具列開關要看所選方案的利潤，所以篩選條件跟著選取狀態重建
  const filters = useMemo<TableFilter<BreedingTableRow>[]>(
    () =>
      [profitableOnlyFilter, hideMissingPriceFilter].map((filter) => ({
        ...filter,
        predicate: (row) => filter.predicate(profitOf(row, selectedPlans), 0),
      })),
    // profitOf 只讀取參數，不依賴元件狀態
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedPlans],
  );
  if (!data) return null;
  // 比照舊版 generateParentInfo：寵物圖片 / 保險成本（便宜時加 ✓）/ 食物與每條消耗量
  const parentCell = (parent: (typeof rows)[number]['parent1']) => {
    const itemId = parent.params?.item_id;
    const insurance = (parent.params?.insurance_cost ?? [0, 0]) as number[];
    const itemPrice = itemId ? getMaterialPrice(itemId, data.itemBase, priceMap) : 0;
    const cheap = insurance[0] < itemPrice * 0.25;
    const eatInterval = Number(parent.params?.eat_interval) || 1;
    const eats = Object.entries((parent.params?.eats ?? {}) as Record<string, number>);
    return (
      <div className="parent-info">
        <div className="pet-name">{itemId ? itemCell(data, t, itemId) : t(parent.name || 'Unknown Pet')}</div>
        <div className="insurance-cost">
          {cheap ? '✓ ' : ''}
          {insurance[0]} coins / {insurance[1]} mos
        </div>
        {eats.length ? (
          <div className="food-list">
            {eats.map(([foodId, value]) => (
              <span className="food-item" key={foodId}>
                {itemCell(data, t, Number(foodId))}({(Number(value) * eatInterval).toFixed(2)} min)
              </span>
            ))}
          </div>
        ) : null}
      </div>
    );
  };
  const renderPlans = (row: (typeof rows)[number]) => {
    if (!row.plans.length) return <span className="muted">{t('no available plans')}</span>;
    return (
      <PlanAccordion
        key={row.key}
        plans={row.plans}
        selectedIndex={selectedPlans[row.key] ?? row.bestPlanIndex}
        onSelect={(planIndex) => setSelectedPlans((current) => ({ ...current, [row.key]: planIndex }))}
        renderPlan={(plan) => (
          <span className="cell-list">
            <span>+{plan.adjustment}</span>
            {plan.returns.map((ret, returnIndex) => {
              const pet = data.pets[ret.petId];
              return (
                <span key={`${row.key}-${plan.adjustment}-${ret.petId}-${returnIndex}`}>
                  {pet?.params?.item_id ? itemCell(data, t, pet.params.item_id) : `Pet ${ret.petId}`}{' '}
                  {percent(ret.actualChance)} / {formatNumber(ret.expectedValue, 2)}
                </span>
              );
            })}
            <span>= {formatNumber(plan.totalValue, 2)}</span>
          </span>
        )}
      />
    );
  };
  return (
    <Page title={t('Breeding')}>
      <DataTable
        headers={[
          t('level'),
          `${t('Parent')}1`,
          `${t('Parent')}2`,
          t('plan'),
          t('cost'),
          t('Profit'),
          t('one bar'),
          t('Full'),
          t('comp'),
          t('experience'),
        ]}
        rows={rows}
        filters={filters}
        renderRow={(row) => [
          <LevelCell level={row.level} skill="breeding" />,
          parentCell(row.parent1),
          parentCell(row.parent2),
          renderPlans(row),
          // 比照舊版 cost-formula：每項一行（✓ 表示取保險價），最後一行 =總和
          <div className="cost-formula">
            {row.costParts.map((part, partIndex) => (
              <div className="cost-line" key={partIndex}>
                {part.kind === 'base'
                  ? `${part.insurance ? '✓ ' : ''}${formatNumber(part.value)}`
                  : `${formatNumber(part.unitCost)}*${part.quantity}`}
              </div>
            ))}
            <div className="cost-result">={formatNumber(row.cost)}</div>
          </div>,
          profitCell(profitOf(row, selectedPlans).profit),
          row.oneBar,
          row.full,
          row.comp,
          row.exp,
        ]}
      />
    </Page>
  );
}
