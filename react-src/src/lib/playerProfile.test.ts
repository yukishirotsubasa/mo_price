import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MANUAL_PLAYER,
  PROFILES_STORAGE_KEY,
  SKILL_NAMES,
  addPlayer,
  applyFetchedSkills,
  cooldownRemaining,
  emptyProfiles,
  fetchPlayerSkills,
  isLevelShort,
  mergeSkills,
  parseLeaderboard,
  readProfiles,
  removePlayer,
  resetCooldowns,
  sanitizeProfiles,
  setActive,
  savedXp,
  setSkillLevel,
  setSkillXp,
  writeProfiles,
  type ProfilesState,
} from './playerProfile';

/** 使用者提供格式的回應樣本：技能項目與非技能項目混在同一個陣列 */
const sample = [
  { player: 'Tester', board: 'forging', score: 115, position: 3, last_score: 114, last_position: 3 },
  { player: 'Tester', board: 'total', score: 2000, position: 10, last_score: 1990, last_position: 10 },
  { player: 'Tester', board: 'party', score: 5, position: 1, last_score: 5, last_position: 1 },
];

function response(body: unknown, init: { ok?: boolean; status?: number } = {}) {
  return {
    ok: init.ok ?? true,
    status: init.status ?? 200,
    json: async () => body,
  } as unknown as Response;
}

describe('技能清單', () => {
  it('19 項：戰鬥 6、製作 8、採集 5，且不重複', () => {
    expect(SKILL_NAMES).toHaveLength(19);
    expect(new Set(SKILL_NAMES).size).toBe(19);
  });
});

describe('parseLeaderboard', () => {
  it('取出技能項目並忽略 total、party 等非技能項目', () => {
    expect(parseLeaderboard(sample)).toEqual({ forging: 115 });
  });
  it('{}、非陣列、沒有技能項目的陣列都是失敗', () => {
    expect(parseLeaderboard({})).toBeNull();
    expect(parseLeaderboard('x')).toBeNull();
    expect(parseLeaderboard(null)).toBeNull();
    expect(parseLeaderboard([])).toBeNull();
    expect(parseLeaderboard([{ board: 'total', score: 1 }])).toBeNull();
  });
  it('等級不是非負整數的技能項目不算', () => {
    expect(parseLeaderboard([{ board: 'forging', score: -1 }, { board: 'mining', score: 1.5 }])).toBeNull();
  });
});

describe('fetchPlayerSkills 與合併', () => {
  beforeEach(() => {
    resetCooldowns();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('成功：解析出 forging 115', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response(sample));
    const result = await fetchPlayerSkills('Tester', fetchMock as unknown as typeof fetch);
    expect(result).toEqual({ ok: true, skills: { forging: 115 } });
    expect(fetchMock).toHaveBeenCalledWith('https://rpg-de2.mo.ee/playerskills?n=Tester');
  });

  it('名稱會做 URL 編碼', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response(sample));
    await fetchPlayerSkills('A B&c', fetchMock as unknown as typeof fetch);
    expect(fetchMock).toHaveBeenCalledWith('https://rpg-de2.mo.ee/playerskills?n=A%20B%26c');
  });

  const failures: [string, () => Promise<Response>][] = [
    ['{}', async () => response({})],
    ['非陣列', async () => response('oops')],
    ['陣列但沒有技能項目', async () => response([{ board: 'total', score: 3 }])],
    ['HTTP 500', async () => response([], { ok: false, status: 500 })],
    ['fetch 丟錯', async () => Promise.reject(new Error('network'))],
  ];
  for (const [label, impl] of failures) {
    it(`${label}：判為失敗，舊資料不變`, async () => {
      const added = addPlayer(emptyProfiles(), 'Tester');
      if (!added.ok) throw new Error('add failed');
      const state = setSkillLevel(added.state, 'Tester', 'mining', 40);
      const before = JSON.stringify(state);
      const result = await fetchPlayerSkills('Tester', vi.fn(impl) as unknown as typeof fetch);
      expect(result).toEqual({ ok: false, reason: 'failed' });
      expect(JSON.stringify(state)).toBe(before);
    });
  }

  it('成功合併只覆蓋回應有的技能，沒回應的技能（含手動值）保留', () => {
    expect(mergeSkills({ forging: 10, mining: 40 }, { forging: 115 })).toEqual({ forging: 115, mining: 40 });
    const added = addPlayer(emptyProfiles(), 'Tester');
    if (!added.ok) throw new Error('add failed');
    const withManual = setSkillLevel(added.state, 'Tester', 'mining', 40);
    const next = applyFetchedSkills(withManual, 'Tester', { forging: 115 }, 1234);
    const player = next.players.find((p) => p.name === 'Tester')!;
    expect(player.skills).toEqual({ mining: 40, forging: 115 });
    expect(player.fetchedAt).toBe(1234);
  });

  it('60 秒內第二次更新被擋，60 秒後可再更新（失敗也算一次嘗試）', async () => {
    let clock = 1_000_000;
    const now = () => clock;
    const fetchMock = vi.fn().mockResolvedValue(response({}));
    const impl = fetchMock as unknown as typeof fetch;

    expect((await fetchPlayerSkills('Tester', impl, now)).ok).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    clock += 59_000;
    expect(await fetchPlayerSkills('Tester', impl, now)).toEqual({ ok: false, reason: 'cooldown' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(cooldownRemaining('Tester', clock)).toBe(1000);

    clock += 1_000;
    await fetchPlayerSkills('Tester', impl, now);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('不同玩家的冷卻各自計算', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response(sample));
    const impl = fetchMock as unknown as typeof fetch;
    await fetchPlayerSkills('A', impl, () => 1);
    expect((await fetchPlayerSkills('B', impl, () => 2)).ok).toBe(true);
  });
});

