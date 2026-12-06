import type { CarpentryFormula, Formula, ItemBaseItem, PetItem, PriceRow, ReleaseData, SharedLists } from '../types';
import { buildPriceMap, getItemSellPrice, getMaterialPrice, resolveMaterialPrice, resolveSellPrice, type PriceInput, type PriceSource } from '../data/priceStore';
import { asArray } from './format';
import { computeProfit, hasMissingPrice, mergeMissingPrice, profitPerXp, type MaterialLineInput } from './profit';
import type { SkillName } from './playerProfile';
import { carpentryExpectedXp, fletchingExpectedXp, fletchingFormulaXp, forgeExpectedXp, recycleExpectedXp } from './xp';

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

/** 公式的需求等級欄位對應的技能：`level` 為 forging、`fletching_level` 為 fletching、`wizardry_level` 為 wizardry */
export function formulaLevelSkill(formula: Pick<Formula, 'level' | 'fletching_level' | 'wizardry_level'>): SkillName | null {
  if (formula.level !== undefined && formula.level !== null) return 'forging';
  if (formula.fletching_level !== undefined && formula.fletching_level !== null) return 'fletching';
  if (formula.wizardry_level !== undefined && formula.wizardry_level !== null) return 'wizardry';
  return null;
}

export function forgeCostRows(data: ReleaseData, priceRows: PriceRow[]) {
  const rows = buildPriceMap(priceRows);
  return Object.entries(data.forgeFormulas).flatMap(([id, formula]) => {
    if (!formula || formula.chance === 0) return [];
    const materials = [...flattenPattern(formula.pattern).entries()];
    const materialLines: MaterialLineInput[] = materials.map(([itemId, count]) => {
      const { price, source } = resolveMaterialPrice(itemId, data.itemBase, rows);
      return { itemId, count, unitPrice: price, source };
    });
    const materialPrice = materialLines.reduce((sum, line) => sum + line.unitPrice * line.count, 0);
    const chance = Number(formula.chance ?? 0);
    const cost = chance > 0 ? materialPrice / chance : Infinity;
    const sell = resolveSellPrice(formula.item_id, data, rows);
    const missingPrice = hasMissingPrice([...materialLines.map((line) => line.source), sell.source]);
    const { profit } = computeProfit(sell.price, cost, missingPrice);
    const expectedXp = forgeExpectedXp(formula, data.forgeMaterialXp ?? {});
    return [
      {
        id,
        itemId: formula.item_id,
        level: formula.level ?? formula.fletching_level ?? formula.wizardry_level ?? '',
        levelSkill: formulaLevelSkill(formula),
        materials,
        materialLines,
        materialPrice,
        chance,
        cost,
        sellPrice: sell.price,
        sellSource: sell.source,
        profit,
        expectedXp,
        /** 每次嘗試的期望利潤（成功率 × 成功一件的利潤）÷ 每次嘗試的期望經驗（失敗拿一半） */
        profitPerXp: profitPerXp(profit === null ? null : chance * profit, expectedXp),
        missingPrice,
      },
    ];
  });
}

/**
 * craft/Fletching 頁的列：FLETCHING_FORMULAS（箭矢配方，`pattern` 為 3 個材料 id，各算 1 個）。
 * 期望成本 = 材料價 ÷ 成功率；期望經驗 = 材料經驗加總 × 成功率；
 * 每經驗花費 = 利潤 ÷ 材料經驗加總（成功一件的利潤與經驗，不乘成功率）。
 */
