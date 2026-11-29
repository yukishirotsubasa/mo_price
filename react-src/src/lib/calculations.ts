import type { CarpentryFormula, Formula, ItemBaseItem, ReleaseData, SharedLists } from '../types';
import { getItemSellPrice, getMaterialPrice, readPriceRows } from '../data/priceStore';

export function flattenPattern(pattern: Formula['pattern']) {
  const counts = new Map<number, number>();
  if (!Array.isArray(pattern)) return counts;
  pattern.flat().forEach((id) => {
    const numericId = Number(id);
    if (Number.isFinite(numericId) && numericId !== -1) {
      counts.set(numericId, (counts.get(numericId) ?? 0) + 1);
    }
  });
  return counts;
}

export function itemLevelFromParams(params: Record<string, any> = {}) {
  return Math.max(
    0,
    Number(params.min_accuracy) || 0,
    Number(params.min_archery) || 0,
    Number(params.min_defense) || 0,
    Number(params.min_health) || 0,
    Number(params.min_magic) || 0,
    Number(params.min_strength) || 0,
  );
}

export function sequenceChanceRows<T extends { base_chance?: number; chance?: number }>(items: T[]) {
  let cumulative = 1;
  return items.map((item) => {
    const chance = Number(item.base_chance ?? item.chance ?? 0);
    const actualChance = cumulative * chance;
    cumulative *= 1 - chance;
    return { item, chance, actualChance };
  });
}

export function forgeCostRows(data: ReleaseData) {
  const rows = readPriceRows();
  return Object.entries(data.forgeFormulas).flatMap(([id, formula]) => {
    if (!formula || formula.chance === 0) return [];
    const materials = [...flattenPattern(formula.pattern).entries()];
    const materialPrice = materials.reduce(
      (sum, [itemId, count]) => sum + getMaterialPrice(itemId, data.itemBase, rows) * count,
      0,
    );
    const chance = Number(formula.chance ?? 0);
    return [
      {
        id,
        itemId: formula.item_id,
        level: formula.level ?? formula.fletching_level ?? formula.wizardry_level ?? '',
        materials,
        materialPrice,
        chance,
        cost: chance > 0 ? materialPrice / chance : Infinity,
        sellPrice: getItemSellPrice(formula.item_id, data, rows),
      },
    ];
  });
}

export function carpentryAll(formulas: ReleaseData['carpentryFormulas']) {
  return [
    ...(formulas.floors ?? []),
    ...(formulas.furniture ?? []),
    ...(formulas.walls ?? []),
  ] as CarpentryFormula[];
}

export function carpentryCostRows(data: ReleaseData) {
  const rows = readPriceRows();
  return carpentryAll(data.carpentryFormulas).map((formula) => {
    const materials = formula.consumes ?? [];
    const cost = materials.reduce((sum, material) => {
      return sum + getMaterialPrice(material.id, data.itemBase, rows) * material.count;
    }, 0);
    return {
      itemId: formula.item_id,
      level: formula.level ?? '',
      materials: materials.map((m) => [m.id, m.count] as [number, number]),
      cost,
      sellPrice: getItemSellPrice(formula.item_id, data, rows),
    };
  });
}

/**
 * @param exceptionFormulaIds 不可分解的 FORGE_FORMULAS key，來自 config/shared_lists.json
 */
export function recycleRows(data: ReleaseData, exceptionFormulaIds: number[]) {
  const rows = readPriceRows();
  const exceptions = new Set(exceptionFormulaIds);
  return Object.entries(data.forgeFormulas).flatMap(([id, formula]) => {
    const item = data.itemBase[formula.item_id] ?? data.itemBase.find((entry) => entry.b_i === formula.item_id);
    if (exceptions.has(Number(id)) || formula.only_smelt || item?.params?.no_smelt) return [];
    const materials = [...flattenPattern(formula.pattern).entries()];
    const materialWorth = materials.reduce(
      (sum, [itemId, count]) => sum + getItemSellPrice(itemId, data, rows) * count,
      0,
    );
    const chance = formula.recycle_chance ?? 0.5;
    return [
      {
        id,
        itemId: formula.item_id,
        level: formula.level ?? formula.fletching_level ?? formula.wizardry_level ?? '',
        materials,
        chance,
        price: getMaterialPrice(formula.item_id, data.itemBase, rows),
        worth: materialWorth * chance,
      },
    ];
  });
}

