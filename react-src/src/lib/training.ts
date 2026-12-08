/** 生活技能練功模擬：各技能的配方轉成統一的「每次動作」數值，再逐級排出推薦路徑 */
import { buildPriceMap, resolveMaterialPrice, resolveSellPrice } from '../data/priceStore';
import type { PriceRow, ReleaseData } from '../types';
import { breedingRows, carpentryAll, cheapestBreedingFoodCost, flattenPattern, formulaLevelSkill, isCarpentryCraftable } from './calculations';
import { plantSeeds } from './gatherRows';
import { CRAFT_SKILLS, GATHER_SKILLS } from './playerProfile';
import { buildRecipes, evaluateRecipe, type Recipe } from './recipes';
import { carpentryExpectedXp, fletchingExpectedXp, forgeExpectedXp } from './xp';

export const TRAINING_SKILLS = [...CRAFT_SKILLS, ...GATHER_SKILLS] as const;
export type TrainingSkill = (typeof TRAINING_SKILLS)[number];

/** money：每經驗淨利最高；xp：每次經驗最高（次數最少） */
export type TrainingMetric = 'money' | 'xp';

const PURE_GATHER: ReadonlySet<TrainingSkill> = new Set(['woodcutting', 'mining', 'fishing', 'farming']);

export const isGatherSkill = (skill: TrainingSkill) => PURE_GATHER.has(skill);
export const defaultMetric = (skill: TrainingSkill): TrainingMetric => (isGatherSkill(skill) ? 'xp' : 'money');

/** 一次動作的期望值 */
export interface ActionValue {
  xp: number;
  /** 材料成本（breeding 另含父代的保險價／道具價） */
  cost: number;
  /** 期望產值 */
  value: number;
  missingPrice: boolean;
  /** 每次動作消耗的 [物品 id, 數量] */
  materials: Array<[number, number]>;
}

/** 一個可選的練功方式 */
export interface TrainingOption {
  key: string;
  /** 解鎖需求等級 */
  level: number;
  /** 顯示名稱用的物品：一般是主要產物，breeding 是兩隻父代 */
  itemIds: number[];
  /** object_base 配方的物件名稱 */
  objectName?: string;
  evaluate: (skillLevel: number) => ActionValue;
}

type PriceMap = ReturnType<typeof buildPriceMap>;

function priceMaterials(materials: Array<[number, number]>, data: ReleaseData, prices: PriceMap) {
  let cost = 0;
  let missingPrice = false;
  for (const [itemId, count] of materials) {
    const { price, source } = resolveMaterialPrice(itemId, data.itemBase, prices);
    cost += price * count;
    if (source === 'none') missingPrice = true;
  }
  return { cost, missingPrice };
}

/** 公式型（鐵砧、箭矢、木工）：數值不隨技能等級變化 */
function formulaOption(
  key: string,
  level: number,
  itemId: number,
  materials: Array<[number, number]>,
  chance: number,
  xp: number,
  data: ReleaseData,
  prices: PriceMap,
): TrainingOption {
  let cached: ActionValue | undefined;
  return {
    key,
    level,
    itemIds: [itemId],
    evaluate: () => {
      if (!cached) {
        const { cost, missingPrice } = priceMaterials(materials, data, prices);
        const sell = resolveSellPrice(itemId, data, prices);
        cached = { xp, cost, value: chance * sell.price, missingPrice: missingPrice || sell.source === 'none', materials };
      }
      return cached;
    },
  };
}

function primaryReturn(recipe: Recipe) {
  const weight = (entry: Recipe['returns'][number]) => entry.baseChance ?? entry.chance ?? 0;
  return recipe.returns.reduce((best, entry) => (weight(entry) > weight(best) ? entry : best));
}

