import { describe, expect, it } from 'vitest';
import { MAX_TRAINING_LEVEL } from '../data/releaseData';
import { favoriteStatus, parseFavorites, toggleFavorite, uncoveredRanges, updateRange, type TrainingFavorite } from './trainingFavorites';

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