export function getEnchantingPlans(slot: number, level: number, forge: ReleaseData['forge'], itemBase: ItemBaseItem[]) {
  const luckyStoneId = 593;
  const luckyStonePrice = getMaterialPrice(luckyStoneId, itemBase);
  let chancesToUse: Record<string, (level: number) => number> | null = null;
  if (slot === 1) chancesToUse = forge.enchantingChancesCapes as any;
  else if (slot === 4) chancesToUse = forge.enchantingChancesWeapon as any;
  else if (slot === 7 || slot === 8) chancesToUse = forge.enchantingChancesJewelry as any;
  else if ([0, 2, 3, 5, 6, 11].includes(slot)) chancesToUse = forge.enchantingChancesArmor as any;
  if (!chancesToUse) return [];

  const byProbability = new Map<number, { combo: [number, number]; probability: number; cost: number }>();
  Object.entries(chancesToUse).forEach(([scrollId, chanceFunction]) => {
    if (typeof chanceFunction !== 'function') return;
    const scrollPrice = getMaterialPrice(Number(scrollId), itemBase);
    const baseProbability = chanceFunction(level);
    for (let luckyCount = 0; luckyCount <= 3; luckyCount += 1) {
      const probability = Number((baseProbability + luckyCount * 0.1).toFixed(2));
      const cost = scrollPrice + luckyStonePrice * luckyCount;
      const existing = byProbability.get(probability);
      if (!existing || cost < existing.cost) {
        byProbability.set(probability, { combo: [Number(scrollId), luckyCount], probability, cost });
      }
    }
  });

  const sorted = [...byProbability.values()].sort((a, b) => {
    if (b.probability !== a.probability) return b.probability - a.probability;
    return a.cost - b.cost;
  });

  const filtered = [];
  let minHigherCost = Infinity;
  for (const plan of sorted) {
    if (plan.cost > minHigherCost) continue;
    filtered.push(plan);
    minHigherCost = Math.min(minHigherCost, plan.cost);
  }
  return filtered;
}

export function enchantRows(data: ReleaseData) {
  const rows = readPriceRows();
  return data.itemBase.flatMap((item, index) => {
    const params = item?.params;
    if (!params?.enchant_id) return [];
    let slot = Number(params.slot);
    if (slot === 3 && item.b_t === 3) slot = 7;
    const level = itemLevelFromParams(params);
    const price = getMaterialPrice(item.b_i ?? index, data.itemBase, rows);
    const plans = getEnchantingPlans(slot, level, data.forge, data.itemBase)
      .map((plan) => {
        const chance = Math.min(1, plan.probability + (Number(params.enchant_bonus) || 0));
        return {
          ...plan,
          chance,
          expectedCost: chance > 0 ? (plan.cost + price) / chance : Infinity,
        };
      })
      .sort((a, b) => a.expectedCost - b.expectedCost);
    if (!plans.length) return [];
    return [
      {
        itemId: item.b_i ?? index,
        level,
        bonus: Number(params.enchant_bonus) || 0,
        price,
        productId: Number(params.enchant_id),
        productPrice: getItemSellPrice(Number(params.enchant_id), data, rows),
        plans,
      },
    ];
  });
}

/**
 * @param hideNameKeywords boss / rare / elite 三個開關對應的名稱關鍵字，來自 config/shared_lists.json
 */
export function monsterWorthRows(
  data: ReleaseData,
  filters: { boss: boolean; rare: boolean; elite: boolean },
  hideNameKeywords: string[],
) {
  const rows = readPriceRows();
  const [bossKeyword, rareKeyword, eliteKeyword] = hideNameKeywords;
  return data.npcBase
    .filter((monster) => {
      const drops = monster.params?.drops ?? [];
      if (!drops.length) return false;
      const name = monster.name.toLowerCase();
      if (filters.boss && name.includes(bossKeyword)) return false;
      if (filters.rare && name.includes(rareKeyword)) return false;
      if (filters.elite && name.includes(eliteKeyword)) return false;
      return true;
    })
    .map((monster) => {
      const dropRows = sequenceChanceRows(monster.params?.drops ?? []).map(({ item, actualChance }) => {
        const price = getItemSellPrice(item.id, data, rows);
        return { itemId: item.id, actualChance, price, worth: price * actualChance };
      });
      const worth = dropRows.reduce((sum, drop) => sum + drop.worth, 0);
      return { monster, drops: dropRows, worth };
    })
    .sort((a, b) => b.worth - a.worth);
}