describe('player.profiles 的驗證與寫入', () => {
  beforeEach(() => localStorage.clear());

  it('沒存過：只有 manual，且讀取不會寫入', () => {
    expect(readProfiles()).toEqual(emptyProfiles());
    expect(localStorage.getItem(PROFILES_STORAGE_KEY)).toBeNull();
  });

  it('損毀的 JSON 回到預設', () => {
    localStorage.setItem(PROFILES_STORAGE_KEY, '{not json');
    expect(readProfiles()).toEqual(emptyProfiles());
  });

  it('型別錯誤整體回到預設', () => {
    expect(sanitizeProfiles('x')).toEqual(emptyProfiles());
    expect(sanitizeProfiles({ active: 'a', players: 'nope' })).toEqual(emptyProfiles());
  });

  it('技能名稱不在清單、等級為負或小數的項目被丟棄', () => {
    const state = sanitizeProfiles({
      active: 'manual',
      players: [
        {
          name: 'Tester',
          skills: { forging: 10, bogus: 5, mining: -1, fishing: 2.5, farming: '3' },
          fetchedAt: 99,
        },
        { name: 5, skills: {} },
        null,
      ],
    });
    expect(state.players.map((p) => p.name)).toEqual(['manual', 'Tester']);
    expect(state.players[1]).toEqual({ name: 'Tester', skills: { forging: 10 }, fetchedAt: 99 });
  });

  it('active 指向不存在的玩家時退回 manual', () => {
    const state = sanitizeProfiles({ active: 'ghost', players: [{ name: 'Tester', skills: {}, fetchedAt: null }] });
    expect(state.active).toBe(MANUAL_PLAYER);
  });

  it('active 指向存在的玩家時保留', () => {
    const state = sanitizeProfiles({ active: 'Tester', players: [{ name: 'Tester', skills: {}, fetchedAt: null }] });
    expect(state.active).toBe('Tester');
  });

  it('存的資料沒有 manual 時自動補上；manual 的 fetchedAt 一律為 null', () => {
    const state = sanitizeProfiles({ active: 'x', players: [{ name: 'manual', skills: { forging: 3 }, fetchedAt: 5 }] });
    expect(state.players[0]).toEqual({ name: 'manual', skills: { forging: 3 }, fetchedAt: null });
    expect(sanitizeProfiles({ players: [] }).players[0].name).toBe('manual');
  });

  it('讀回時命名玩家最多 10 個，重名丟棄', () => {
    const players = Array.from({ length: 12 }, (_, i) => ({ name: `p${i}`, skills: {}, fetchedAt: null }));
    players.push({ name: 'p0', skills: { forging: 1 }, fetchedAt: null });
    const state = sanitizeProfiles({ active: 'manual', players });
    expect(state.players).toHaveLength(11);
    expect(state.players.filter((p) => p.name === 'p0')).toHaveLength(1);
  });

  it('寫入後讀回一致', () => {
    const added = addPlayer(emptyProfiles(), 'Tester');
    if (!added.ok) throw new Error('add failed');
    const state = setSkillLevel(added.state, 'Tester', 'forging', 77);
    writeProfiles(state);
    expect(readProfiles()).toEqual(state);
  });
});

