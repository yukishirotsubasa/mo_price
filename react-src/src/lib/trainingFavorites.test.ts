import { describe, expect, it } from 'vitest';
import { MAX_TRAINING_LEVEL } from '../data/releaseData';
import { decodeFavorites, encodeFavorites, favoriteStatus, mergeFavorites, parseFavorites, toggleFavorite, uncoveredRanges, updateRange, type TrainingFavorite } from './trainingFavorites';

const fav = (key: string, from: number, to: number, skill: TrainingFavorite['skill'] = 'forging'): TrainingFavorite => ({ skill, key, from, to });

describe('parseFavorites', () => {
  it('壞資料回預設，壞項目丟掉，同技能同配方留第一筆', () => {
    expect(parseFavorites(null)).toEqual({ prefer: true, items: [] });
    const state = parseFavorites({
      prefer: false,
      items: [
        fav('a', 1, 10),
        fav('a', 5, 20),
        fav('b', 10, 10),
        fav('c', 0, 5),
        fav('d', 1.5, 5),
        fav('e', 1, MAX_TRAINING_LEVEL + 1),
        { skill: 'nope', key: 'f', from: 1, to: 5 },
        { skill: 'forging', key: 7, from: 1, to: 5 },
        'x',
        fav('a', 1, 10, 'mining'),
      ],
    });
    expect(state.prefer).toBe(false);
    expect(state.items).toEqual([fav('a', 1, 10), fav('a', 1, 10, 'mining')]);
  });
});

describe('toggleFavorite / updateRange', () => {
  it('同技能同配方再按一次取消', () => {
    const added = toggleFavorite([], 'forging', 'a', 1, 10);
    expect(added).toEqual([fav('a', 1, 10)]);
    expect(toggleFavorite(added, 'mining', 'a', 1, 10)).toHaveLength(2);
    expect(toggleFavorite(added, 'forging', 'a', 1, 10)).toEqual([]);
  });

  it('改區間維持 from < to 且在等級範圍內', () => {
    const items = [fav('a', 10, 20), fav('b', 1, 5)];
    expect(updateRange(items, 'forging', 'a', { from: 30 })[0]).toMatchObject({ from: 30, to: 31 });
    expect(updateRange(items, 'forging', 'a', { to: 5 })[0]).toMatchObject({ from: 4, to: 5 });
    expect(updateRange(items, 'forging', 'a', { to: 999 })[0]).toMatchObject({ from: 10, to: MAX_TRAINING_LEVEL });
    expect(updateRange(items, 'forging', 'a', { from: MAX_TRAINING_LEVEL })[0]).toMatchObject({ from: MAX_TRAINING_LEVEL - 1, to: MAX_TRAINING_LEVEL });
    expect(updateRange(items, 'forging', 'a', { from: 12 })[1]).toBe(items[1]);
  });
});

describe('favoriteStatus', () => {
  it('上限不高於目前等級為已過期，涵蓋目前等級為進行中', () => {
    const range = { key: 'a', from: 10, to: 20 };
    expect([5, 10, 19, 20, 30].map((level) => favoriteStatus(range, level))).toEqual(['upcoming', 'active', 'active', 'expired', 'expired']);
  });
});

describe('uncoveredRanges', () => {
  it('列出沒被收藏涵蓋的等級區間', () => {
    const favorites = [fav('a', 5, 10), fav('b', 8, 12)];
    expect(uncoveredRanges(favorites, 1, 15)).toEqual([[1, 5], [12, 15]]);
    expect(uncoveredRanges(favorites, 6, 9)).toEqual([]);
    expect(uncoveredRanges([], 3, 6)).toEqual([[3, 6]]);
  });
});

describe('分享碼', () => {
  it('只編目前技能的收藏，解碼後一致；key 含特殊字元也不會壞', () => {
    const items = [fav('object-44-0', 5, 20), fav('breeding-a:b,c', 1, 9), fav('x', 1, 5, 'mining')];
    const code = encodeFavorites('forging', items);
    expect(code).toBe('SK1/forging/object-44-0:5-20,breeding-a%3Ab%2Cc:1-9');
    expect(decodeFavorites(code)).toEqual({ skill: 'forging', items: items.slice(0, 2) });
    expect(decodeFavorites(encodeFavorites('forging', []))).toEqual({ skill: 'forging', items: [] });
  });

  it('格式不符回 null；不合法的區間丟棄、其餘保留', () => {
    for (const text of ['', 'EQ1/', 'SK1/', 'SK1/nope/a:1-5', 'SK1/forging/a', 'SK1/forging/a:1-5,', 'SK1/forging/a:1-5/b', 'SK1/forging/%E0%A4%A:1-5']) {
      expect(decodeFavorites(text)).toBeNull();
    }
    expect(decodeFavorites(`  SK1/forging/a:5-5,b:1-${MAX_TRAINING_LEVEL + 1},c:2-9,c:3-4  `)?.items).toEqual([fav('c', 2, 9)]);
  });

  it('合併時同配方以匯入的區間為準，其他收藏保留', () => {
    const merged = mergeFavorites([fav('a', 1, 5), fav('b', 1, 5), fav('a', 1, 5, 'mining')], [fav('a', 10, 20)]);
    expect(merged).toEqual([fav('b', 1, 5), fav('a', 1, 5, 'mining'), fav('a', 10, 20)]);
  });
});
