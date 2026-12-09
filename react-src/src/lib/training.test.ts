import { beforeAll, describe, expect, it } from 'vitest';
import { loadReleaseForTest, loadReleaseWindowForTest } from '../test/loadRelease';
import type { ReleaseData } from '../types';
import {
  TRAINING_SKILLS,
  ceilCount,
  levelForXp,
  lockRecipe,
  matchesSearch,
  metricScore,
  planTraining,
  recipeSearchText,
  trainingOptions,
  trainingTotals,
  type ActionValue,
  type TrainingOption,
  type TrainingSettings,
} from './training';

const action = (over: Partial<ActionValue>): ActionValue => ({ xp: 10, cost: 0, value: 0, missingPrice: false, materials: [], ...over });
const option = (key: string, level: number, value: ActionValue): TrainingOption => ({ key, level, itemIds: [1], evaluate: () => value });

// 每級都需要 100 經驗
const levelXp = [0, 0, 100, 200, 300, 400];
const settings = (over: Partial<TrainingSettings> = {}): TrainingSettings => ({ from: 1, to: 5, levelXp, metric: 'xp', multiplier: 1, ...over });

const cheap = option('cheap', 1, action({ xp: 10, cost: 5, materials: [[7, 2]] }));
const strong = option('strong', 3, action({ xp: 50, cost: 100, materials: [[8, 1]] }));
const options = [cheap, strong];