function objectOptions(skill: TrainingSkill, data: ReleaseData, prices: PriceMap): TrainingOption[] {
  // 種植的作物與蘑菇：需求等級在種子／孢子上（作物 return 的 level 多半只填 1），每次收成消耗一個
  const seeds = skill === 'farming' || skill === 'fungiculture' ? plantSeeds(data.itemBase, skill) : undefined;
  return buildRecipes(data.objectBase)
    .filter((recipe) => recipe.skill === skill && recipe.returns.length > 0)
    .map((recipe) => {
      // 同技能的製作配方（蘑菇 → 孢子，掛在背包等物件上）自帶 consumes，不是種植
      const seed = recipe.consumes.length ? undefined : seeds?.get(recipe.objectIndex);
      const consumes = seed ? [{ id: seed.itemId, count: 1 }] : recipe.consumes;
      return {
        key: `object-${recipe.objectIndex}-${recipe.resultIndex}`,
        level: seed?.level ?? Math.min(...recipe.returns.map((entry) => entry.level)),
        itemIds: [primaryReturn(recipe).id],
        objectName: recipe.objectName,
        evaluate: (skillLevel: number): ActionValue => {
          // 需求等級還沒到的產出不算（只有 `chance` 的產出不會自己降成 0）
          const unlocked = { ...recipe, consumes, returns: recipe.returns.filter((entry) => entry.level <= skillLevel) };
          const result = evaluateRecipe(unlocked, data, prices, skillLevel);
          return {
            xp: result.expectedXp,
            cost: result.materialCost,
            value: result.expectedValue,
            missingPrice: result.missingPrice,
            materials: consumes.map((item) => [item.id, item.count]),
          };
        },
      };
    });
}

function forgeOptions(skill: TrainingSkill, data: ReleaseData, prices: PriceMap): TrainingOption[] {
  return Object.entries(data.forgeFormulas).flatMap(([id, formula]) => {
    if (!formula || formula.chance === 0 || formulaLevelSkill(formula) !== skill) return [];
    const level = Number(formula.level ?? formula.fletching_level ?? formula.wizardry_level) || 0;
    const xp = forgeExpectedXp(formula, data.forgeMaterialXp ?? {});
    const materials = [...flattenPattern(formula.pattern)];
    return [formulaOption(`forge-${id}`, level, formula.item_id, materials, Number(formula.chance ?? 0), xp, data, prices)];
  });
}

function fletchingOptions(data: ReleaseData, prices: PriceMap): TrainingOption[] {
  return Object.entries((data.fletchingFormulas ?? {}) as ReleaseData['forgeFormulas']).flatMap(([id, formula]) => {
    if (!formula || formula.chance === 0) return [];
    const xp = fletchingExpectedXp(formula, data.fletchingMaterialXp ?? {});
    const materials = [...flattenPattern(formula.pattern)];
    return [formulaOption(`fletching-${id}`, Number(formula.level) || 0, formula.item_id, materials, Number(formula.chance ?? 0), xp, data, prices)];
  });
}

function carpentryOptions(data: ReleaseData, prices: PriceMap): TrainingOption[] {
  return carpentryAll(data.carpentryFormulas)
    .filter(isCarpentryCraftable)
    .map((formula, index) => {
      const materials = (formula.consumes ?? []).map((m): [number, number] => [m.id, m.count]);
      const xp = carpentryExpectedXp(formula, data.carpentryMaterialXp ?? {});
      return formulaOption(`carpentry-${index}-${formula.item_id}`, Number(formula.level) || 0, formula.item_id, materials, 1, xp, data, prices);
    });
}

/**
 * breeding：Breeding 頁各方案的 adjustment 就是「等級超過需求的點數」（上限為各子代 max − base 的最大值）。
 * 生出任一子代才有經驗。
 */
