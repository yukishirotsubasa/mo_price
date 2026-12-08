import { useMemo } from 'react';
import { DataTable } from '../components/DataTable';
import { SourceBadge } from '../components/SourceBadge';
import { useAppContext } from '../context/AppContext';
import { formatNumber } from '../lib/format';
import { farmingSeedLevels, gatherRows, isGathering, levelRangeText, type GatherRow } from '../lib/gatherRows';
import { isLevelShort, type SkillName } from '../lib/playerProfile';
import { hideMissingPriceFilter } from '../lib/profitFilters';
import { buildRecipes } from '../lib/recipes';
import type { TableFilter } from '../lib/tableFilters';
import { Page, itemCell } from './common';

// 沒有利潤，工具列只有「隱藏缺價格」；模組常數，引用穩定
const GATHER_FILTERS: TableFilter<GatherRow>[] = [hideMissingPriceFilter];
const DEFAULT_HIDDEN: number[] = [];

/**
 * gather 技能頁：列出 object_base 內該技能的採集物件，以目前玩家的技能等級算各產出的成功率，
 * 每次採集的期望產值與期望經驗。沒有材料成本與利潤。
 * Woodcutting、Mining、Fishing、Farming、Fungiculture 各自一頁，共用這個元件。
 */
export function GatherSkillPage({ skill, title }: { skill: SkillName; title: string }) {
  const { data, priceRows, activePlayer, t } = useAppContext();
  // 只收沒有 consumes 的配方；同技能有消耗材料的是製作（例如 fungiculture 的孢子製作），歸 craft 頁
  const recipes = useMemo(() => (data ? buildRecipes(data.objectBase).filter(isGathering) : []), [data]);
  const skillLevel = activePlayer.skills[skill];
  // farming 的需求等級在種子的 min_farming，不在 return 的 level
  const seedLevels = useMemo(
    () => (data && skill === 'farming' ? farmingSeedLevels(data.itemBase) : undefined),
    [data, skill],
  );
  const rows = useMemo(
    () => (data ? gatherRows(recipes, skill, data, priceRows, skillLevel, seedLevels) : []),
    [data, recipes, skill, priceRows, skillLevel, seedLevels],
  );
  if (!data) return null;
  return (
    <Page title={t(title)}>
      <DataTable
        headers={[t('Object'), t('Output'), t('level'), t('Output price'), t('Expected value'), t('Expected XP')]}
        rows={rows}
        storageKey={`tableHiddenColumns:gather-${skill}`}
        toolbar
        filters={GATHER_FILTERS}
        defaultHidden={DEFAULT_HIDDEN}
        rowKey={(row) => row.key}
        renderRow={(row: GatherRow) => {
          const { recipe, value } = row;
          const short = isLevelShort(activePlayer.skills, skill, row.levelRange?.min);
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
            // 只有低於最低需求等級才變色，不加文字；排序以最低值為準
            <span className={short ? 'level-short' : undefined} data-sort={row.levelRange ? row.levelRange.min : ''}>
              {levelRangeText(row.levelRange)}
            </span>,
            <div className="cell-list">
              {value.returns.map((entry, index) => (
                <span key={`${entry.itemId}-${index}`}>
                  {formatNumber(entry.sellPrice)} <SourceBadge source={entry.source} translate={t} itemId={entry.itemId} />
                </span>
              ))}
            </div>,
            <span data-sort={row.expectedValue ?? ''}>{row.expectedValue === null ? '—' : formatNumber(row.expectedValue, 2)}</span>,
            formatNumber(value.expectedXp, 2),
          ];
        }}
      />
    </Page>
  );
}
