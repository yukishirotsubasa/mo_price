import { SLOT_DEFS } from './playerLook';
import type { ItemBaseItem } from '../types';
import type { SkillLevels } from './playerProfile';

/**
 * Equipment 頁（玩家數值配裝）的純運算：部位、需求過濾、數值加總與換算。
 *
 * 換算依據：release_2026_1025（7649）`Player.update_combat_attributes`。
 * 遊戲把已裝備物品的 params 逐項加總（power、aim、armor、archery、magic、speed），再依下表轉成戰鬥數值，
 * 這裡得到的是「裝備提供的加成」，不含玩家自己的技能等級。
 * 驗證狀態：已實測（對照遊戲函式內的運算式）；資料來源：releaseJs 內。
 */

/** 玩家需求欄位（item_base[].params.min_<key>）：同時也是換算後的戰鬥數值名稱（Health 除外） */
export const REQUIREMENT_KEYS = ['health', 'accuracy', 'strength', 'defense', 'magic', 'archery'] as const;
export type RequirementKey = (typeof REQUIREMENT_KEYS)[number];

/** 加總前的原始數值（item_base[].params 的欄位名） */
export const RAW_KEYS = ['aim', 'power', 'armor', 'magic', 'archery', 'speed'] as const;
export type RawKey = (typeof RAW_KEYS)[number];

export type RawTotals = Record<RawKey, number>;

/** 換算後的戰鬥數值（順序即畫面順序）；speed 是遊戲的移動速度值，不屬於 Accuracy 等技能加成 */
export const STAT_KEYS = ['accuracy', 'strength', 'defense', 'magic', 'archery', 'speed'] as const;
export type StatKey = (typeof STAT_KEYS)[number];

/** 各戰鬥數值取自哪個原始欄位 */
export const STAT_SOURCE: Record<StatKey, RawKey> = {
  accuracy: 'aim',
  strength: 'power',
  defense: 'armor',
  magic: 'magic',
  archery: 'archery',
  speed: 'speed',
};

export interface EquipSlot {
  /** item_base[].params.slot */
  slot: number;
  /** t() 的 key；與 Player Vision 的部位名稱一致 */
  label: string;
}

/**
 * 可配裝部位：ArmorStand 的 8 個外觀部位（順序同 Player Vision）加項鍊（7）、戒指（8）與寵物（12）。
 * 法術（10）雖然也有數值，但不是穿在身上的裝備，不列入。
 */
export const EQUIP_SLOTS: EquipSlot[] = [
  ...SLOT_DEFS.map((def) => ({ slot: def.slot, label: def.label })),
  { slot: 7, label: 'necklace' },
  { slot: 8, label: 'ring' },
  { slot: 12, label: 'pet' },
];

const EQUIP_SLOT_IDS = new Set(EQUIP_SLOTS.map((entry) => entry.slot));

/** 右手部位（盾）；雙手武器（params.disable_slot === 3）穿上時它會停用 */
export const RIGHT_HAND_SLOT = 3;

export function isEquippable(item: ItemBaseItem | undefined | null): item is ItemBaseItem {
  const slot = item?.params?.slot;
  return typeof slot === 'number' && EQUIP_SLOT_IDS.has(slot);
}

