import { MAX_TRAINING_LEVEL } from '../data/releaseData';
import { TRAINING_SKILLS, type PreferredRange, type TrainingSkill } from './training';

/** 使用者收藏的練功配方與等級區間；全站共用，不跟玩家（換玩家偏好不變） */
export interface TrainingFavorite extends PreferredRange {
  skill: TrainingSkill;
}

export interface FavoriteState {
  /** 練功路徑是否優先使用收藏 */
  prefer: boolean;
  items: TrainingFavorite[];
}

export const FAVORITES_KEY = 'skillTraining.favorites';

export const DEFAULT_FAVORITE_STATE: FavoriteState = { prefer: true, items: [] };

const isLevel = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 1 && (value as number) <= MAX_TRAINING_LEVEL;

/** 讀回儲存內容；格式不符的項目直接丟掉，同技能同配方只留第一筆。區間 from < to 才有意義 */
export function parseFavorites(raw: unknown): FavoriteState {
  if (!raw || typeof raw !== 'object') return DEFAULT_FAVORITE_STATE;
  const { prefer, items } = raw as { prefer?: unknown; items?: unknown };
  const seen = new Set<string>();
  const valid: TrainingFavorite[] = [];
  if (Array.isArray(items)) {
    for (const entry of items) {
      if (!entry || typeof entry !== 'object') continue;
      const { skill, key, from, to } = entry as Record<string, unknown>;
      if (!TRAINING_SKILLS.includes(skill as TrainingSkill) || typeof key !== 'string') continue;
      if (!isLevel(from) || !isLevel(to) || from >= to) continue;
      const id = `${skill}:${key}`;
      if (seen.has(id)) continue;
      seen.add(id);
      valid.push({ skill: skill as TrainingSkill, key, from, to });
    }
  }
  return { prefer: prefer !== false, items: valid };
}

export const findFavorite = (items: readonly TrainingFavorite[], skill: TrainingSkill, key: string) =>
  items.find((entry) => entry.skill === skill && entry.key === key);

/** 已收藏就取消，否則以給定區間加入 */
export function toggleFavorite(items: readonly TrainingFavorite[], skill: TrainingSkill, key: string, from: number, to: number) {
  if (findFavorite(items, skill, key)) return items.filter((entry) => !(entry.skill === skill && entry.key === key));
  return [...items, { skill, key, from, to }];
}

/** 改區間；維持 1 ≤ from < to ≤ 上限：被改的一端推到合法值，另一端不夠空間時跟著讓開 */
export function updateRange(items: readonly TrainingFavorite[], skill: TrainingSkill, key: string, change: { from?: number; to?: number }) {
  return items.map((entry) => {
    if (entry.skill !== skill || entry.key !== key) return entry;
    let { from, to } = entry;
    if (change.from !== undefined) {
      from = Math.min(Math.max(Math.round(change.from), 1), MAX_TRAINING_LEVEL - 1);
      if (to <= from) to = from + 1;
    }
    if (change.to !== undefined) {
      to = Math.min(Math.max(Math.round(change.to), 2), MAX_TRAINING_LEVEL);
      if (from >= to) from = to - 1;
    }
    return { ...entry, from, to };
  });
}

export type FavoriteStatus = 'expired' | 'active' | 'upcoming';

/** 相對目前等級：上限已不高於目前等級為 expired（沒有剩下的等級要練）、涵蓋目前等級為 active */
export function favoriteStatus(favorite: PreferredRange, level: number): FavoriteStatus {
  if (favorite.to <= level) return 'expired';
  return favorite.from <= level ? 'active' : 'upcoming';
}

/** [from, to) 之中沒有任何收藏涵蓋的等級，合併成連續區間（end 為不含的等級） */
export function uncoveredRanges(favorites: readonly PreferredRange[], from: number, to: number) {
  const ranges: Array<[number, number]> = [];
  for (let level = from; level < to; level += 1) {
    if (favorites.some((entry) => entry.from <= level && level < entry.to)) continue;
    const last = ranges[ranges.length - 1];
    if (last && last[1] === level) last[1] = level + 1;
    else ranges.push([level, level + 1]);
  }
  return ranges;
}

// ---------------------------------------------------------------------------
// 分享碼：SK1/<技能>/<配方 key（URI 編碼）>:<from>-<to>,…（沒有收藏為 `SK1/<技能>/`）
// 只含配方與整數等級區間；不含等級、經驗與玩家資料
// ---------------------------------------------------------------------------

const SHARE_PREFIX = 'SK1/';

export function encodeFavorites(skill: TrainingSkill, items: readonly TrainingFavorite[]): string {
  const entries = items.filter((entry) => entry.skill === skill).map((entry) => `${encodeURIComponent(entry.key)}:${entry.from}-${entry.to}`);
  return `${SHARE_PREFIX}${skill}/${entries.join(',')}`;
}

/** 解析分享碼；格式不符回 null，不拋出。區間不合法（不在等級範圍、起點不小於終點）的項目會被丟棄；版本裡不存在的配方保留，之後標為已失效 */
export function decodeFavorites(text: string): { skill: TrainingSkill; items: TrainingFavorite[] } | null {
  const trimmed = text.trim();
  if (!trimmed.startsWith(SHARE_PREFIX)) return null;
  const [skill, body, ...extra] = trimmed.slice(SHARE_PREFIX.length).split('/');
  if (extra.length > 0 || body === undefined || !TRAINING_SKILLS.includes(skill as TrainingSkill)) return null;
  const raw: unknown[] = [];
  if (body !== '') {
    for (const entry of body.split(',')) {
      const match = /^([^:]+):(\d{1,3})-(\d{1,3})$/.exec(entry);
      if (!match) return null;
      let key: string;
      try {
        key = decodeURIComponent(match[1]);
      } catch {
        return null;
      }
      raw.push({ skill, key, from: Number(match[2]), to: Number(match[3]) });
    }
  }
  return { skill: skill as TrainingSkill, items: parseFavorites({ items: raw }).items };
}

/** 匯入合併：同技能同配方以匯入的區間為準，其餘收藏不動 */
export function mergeFavorites(existing: readonly TrainingFavorite[], imported: readonly TrainingFavorite[]): TrainingFavorite[] {
  const incoming = new Set(imported.map((entry) => `${entry.skill}:${entry.key}`));
  return [...existing.filter((entry) => !incoming.has(`${entry.skill}:${entry.key}`)), ...imported];
}
