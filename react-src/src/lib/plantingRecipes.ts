import type { ReleaseData } from '../types';
import { hasConsumes } from './craftRows';
import type { Recipe } from './recipes';

/**
 * 孢子種植：孢子物品 `item_base[].params.fungiculture_id` 指向 object_base 的蘑菇物件，`min_fungiculture` 是種植需求等級。
 * 一列 = 消耗 1 個孢子，得到該蘑菇物件的採收產出與經驗。木屑田（Sawdust）可重複使用，不計成本。
 * 依蘑菇物件索引排序（與 gather/mushroom 頁同序）。
 */
export function plantingRecipes(recipes: Recipe[], itemBase: ReleaseData['itemBase']): Recipe[] {
  const mushrooms = new Map(
    recipes
      .filter((recipe) => recipe.skill === 'fungiculture' && !hasConsumes(recipe))
      .map((recipe) => [recipe.objectIndex, recipe]),
  );
  return itemBase
    .flatMap((item, index): Recipe[] => {
      const mushroom = mushrooms.get(Number(item?.params?.fungiculture_id));
      if (!mushroom) return [];
      const minLevel = Number(item.params?.min_fungiculture);
      return [
        {
          ...mushroom,
          planting: true,
          consumes: [{ id: Number(item.b_i ?? index), count: 1 }],
          returns: mushroom.returns.map((entry) => ({
            ...entry,
            level: Number.isFinite(minLevel) ? minLevel : entry.level,
          })),
        },
      ];
    })
    .sort((a, b) => a.objectIndex - b.objectIndex);
}