export function fletchingCostRows(data: ReleaseData, priceRows: PriceRow[]) {
  const rows = buildPriceMap(priceRows);
  const xpTable = data.fletchingMaterialXp ?? {};
  return Object.entries(data.fletchingFormulas ?? {}).flatMap(([id, formula]: [string, Formula]) => {
    if (!formula || formula.chance === 0) return [];
    const materials = [...flattenPattern(formula.pattern).entries()];
    const materialLines: MaterialLineInput[] = materials.map(([itemId, count]) => {
      const { price, source } = resolveMaterialPrice(itemId, data.itemBase, rows);
      return { itemId, count, unitPrice: price, source };
    });
    const materialPrice = materialLines.reduce((sum, line) => sum + line.unitPrice * line.count, 0);
    const chance = Number(formula.chance ?? 0);
    const cost = chance > 0 ? materialPrice / chance : Infinity;
    const sell = resolveSellPrice(formula.item_id, data, rows);
    const missingPrice = hasMissingPrice([...materialLines.map((line) => line.source), sell.source]);
    const { profit } = computeProfit(sell.price, cost, missingPrice);
    return [
      {
        id,
        itemId: formula.item_id,
        level: formula.level ?? '',
        materials,
        materialLines,
        materialPrice,
        chance,
        cost,
        sellPrice: sell.price,
        sellSource: sell.source,
        profit,
        expectedXp: fletchingExpectedXp(formula, xpTable),
        profitPerXp: profitPerXp(profit, fletchingFormulaXp(formula, xpTable)),
        missingPrice,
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

/** Price Calculator 才排除：沒有 `consumes`（無材料可計價）或 `craftable` 為 false（遊戲內不能製作）的公式 */
export function isCarpentryCraftable(formula: Pick<CarpentryFormula, 'consumes' | 'craftable'>) {
  return Array.isArray(formula.consumes) && formula.consumes.length > 0 && formula.craftable !== false;
}

export function carpentryCostRows(data: ReleaseData, priceRows: PriceRow[]) {
  const rows = buildPriceMap(priceRows);
  return carpentryAll(data.carpentryFormulas)
    .filter(isCarpentryCraftable)
    .map((formula) => {
      const consumes = formula.consumes ?? [];
      const materialLines: MaterialLineInput[] = consumes.map((material) => {
        const { price, source } = resolveMaterialPrice(material.id, data.itemBase, rows);
        return { itemId: material.id, count: material.count, unitPrice: price, source };
      });
      const cost = materialLines.reduce((sum, line) => sum + line.unitPrice * line.count, 0);
      const sell = resolveSellPrice(formula.item_id, data, rows);
      const missingPrice = hasMissingPrice([...materialLines.map((line) => line.source), sell.source]);
      const { profit } = computeProfit(sell.price, cost, missingPrice);
      const expectedXp = carpentryExpectedXp(formula, data.carpentryMaterialXp ?? {});
      return {
        itemId: formula.item_id,
        level: formula.level ?? '',
        materials: consumes.map((m) => [m.id, m.count] as [number, number]),
        materialLines,
        cost,
        sellPrice: sell.price,
        sellSource: sell.source,
        profit,
        expectedXp,
        profitPerXp: profitPerXp(profit, expectedXp),
        missingPrice,
      };
    });
}

/** Recycle 不列的公式：公式 `only_smelt`、公式 `no_smelt`、道具 `params.no_smelt` 任一成立 */
export function isRecycleExcluded(formula: Pick<Formula, 'only_smelt' | 'no_smelt'>, item: ItemBaseItem | undefined) {
  return Boolean(formula.only_smelt || formula.no_smelt || item?.params?.no_smelt);
}

export function recycleRows(data: ReleaseData, priceRows: PriceRow[]) {
  const rows = buildPriceMap(priceRows);
  return Object.entries(data.forgeFormulas).flatMap(([id, formula]) => {
    const item = data.itemBase[formula.item_id] ?? data.itemBase.find((entry) => entry.b_i === formula.item_id);
    if (isRecycleExcluded(formula, item)) return [];
    const materials = [...flattenPattern(formula.pattern).entries()];
    const materialSources: PriceSource[] = [];
    const materialWorth = materials.reduce((sum, [itemId, count]) => {
      const { price, source } = resolveSellPrice(itemId, data, rows);
      materialSources.push(source);
      return sum + price * count;
    }, 0);
    const chance = formula.recycle_chance ?? 0.5;
    const worth = materialWorth * chance;
    const priceResult = resolveMaterialPrice(formula.item_id, data.itemBase, rows);
    const missingPrice = hasMissingPrice([...materialSources, priceResult.source]);
    const profit = computeProfit(worth, priceResult.price, missingPrice).profit;
    const expectedXp = recycleExpectedXp(formula, data.forgeMaterialXp ?? {});
    return [
      {
        id,
        itemId: formula.item_id,
        level: formula.level ?? formula.fletching_level ?? formula.wizardry_level ?? '',
        levelSkill: formulaLevelSkill(formula),
        materials,
        chance,
        price: priceResult.price,
        priceSource: priceResult.source,
        worth,
        /** 差額 = worth − price；缺價格為 null */
        profit,
        expectedXp,
        /** 差額 ÷ 期望經驗（worth 已乘回收成功率，期望經驗也是，同為每次嘗試的期望值） */
        profitPerXp: profitPerXp(profit, expectedXp),
        missingPrice,
      },
    ];
  });
}

export function getEnchantingPlans(
  slot: number,
  level: number,
  forge: ReleaseData['forge'],
  itemBase: ItemBaseItem[],
  rows: PriceInput,
) {
  const luckyStoneId = 593;
  const luckyStonePrice = getMaterialPrice(luckyStoneId, itemBase, rows);
  let chancesToUse: Record<string, (level: number) => number> | null = null;
  if (slot === 1) chancesToUse = forge.enchantingChancesCapes as any;
  else if (slot === 4) chancesToUse = forge.enchantingChancesWeapon as any;
  else if (slot === 7 || slot === 8) chancesToUse = forge.enchantingChancesJewelry as any;
  else if ([0, 2, 3, 5, 6, 11].includes(slot)) chancesToUse = forge.enchantingChancesArmor as any;
  if (!chancesToUse) return [];

  const byProbability = new Map<number, { combo: [number, number]; probability: number; cost: number }>();
  Object.entries(chancesToUse).forEach(([scrollId, chanceFunction]) => {
    if (typeof chanceFunction !== 'function') return;
    const scrollPrice = getMaterialPrice(Number(scrollId), itemBase, rows);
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

const ENCHANT_LUCKY_STONE_ID = 593;

/**
 * 某一列依「所選方案」的利潤：成品價 − 該方案的期望成本。
 * 成品價或方案材料任一來源為 none、或期望成本不是有限數字（成功率 0）時利潤為空值。
 */
export function enchantPlanProfit(
  row: { productPrice: number; productSource: PriceSource },
  plan: { expectedCost: number; missingPrice: boolean },
) {
  const missingPrice = plan.missingPrice || row.productSource === 'none';
  return { ...computeProfit(row.productPrice, plan.expectedCost, missingPrice), missingPrice };
}

export function enchantRows(data: ReleaseData, priceRows: PriceRow[]) {
  const rows = buildPriceMap(priceRows);
  return data.itemBase.flatMap((item, index) => {
    const params = item?.params;
    if (!params?.enchant_id) return [];
    let slot = Number(params.slot);
    if (slot === 3 && item.b_t === 3) slot = 7;
    const level = itemLevelFromParams(params);
    const { price, source: priceSource } = resolveMaterialPrice(item.b_i ?? index, data.itemBase, rows);
    const allPlans = getEnchantingPlans(slot, level, data.forge, data.itemBase, rows).map((plan) => {
      const chance = Math.min(1, plan.probability + (Number(params.enchant_bonus) || 0));
      // 方案材料：卷軸、幸運石（有用才算）、被附魔的道具本身
      const missingPrice = hasMissingPrice([
        priceSource,
        resolveMaterialPrice(plan.combo[0], data.itemBase, rows).source,
        ...(plan.combo[1] > 0 ? [resolveMaterialPrice(ENCHANT_LUCKY_STONE_ID, data.itemBase, rows).source] : []),
      ]);
      return {
        ...plan,
        chance,
        expectedCost: chance > 0 ? (plan.cost + price) / chance : Infinity,
        missingPrice,
      };
    });
    // 同 chance 只留期望成本最低的一個，與舊版 enchantCost.js › bestPlansByChance 一致。
    // chance 已被 Math.min(1, ...) 夾住，所以機率超過 100% 的方案全部落在同一個 key，
    // 達 100% 之後更貴的方案（例如再加 Orb Of Luck）不會留下來。
    const bestByChance = new Map<number, (typeof allPlans)[number]>();
    allPlans.forEach((plan) => {
      const existing = bestByChance.get(plan.chance);
      if (!existing || plan.expectedCost < existing.expectedCost) bestByChance.set(plan.chance, plan);
    });
    const plans = [...bestByChance.values()].sort((a, b) => a.expectedCost - b.expectedCost);
    if (!plans.length) return [];
    const product = resolveSellPrice(Number(params.enchant_id), data, rows);
    return [
      {
        itemId: item.b_i ?? index,
        level,
        bonus: Number(params.enchant_bonus) || 0,
        price,
        productId: Number(params.enchant_id),
        productPrice: product.price,
        productSource: product.source,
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
  priceRows: PriceRow[],
) {
  const rows = buildPriceMap(priceRows);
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

export interface BreedingFoodCost {
  itemId: number | null;
  quantity: number;
  unitCost: number;
  totalCost: number;
  /** 所選食物的價格來源；沒有食物時為 undefined */
  source?: PriceSource;
}

export interface BreedingPlanReturn {
  petId: number;
  actualChance: number;
  itemPrice: number;
  expectedValue: number;
}

export interface BreedingPlan {
  adjustment: number;
  returns: BreedingPlanReturn[];
  totalValue: number;
  /** 任一有機率拿到的回報，其道具查不到價格 */
  missingPrice: boolean;
}

/** 舊版成本算式的一項：base = 保險價與道具價 25% 取小（insurance 為取到保險價），food = 單價*數量 */
export type BreedingCostPart =
  | { kind: 'base'; value: number; insurance: boolean }
  | { kind: 'food'; unitCost: number; quantity: number };

export interface BreedingRow {
  key: string;
  parent1: PetItem;
  parent2: PetItem;
  level: number;
  cost: number;
  costParts: BreedingCostPart[];
  /** 父代道具或所選食物查不到價格（成本因此偏低） */
  costMissingPrice: boolean;
  exp: number;
  oneBar: string;
  full: string;
  comp: string;
  plans: BreedingPlan[];
  bestPlanIndex: number;
}

/**
 * 某一列依「所選方案」的利潤：方案總值 − 列的成本。
 * 成本（父代道具、食物）或方案回報任一查不到價格時為空值。
 */
export function breedingPlanProfit(
  row: Pick<BreedingRow, 'cost' | 'costMissingPrice'>,
  plan: Pick<BreedingPlan, 'totalValue' | 'missingPrice'>,
) {
  const missingPrice = row.costMissingPrice || plan.missingPrice;
  return { ...computeProfit(plan.totalValue, row.cost, missingPrice), missingPrice };
}

/**
 * 比照舊版 breedingCost.js › calculateCheapestFoodCost：
 * 每種食物算出餵飽所需數量，只看數量 > 0 的，取 unitCost * quantity 最小的那一種。
 */
export function cheapestBreedingFoodCost(parent: PetItem, itemBase: ItemBaseItem[], rows: PriceInput): BreedingFoodCost {
  const eats = (parent.params?.eats ?? {}) as Record<string, unknown>;
  const eatInterval = Number(parent.params?.eat_interval) || 1;
  const happiness = Number(parent.params?.happiness) || 0;
  let cheapest: BreedingFoodCost = { itemId: null, quantity: 0, unitCost: 0, totalCost: 0 };
  let minTotalCost = Infinity;
  Object.entries(eats).forEach(([itemId, eatValue]) => {
    const quantity = Math.ceil((happiness - eatInterval) / (Number(eatValue) * eatInterval));
    if (!(quantity > 0)) return;
    const { price: unitCost, source } = resolveMaterialPrice(Number(itemId), itemBase, rows);
    const totalCost = unitCost * quantity;
    if (totalCost < minTotalCost) {
      minTotalCost = totalCost;
      cheapest = { itemId: Number(itemId), quantity, unitCost, totalCost, source };
    }
  });
  return cheapest;
}

/**
 * 父代基本成本：保險價與道具價 25% 取小。
 * 沒有 `item_id` 時道具價那一項是 0（舊版行為），不是 Infinity。
 */
function breedingParentBaseCost(parent: PetItem, itemBase: ItemBaseItem[], rows: PriceInput) {
  const insuranceCost = Number(parent.params?.insurance_cost?.[0]) || 0;
  const itemResult = parent.params?.item_id ? resolveMaterialPrice(parent.params.item_id, itemBase, rows) : null;
  const itemPrice = itemResult ? itemResult.price * 0.25 : 0;
  return {
    value: Math.min(insuranceCost, itemPrice),
    insurance: insuranceCost < itemPrice,
    missingPrice: itemResult?.source === 'none',
  };
}

/** 比照舊版成本算式的項目順序：parent1 基本成本、parent1 食物（>0 才列）、parent2 同 */
function breedingCostParts(parents: PetItem[], itemBase: ItemBaseItem[], rows: PriceInput) {
  const parts: BreedingCostPart[] = [];
  let total = 0;
  let missingPrice = false;
  parents.forEach((parent) => {
    const base = breedingParentBaseCost(parent, itemBase, rows);
    const food = cheapestBreedingFoodCost(parent, itemBase, rows);
    missingPrice = mergeMissingPrice(missingPrice, base.missingPrice, food.source === 'none');
    parts.push({ kind: 'base', value: base.value, insurance: base.insurance });
    if (food.totalCost > 0) parts.push({ kind: 'food', unitCost: food.unitCost, quantity: food.quantity });
    total += base.value + food.totalCost;
  });
  return { parts, total, missingPrice };
}

/** 比照舊版 getMaxAdjustment：各筆 return 的 max_chance - base_chance 最大值，單位為百分點。 */
export function maxBreedingAdjustment(returns: Array<Record<string, any>>) {
  return returns.reduce(
    (max, entry) => Math.max(max, (Number(entry.max_chance) || 0) * 100 - (Number(entry.base_chance) || 0) * 100),
    0,
  );
}

/** 每個 adjustment（0 到 getMaxAdjustment）各一個方案，機率連乘前面各筆的失敗率。 */
export function breedingPlans(like: Record<string, any>, data: ReleaseData, rows: PriceInput): BreedingPlan[] {
  const returns = asArray<Record<string, any>>(like.returns);
  if (!returns.length) return [];
  const maxAdjustment = maxBreedingAdjustment(returns);
  const plans: BreedingPlan[] = [];
  for (let adjustment = 0; adjustment <= maxAdjustment; adjustment += 1) {
    let cumulativeFailureRate = 1;
    let totalValue = 0;
    let missingPrice = false;
    const planReturns = returns.map((entry) => {
      const baseChance = Number(entry.base_chance) || 0;
      const maxChance = Number(entry.max_chance) || 0;
      const adjustedChance = Math.min(baseChance + adjustment / 100, maxChance);
      const actualChance = cumulativeFailureRate * adjustedChance;
      cumulativeFailureRate *= 1 - adjustedChance;
      const pet = data.pets[entry.pet_id];
      const sell = pet?.params?.item_id ? resolveSellPrice(pet.params.item_id, data, rows) : null;
      const itemPrice = sell?.price ?? 0;
      if (sell?.source === 'none' && actualChance > 0) missingPrice = true;
      const expectedValue = actualChance * itemPrice;
      totalValue += expectedValue;
      return { petId: Number(entry.pet_id), actualChance, itemPrice, expectedValue };
    });
    plans.push({ adjustment, returns: planReturns, totalValue, missingPrice });
  }
  return plans;
}

/**
 * 比照舊版 generateBreedingCombinations：外層走過的 parent1 的 `b_i` 記入快取，
 * 之後任何 `like.pet_id` 已在快取中的組合跳過，因此 A|B 與 B|A 只留一列。
 */
export function breedingRows(data: ReleaseData, priceRows: PriceRow[]): BreedingRow[] {
  const prices = buildPriceMap(priceRows);
  const rows: BreedingRow[] = [];
  const completedCache = new Set<number>();
  data.pets.forEach((parent1) => {
    const likes = asArray<Record<string, any>>(parent1?.params?.likes);
    likes.forEach((like) => {
      const parent2 = data.pets[like.pet_id];
      if (!parent2 || completedCache.has(Number(like.pet_id))) return;
      // 比照舊版 generatePlanInfo：依 totalValue 由高到低排序，最佳方案在最上方（同值維持原順序）
      const plans = [...breedingPlans(like, data, prices)].sort((a, b) => b.totalValue - a.totalValue);
      const bestPlanIndex = 0;
      const { parts: costParts, total: cost, missingPrice: costMissingPrice } = breedingCostParts([parent1, parent2], data.itemBase, prices);
      const eatInterval1 = Number(parent1.params?.eat_interval) || 0;
      const eatInterval2 = Number(parent2.params?.eat_interval) || 0;
      const happiness1 = Number(parent1.params?.happiness) || 0;
      const happiness2 = Number(parent2.params?.happiness) || 0;
      rows.push({
        key: `${parent1.b_i}-${like.pet_id}`,
        parent1,
        parent2,
        level: Math.max(Number(parent1.params?.breeding_level) || 0, Number(parent2.params?.breeding_level) || 0),
        cost,
        costParts,
        costMissingPrice,
        exp: Number(like.xp) || 0,
        oneBar: `${eatInterval1} | ${eatInterval2} (min)`,
        full: `${happiness1 - eatInterval1} | ${happiness2 - eatInterval2} (min)`,
        comp: `${happiness1} | ${happiness2} (min)`,
        plans,
        bestPlanIndex,
      });
    });
    if (likes.length) completedCache.add(parent1.b_i);
  });
  rows.sort((a, b) => a.level - b.level);
  return rows;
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
  priceRowList: PriceRow[],
) {
  const priceRows = buildPriceMap(priceRowList);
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
      getEnchantingPlans(itemSlot(item), level, data.forge, data.itemBase, priceRows).map((plan) => {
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

/** key 明細的一筆 return；只有彙總表用到的欄位 */
interface KeyReturn {
  id: number | string;
  level?: unknown;
  base_chance?: unknown;
}

/**
 * 依 level 把 returns 連續分組：相鄰且 level 相同者同組，level 一變就開新組。
 * 比照舊版 keyWorth.js 的 levelGroups 建法 —— 不是按 level 值彙總，
 * 同一個 level 被別的 level 隔開時會各自成組。
 */
export function keyLevelGroups<T extends { level?: unknown }>(returns: T[]): T[][] {
  const groups: T[][] = [];
  let current: T[] = [];
  let previousLevel: unknown = null;
  returns.forEach((ret, index) => {
    if (index > 0 && ret.level !== previousLevel) {
      groups.push(current);
      current = [];
    }
    current.push(ret);
    previousLevel = ret.level;
  });
  if (current.length) groups.push(current);
  return groups;
}

/**
 * Key Worth / Rare Key 的彙總欄：第 i 欄是「第 i 組到最後一組」攤平後，
 * 重新從 cumulative = 1 連乘算出的期望價值總和。
 * @param excludedLevels 該組第一筆 level 命中就不產生欄位（Key Worth 用，Rare Key 傳空陣列）
 */
export function keyWorthSummaryColumns(
  data: Pick<ReleaseData, 'itemBase' | 'npcBase'>,
  returns: KeyReturn[],
  priceRows: PriceRow[],
  excludedLevels: number[] = [],
) {
  const rows = buildPriceMap(priceRows);
  const groups = keyLevelGroups(returns);
  const columns: Array<{ level: unknown; total: number }> = [];
  groups.forEach((group, index) => {
    if (!group.length) return;
    const level = group[0].level;
    if (excludedLevels.includes(Number(level))) return;
    let cumulative = 1;
    let total = 0;
    groups.slice(index).flat().forEach((ret) => {
      const baseChance = Number(ret.base_chance ?? 0);
      const realChance = cumulative * baseChance;
      cumulative *= 1 - baseChance;
      total += realChance * getItemSellPrice(ret.id, data, rows);
    });
    columns.push({ level, total });
  });
  return columns;
}
