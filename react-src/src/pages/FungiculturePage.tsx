import { hasConsumes, type CraftRow } from '../lib/craftRows';
import { plantingRecipes } from '../lib/plantingRecipes';
import { profitFilters } from '../lib/profitFilters';
import { buildRecipes } from '../lib/recipes';
import type { TableFilter } from '../lib/tableFilters';
import type { ReleaseData } from '../types';
import { CraftSkillPage } from './CraftSkillPage';

/**
 * 孢子製作（消耗蘑菇）加上孢子種植（消耗孢子）。沒有 consumes 的 fungiculture 配方是採集，歸 gather/mushroom 頁。
 * 模組常數，讓元件的 useMemo 依賴穩定。
 */
const fungicultureRecipes = (data: ReleaseData) => {
  const all = buildRecipes(data.objectBase);
  return [...all.filter(hasConsumes), ...plantingRecipes(all, data.itemBase)];
};

// 兩個開關同一 group（彼此為或），標籤用官方 key
const FILTERS: TableFilter<CraftRow>[] = [
  { id: 'make', label: 'Make', group: 'kind', predicate: (row) => !row.recipe.planting },
  { id: 'planting', label: 'Add spore', group: 'kind', predicate: (row) => row.recipe.planting === true },
  ...profitFilters,
];

export function FungiculturePage() {
  return <CraftSkillPage skill="fungiculture" title="Fungiculture" getRecipes={fungicultureRecipes} filters={FILTERS} />;
}