function breedingOptions(data: ReleaseData, priceRows: PriceRow[], prices: PriceMap): TrainingOption[] {
  return breedingRows(data, priceRows).flatMap((row) => {
    if (!row.plans.length) return [];
    const maxAdjustment = Math.max(...row.plans.map((plan) => plan.adjustment));
    const foods = [row.parent1, row.parent2].flatMap((parent): Array<[number, number]> => {
      const food = cheapestBreedingFoodCost(parent, data.itemBase, prices);
      return food.itemId === null ? [] : [[food.itemId, food.quantity]];
    });
    return [
      {
        key: `breeding-${row.key}`,
        level: row.level,
        itemIds: [row.parent1, row.parent2].map((parent) => Number(parent.params?.item_id)),
        evaluate: (skillLevel: number): ActionValue => {
          const adjustment = Math.min(Math.max(Math.floor(skillLevel - row.level), 0), maxAdjustment);
          const plan = row.plans.find((entry) => entry.adjustment === adjustment)!;
          const successChance = plan.returns.reduce((sum, entry) => sum + entry.actualChance, 0);
          return {
            xp: row.exp * successChance,
            cost: row.cost,
            value: plan.totalValue,
            missingPrice: row.costMissingPrice || plan.missingPrice,
            materials: foods,
          };
        },
      },
    ];
  });
}

export function trainingOptions(skill: TrainingSkill, data: ReleaseData, priceRows: PriceRow[]): TrainingOption[] {
  const prices = buildPriceMap(priceRows);
  if (skill === 'breeding') return breedingOptions(data, priceRows, prices);
  if (skill === 'carpentry') return carpentryOptions(data, prices);
  return [
    ...objectOptions(skill, data, prices),
    ...forgeOptions(skill, data, prices),
    ...(skill === 'fletching' ? fletchingOptions(data, prices) : []),
  ];
}

/** 排序分數，越大越好；null 代表這個指標下不能自動挑（沒有經驗，或看錢時缺價格） */
export function metricScore(action: ActionValue, metric: TrainingMetric): number | null {
  if (!(action.xp > 0)) return null;
  if (metric === 'xp') return action.xp;
  return action.missingPrice ? null : (action.value - action.cost) / action.xp;
}

/** 同分時比另一項指標 */
function isBetter(a: ActionValue, b: ActionValue, metric: TrainingMetric) {
  const other: TrainingMetric = metric === 'money' ? 'xp' : 'money';
  const diff = metricScore(a, metric)! - metricScore(b, metric)!;
  if (diff !== 0) return diff > 0;
  return (metricScore(a, other) ?? -Infinity) > (metricScore(b, other) ?? -Infinity);
}

export interface TrainingSettings {
  from: number;
  to: number;
  /** levelXp[lv] = 升到 lv 的累積經驗 */
  levelXp: number[];
  /** 目前累積總經驗；沒有時從 from 級的起點算 */
  startXp?: number | null;
  metric: TrainingMetric;
  /** 經驗倍率（2 倍經驗事件為 2） */
  multiplier: number;
  excluded?: ReadonlySet<string>;
  /** 手動指定：等級 → 配方 key；該級用不了時回到自動 */
  locks?: Readonly<Record<number, string>>;
}

export interface TrainingSegment {
  from: number;
  /** 升到的等級（不含在需要練的等級內） */
  to: number;
  /** null：這段沒有可用配方 */
  option: TrainingOption | null;
  xpNeeded: number;
  /** 期望次數（未取整） */
  actions: number;
  materials: Map<number, number>;
  /** 材料成本 − 期望產值；缺價格或沒有配方為 null */
  netCost: number | null;
}

function pickOption(options: TrainingOption[], level: number, settings: TrainingSettings) {
  const { metric, excluded, locks } = settings;
  const usable = (option: TrainingOption) => option.level <= level && !excluded?.has(option.key);
  const lockedKey = locks?.[level];
  if (lockedKey) {
    const option = options.find((entry) => entry.key === lockedKey);
    if (option && usable(option)) {
      const action = option.evaluate(level);
      if (action.xp > 0) return { option, action };
    }
  }
  let best: { option: TrainingOption; action: ActionValue } | null = null;
  for (const option of options) {
    if (!usable(option)) continue;
    const action = option.evaluate(level);
    if (metricScore(action, metric) === null) continue;
    if (!best || isBetter(action, best.action, metric)) best = { option, action };
  }
  return best;
}