export function requirementOf(item: ItemBaseItem, key: RequirementKey): number | null {
  const value = item.params?.[`min_${key}`];
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export function hasTwoHandedDisable(item: ItemBaseItem | undefined): boolean {
  return item?.params?.disable_slot === RIGHT_HAND_SLOT;
}

/** 玩家輸入的數值；空白（或不是數字）代表不過濾 */
export type PlayerLevels = Record<RequirementKey, string>;

export function emptyLevels(): PlayerLevels {
  return { health: '', accuracy: '', strength: '', defense: '', magic: '', archery: '' };
}

/** 玩家技能（數字）轉成輸入框用的字串；沒有資料的技能為空字串 */
export function levelsFromSkills(skills: SkillLevels): PlayerLevels {
  const levels = emptyLevels();
  for (const key of REQUIREMENT_KEYS) {
    const value = skills[key];
    levels[key] = value === undefined ? '' : String(value);
  }
  return levels;
}

/** 輸入框文字轉成要寫回玩家的值：空白為 null（沒有資料）；非數字、負數、小數被拒絕 */
export function parseLevelInput(text: string): { ok: true; level: number | null } | { ok: false } {
  if (text.trim() === '') return { ok: true, level: null };
  const value = Number(text);
  if (!Number.isInteger(value) || value < 0) return { ok: false };
  return { ok: true, level: value };
}

/** 勾選＝只顯示「有這項需求」的裝備 */
export type RequirementChecks = Record<RequirementKey, boolean>;

export function defaultChecks(): RequirementChecks {
  return { health: true, accuracy: true, strength: true, defense: true, magic: true, archery: true };
}

export interface ItemFilter {
  levels: PlayerLevels;
  checks: RequirementChecks;
  /** null＝全部部位 */
  slot: number | null;
}

function parseLevel(text: string): number | null {
  if (text.trim() === '') return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

/**
 * 是否顯示這件裝備：
 * 1. 部位過濾。
 * 2. 玩家數值：該欄有填且裝備的 min_* 比它高就隱藏（欄位空白不過濾）。
 * 3. 需求過濾：有勾選的欄位中，裝備至少要有一項 min_*（勾選全部取消＝不過濾）。
 */
export function passesFilter(item: ItemBaseItem, filter: ItemFilter): boolean {
  if (filter.slot !== null && item.params?.slot !== filter.slot) return false;
  for (const key of REQUIREMENT_KEYS) {
    const level = parseLevel(filter.levels[key]);
    const required = requirementOf(item, key);
    if (level !== null && required !== null && required > level) return false;
  }
  const checked = REQUIREMENT_KEYS.filter((key) => filter.checks[key]);
  if (checked.length > 0 && !checked.some((key) => requirementOf(item, key) !== null)) return false;
  return true;
}

export function sumRaw(items: ItemBaseItem[]): RawTotals {
  const totals: RawTotals = { aim: 0, power: 0, armor: 0, magic: 0, archery: 0, speed: 0 };
  for (const item of items) {
    for (const key of RAW_KEYS) totals[key] += Number(item.params?.[key]) || 0;
  }
  return totals;
}

/**
 * 加成換算（遊戲內：技能等級 + 下列加成）：
 * Strength = power ÷ 2、Accuracy = aim ÷ 2、Archery = archery ÷ 2、Defense = armor ÷ 3、Magic = magic（1:1）。
 * Speed 是移動速度值：min(round(speed ÷ 2) + 150, 180)；完全沒有裝備時顯示 0（不是遊戲內的基礎值 150）。
 */
export function convertStats(raw: RawTotals, hasEquipment = true): Record<StatKey, number> {
  return {
    accuracy: raw.aim / 2,
    strength: raw.power / 2,
    defense: raw.armor / 3,
    magic: raw.magic,
    archery: raw.archery / 2,
    speed: hasEquipment ? Math.min(Math.round(0.5 * raw.speed) + 150, 180) : 0,
  };
}

/** 玩家輸入的數值；空白或不是數字當 0 */
export function levelValue(text: string): number {
  const value = Number(text);
  return text.trim() !== '' && Number.isFinite(value) ? value : 0;
}

// ---------------------------------------------------------------------------
// 配裝（部位 → 物品 id）與 localStorage
// ---------------------------------------------------------------------------

export type Loadout = Record<number, number>;

/** 把任意來源（localStorage）還原成合法配裝：物品必須存在、可配裝，且放在它自己的部位；雙手武器與右手互斥 */
export function sanitizeLoadout(raw: unknown, itemById: (id: number) => ItemBaseItem | undefined): Loadout {
  const result: Loadout = {};
  if (!raw || typeof raw !== 'object') return result;
  for (const [slotKey, value] of Object.entries(raw as Record<string, unknown>)) {
    const slot = Number(slotKey);
    const id = Number(value);
    const item = itemById(id);
    if (!Number.isInteger(slot) || !isEquippable(item) || item.params?.slot !== slot) continue;
    result[slot] = id;
  }
  return normalizeLoadout(result, itemById);
}

export function normalizeLoadout(loadout: Loadout, itemById: (id: number) => ItemBaseItem | undefined): Loadout {
  const twoHanded = Object.values(loadout).some((id) => hasTwoHandedDisable(itemById(id)));
  if (!twoHanded || loadout[RIGHT_HAND_SLOT] === undefined) return loadout;
  const { [RIGHT_HAND_SLOT]: _removed, ...rest } = loadout;
  return rest;
}

export function equipItem(loadout: Loadout, item: ItemBaseItem, itemById: (id: number) => ItemBaseItem | undefined): Loadout {
  const slot = item.params?.slot as number;
  return normalizeLoadout({ ...loadout, [slot]: item.b_i }, itemById);
}

export function unequipSlot(loadout: Loadout, slot: number): Loadout {
  const { [slot]: _removed, ...rest } = loadout;
  return rest;
}

// ---------------------------------------------------------------------------
// 分享字串：EQ1/<部位>:<物品 id>,<部位>:<物品 id>…（空配裝為 `EQ1/`）
// ---------------------------------------------------------------------------

const SHARE_PREFIX = 'EQ1/';

export function encodeLoadout(loadout: Loadout): string {
  const entries = EQUIP_SLOTS.flatMap((def) => (loadout[def.slot] === undefined ? [] : [`${def.slot}:${loadout[def.slot]}`]));
  return `${SHARE_PREFIX}${entries.join(',')}`;
}

/** 解析分享字串；格式不符回 null，不拋出。內容仍會經 sanitizeLoadout 過濾（物品不存在、部位不符的會被丟棄） */
export function decodeLoadout(text: string, itemById: (id: number) => ItemBaseItem | undefined): Loadout | null {
  const trimmed = text.trim();
  if (!trimmed.startsWith(SHARE_PREFIX)) return null;
  const body = trimmed.slice(SHARE_PREFIX.length);
  const raw: Record<string, number> = {};
  if (body !== '') {
    for (const entry of body.split(',')) {
      const match = /^(\d{1,3}):(\d{1,7})$/.exec(entry);
      if (!match) return null;
      raw[match[1]] = Number(match[2]);
    }
  }
  return sanitizeLoadout(raw, itemById);
}