describe('planTraining', () => {
  it('解鎖更好的配方時換段，次數與材料依期望值累加', () => {
    const segments = planTraining(options, settings());
    expect(segments.map((s) => [s.from, s.to, s.option?.key, s.actions])).toEqual([
      [1, 3, 'cheap', 20],
      [3, 5, 'strong', 4],
    ]);
    expect([...segments[0].materials]).toEqual([[7, 40]]);
    expect(segments[1].netCost).toBe(400);
    expect(trainingTotals(segments)).toMatchObject({ xpNeeded: 400, actions: 24, netCost: 500, hasGap: false, missingPrice: false });
  });

  it('最省錢挑每經驗淨利最高者', () => {
    const segments = planTraining(options, settings({ metric: 'money' }));
    expect(segments.map((s) => s.option?.key)).toEqual(['cheap']);
    expect(trainingTotals(segments).netCost).toBe(200);
  });

  it('2 倍經驗讓次數與材料減半，不改配方', () => {
    const segments = planTraining(options, settings({ multiplier: 2 }));
    expect(segments.map((s) => s.actions)).toEqual([10, 2]);
  });

  it('排除後改挑其他配方', () => {
    const segments = planTraining(options, settings({ excluded: new Set(['strong']) }));
    expect(segments.map((s) => s.option?.key)).toEqual(['cheap']);
  });

  it('手動指定只影響該等級；還沒解鎖時回到自動', () => {
    const locks = { 1: ['strong'], 4: ['cheap'] };
    const segments = planTraining(options, settings({ locks }));
    expect(segments.map((s) => [s.from, s.to, s.option?.key])).toEqual([
      [1, 3, 'cheap'],
      [3, 4, 'strong'],
      [4, 5, 'cheap'],
    ]);
  });

  it('收藏涵蓋的等級只在收藏之間挑；區間外與用不了時回到自動', () => {
    // 不收藏時等級 3 起自動換 strong；收藏 cheap 涵蓋 1–4 級就一直用 cheap，第 4 級起沒涵蓋才換回 strong
    const preferred = [{ key: 'cheap', from: 1, to: 4 }];
    expect(planTraining(options, settings({ preferred })).map((s) => [s.from, s.to, s.option?.key])).toEqual([
      [1, 4, 'cheap'],
      [4, 5, 'strong'],
    ]);
    // 收藏被排除或還沒解鎖：回到全部配方
    expect(planTraining(options, settings({ preferred, excluded: new Set(['cheap']) })).map((s) => s.option?.key ?? null)).toEqual([null, 'strong']);
    expect(planTraining(options, settings({ preferred: [{ key: 'strong', from: 1, to: 5 }] })).map((s) => [s.from, s.to, s.option?.key])).toEqual([
      [1, 3, 'cheap'],
      [3, 5, 'strong'],
    ]);
  });

  it('收藏區間重疊時用目前指標挑；手動指定優先於收藏', () => {
    const preferred = [
      { key: 'cheap', from: 1, to: 5 },
      { key: 'strong', from: 1, to: 5 },
    ];
    expect(planTraining(options, settings({ preferred })).map((s) => [s.from, s.to, s.option?.key])).toEqual([
      [1, 3, 'cheap'],
      [3, 5, 'strong'],
    ]);
    expect(planTraining(options, settings({ preferred, metric: 'money' })).map((s) => s.option?.key)).toEqual(['cheap']);
    expect(planTraining(options, settings({ preferred, locks: { 4: ['cheap'] } })).map((s) => [s.from, s.to, s.option?.key])).toEqual([
      [1, 3, 'cheap'],
      [3, 4, 'strong'],
      [4, 5, 'cheap'],
    ]);
  });

  it('沒有可用配方的等級自成一段並標記', () => {
    const segments = planTraining([strong], settings());
    expect(segments[0]).toMatchObject({ from: 1, to: 3, option: null, actions: 0, netCost: null });
    expect(trainingTotals(segments).hasGap).toBe(true);
  });

  it('缺價格：最省錢不挑，最少次數照挑但淨花費為空值', () => {
    const unpriced = option('unpriced', 1, action({ xp: 99, missingPrice: true }));
    expect(planTraining([cheap, unpriced], settings({ metric: 'money' }))[0].option?.key).toBe('cheap');
    const [segment] = planTraining([cheap, unpriced], settings());
    expect(segment.option?.key).toBe('unpriced');
    expect(segment.netCost).toBeNull();
    expect(trainingTotals([segment]).missingPrice).toBe(true);
  });

  const other = option('other', 1, action({ xp: 5, materials: [[9, 1]] }));
  const shared = option('shared', 1, action({ xp: 8, materials: [[7, 1]] }));
  const brief = (segments: ReturnType<typeof planTraining>) =>
    segments.map((s) => [s.option?.key ?? null, s.fromXp, s.toXp, s.actions]);

  it('限量材料用完時在等級中間換配方，共用該材料的配方一起排除', () => {
    const segments = planTraining([cheap, strong, shared, other], settings({ locks: { 1: ['cheap'], 2: ['cheap'] }, stock: { 7: 30 } }));
    expect(brief(segments)).toEqual([
      ['cheap', 0, 150, 15],
      ['other', 150, 200, 10],
      ['strong', 200, 400, 4],
    ]);
    expect([segments[1].from, segments[1].to]).toEqual([2, 3]);
    expect([...segments[0].materials]).toEqual([[7, 30]]);
    expect(trainingTotals(segments).xpNeeded).toBe(400);
  });

  it('次數只算做得滿的整數次；沒有替代配方時成為缺口', () => {
    const triple = option('triple', 1, action({ xp: 10, materials: [[5, 3]] }));
    const segments = planTraining([triple], settings({ stock: { 5: 10 } }));
    expect(brief(segments)).toEqual([
      ['triple', 0, 30, 3],
      [null, 30, 400, 0],
    ]);
    expect(planTraining([triple], settings({ stock: { 5: 0 } }))[0].option).toBeNull();
  });

  it('改後段的配方時，前段用完前的配方保留', () => {
    const all = [cheap, strong, shared, other];
    const locks = { 1: ['cheap'], 2: ['cheap'] };
    const stock = { 7: 30 };
    const segments = planTraining(all, settings({ locks, stock }));
    const next = lockRecipe(locks, segments, segments[1], 'other', 2);
    expect(next[2]).toEqual(['cheap', 'other']);
    // 改前段則取代原本的配方
    expect(lockRecipe(locks, segments, segments[0], 'other', 1)[2]).toEqual(['other']);
  });

  it('有目前經驗時，第一級只算剩下的部分', () => {
    const segments = planTraining(options, settings({ startXp: 50 }));
    expect(segments[0]).toMatchObject({ xpNeeded: 150, actions: 15 });
    expect(trainingTotals(segments).xpNeeded).toBe(350);
    // 比起點還少（資料不一致）時從起點算
    expect(planTraining(options, settings({ from: 3, startXp: 0 }))[0].xpNeeded).toBe(200);
  });

  it('經驗反推等級取不超過它的最高一級', () => {
    expect([0, 99, 100, 399, 400, 9999].map((xp) => levelForXp(levelXp, xp))).toEqual([1, 1, 2, 4, 5, 5]);
  });

  it('搜尋比對成品、物件、材料的原名與譯名，多個字詞要全部命中', () => {
    const itemBase = [
      { b_i: 0, name: 'Iron Sword' },
      { b_i: 1, name: 'Iron Bar' },
    ];
    const t = (name: string) => (name === 'Iron Bar' ? '鐵錠' : name);
    const entry = { ...option('x', 1, action({})), itemIds: [0], objectName: 'Anvil' };
    const text = recipeSearchText(entry, [[1, 3]], itemBase, t);
    expect(['', '鐵錠', 'SWORD', 'anvil 鐵錠'].map((search) => matchesSearch(text, search))).toEqual([true, true, true, true]);
    expect(matchesSearch(text, 'sword gold')).toBe(false);
  });

  it('0 經驗不參與推薦', () => {
    expect(metricScore(action({ xp: 0 }), 'xp')).toBeNull();
  });

  it('進位時忽略浮點誤差', () => {
    expect(ceilCount(100.0000000001)).toBe(100);
    expect(ceilCount(100.2)).toBe(101);
  });
});

