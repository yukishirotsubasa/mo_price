import { useCallback, useState } from 'react';
import { DEFAULT_FAVORITE_STATE, FAVORITES_KEY, parseFavorites, type FavoriteState } from '../lib/trainingFavorites';
import { readStorage, writeStorage } from '../lib/storage';

function load(): FavoriteState {
  const text = readStorage(FAVORITES_KEY);
  if (!text) return DEFAULT_FAVORITE_STATE;
  try {
    return parseFavorites(JSON.parse(text));
  } catch {
    return DEFAULT_FAVORITE_STATE;
  }
}

/** 練功收藏：只在使用者操作時寫入，不會因為重算路徑而自動存 */
export function useTrainingFavorites() {
  const [state, setState] = useState(load);
  const update = useCallback((change: (prev: FavoriteState) => FavoriteState) => {
    setState((prev) => {
      const next = change(prev);
      writeStorage(FAVORITES_KEY, JSON.stringify(next));
      return next;
    });
  }, []);
  return [state, update] as const;
}
