import { useMemo } from 'react';
import { DataTable } from '../components/DataTable';
import { LevelCell } from '../components/LevelCell';
import { MaterialDetailCell } from '../components/MaterialDetailCell';
import { profitCell, profitPerXpCell } from '../components/ProfitCell';
import { SourceBadge } from '../components/SourceBadge';
import { useAppContext } from '../context/AppContext';
import { craftRows, type CraftRow } from '../lib/craftRows';
import { formatNumber } from '../lib/format';
import type { SkillName } from '../lib/playerProfile';
import { profitFilters } from '../lib/profitFilters';
import { buildRecipes, type Recipe } from '../lib/recipes';
import type { TableFilter } from '../lib/tableFilters';
import type { ReleaseData } from '../types';
import { Page, itemCell, materialList } from './common';

// 欄位都是預設顯示；使用者可從欄位選單關掉
const DEFAULT_HIDDEN: number[] = [];

/**
 * craft 技能頁：列出 object_base 內該技能的配方，以目前玩家的技能等級算成功率，
 * 每次動作的材料成本、期望產值、淨利、期望經驗與每經驗花費。
 * Jewelry、Alchemy、Cooking、Wizardry、Fungiculture 各自一頁，共用這個元件。
 */
export function CraftSkillPage({
  skill,
  title,
  getRecipes,
  filters = profitFilters,
}: {
  skill: SkillName;
  title: string;
  /** 自訂這一頁的配方列（例如 Fungiculture 的製作加種植），沒有時為 object_base 的全部配方；傳入的函式請保持穩定（模組常數） */
  getRecipes?: (data: ReleaseData) => Recipe[];
  /** 工具列開關；沒有時為利潤頁共用的兩個。傳入的陣列請保持穩定（模組常數） */
  filters?: TableFilter<CraftRow>[];
}) {
  const { data, priceRows, activePlayer, t } = useAppContext();
  const recipes = useMemo(() => {
    if (!data) return [];
    return getRecipes ? getRecipes(data) : buildRecipes(data.objectBase);
  }, [data, getRecipes]);
  const skillLevel = activePlayer.skills[skill];
  const rows = useMemo(
    () => (data ? craftRows(recipes, skill, data, priceRows, skillLevel) : []),
    [data, recipes, skill, priceRows, skillLevel],
  );
  if (!data) return null;
  return (
    <Page title={t(title)}>
      <DataTable
        headers={[
          t('Object'),
          t('Output'),
          t('level'),
          t('pattern'),
          t('Material cost'),
          t('Output price'),
          t('Expected value'),
          t('Profit'),
          t('Expected XP'),
          t('Cost per XP'),
        ]}
        rows={rows}
        storageKey={`tableHiddenColumns:craft-${skill}`}
        toolbar
        filters={filters}
        defaultHidden={DEFAULT_HIDDEN}
        rowKey={(row) => row.key}
        renderRow={(row: CraftRow) => {
          const { recipe, value } = row;
          return [
            t(recipe.objectName),
            <div className="cell-list">
              {recipe.returns.map((entry, index) => (
                <span key={`${entry.id}-${index}`}>
                  {itemCell(data, t, entry.id)}
                  {entry.count > 1 ? ` * ${entry.count}` : ''} ({row.chanceTexts[index]})
                </span>
              ))}
            </div>,
            <div className="cell-list" data-sort={row.levelRange ? row.levelRange.min : ''}>
              {recipe.returns.map((entry, index) => (
                <span key={`${entry.id}-${index}`}>
                  <LevelCell level={entry.level} skill={skill} />
                </span>
              ))}
            </div>,
            <MaterialDetailCell data={data} translate={t} materials={value.materials}>
              {recipe.consumes.length
                ? materialList(data, t, recipe.consumes.map((item) => [item.id, item.count] as [number, number]))
                : null}
            </MaterialDetailCell>,
            formatNumber(value.materialCost, 2),
            <div className="cell-list">
              {value.returns.map((entry, index) => (
                <span key={`${entry.itemId}-${index}`}>
                  {formatNumber(entry.sellPrice)} <SourceBadge source={entry.source} translate={t} itemId={entry.itemId} />
                </span>
              ))}
            </div>,
            formatNumber(value.expectedValue, 2),
            profitCell(row.profit),
            formatNumber(value.expectedXp, 2),
            profitPerXpCell(row.profitPerXp),
          ];
        }}
      />
    </Page>
  );
}