describe('玩家操作', () => {
  function withNamed(count: number): ProfilesState {
    let state = emptyProfiles();
    for (let i = 0; i < count; i += 1) {
      const result = addPlayer(state, `p${i}`);
      if (!result.ok) throw new Error(result.reason);
      state = result.state;
    }
    return state;
  }

  it('新增玩家並切換過去', () => {
    const result = addPlayer(emptyProfiles(), '  Tester ');
    expect(result.ok && result.state.active).toBe('Tester');
  });

  it('第 11 個命名玩家被拒', () => {
    expect(withNamed(10).players).toHaveLength(11);
    expect(addPlayer(withNamed(10), 'extra')).toEqual({ ok: false, reason: 'full' });
  });

  it('空白名稱與重名（含 manual）被拒', () => {
    expect(addPlayer(emptyProfiles(), '   ')).toEqual({ ok: false, reason: 'empty' });
    expect(addPlayer(withNamed(1), 'p0')).toEqual({ ok: false, reason: 'duplicate' });
    expect(addPlayer(emptyProfiles(), 'manual')).toEqual({ ok: false, reason: 'duplicate' });
  });

  it('manual 不能刪', () => {
    const state = withNamed(2);
    expect(removePlayer(state, MANUAL_PLAYER)).toBe(state);
    expect(removePlayer(state, MANUAL_PLAYER).players[0].name).toBe('manual');
  });

  it('刪掉目前玩家時退回 manual；刪別人不影響目前玩家', () => {
    const state = withNamed(2);
    expect(state.active).toBe('p1');
    expect(removePlayer(state, 'p1').active).toBe('manual');
    expect(removePlayer(state, 'p0').active).toBe('p1');
  });

  it('切換到不存在的玩家被忽略', () => {
    const state = withNamed(1);
    expect(setActive(state, 'ghost')).toBe(state);
    expect(setActive(state, 'manual').active).toBe('manual');
  });

  it('設定與清除單一技能等級；非法等級被忽略', () => {
    let state = setSkillLevel(emptyProfiles(), 'manual', 'forging', 50);
    expect(state.players[0].skills).toEqual({ forging: 50 });
    expect(setSkillLevel(state, 'manual', 'forging', -3)).toBe(state);
    expect(setSkillLevel(state, 'manual', 'forging', 2.5)).toBe(state);
    state = setSkillLevel(state, 'manual', 'forging', null);
    expect(state.players[0].skills).toEqual({});
  });
});

describe('技能目前經驗', () => {
  // 每 100 經驗一級
  const levelForXp = (xp: number) => Math.floor(xp / 100) + 1;
  const base = setSkillLevel(emptyProfiles(), 'manual', 'forging', 3);
  const saved = setSkillXp(base, 'manual', 'forging', 450);
  const usable = (state: typeof saved) => savedXp(state.players[0], 'forging', levelForXp);

  it('保存時記下當下等級；清除後不留欄位', () => {
    expect(saved.players[0].xp).toEqual({ forging: { xp: 450, level: 3 } });
    expect(setSkillXp(saved, 'manual', 'forging', null).players[0]).not.toHaveProperty('xp');
    expect(setSkillXp(base, 'manual', 'forging', null)).toBe(base);
    expect(setSkillXp(base, 'manual', 'forging', 1.5)).toBe(base);
  });

  it('等級沒變，或變成跟經驗一致時沿用；其他變化視為過期', () => {
    expect(usable(saved)).toBe(450);
    expect(usable(setSkillLevel(saved, 'manual', 'forging', 5))).toBe(450);
    expect(usable(setSkillLevel(saved, 'manual', 'forging', 6))).toBeNull();
  });

  it('讀回時保留合法項目、丟掉非法項目', () => {
    expect(sanitizeProfiles(saved)).toEqual(saved);
    const dirty = { active: 'manual', players: [{ name: 'manual', skills: {}, xp: { forging: { xp: -1 }, nope: { xp: 1 } } }] };
    expect(sanitizeProfiles(dirty).players[0]).not.toHaveProperty('xp');
  });
});

describe('isLevelShort', () => {
  it('玩家等級低於需求才算不足', () => {
    expect(isLevelShort({ forging: 10 }, 'forging', 11)).toBe(true);
    expect(isLevelShort({ forging: 11 }, 'forging', 11)).toBe(false);
    expect(isLevelShort({ forging: 50 }, 'forging', 11)).toBe(false);
  });
  it('沒有資料時不變色', () => {
    expect(isLevelShort({}, 'forging', 99)).toBe(false);
    expect(isLevelShort({ mining: 1 }, 'forging', 99)).toBe(false);
  });
  it('等級 0 是有資料；需求為空時不變色', () => {
    expect(isLevelShort({ forging: 0 }, 'forging', 1)).toBe(true);
    expect(isLevelShort({ forging: 0 }, 'forging', null)).toBe(false);
    expect(isLevelShort({ forging: 0 }, 'forging', undefined)).toBe(false);
  });
});
