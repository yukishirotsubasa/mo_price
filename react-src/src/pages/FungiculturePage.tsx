import type { Recipe } from '../lib/recipes';
import { CraftSkillPage } from './CraftSkillPage';

/** 只收孢子製作（消耗蘑菇）；沒有 consumes 的 fungiculture 配方是採集，歸 gather/fungiculture 頁。模組常數，讓元件的 useMemo 依賴穩定 */
const isSporeCrafting = (recipe: Recipe) => recipe.consumes.length > 0;

export function FungiculturePage() {
  return <CraftSkillPage skill="fungiculture" title="Fungiculture" include={isSporeCrafting} />;
}
