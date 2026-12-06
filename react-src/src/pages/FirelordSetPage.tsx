import { useMemo, useState } from 'react';
import { DataTable } from '../components/DataTable';
import { PlanAccordion } from '../components/PlanAccordion';
import { useAppContext } from '../context/AppContext';
import { buildFirelordRows, type FirelordPlan, type FirelordState } from '../lib/calculations';
import { formatNumber, percent } from '../lib/format';
import { Page, itemCell } from './common';

export function FirelordSetPage() {
  const { data, sharedLists, priceRows, t } = useAppContext();
  // 二維設定攤平成按鈕順序；新版不需要複製舊版的換行
  const targetItemIds = (sharedLists?.firelordSet.targetItemRows ?? []).flat();
  const [selected, setSelected] = useState(targetItemIds[0]);
  const [firelordState, setFirelordState] = useState<FirelordState>({
    selectedPlans: {},
    useMarketPrice: {},
    selectedForgeFormula: {},
  });
  const firelordRows = useMemo(
    () => (data && sharedLists ? buildFirelordRows(data, selected, firelordState, sharedLists, priceRows) : []),
    [data, sharedLists, selected, firelordState, priceRows],
  );
  if (!data || !sharedLists) return null;
  const setSelectedPlan = (itemId: number, planIndex: number) => {
    setFirelordState((current) => ({
      ...current,
      selectedPlans: { ...current.selectedPlans, [itemId]: planIndex },
    }));
  };
  const setMarketToggle = (itemId: number, useMarketPrice: boolean) => {
    setFirelordState((current) => ({
      ...current,
      useMarketPrice: { ...current.useMarketPrice, [itemId]: useMarketPrice },
    }));
  };
  const setForgeFormula = (materialItemId: number, formulaId: number, planIndex: number) => {
    setFirelordState((current) => ({
      ...current,
      selectedPlans: { ...current.selectedPlans, [materialItemId]: planIndex },
      selectedForgeFormula: { ...current.selectedForgeFormula, [materialItemId]: formulaId },
    }));
  };

  const renderPlanLabel = (plan: FirelordPlan) => {
    if (!plan.combo) return '';
    return (
      <span>
        {itemCell(data, t, plan.combo[0])}
        {plan.combo[1] ? <> + {itemCell(data, t, 593)} * {plan.combo[1]}</> : null}
      </span>
    );
  };

  const renderPlanOptions = (row: (typeof firelordRows)[number]) => {
    if (!row.plans.length) return <span className="muted">No plans</span>;
    if (row.kind === 'forge') {
      // 比照舊版 addForgeFormulaRow：Materials / cost / Result 三欄（沒有 chance），所有公式直接列出，點選切換
      return (
        <table className="plan-table">
          <thead>
            <tr>
              <th>{t('Materials')}</th>
              <th>{t('cost')}</th>
              <th>{t('Result')}</th>
            </tr>
          </thead>
          <tbody>
            {row.plans.map((plan, planIndex) => (
              <tr
                className={`forge-formula-option ${planIndex === row.selectedPlanIndex ? 'is-selected' : ''}`}
                key={`${row.id}-${plan.formulaId}`}
                onClick={() => plan.formulaId && setForgeFormula(row.id, plan.formulaId, planIndex)}
              >
                <td>
                  {(plan.materials ?? []).map(([materialId, count], materialIndex) => (
                    <span key={materialId}>
                      {materialIndex > 0 ? ' + ' : ''}
                      {itemCell(data, t, materialId)}*{count}
                    </span>
                  ))}
                </td>
                <td>{formatNumber(plan.cost, 2)}</td>
                <td>{plan.resultItemId ? itemCell(data, t, plan.resultItemId) : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      );
    }
    return (
      <PlanAccordion
        key={row.id}
        plans={row.plans}
        selectedIndex={row.selectedPlanIndex}
        onSelect={(planIndex) => {
          setSelectedPlan(row.id, planIndex);
        }}
        renderPlan={(plan) => (
          <span className="cell-list">
            <span>{renderPlanLabel(plan)}</span>
            <span>
              {percent(plan.chance)} / {formatNumber(plan.cost, 2)}
            </span>
          </span>
        )}
      />
    );
  };

  return (
    <Page title="Firelord Set">
      <div className="stack">
        <div className="button-list">
          {targetItemIds.filter((id) => data.itemBase[id]).map((itemId) => (
            <button
              className={`button icon-button ${itemId === selected ? 'selected' : ''}`}
              type="button"
              key={itemId}
              onClick={() => setSelected(itemId)}
            >
              {itemCell(data, t, itemId)}
            </button>
          ))}
        </div>
        <DataTable
          headers={[t('market price'), t('Image'), t('level'), t('Bonuses'), t('price'), t('plan'), t('prod price'), t('prod'), t('prod id')]}
          rows={firelordRows}
          renderRow={(row) => {
            return [
              row.canUseMarketPrice ? (
                <label>
                  <input
                    type="checkbox"
                    checked={row.useMarketPrice}
                    onChange={(event) => setMarketToggle(row.id, event.target.checked)}
                  />{' '}
                  {formatNumber(row.marketPrice)}
                </label>
              ) : (
                formatNumber(row.marketPrice)
              ),
              itemCell(data, t, row.itemId),
              row.level,
              percent(row.bonus),
              formatNumber(row.price),
              renderPlanOptions(row),
              formatNumber(row.productPrice),
              itemCell(data, t, row.productId),
              row.productId,
            ];
          }}
        />
      </div>
    </Page>
  );
}
