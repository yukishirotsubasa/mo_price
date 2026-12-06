import { useMemo, useState } from 'react';
import { DataTable } from '../components/DataTable';
import { PlanAccordion } from '../components/PlanAccordion';
import { useAppContext } from '../context/AppContext';
import { enchantRows } from '../lib/calculations';
import { formatNumber, percent } from '../lib/format';
import { Page, itemCell } from './common';

export function EnchantPage() {
  const { data, priceRows, t } = useAppContext();
  // 選中的方案以 itemId 為鍵分開記錄，所以切換一列不會動到其他列；未選過的列預設第一個（期望成本最低）
  const [selectedPlans, setSelectedPlans] = useState<Record<number, number>>({});
  const rows = useMemo(() => (data ? enchantRows(data, priceRows) : []), [data, priceRows]);
  if (!data) return null;
  const luckyStoneId = 593;
  return (
    <Page title={t('Enchanting')}>
      <DataTable
        headers={[
          t('Id'),
          t('Image'),
          t('level'),
          t('Bonuses'),
          t('price'),
          t('plan'),
          t('prod price'),
          t('prod'),
          t('prod id'),
        ]}
        rows={rows}
        renderRow={(row) => {
          const selectedIndex = row.plans[selectedPlans[row.itemId] ?? 0] ? selectedPlans[row.itemId] ?? 0 : 0;
          const planLabel = (plan: (typeof row.plans)[number]) => (
            <span>
              {itemCell(data, t, plan.combo[0])}
              {plan.combo[1] ? (
                <>
                  {' + '}
                  {itemCell(data, t, luckyStoneId)} * {plan.combo[1]}
                </>
              ) : null}
            </span>
          );
          return [
            row.itemId,
            itemCell(data, t, row.itemId),
            row.level,
            percent(row.bonus),
            formatNumber(row.price),
            <PlanAccordion
              key={row.itemId}
              plans={row.plans}
              selectedIndex={selectedIndex}
              onSelect={(planIndex) => setSelectedPlans((current) => ({ ...current, [row.itemId]: planIndex }))}
              renderPlan={(plan) => (
                <span>
                  {planLabel(plan)} / {percent(plan.chance)} / {formatNumber(plan.expectedCost, 2)}
                </span>
              )}
            />,
            formatNumber(row.productPrice),
            itemCell(data, t, row.productId),
            row.productId,
          ];
        }}
      />
    </Page>
  );
}
