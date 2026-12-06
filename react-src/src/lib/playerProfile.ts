import { readStorage, writeStorage } from './storage';

/** 玩家技能資料層：技能清單、player.profiles 的驗證與寫入、排行榜解析與請求 */

export const COMBAT_SKILLS = ['health', 'accuracy', 'strength', 'defense', 'magic', 'archery'] as const;
export const CRAFT_SKILLS = ['forging', 'jewelry', 'fletching', 'wizardry', 'carpentry', 'alchemy', 'cooking', 'breeding'] as const;
export const GATHER_SKILLS = ['woodcutting', 'mining', 'fishing', 'farming', 'fungiculture'] as const;

export const SKILL_NAMES = [...COMBAT_SKILLS, ...CRAFT_SKILLS, ...GATHER_SKILLS] as const;
export type SkillName = (typeof SKILL_NAMES)[number];

/** 技能名稱到等級；沒有資料的技能不出現在物件裡 */
export type SkillLevels = Partial<Record<SkillName, number>>;

export interface PlayerProfile {
  name: string;
  skills: SkillLevels;
  /** 上次成功從排行榜更新的毫秒時間戳；沒更新過為 null */
  fetchedAt: number | null;
}

export interface ProfilesState {
  active: string;
  players: PlayerProfile[];
}

export const MANUAL_PLAYER = 'manual';
export const MAX_NAMED_PLAYERS = 10;
export const PROFILES_STORAGE_KEY = 'player.profiles';
export const REFRESH_COOLDOWN_MS = 60_000;
export const LEADERBOARD_URL = 'https://rpg-de2.mo.ee/playerskills';

const SKILL_SET: ReadonlySet<string> = new Set(SKILL_NAMES);

export function isSkillName(value: unknown): value is SkillName {
  return typeof value === 'string' && SKILL_SET.has(value);
}

