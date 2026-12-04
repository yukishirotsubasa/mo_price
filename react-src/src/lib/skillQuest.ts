/**
 * Skill Quest 的 exp / coins / mos / points 在新版 release 不再寫死在 quests 裡，
 * 而是由遊戲自己的 `SkillQuest.prepare()` 在執行時算出（寫回每筆 quest 的 exp / coins / mos / qp）。
 * 這裡負責：
 *  1. 帶防呆地呼叫 prepare()，失敗就回傳 false，頁面維持留白（與舊版相同）。
 *  2. 依難度與玩家累積點數（pq）的上下限，換算出表格要顯示的 min / max。
 */

type Dict = Record<string, any>;

export interface Range {
  min: number;
  max: number;
}

export interface QuestRewards {
  exp: Range;
  coins: Range;
  mos: Range;
  points: Range;
}

interface LevelSnapshot {
  hadLevel: boolean;
  level: unknown;
  hadName: boolean;
  name: unknown;
}

/** prepare() 會把技能需求寫進 item_base[*].params；先記下原狀，算完還原，避免污染其他頁面讀到的物品參數 */
function snapshotLevels(itemBase: Array<Dict>): Array<LevelSnapshot | undefined> {
  return itemBase.map((item) => {
    const params = item?.params;
    if (!params || typeof params !== 'object') return undefined;
    return {
      hadLevel: Object.prototype.hasOwnProperty.call(params, 'skill_level'),
      level: params.skill_level,
      hadName: Object.prototype.hasOwnProperty.call(params, 'skill_name'),
      name: params.skill_name,
    };
  });
}

function restoreLevels(itemBase: Array<Dict>, snapshot: Array<LevelSnapshot | undefined>) {
  itemBase.forEach((item, index) => {
    const saved = snapshot[index];
    const params = item?.params;
    if (!saved || !params || typeof params !== 'object') return;
    if (saved.hadLevel) params.skill_level = saved.level;
    else delete params.skill_level;
    if (saved.hadName) params.skill_name = saved.name;
    else delete params.skill_name;
  });
}

function isRated(quest: Dict | undefined) {
  return (
    !!quest &&
    Number.isFinite(quest.exp) &&
    Number.isFinite(quest.coins) &&
    Number.isFinite(quest.mos) &&
    Number.isFinite(quest.qp)
  );
}

/**
 * 呼叫遊戲的 `SkillQuest.prepare()`，並確認每筆任務都被算出有限數值。
 * 必須在該 release 剛載入、`window.SkillQuest` 仍是這一版時呼叫：
 * prepare() 內部以全域名稱讀取 SkillQuest / item_base / object_base 等，之後若載入了別的版本就會算到錯的資料。
 * 任何一步失敗（沒有 prepare、拋例外、有任務沒算出值）都回傳 false，不讓錯誤中斷載入。
 */
export function prepareSkillQuest(skillQuest: Dict | undefined, itemBase: Array<Dict>): boolean {
  if (!skillQuest || typeof skillQuest.prepare !== 'function') return false;
  if ((window as unknown as Dict).SkillQuest !== skillQuest) return false;
  const snapshot = snapshotLevels(itemBase);
  try {
    skillQuest.prepare();
  } catch (error) {
    console.warn('SkillQuest.prepare() 失敗，exp / coins / mos / points 欄位留白', error);
    return false;
  } finally {
    restoreLevels(itemBase, snapshot);
  }
  const quests: unknown = skillQuest.quests;
  if (!Array.isArray(quests) || quests.length === 0 || !quests.every(isRated)) {
    console.warn('SkillQuest.prepare() 後仍有任務缺少 exp / coins / mos / qp，欄位留白');
    return false;
  }
  return true;
}

function multiplier(table: unknown, grade: string) {
  return Number((table as Dict | undefined)?.[grade]);
}

function clamp(value: number, min: number, max: number) {
  return Math.max(Math.min(value, max), min);
}

/**
 * 換算單筆任務在指定難度下的 min / max。
 * - exp / coins：min 為玩家累積點數 pq = 0；max 為 bonus 達上限（MILESTONES.EXP_MAX / COIN_MAX）。
 * - mos：不受 pq 影響，min = max。
 * - points：min 為衰減到 QP_FALLOFF_MIN 之後，max 為 pq = 0；上限 QP_MAX。
 * 任何需要的欄位缺漏或非有限數都回傳 null，由呼叫端留白。
 */
export function questRewards(skillQuest: Dict, quest: Dict, grade: string): QuestRewards | null {
  const balance = skillQuest.BALANCE as Dict | undefined;
  const milestones = skillQuest.MILESTONES as Dict | undefined;
  const expMult = multiplier(skillQuest.EXP_MULTIPLIER, grade);
  const coinsMult = multiplier(skillQuest.COINS_MULTIPLIER, grade);
  const mosMult = multiplier(skillQuest.MOS_MULTIPLIER, grade);
  const expMax = Number(milestones?.EXP_MAX);
  const coinMax = Number(milestones?.COIN_MAX);
  const qpMax = Number(balance?.QP_MAX);
  const falloffMin = Number(balance?.QP_FALLOFF_MIN);
  const values = [quest.exp, quest.coins, quest.mos, quest.qp, expMult, coinsMult, mosMult, expMax, coinMax, qpMax];
  if (!values.every((value) => Number.isFinite(value))) return null;

  const exp = expMult * quest.exp;
  const coins = coinsMult * quest.coins;
  const mos = Math.round(mosMult * quest.mos);
  const pointsAtZero = clamp(Math.round(quest.qp), 1, qpMax);
  const pointsAtFloor =
    balance?.QP_FALLOFF && Number.isFinite(falloffMin)
      ? clamp(Math.round(quest.qp * falloffMin), 1, qpMax)
      : pointsAtZero;
  return {
    exp: { min: Math.round(exp), max: Math.round(exp * (1 + expMax)) },
    coins: { min: Math.round(coins), max: Math.round(coins * (1 + coinMax)) },
    mos: { min: mos, max: mos },
    points: { min: pointsAtFloor, max: pointsAtZero },
  };
}