/** 逐級挑配方，連續同一配方的等級併成一段 */
export function planTraining(options: TrainingOption[], settings: TrainingSettings): TrainingSegment[] {
  const { from, to, levelXp, multiplier, startXp } = settings;
  const segments: TrainingSegment[] = [];
  for (let level = from; level < to; level += 1) {
    // 第一級扣掉已經練到的部分
    const reached = level === from && startXp != null ? Math.max(startXp, levelXp[level]) : levelXp[level];
    const xpNeeded = Math.max(levelXp[level + 1] - reached, 0);
    if (!Number.isFinite(xpNeeded)) break;
    const picked = pickOption(options, level, settings);
    let segment = segments[segments.length - 1];
    if (!segment || segment.option !== (picked?.option ?? null)) {
      segment = { from: level, to: level, option: picked?.option ?? null, xpNeeded: 0, actions: 0, materials: new Map(), netCost: picked ? 0 : null };
      segments.push(segment);
    }
    segment.to = level + 1;
    segment.xpNeeded += xpNeeded;
    if (!picked) continue;
    const { action } = picked;
    const actions = xpNeeded / (action.xp * multiplier);
    segment.actions += actions;
    for (const [itemId, count] of action.materials) {
      segment.materials.set(itemId, (segment.materials.get(itemId) ?? 0) + count * actions);
    }
    segment.netCost = action.missingPrice || segment.netCost === null ? null : segment.netCost + (action.cost - action.value) * actions;
  }
  return segments;
}

export interface TrainingTotals {
  xpNeeded: number;
  actions: number;
  materials: Map<number, number>;
  /** 有算得出價格的各段加總 */
  netCost: number;
  /** 有等級沒有可用配方 */
  hasGap: boolean;
  /** 有段落缺價格（netCost 不含那些段落） */
  missingPrice: boolean;
}

export function trainingTotals(segments: TrainingSegment[]): TrainingTotals {
  const totals: TrainingTotals = { xpNeeded: 0, actions: 0, materials: new Map(), netCost: 0, hasGap: false, missingPrice: false };
  for (const segment of segments) {
    totals.xpNeeded += segment.xpNeeded;
    totals.actions += segment.actions;
    for (const [itemId, count] of segment.materials) totals.materials.set(itemId, (totals.materials.get(itemId) ?? 0) + count);
    if (!segment.option) totals.hasGap = true;
    else if (segment.netCost === null) totals.missingPrice = true;
    else totals.netCost += segment.netCost;
  }
  return totals;
}

/** 累積經驗對應的等級：levelXp 中不超過它的最高一級，最低 1 級 */
export function levelForXp(levelXp: number[], xp: number) {
  let low = 1;
  let high = levelXp.length - 1;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (levelXp[mid] <= xp) low = mid;
    else high = mid - 1;
  }
  return Math.max(low, 1);
}

/** 搜尋比對用的文字：成品（breeding 為父代）、物件與消耗材料的譯名與原名 */
export function recipeSearchText(
  option: TrainingOption,
  materials: ActionValue['materials'],
  itemBase: ReleaseData['itemBase'],
  t: (key: string) => string,
) {
  const names = [...option.itemIds, ...materials.map(([itemId]) => itemId)].map((itemId) => itemBase[itemId]?.name);
  if (option.objectName) names.push(option.objectName);
  return names
    .filter((name): name is string => Boolean(name))
    .flatMap((name) => [name, t(name)])
    .join('\n')
    .toLowerCase();
}

/** 空白分隔的字詞全部命中才算；空字串全部命中 */
export function matchesSearch(text: string, search: string) {
  return search.toLowerCase().split(/\s+/).every((term) => text.includes(term));
}

/** 期望量無條件進位；先扣掉浮點誤差，避免 100.0000000001 變 101 */
export const ceilCount = (value: number) => Math.ceil(value - 1e-6);