function isLevel(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

export function emptyProfiles(): ProfilesState {
  return { active: MANUAL_PLAYER, players: [{ name: MANUAL_PLAYER, skills: {}, fetchedAt: null }] };
}

function sanitizeSkills(raw: unknown): SkillLevels {
  const skills: SkillLevels = {};
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return skills;
  for (const [key, value] of Object.entries(raw)) {
    if (isSkillName(key) && isLevel(value)) skills[key] = value;
  }
  return skills;
}

/**
 * 把任意值清成合法的 ProfilesState：無效項目丟棄、manual 永遠在最前、
 * 命名玩家重名或超過 10 個的後面丟棄、active 指向不存在的玩家時退回 manual
 */
export function sanitizeProfiles(raw: unknown): ProfilesState {
  const result = emptyProfiles();
  if (typeof raw !== 'object' || raw === null) return result;
  const record = raw as { active?: unknown; players?: unknown };
  if (!Array.isArray(record.players)) return result;

  const seen = new Set<string>([MANUAL_PLAYER]);
  for (const entry of record.players) {
    if (typeof entry !== 'object' || entry === null) continue;
    const item = entry as { name?: unknown; skills?: unknown; fetchedAt?: unknown };
    if (typeof item.name !== 'string') continue;
    const fetchedAt = typeof item.fetchedAt === 'number' && Number.isFinite(item.fetchedAt) ? item.fetchedAt : null;
    if (item.name === MANUAL_PLAYER) {
      result.players[0] = { name: MANUAL_PLAYER, skills: sanitizeSkills(item.skills), fetchedAt: null };
      continue;
    }
    const name = item.name.trim();
    if (name === '' || seen.has(name) || result.players.length > MAX_NAMED_PLAYERS) continue;
    seen.add(name);
    result.players.push({ name, skills: sanitizeSkills(item.skills), fetchedAt });
  }
  if (typeof record.active === 'string' && result.players.some((player) => player.name === record.active)) {
    result.active = record.active;
  }
  return result;
}

export function readProfiles(): ProfilesState {
  const raw = readStorage(PROFILES_STORAGE_KEY);
  if (raw === null) return emptyProfiles();
  try {
    return sanitizeProfiles(JSON.parse(raw));
  } catch {
    return emptyProfiles();
  }
}

export function writeProfiles(state: ProfilesState) {
  writeStorage(PROFILES_STORAGE_KEY, JSON.stringify(state));
}

export function getActivePlayer(state: ProfilesState): PlayerProfile {
  return state.players.find((player) => player.name === state.active) ?? state.players[0];
}

export type AddPlayerResult = { ok: true; state: ProfilesState } | { ok: false; reason: 'empty' | 'duplicate' | 'full' };

/** 新增命名玩家並切換過去；空白、與既有同名（含 manual）或已有 10 個命名玩家時拒絕 */
export function addPlayer(state: ProfilesState, rawName: string): AddPlayerResult {
  const name = rawName.trim();
  if (name === '') return { ok: false, reason: 'empty' };
  if (state.players.some((player) => player.name === name)) return { ok: false, reason: 'duplicate' };
  if (state.players.length - 1 >= MAX_NAMED_PLAYERS) return { ok: false, reason: 'full' };
  return {
    ok: true,
    state: { active: name, players: [...state.players, { name, skills: {}, fetchedAt: null }] },
  };
}

/** 刪除命名玩家；manual 與不存在的名稱原樣回傳。刪到目前玩家時退回 manual */
export function removePlayer(state: ProfilesState, name: string): ProfilesState {
  if (name === MANUAL_PLAYER || !state.players.some((player) => player.name === name)) return state;
  return {
    active: state.active === name ? MANUAL_PLAYER : state.active,
    players: state.players.filter((player) => player.name !== name),
  };
}

export function setActive(state: ProfilesState, name: string): ProfilesState {
  if (!state.players.some((player) => player.name === name)) return state;
  return { ...state, active: name };
}

/** 設定單一技能等級；level 為 null 代表清除（沒有資料）；非法等級原樣回傳 */
export function setSkillLevel(state: ProfilesState, name: string, skill: SkillName, level: number | null): ProfilesState {
  if (level !== null && !isLevel(level)) return state;
  return {
    ...state,
    players: state.players.map((player) => {
      if (player.name !== name) return player;
      const skills = { ...player.skills };
      if (level === null) delete skills[skill];
      else skills[skill] = level;
      return { ...player, skills };
    }),
  };
}

/**
 * 解析排行榜回應：陣列中 board 為技能名稱且 score 為非負整數的項目才算；
 * 非陣列、{}、一個技能都沒對到回傳 null（視為失敗）
 */
export function parseLeaderboard(json: unknown): SkillLevels | null {
  if (!Array.isArray(json)) return null;
  const skills: SkillLevels = {};
  let matched = 0;
  for (const entry of json) {
    if (typeof entry !== 'object' || entry === null) continue;
    const { board, score } = entry as { board?: unknown; score?: unknown };
    if (isSkillName(board) && isLevel(score)) {
      skills[board] = score;
      matched += 1;
    }
  }
  return matched > 0 ? skills : null;
}

/** 只覆蓋回應有的技能，沒回應的技能（含手動值）保留 */
export function mergeSkills(existing: SkillLevels, fetched: SkillLevels): SkillLevels {
  return { ...existing, ...fetched };
}

/** 把成功的排行榜結果寫進指定玩家，並更新 fetchedAt */
export function applyFetchedSkills(state: ProfilesState, name: string, fetched: SkillLevels, now: number): ProfilesState {
  return {
    ...state,
    players: state.players.map((player) =>
      player.name === name ? { ...player, skills: mergeSkills(player.skills, fetched), fetchedAt: now } : player,
    ),
  };
}

// 同一玩家 60 秒內不重複請求；以最近一次嘗試起算，成功與失敗都算，只存在記憶體
const lastAttempt = new Map<string, number>();

/** 還需等待的毫秒數；可以請求時為 0 */
export function cooldownRemaining(name: string, now: number = Date.now()): number {
  const last = lastAttempt.get(name);
  if (last === undefined) return 0;
  return Math.max(0, last + REFRESH_COOLDOWN_MS - now);
}

export function resetCooldowns() {
  lastAttempt.clear();
}

export type FetchResult = { ok: true; skills: SkillLevels } | { ok: false; reason: 'cooldown' | 'failed' };

/** 向排行榜請求玩家技能；網路錯誤、HTTP 非 2xx、回應不合格式一律回 failed，細節只寫 console */
export async function fetchPlayerSkills(
  name: string,
  fetchImpl: typeof fetch = fetch,
  now: () => number = Date.now,
): Promise<FetchResult> {
  if (cooldownRemaining(name, now()) > 0) return { ok: false, reason: 'cooldown' };
  lastAttempt.set(name, now());
  try {
    const response = await fetchImpl(`${LEADERBOARD_URL}?n=${encodeURIComponent(name)}`);
    if (!response.ok) {
      console.warn(`playerskills HTTP ${response.status}`);
      return { ok: false, reason: 'failed' };
    }
    const skills = parseLeaderboard(await response.json());
    if (!skills) {
      console.warn('playerskills: no skill entries in response');
      return { ok: false, reason: 'failed' };
    }
    return { ok: true, skills };
  } catch (error) {
    console.warn('playerskills request failed', error);
    return { ok: false, reason: 'failed' };
  }
}

/** 需求等級是否高於玩家等級；玩家該技能沒資料時一律 false（不變色） */
export function isLevelShort(skills: SkillLevels, skill: SkillName, required: number | null | undefined): boolean {
  const have = skills[skill];
  if (have === undefined || required === null || required === undefined) return false;
  return have < required;
}