export function enchantChain(startItemId: number, itemBase: ItemBaseItem[]) {
  const chain: number[] = [];
  const seen = new Set<number>();
  let current = startItemId;
  while (current && !seen.has(current)) {
    const item = itemBase[current] ?? itemBase.find((entry) => entry.b_i === current);
    if (!item) break;
    seen.add(current);
    chain.push(current);
    current = Number(item.params?.enchant_id);
    if (!current) break;
  }
  return chain;
}

export interface FirelordState {
  selectedPlans: Record<number, number | undefined>;
  useMarketPrice: Record<number, boolean | undefined>;
  selectedForgeFormula: Record<number, number | undefined>;
}

export interface FirelordPlan {
  kind: 'enchant' | 'forge';
  combo?: [number, number];
  formulaId?: number;
  resultItemId?: number;
  materials?: Array<[number, number]>;
  chance: number;
  cost: number;
}

export interface FirelordRow {
  kind: 'enchant' | 'forge';
  id: number;
  itemId: number;
  level: number;
  bonus: number;
  price: number;
  marketPrice: number;
  canUseMarketPrice: boolean;
  useMarketPrice: boolean;
  productId: number;
  productPrice: number;
  plans: FirelordPlan[];
  selectedPlanIndex: number;
  formulaIds?: number[];
  selectedFormulaId?: number;
}

function findItem(itemBase: ItemBaseItem[], itemId: number) {
  return itemBase[itemId] ?? itemBase.find((item) => item?.b_i === itemId);
}

function itemSlot(item: ItemBaseItem) {
  let slot = Number(item.params?.slot);
  if (slot === 3 && item.b_t === 3) slot = 7;
  return slot;
}

function clampIndex(index: number | undefined, length: number) {
  if (!Number.isFinite(index) || index === undefined) return 0;
  if (index < 0) return 0;
  if (index >= length) return Math.max(0, length - 1);
  return index;
}

function filterEnchantPlans(plans: FirelordPlan[]) {
  const bestByChance = new Map<number, FirelordPlan>();
  plans.forEach((plan) => {
    const existing = bestByChance.get(plan.chance);
    if (!existing || plan.cost < existing.cost) bestByChance.set(plan.chance, plan);
  });
  return [...bestByChance.values()].sort((a, b) => a.cost - b.cost);
}

/** 鍛造分支設定來自 config/shared_lists.json；沒有設定該材料時回傳 null */
function forgeRuleForMaterial(materialItemId: number, sharedLists: SharedLists) {
  return sharedLists.firelordSet.forgeBranches[String(materialItemId)] ?? null;
}

/**
 * @param sharedLists config/shared_lists.json 的內容，由呼叫端傳入（提供鍛造分支設定）
 */