describe('7649 資料', () => {
  let data: ReleaseData;
  beforeAll(() => {
    data = loadReleaseForTest();
  });

  it('等級經驗表來自遊戲的 Level.xp_for_level', () => {
    expect([2, 10, 99, 100].map((lv) => data.levelXp[lv])).toEqual([50, 708, 12566477, 13948839]);
  });

  it('經驗反推等級與遊戲的 Level.find_by_xp 一致', () => {
    const { Level } = loadReleaseWindowForTest() as unknown as { Level: { find_by_xp: (xp: number) => number } };
    for (let lv = 2; lv < data.levelXp.length; lv += 1) {
      for (const xp of [data.levelXp[lv] - 1, data.levelXp[lv]]) expect(levelForXp(data.levelXp, xp), String(xp)).toBe(Level.find_by_xp(xp));
    }
  });

  it('13 項技能都排得出 1 → 30 的路徑', () => {
    expect(TRAINING_SKILLS).toHaveLength(13);
    for (const skill of TRAINING_SKILLS) {
      const segments = planTraining(trainingOptions(skill, data, []), settings({ to: 30, levelXp: data.levelXp }));
      const totals = trainingTotals(segments);
      expect(totals.xpNeeded, skill).toBe(data.levelXp[30]);
      expect(totals.actions, skill).toBeGreaterThan(0);
      expect(Number.isFinite(totals.actions), skill).toBe(true);
    }
  });

  it('farming 的解鎖等級取自種子，每次收成消耗一顆種子', () => {
    const options = trainingOptions('farming', data, []);
    const itemId = (name: string) => data.itemBase.find((item) => item.name === name)!.b_i;
    const heart = options.find((entry) => entry.objectName === 'Heart Tree')!;
    expect(heart.level).toBe(30);
    expect(heart.evaluate(30).materials).toEqual([[itemId('Heart Tree Seed'), 1]]);
    expect(heart.evaluate(30).cost).toBeGreaterThan(0);
    // 沒有種子的採收物件不受影響
    expect(options.find((entry) => entry.objectName === 'Beehive')!.evaluate(30).materials).toEqual([]);
    const picked = planTraining(options, settings({ from: 1, to: 30, levelXp: data.levelXp }));
    expect(picked.every((segment) => segment.option!.level <= segment.from)).toBe(true);
    expect(picked.map((segment) => segment.option!.objectName)).not.toContain('Heart Tree');
  });

  it('fungiculture 每個配方都有材料：採收消耗孢子', () => {
    const options = trainingOptions('fungiculture', data, []);
    for (const entry of options) expect(entry.evaluate(entry.level).materials.length, entry.key).toBeGreaterThan(0);
    const russula = options.find((entry) => entry.objectName === 'Russula Mushroom')!;
    expect(russula.evaluate(russula.level).materials).toEqual([[data.itemBase.find((item) => item.name === 'Russula Spores')!.b_i, 1]]);
  });

  it('等級未到的產出不計經驗', () => {
    for (const skill of ['mining', 'alchemy'] as const) {
      for (const entry of trainingOptions(skill, data, [])) {
        if (entry.level > 1) expect(entry.evaluate(entry.level - 1).xp).toBe(0);
      }
    }
  });
});
