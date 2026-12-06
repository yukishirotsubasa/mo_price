import { useMemo } from 'react';
import { DataTable } from '../components/DataTable';
import { LevelCell } from '../components/LevelCell';
import { MaterialDetailCell } from '../components/MaterialDetailCell';
import { profitCell, profitPerXpCell } from '../components/ProfitCell';
import { SourceBadge } from '../components/SourceBadge';
import { useAppContext } from '../context/AppContext';
import { forgeCostRows } from '../lib/calculations';
import { buildRecipes, evaluateRecipe, recipeChanceText, recipeLevelRange, type Recipe, type RecipeValue } from '../lib/recipes';
import { buildPriceMap } from '../data/priceStore';
import { formatNumber, percent } from '../lib/format';
import { profitFilters } from '../lib/profitFilters';
import { Page, itemCell, materialList } from './common';

type ForgingRow = ReturnType<typeof forgeCostRows>[number];

// Id 欄（索引 0）預設隱藏，可從欄位選單打開
const DEFAULT_HIDDEN = [0];

interface FurnaceRow {
  recipe: Recipe;
  value: RecipeValue;
  profit: number | null;
  missingPrice: boolean;
}

const FURNACE_DEFAULT_HIDDEN: number[] = [];

/** Furnace、Magma Furnace 的冶煉表：object_base 的 forging 配方，每次動作計算，不與主表混在一起 */
function FurnaceTable() {
  const { data, priceRows, activePlayer, t } = useAppContext();
  const recipes = useMemo(() => (data ? buildRecipes(data.objectBase).filter((recipe) => recipe.skill === 'forging') : []), [data]);
  const forgingLevel = activePlayer.skills.forging;
  const rows = useMemo<FurnaceRow[]>(() => {
    if (!data) return [];
    const prices = buildPriceMap(priceRows);
    return recipes.map((recipe) => {
      const value = evaluateRecipe(recipe, data, prices, forgingLevel);
      return { recipe, value, profit: value.profit, missingPrice: value.missingPrice };
    });
  }, [data, recipes, priceRows, forgingLevel]);
  if (!data) return null;
  return (
    <section className="stack">
      <h2>{t('Furnace smelting')}</h2>
      <DataTable
        headers={[
          t('Object'),
          t('Output'),
          t('level'),
          t('pattern'),
          t('Material cost'),
          t('Chance'),
          t('Output price'),
          t('Expected value'),
          t('Profit'),
          t('Expected XP'),
          t('Cost per XP'),
        ]}
        rows={rows}
        storageKey="tableHiddenColumns:forging-cost:furnace"
        toolbar
        filters={profitFilters}
        defaultHidden={FURNACE_DEFAULT_HIDDEN}
        rowKey={(row) => `${row.recipe.objectIndex}-${row.recipe.resultIndex}`}
        renderRow={({ recipe, value }) => {
          const range = recipeLevelRange(recipe);
          return [
            t(recipe.objectName),
            <div className="cell-list">
              {recipe.returns.map((entry, index) => (
                <span key={`${entry.id}-${index}`}>
                  {itemCell(data, t, entry.id)}
                  {entry.count > 1 ? ` * ${entry.count}` : ''}
                </span>
              ))}
            </div>,
            range ? (
              <span>
                <LevelCell level={range.min} skill="forging" />
                {range.max > range.min ? `~${range.max}` : ''}
              </span>
            ) : (
              ''
            ),
            <MaterialDetailCell data={data} translate={t} materials={value.materials}>
              {recipe.consumes.length ? materialList(data, t, recipe.consumes.map((item) => [item.id, item.count] as [number, number])) : null}
            </MaterialDetailCell>,
            formatNumber(value.materialCost, 2),
            <div className="cell-list">
              {recipe.returns.map((entry, index) => (
                <span key={`${entry.id}-${index}`}>{recipeChanceText(entry, forgingLevel)}</span>
              ))}
            </div>,
            <div className="cell-list">
              {value.returns.map((entry, index) => (
                <span key={`${entry.itemId}-${index}`}>
                  {formatNumber(entry.sellPrice)} <SourceBadge source={entry.source} translate={t} itemId={entry.itemId} />
                </span>
              ))}
            </div>,
            formatNumber(value.expectedValue, 2),
            profitCell(value.profit),
            formatNumber(value.expectedXp, 2),
            profitPerXpCell(value.profitPerXp),
          ];
        }}
      />
    </section>
  );
}

export function ForgingCostPage() {
  const { data, priceRows, t } = useAppContext();
  const rows = useMemo(() => (data ? forgeCostRows(data, priceRows) : []), [data, priceRows]);
  if (!data) return null;
  return (
    <Page title="Forging Cost">
      <DataTable
        headers={[
          t('Id'),
          t('Image'),
          t('level'),
          t('pattern'),
          t('material price'),
          t('Chance'),
          t('cost'),
          t('sell price'),
          t('Profit'),
          t('Expected XP'),
          t('Cost per XP'),
        ]}
        rows={rows}
        filters={profitFilters}
        defaultHidden={DEFAULT_HIDDEN}
        renderRow={(row: ForgingRow) => [
          row.id,
          itemCell(data, t, row.itemId),
          row.levelSkill ? <LevelCell level={Number(row.level)} skill={row.levelSkill} /> : row.level,
          <MaterialDetailCell data={data} translate={t} materials={row.materialLines}>
            {materialList(data, t, row.materials)}
          </MaterialDetailCell>,
          formatNumber(row.materialPrice),
          percent(row.chance),
          formatNumber(row.cost, 2),
          <span data-sort={row.sellPrice}>
            {formatNumber(row.sellPrice)} <SourceBadge source={row.sellSource} translate={t} itemId={row.itemId} />
          </span>,
          profitCell(row.profit),
          formatNumber(row.expectedXp, 2),
          profitPerXpCell(row.profitPerXp),
        ]}
      />
      <FurnaceTable />
    </Page>
  );
}