export function buildFirelordRows(
  data: ReleaseData,
  startItemId: number,
  state: FirelordState,
  sharedLists: SharedLists,
) {
  const priceRows = readPriceRows();
  const rows: FirelordRow[] = [];
  const appendedChainKeys = new Set<string>();

  const selectedCost = (row: FirelordRow | undefined) => {
    if (!row || !row.plans.length) return 0;
    return row.plans[row.selectedPlanIndex]?.cost ?? row.plans[0]?.cost ?? 0;
  };

  const rowPrice = (itemId: number) => {
    const canUseMarketPrice = rows.length > 0;
    const marketPrice = getMaterialPrice(itemId, data.itemBase, priceRows);
    if (!canUseMarketPrice) return { canUseMarketPrice, marketPrice, useMarketPrice: false, price: marketPrice };
    const useMarketPrice = state.useMarketPrice[itemId] === true;
    return {
      canUseMarketPrice,
      marketPrice,
      useMarketPrice,
      price: useMarketPrice ? marketPrice : selectedCost(rows[rows.length - 1]) || marketPrice,
    };
  };

  const addEnchantRow = (itemId: number) => {
    const item = findItem(data.itemBase, itemId);
    const enchantTargetId = Number(item?.params?.enchant_id);
    if (!item || !item.params || !enchantTargetId) return null;

    const level = itemLevelFromParams(item.params);
    const bonus = Number(item.params.enchant_bonus) || 0;
    const priceInfo = rowPrice(itemId);
    const plans = filterEnchantPlans(
      getEnchantingPlans(itemSlot(item), level, data.forge, data.itemBase).map((plan) => {
        const chance = Math.min(1, plan.probability + bonus);
        return {
          kind: 'enchant' as const,
          combo: plan.combo,
          chance,
          cost: chance > 0 ? (plan.cost + priceInfo.price) / chance : Infinity,
        };
      }),
    );
    const selectedPlanIndex = clampIndex(state.selectedPlans[itemId], plans.length);
    const row: FirelordRow = {
      kind: 'enchant',
      id: itemId,
      itemId,
      level,
      bonus,
      price: priceInfo.price,
      marketPrice: priceInfo.marketPrice,
      canUseMarketPrice: priceInfo.canUseMarketPrice,
      useMarketPrice: priceInfo.useMarketPrice,
      productId: enchantTargetId,
      productPrice: getItemSellPrice(enchantTargetId, data, priceRows),
      plans,
      selectedPlanIndex,
    };
    rows.push(row);
    return row;
  };

  const addForgeRow = (materialItemId: number, formulaIds: number[], defaultFormulaId: number) => {
    const materialItem = findItem(data.itemBase, materialItemId);
    const priceInfo = rowPrice(materialItemId);
    const relevantFormulaIds = formulaIds.filter((formulaId) => {
      const formula = data.forgeFormulas[formulaId];
      return formula?.pattern?.flat().includes(materialItemId);
    });
    if (!relevantFormulaIds.length) return null;
    const selectedFormulaId = state.selectedForgeFormula[materialItemId] ?? defaultFormulaId;
    const plans = relevantFormulaIds.map((formulaId) => {
      const formula = data.forgeFormulas[formulaId];
      const materials = [...flattenPattern(formula.pattern).entries()];
      const cost = materials.reduce((sum, [itemId, count]) => {
        const materialPrice = itemId === materialItemId ? priceInfo.price : getMaterialPrice(itemId, data.itemBase, priceRows);
        return sum + materialPrice * count;
      }, 0);
      return {
        kind: 'forge' as const,
        formulaId,
        resultItemId: formula.item_id,
        materials,
        chance: 1,
        cost,
      };
    });
    const formulaSelectedIndex = relevantFormulaIds.indexOf(selectedFormulaId);
    const selectedPlanIndex = clampIndex(formulaSelectedIndex >= 0 ? formulaSelectedIndex : state.selectedPlans[materialItemId], plans.length);
    const selectedPlan = plans[selectedPlanIndex] ?? plans[0];
    const row: FirelordRow = {
      kind: 'forge',
      id: materialItemId,
      itemId: materialItemId,
      level: itemLevelFromParams(materialItem?.params ?? {}),
      bonus: Number(materialItem?.params?.enchant_bonus) || 0,
      price: priceInfo.price,
      marketPrice: priceInfo.marketPrice,
      canUseMarketPrice: priceInfo.canUseMarketPrice,
      useMarketPrice: priceInfo.useMarketPrice,
      productId: selectedPlan?.resultItemId ?? 0,
      productPrice: selectedPlan?.resultItemId ? getItemSellPrice(selectedPlan.resultItemId, data, priceRows) : 0,
      plans,
      selectedPlanIndex,
      formulaIds: relevantFormulaIds,
      selectedFormulaId: selectedPlan?.formulaId,
    };
    rows.push(row);
    return row;
  };

  const appendChain = (chainStartItemId: number, source = 'root') => {
    const key = `${source}:${chainStartItemId}`;
    if (appendedChainKeys.has(key)) return;
    appendedChainKeys.add(key);
    const chain = enchantChain(chainStartItemId, data.itemBase);
    chain.forEach((itemId) => {
      const row = addEnchantRow(itemId);
      if (!row) return;
      const rule = forgeRuleForMaterial(row.productId, sharedLists);
      if (!rule) return;
      const forgeRow = addForgeRow(row.productId, rule.formulaIds, rule.defaultFormulaId);
      const resultItemId = forgeRow?.productId;
      if (resultItemId) appendChain(resultItemId, `forge:${row.productId}:${resultItemId}`);
    });
  };

  appendChain(startItemId);
  return rows;
}
