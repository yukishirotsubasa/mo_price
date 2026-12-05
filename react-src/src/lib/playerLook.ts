import type { BodyPartEntry, BodyPartImage, BodyPartTable, ImageSheetInfo, ItemBaseItem, ReleaseData } from '../types';

/**
 * 玩家視覺配裝：從 release 資料組出靜態（站立姿勢、不含動畫）的角色圖，支援染色。
 *
 * 資料鏈：item_base[].params.visible（部位 → 編號）→ BODY_PARTS[部位][編號].img（sheet/x/y/pos）
 *        → IMAGE_SHEET[sheet]（url、tile 尺寸）。
 * 組圖順序與靜態姿勢下的偏移是依遊戲端 drawBody 的行為重寫，不呼叫遊戲函式。
 */

/** item_base[].params.visible 會出現的部位 key */
export type VisibleKey =
  | 'helmet'
  | 'cape'
  | 'body'
  | 'pants'
  | 'boots'
  | 'hands'
  | 'left_hand'
  | 'right_hand'
  | 'shield'
  | 'weapon';

export type Visible = Partial<Record<VisibleKey, number>>;

export type SlotId = 'head' | 'back' | 'body' | 'hands' | 'pants' | 'legs' | 'leftHand' | 'rightHand';

export interface SlotDef {
  id: SlotId;
  /** item_base[].params.slot 的值（ArmorStand.allowed_categories） */
  slot: number;
  /** 遊戲內 ArmorStand 的部位名稱，同時是 t() 的 key */
  label: string;
  /** 這個部位的裝備會寫入的 visible key，順序同時是分享字串內的順序 */
  keys: VisibleKey[];
}

/**
 * 順序即套用順序：left hand（武器）要在 right hand（盾）之前，
 * 兩者都寫 right_hand 時以盾為準，與遊戲依序覆蓋的結果一致。
 */
export const SLOT_DEFS: SlotDef[] = [
  { id: 'head', slot: 0, label: 'head', keys: ['helmet'] },
  { id: 'back', slot: 1, label: 'back', keys: ['cape'] },
  { id: 'body', slot: 2, label: 'body', keys: ['body'] },
  { id: 'hands', slot: 5, label: 'hands', keys: ['hands'] },
  { id: 'pants', slot: 11, label: 'pants', keys: ['pants'] },
  { id: 'legs', slot: 6, label: 'legs', keys: ['boots'] },
  { id: 'leftHand', slot: 4, label: 'left hand', keys: ['left_hand', 'right_hand', 'shield', 'weapon'] },
  { id: 'rightHand', slot: 3, label: 'right hand', keys: ['right_hand', 'shield'] },
];

export type Equipment = Record<SlotId, Visible | null>;

export interface BaseLook {
  head: number;
  facialHair: number;
  body: number;
  pants: number;
}

/**
 * 染色：遊戲色碼是兩個字元（色相、飽和度），各存 0–100 的整數。
 * 色相是 3.6 度一階，實際角度 = round(3.6 × hue)；亮度固定 50，不能調。
 */
export interface Tint {
  hue: number;
  sat: number;
}

/** 遊戲 hash 裡會被染色的欄位（頭、鬍、左右手底圖不吃色碼） */
export type TintKey = 'body' | 'pants' | 'cape' | 'shield' | 'weapon' | 'helmet' | 'boots' | 'hands';

/** 以部位為單位的染色；部位沒裝備時不生效，但設定會保留 */
export type Tints = Partial<Record<SlotId, Tint>>;

/** 暫時隱藏的部位：裝備仍保留，只是不參與組圖（遊戲內的「不裝備」才是真的移除） */
export type Hidden = Partial<Record<SlotId, boolean>>;

export interface PlayerVisionState {
  base: BaseLook;
  equipment: Equipment;
  tints: Tints;
  hidden?: Hidden;
}

/** 對應遊戲 hash 字串的 14 個欄位（空白分隔，順序固定） */
export interface Look {
  head: number;
  facialHair: number;
  body: number;
  pants: number;
  cape: number;
  leftHand: number;
  rightHand: number;
  shield: number;
  weapon: number;
  helmet: number;
  boots: number;
  hands: number;
  ground: number;
  gender: number;
  tint: Partial<Record<TintKey, Tint>>;
}

const TINT_KEYS: readonly string[] = ['body', 'pants', 'cape', 'shield', 'weapon', 'helmet', 'boots', 'hands'];

const VISIBLE_TO_LOOK: Record<VisibleKey, keyof Look> = {
  helmet: 'helmet',
  cape: 'cape',
  body: 'body',
  pants: 'pants',
  boots: 'boots',
  hands: 'hands',
  left_hand: 'leftHand',
  right_hand: 'rightHand',
  shield: 'shield',
  weapon: 'weapon',
};

export function emptyEquipment(): Equipment {
  return { head: null, back: null, body: null, hands: null, pants: null, legs: null, leftHand: null, rightHand: null };
}

/**
 * 雙手武器：visible 同時帶 shield（left_hand + right_hand + shield + weapon）。
 * 實測 7649 版這 116 件正好就是 params.disable_slot === 3 的全部物品，
 * 所以不必回頭查 item_base 就能判斷；穿上後右手（slot 3）部位要停用。
 */
export function isTwoHanded(equipment: Equipment): boolean {
  return equipment.leftHand?.shield !== undefined;
}

/** 雙手武器與右手部位互斥：套用前先把右手清掉 */
export function normalizeEquipment(equipment: Equipment): Equipment {
  return isTwoHanded(equipment) && equipment.rightHand ? { ...equipment, rightHand: null } : equipment;
}

function isFemaleHead(data: Pick<ReleaseData, 'genderHeads'>, head: number) {
  return (data.genderHeads['1'] ?? []).includes(head);
}

/** 對應遊戲 Player.update_player_look：預設外觀被裝備的 visible 依序覆蓋 */
export function composeLook(
  state: PlayerVisionState,
  data: Pick<ReleaseData, 'genderHeads'>,
): Look {
  const { base } = state;
  const look: Look = {
    head: base.head,
    facialHair: base.facialHair,
    body: base.body,
    pants: base.pants,
    cape: 0,
    leftHand: 0,
    rightHand: 0,
    shield: 0,
    weapon: 0,
    helmet: 0,
    boots: 0,
    hands: 0,
    ground: 0,
    gender: isFemaleHead(data, base.head) ? 1 : 0,
    tint: {},
  };
  const equipment = normalizeEquipment(state.equipment);
  for (const def of SLOT_DEFS) {
    const visible = equipment[def.id];
    if (!visible || state.hidden?.[def.id]) continue;
    const tint = state.tints?.[def.id];
    for (const key of def.keys) {
      const value = visible[key];
      if (value === undefined) continue;
      look[VISIBLE_TO_LOOK[key]] = value;
      // 遊戲的色碼綁在物品上：這件物品寫入的每個 visible 欄位都帶同一個顏色，後面的部位覆蓋前面
      if (TINT_KEYS.includes(key)) {
        if (tint) look.tint[key as TintKey] = tint;
        else delete look.tint[key as TintKey];
      }
    }
  }
  // 遊戲把 190（body）／168（pants）視為「顯示預設外觀」的佔位值，換成預設外觀時色碼一併失效
  if (/190/.test(String(look.body))) {
    look.body = base.body;
    delete look.tint.body;
  }
  if (/168/.test(String(look.pants))) {
    look.pants = base.pants;
    delete look.tint.pants;
  }
  return look;
}

/** 遊戲 hash 的色碼：`<色相字元><飽和度字元>`，字元碼 = 值 + 50 */
export function packTint(tint: Tint): string {
  return String.fromCharCode(tint.hue + 50) + String.fromCharCode(tint.sat + 50);
}

/** hash 內被染色欄位的位置（用來與遊戲 hash 比對） */
const TINT_HASH_INDEX: Record<TintKey, number> = { body: 2, pants: 3, cape: 4, shield: 7, weapon: 8, helmet: 9, boots: 10, hands: 11 };

export function lookToHash(look: Look, withTint = false): string {
  const tokens = [
    look.head,
    look.facialHair,
    look.body,
    look.pants,
    look.cape,
    look.leftHand,
    look.rightHand,
    look.shield,
    look.weapon,
    look.helmet,
    look.boots,
    look.hands,
    look.ground,
    look.gender,
  ].map(String);
  if (withTint) {
    for (const [key, tint] of Object.entries(look.tint) as Array<[TintKey, Tint]>) {
      tokens[TINT_HASH_INDEX[key]] = `${packTint(tint)}¶${tokens[TINT_HASH_INDEX[key]]}`;
    }
  }
  return tokens.join(' ');
}

/**
 * lookToHash 的反向：解析遊戲 hash（npc_base[].img.hash 就是這種字串）。
 * 前 12 欄必有；第 13 欄（ground）與第 14 欄（gender）可省略，省略性別時由頭 id 推得。
 * 欄位若帶染色（`<色相字元><飽和度字元>¶<值>`）會一併還原。
 */
export function hashToLook(hash: string, data: Pick<ReleaseData, 'genderHeads'>): Look {
  const tokens = hash.trim().split(/\s+/);
  const tint: Look['tint'] = {};
  const values = tokens.map((token, index) => {
    const split = token.indexOf('¶');
    if (split < 0) return token;
    const key = (Object.keys(TINT_HASH_INDEX) as TintKey[]).find((name) => TINT_HASH_INDEX[name] === index);
    if (key && split === 2) tint[key] = { hue: token.charCodeAt(0) - 50, sat: token.charCodeAt(1) - 50 };
    return token.slice(split + 1);
  });
  const at = (index: number) => {
    const value = Number(values[index]);
    return Number.isFinite(value) ? value : 0;
  };
  const head = at(0);
  return {
    head,
    facialHair: at(1),
    body: at(2),
    pants: at(3),
    cape: at(4),
    leftHand: at(5),
    rightHand: at(6),
    shield: at(7),
    weapon: at(8),
    helmet: at(9),
    boots: at(10),
    hands: at(11),
    ground: at(12),
    gender: values.length > 13 ? at(13) : genderOfHead(data, head),
    tint,
  };
}

/**
 * 把一組 Look（例如 npc 的 hash）還原成可編輯的配裝：頭／鬍／身體／褲是基礎外觀，其餘欄位為 0 的部位視為沒穿（脫除）。
 * - 盾（shield）非 0 時寫進 right hand 部位（連同 right_hand），否則 right_hand 歸 left hand 部位，與 composeLook 的覆蓋順序一致。
 * - body／pants：hash 的值若是玩家可選的基礎外觀就當基礎外觀；否則若某件身體／褲子裝備的 visible 用到同一個值
 *   （遊戲的 hash 本來就是被裝備的 visible 覆蓋過的結果），改放進 body／pants 裝備部位，基礎外觀退回預設；
 *   有染色時一律放進裝備部位（基礎外觀不能染色）。都不是時才留在基礎外觀（玩家選不到，UI 標紅）。
 * - ground（地面效果）與 gender 不屬於配裝狀態：gender 由頭 id 決定，ground 不保留。
 */
export function stateFromLook(
  look: Look,
  data: Pick<ReleaseData, 'bodyParts' | 'genderHeads' | 'genderBodys' | 'genderPants'>,
  catalog: VisualCatalog,
): PlayerVisionState {
  const gender = genderOfHead(data, look.head);
  const choices = baseChoices(data, gender);
  const fallback = defaultBase(data, gender);
  const equipment = emptyEquipment();
  const tints: Tints = {};
  const put = (id: SlotId, entries: Array<[VisibleKey, number]>, tint?: Tint) => {
    const visible: Visible = {};
    for (const [key, value] of entries) if (value) visible[key] = value;
    if (Object.keys(visible).length === 0) return;
    equipment[id] = visible;
    if (tint) tints[id] = tint;
  };
  put('head', [['helmet', look.helmet]], look.tint.helmet);
  put('back', [['cape', look.cape]], look.tint.cape);
  put('hands', [['hands', look.hands]], look.tint.hands);
  put('legs', [['boots', look.boots]], look.tint.boots);
  // body／pants：值為 0 或玩家可選的基礎外觀 → 基礎；否則看有沒有裝備用同一個值
  const base: BaseLook = { head: look.head, facialHair: look.facialHair, body: look.body, pants: look.pants };
  const asEquipment = (slot: 'body' | 'pants', key: 'body' | 'pants', usable: number[]) => {
    const value = look[key];
    const tint = look.tint[key];
    const worn = catalog[slot].some((option) => option.visible[key] === value);
    if (!tint && (usable.includes(value) || !worn)) return;
    put(slot, [[key, value]], tint);
    if (equipment[slot]) base[key] = fallback[key];
  };
  asEquipment('body', 'body', choices.bodies);
  asEquipment('pants', 'pants', choices.pants);
  const hasShield = look.shield !== 0;
  put(
    'leftHand',
    [
      ['left_hand', look.leftHand],
      ['right_hand', hasShield ? 0 : look.rightHand],
      ['weapon', look.weapon],
    ],
    look.tint.weapon,
  );
  if (hasShield) {
    put(
      'rightHand',
      [
        ['right_hand', look.rightHand],
        ['shield', look.shield],
      ],
      look.tint.shield,
    );
  }
  return {
    base,
    equipment,
    tints,
    hidden: {},
  };
}

// ---------------------------------------------------------------------------
// 可選視覺清單
// ---------------------------------------------------------------------------

export interface VisualOption {
  /** 部位內唯一：依該部位 keys 順序串成 `key=value,…` */
  key: string;
  visible: Visible;
  /** 使用這組視覺的物品 b_i（同一組視覺常對應多件物品） */
  itemIds: number[];
}

export type VisualCatalog = Record<SlotId, VisualOption[]>;

export function visibleKey(def: SlotDef, visible: Visible): string {
  return def.keys
    .filter((key) => visible[key] !== undefined)
    .map((key) => `${key}=${visible[key]}`)
    .join(',');
}

function pickVisible(def: SlotDef, raw: unknown): Visible | null {
  if (!raw || typeof raw !== 'object') return null;
  const source = raw as Record<string, unknown>;
  const visible: Visible = {};
  let count = 0;
  for (const key of def.keys) {
    const value = source[key];
    if (typeof value === 'number' && Number.isFinite(value)) {
      visible[key] = value;
      count += 1;
    }
  }
  return count > 0 ? visible : null;
}

/** 依 item_base 建立每個部位的視覺選項；沒有 visible 的物品（slot 3／4 約 900 件）不會出現 */
export function buildCatalog(itemBase: ItemBaseItem[]): VisualCatalog {
  const catalog = Object.fromEntries(SLOT_DEFS.map((def) => [def.id, [] as VisualOption[]])) as VisualCatalog;
  const index = new Map<string, VisualOption>();
  const defBySlot = new Map(SLOT_DEFS.map((def) => [def.slot, def]));
  for (const item of itemBase) {
    const params = item?.params;
    if (!params || typeof params.slot !== 'number') continue;
    const def = defBySlot.get(params.slot);
    if (!def) continue;
    const visible = pickVisible(def, params.visible);
    if (!visible) continue;
    const key = visibleKey(def, visible);
    const indexKey = `${def.id}|${key}`;
    let option = index.get(indexKey);
    if (!option) {
      option = { key, visible, itemIds: [] };
      index.set(indexKey, option);
      catalog[def.id].push(option);
    }
    option.itemIds.push(item.b_i);
  }
  return catalog;
}

export function optionId(slotId: SlotId, option: VisualOption): string {
  return `${slotId}|${option.key}`;
}

/** 隨機配裝：`exclude` 內的選項（畫不出東西的視覺）不會被抽到 */
export function randomEquipment(
  catalog: VisualCatalog,
  random: () => number = Math.random,
  exclude?: ReadonlySet<string>,
): Equipment {
  const equipment = emptyEquipment();
  for (const def of SLOT_DEFS) {
    const pool = exclude ? catalog[def.id].filter((option) => !exclude.has(optionId(def.id, option))) : catalog[def.id];
    if (pool.length === 0) continue;
    equipment[def.id] = pool[Math.floor(random() * pool.length)].visible;
  }
  return normalizeEquipment(equipment);
}

/** 對目前已裝備的部位各抽一組顏色；沒裝備的部位不染 */
export function randomTints(equipment: Equipment, random: () => number = Math.random): Tints {
  const tints: Tints = {};
  for (const def of SLOT_DEFS) {
    if (!equipment[def.id]) continue;
    tints[def.id] = { hue: Math.floor(random() * 101), sat: Math.floor(random() * 101) };
  }
  return tints;
}

// ---------------------------------------------------------------------------
// 基礎外觀（性別／頭／鬍／身體／褲子）
// ---------------------------------------------------------------------------

export interface BaseChoices {
  heads: number[];
  bodies: number[];
  pants: number[];
}

export function baseChoices(
  data: Pick<ReleaseData, 'bodyParts' | 'genderHeads' | 'genderBodys' | 'genderPants'>,
  gender: number,
): BaseChoices {
  const key = String(gender);
  const allHeads = data.genderHeads[key] ?? [];
  const available = allHeads.filter((id) => data.bodyParts.HEADS?.[id]?.available);
  return {
    heads: available.length > 0 ? available : allHeads,
    bodies: data.genderBodys[key] ?? [],
    pants: data.genderPants[key] ?? [],
  };
}

/** BODY_PARTS 表內的編號（去掉女性變體的 f 後綴）；只有 `Nf` 圖的編號男性畫不出來，所以 female 為 false 時略過 */
function partIds(table: BodyPartTable | undefined, female: boolean): number[] {
  const ids = new Set<number>();
  for (const key of Object.keys(table ?? {})) {
    const isFemaleKey = key.endsWith('f');
    const id = Number(isFemaleKey ? key.slice(0, -1) : key);
    if (!Number.isInteger(id)) continue;
    if (!isFemaleKey || female) ids.add(id);
  }
  return [...ids].sort((a, b) => a - b);
}

/**
 * 畫得出來、但兩個性別的玩家都選不到的編號（例如 npc 專用的頭／身體／褲）。
 * 另一個性別的可選項不算在內（玩家切換性別就選得到）。UI 把這些接在可選清單後面並標紅。
 */
export function unselectableChoices(
  data: Pick<ReleaseData, 'bodyParts' | 'genderHeads' | 'genderBodys' | 'genderPants'>,
  gender: number,
): BaseChoices {
  const female = gender === 1;
  const playerIds = (lists: Record<string, number[]>) => new Set([...(lists['0'] ?? []), ...(lists['1'] ?? [])]);
  const heads = Object.keys(data.bodyParts.HEADS ?? {}).map(Number).filter(Number.isInteger);
  const keep = (ids: number[], lists: Record<string, number[]>) => {
    const player = playerIds(lists);
    return ids.filter((id) => !player.has(id)).sort((a, b) => a - b);
  };
  return {
    heads: keep(heads, data.genderHeads),
    bodies: keep(partIds(data.bodyParts.BODIES, female), data.genderBodys),
    pants: keep(partIds(data.bodyParts.PANTS, female), data.genderPants),
  };
}

export function facialHairChoices(data: Pick<ReleaseData, 'bodyParts'>, head: number): number[] {
  return data.bodyParts.HEADS?.[head]?.facial_hairs ?? [0];
}

export function defaultBase(
  data: Pick<ReleaseData, 'bodyParts' | 'genderHeads' | 'genderBodys' | 'genderPants'>,
  gender = 0,
): BaseLook {
  const choices = baseChoices(data, gender);
  return {
    head: choices.heads[0] ?? 0,
    facialHair: 0,
    body: choices.bodies[0] ?? 0,
    pants: choices.pants[0] ?? 0,
  };
}

export function genderOfHead(data: Pick<ReleaseData, 'genderHeads'>, head: number): number {
  return isFemaleHead(data, head) ? 1 : 0;
}

// ---------------------------------------------------------------------------
// 分享字串：PV1/<head>,<facialHair>,<body>,<pants>/<slot>/…（slot 順序同 SLOT_DEFS，空部位為 -）
// ---------------------------------------------------------------------------

const SHARE_V1 = 'PV1';
const SHARE_V2 = 'PV2';

export function emptyTints(): Tints {
  return {};
}

export function encodeState(state: PlayerVisionState): string {
  const { base } = state;
  const equipment = normalizeEquipment(state.equipment);
  const groups = SLOT_DEFS.map((def) => {
    const visible = equipment[def.id];
    if (!visible) return '-';
    return def.keys.map((key) => (visible[key] === undefined ? '' : String(visible[key]))).join(',');
  });
  const tintGroups = SLOT_DEFS.map((def) => {
    const tint = state.tints[def.id];
    return tint ? `${tint.hue}.${tint.sat}` : '-';
  });
  // 沒有染色時維持 PV1，舊連結與新連結互通
  const hasTint = tintGroups.some((group) => group !== '-');
  // 隱藏的部位以位元遮罩（依 SLOT_DEFS 順序）附在最後一組：`H<數字>`；沒有隱藏時不輸出
  const hiddenMask = SLOT_DEFS.reduce((mask, def, index) => (state.hidden?.[def.id] && equipment[def.id] ? mask + 2 ** index : mask), 0);
  return [
    hasTint ? SHARE_V2 : SHARE_V1,
    [base.head, base.facialHair, base.body, base.pants].join(','),
    ...groups,
    ...(hasTint ? tintGroups : []),
    ...(hiddenMask > 0 ? [`H${hiddenMask}`] : []),
  ].join('/');
}

function parseCount(text: string): number | null {
  return /^\d{1,6}$/.test(text) ? Number(text) : null;
}

function parseTint(text: string): Tint | null | undefined {
  if (text === '-') return undefined;
  const match = /^(\d{1,3})\.(\d{1,3})$/.exec(text);
  if (!match) return null;
  const hue = Number(match[1]);
  const sat = Number(match[2]);
  return hue <= 100 && sat <= 100 ? { hue, sat } : null;
}

/** 解析分享字串（PV1／PV2）；格式不符回 null，不拋出 */
export function decodeState(text: string): PlayerVisionState | null {
  const groups = text.trim().split('/');
  let hiddenMask = 0;
  if (/^H\d{1,3}$/.test(groups[groups.length - 1] ?? '')) hiddenMask = Number((groups.pop() as string).slice(1));
  const version = groups[0];
  const expected = version === SHARE_V2 ? 2 + SLOT_DEFS.length * 2 : version === SHARE_V1 ? 2 + SLOT_DEFS.length : 0;
  if (groups.length !== expected) return null;
  const baseParts = groups[1].split(',').map(parseCount);
  if (baseParts.length !== 4 || baseParts.some((value) => value === null)) return null;
  const equipment = emptyEquipment();
  const tints = emptyTints();
  const hidden: Hidden = {};
  for (let i = 0; i < SLOT_DEFS.length; i++) {
    const def = SLOT_DEFS[i];
    const group = groups[2 + i];
    if (group !== '-') {
      const values = group.split(',');
      if (values.length !== def.keys.length) return null;
      const visible: Visible = {};
      let count = 0;
      for (let k = 0; k < def.keys.length; k++) {
        if (values[k] === '') continue;
        const value = parseCount(values[k]);
        if (value === null) return null;
        visible[def.keys[k]] = value;
        count += 1;
      }
      if (count === 0) return null;
      equipment[def.id] = visible;
    }
    if (hiddenMask & (1 << i)) hidden[def.id] = true;
    if (version === SHARE_V2) {
      const tint = parseTint(groups[2 + SLOT_DEFS.length + i]);
      if (tint === null) return null;
      if (tint) tints[def.id] = tint;
    }
  }
  const [head, facialHair, body, pants] = baseParts as number[];
  return { base: { head, facialHair, body, pants }, equipment: normalizeEquipment(equipment), tints, hidden };
}

/** 基礎外觀的 body／pants 不在性別清單內，但 BODY_PARTS 有圖時仍可用（npc 的外觀常如此） */
function hasPart(table: BodyPartTable | undefined, id: number) {
  return !!(table?.[String(id)] || table?.[`${id}f`]);
}

/** 分享字串可能來自舊版或手動編輯：基礎外觀的 id 不存在時退回預設，避免畫出空白 */
export function sanitizeState(
  state: PlayerVisionState,
  data: Pick<ReleaseData, 'bodyParts' | 'genderHeads' | 'genderBodys' | 'genderPants'>,
): PlayerVisionState {
  const headExists = !!data.bodyParts.HEADS?.[state.base.head];
  if (!headExists) return { ...state, base: defaultBase(data, 0) };
  const gender = genderOfHead(data, state.base.head);
  const choices = baseChoices(data, gender);
  const fallback = defaultBase(data, gender);
  return {
    ...state,
    base: {
      head: state.base.head,
      facialHair: facialHairChoices(data, state.base.head).includes(state.base.facialHair) ? state.base.facialHair : 0,
      body:
        choices.bodies.includes(state.base.body) || hasPart(data.bodyParts.BODIES, state.base.body) ? state.base.body : fallback.body,
      pants:
        choices.pants.includes(state.base.pants) || hasPart(data.bodyParts.PANTS, state.base.pants) ? state.base.pants : fallback.pants,
    },
  };
}

// ---------------------------------------------------------------------------
// 圖片載入與繪製
// ---------------------------------------------------------------------------

export const LOOK_WIDTH = 64;
export const LOOK_HEIGHT = 54;
/** 角色本體左上角（遊戲固定 11,11；靜態姿勢沒有 bob，也沒有額外邊界） */
const BODY_X = 11;
const BODY_Y = 11;
/** 披風圖比角色大，需往左上偏移 */
const CAPE_X = -5;
const CAPE_Y = -6;

export interface SheetStore {
  images: Map<string, HTMLImageElement>;
  info: Map<string, ImageSheetInfo>;
}

/** imageSheet 的值可能是別名字串（例如 LEFT_HANDS2 → '83'），追到真正的圖片描述為止 */
export function resolveSheet(
  imageSheet: ReleaseData['imageSheet'],
  key: string | number | undefined,
): { key: string; info: ImageSheetInfo } | null {
  if (key === undefined) return null;
  let current: unknown = imageSheet[String(key)];
  let currentKey = String(key);
  const seen = new Set<string>();
  while (typeof current === 'string' && !seen.has(current)) {
    seen.add(current);
    currentKey = current;
    current = imageSheet[current];
  }
  if (current && typeof current === 'object' && 'url' in current) {
    return { key: currentKey, info: current as ImageSheetInfo };
  }
  return null;
}

const HAND_ALIASES = [
  'LEFT_HANDS',
  'RIGHT_HANDS',
  'LEFT_HANDS2',
  'RIGHT_HANDS2',
  'LEFT_HANDS_FEMALE',
  'RIGHT_HANDS_FEMALE',
  'LEFT_HANDS2_FEMALE',
  'RIGHT_HANDS2_FEMALE',
];

function collectSheetKeys(data: Pick<ReleaseData, 'bodyParts' | 'imageSheet'>): Set<string> {
  const keys = new Set<string>();
  for (const table of Object.values(data.bodyParts)) {
    for (const entry of Object.values(table)) {
      const frames = Array.isArray(entry.img) ? entry.img : [entry.img];
      for (const frame of frames) {
        if (frame?.sheet !== undefined) keys.add(String(frame.sheet));
      }
    }
  }
  for (const alias of HAND_ALIASES) keys.add(alias);
  return keys;
}

/**
 * wearable 圖的 url 是 sheet/wearable/xxx.png，本機位置與 url 一致（fetch_sheet.py 保留 wearable/ 子資料夾）。
 * 不能只取檔名：sheet/archery.png（物品圖）與 sheet/wearable/archery.png（穿戴圖）同名但內容不同。
 */
export function wearableImageUrl(url: string): string {
  return `../${url.toLowerCase()}`;
}

const imageCache = new Map<string, Promise<HTMLImageElement | null>>();

function loadImage(src: string): Promise<HTMLImageElement | null> {
  let cached = imageCache.get(src);
  if (!cached) {
    cached = new Promise((resolve) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => resolve(null);
      image.src = src;
    });
    imageCache.set(src, cached);
  }
  return cached;
}

/** 載入 BODY_PARTS 用到的所有圖；載入失敗的圖略過（該部位畫不出來，其餘照常） */
export async function loadSheetStore(data: Pick<ReleaseData, 'bodyParts' | 'imageSheet'>): Promise<SheetStore> {
  const store: SheetStore = { images: new Map(), info: new Map() };
  const resolved = new Map<string, ImageSheetInfo>();
  for (const key of collectSheetKeys(data)) {
    const sheet = resolveSheet(data.imageSheet, key);
    if (sheet) resolved.set(sheet.key, sheet.info);
  }
  await Promise.all(
    [...resolved].map(async ([key, info]) => {
      const image = await loadImage(wearableImageUrl(info.url));
      store.info.set(key, info);
      if (image) store.images.set(key, image);
    }),
  );
  return store;
}

export interface RenderEnv {
  data: Pick<ReleaseData, 'bodyParts' | 'imageSheet' | 'genderHeads' | 'genderBodys' | 'genderPants' | 'noHeadHelmets'>;
  sheets: SheetStore;
}

function firstFrame(entry: BodyPartEntry | undefined): BodyPartImage | undefined {
  if (!entry) return undefined;
  return Array.isArray(entry.img) ? entry.img[0] : entry.img;
}

function lookupPart(table: BodyPartTable | undefined, id: number, suffix: string): BodyPartEntry | undefined {
  return table?.[`${id}${suffix}`] ?? table?.[String(id)];
}

let tintScratch: HTMLCanvasElement | null = null;

/**
 * 遊戲的染色合成（drawHueSat，亮度固定 50）：在全尺寸暫存畫布上畫原圖，
 * 依序疊飽和度、色相，再用原圖當遮罩（destination-in）保留透明區，最後蓋回主畫布。
 */
function drawTinted(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  source: { sx: number; sy: number; tw: number; th: number },
  x: number,
  y: number,
  tint: Tint,
) {
  if (!tintScratch) {
    tintScratch = document.createElement('canvas');
    tintScratch.width = LOOK_WIDTH;
    tintScratch.height = LOOK_HEIGHT;
  }
  const g = tintScratch.getContext('2d');
  if (!g) return;
  const { sx, sy, tw, th } = source;
  g.imageSmoothingEnabled = false;
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, LOOK_WIDTH, LOOK_HEIGHT);
  g.drawImage(image, sx, sy, tw, th, x, y, tw, th);
  g.globalCompositeOperation = 'saturation';
  g.fillStyle = `hsl(0,${tint.sat}%, 50%)`;
  g.fillRect(0, 0, LOOK_WIDTH, LOOK_HEIGHT);
  g.globalCompositeOperation = 'hue';
  g.fillStyle = `hsl(${Math.round(3.6 * tint.hue)},1%, 50%)`;
  g.fillRect(0, 0, LOOK_WIDTH, LOOK_HEIGHT);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(image, sx, sy, tw, th, x, y, tw, th);
  g.globalCompositeOperation = 'source-over';
  ctx.drawImage(tintScratch, 0, 0);
}

function drawPart(
  ctx: CanvasRenderingContext2D,
  env: RenderEnv,
  frame: BodyPartImage | undefined,
  x: number,
  y: number,
  options: { sheetKey?: string; rowOffset?: number; tint?: Tint } = {},
) {
  if (!frame || frame.sheet_file !== undefined) return;
  const sheet = resolveSheet(env.data.imageSheet, options.sheetKey ?? frame.sheet);
  if (!sheet) return;
  const image = env.sheets.images.get(sheet.key);
  if (!image) return;
  const tw = sheet.info.tile_width ?? 32;
  const th = sheet.info.tile_height ?? 32;
  const sx = tw * (frame.x ?? 0);
  const sy = th * (frame.y ?? 0) + th * (options.rowOffset ?? 0);
  if (options.tint) drawTinted(ctx, image, { sx, sy, tw, th }, x, y, options.tint);
  else ctx.drawImage(image, sx, sy, tw, th, x, y, tw, th);
}

function posOf(frame: BodyPartImage | undefined) {
  return { x: frame?.pos?._x ?? 0, y: frame?.pos?._y ?? 0 };
}

/**
 * 靜態站立姿勢的組圖。繪製順序：地面效果 → 披風 → 褲 → 靴 → 左右手 → 身體 → 頭 → 鬍 → 頭盔 → 盾 → 武器。
 * 染色依 look.tint 套用；不支援走路／攻擊動畫、組隊地面效果。
 */
export function drawLook(ctx: CanvasRenderingContext2D, look: Look, env: RenderEnv) {
  const parts = env.data.bodyParts;
  const suffix = look.gender === 1 ? 'f' : '';
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, LOOK_WIDTH, LOOK_HEIGHT);

  const ground = firstFrame(lookupPart(parts.GROUND_EFFECT, look.ground, suffix));
  if (ground) {
    const pos = posOf(ground);
    drawPart(ctx, env, ground, pos.x, pos.y);
  }

  drawPart(ctx, env, firstFrame(lookupPart(parts.CAPES, look.cape, suffix)), CAPE_X, CAPE_Y, { tint: look.tint.cape });

  const pants = lookupPart(parts.PANTS, look.pants, suffix);
  drawPart(ctx, env, firstFrame(pants), BODY_X, BODY_Y, { tint: look.tint.pants });
  if (!pants?.no_boots) {
    drawPart(ctx, env, firstFrame(lookupPart(parts.BOOTS, look.boots, suffix)), BODY_X, BODY_Y, { tint: look.tint.boots });
  }

  // hands 欄位：除以 126 的商是手圖分頁（1 = *_HANDS2），餘數是該分頁內的列偏移
  const handRow = look.hands % 126;
  const handVariant = Math.floor(look.hands / 126);
  const female = look.gender === 1;
  const handSheet = (side: 'LEFT' | 'RIGHT', frame: BodyPartImage | undefined) => {
    if (female) return `${side}_HANDS${handVariant === 1 ? '2' : ''}_FEMALE`;
    return handVariant === 1 ? `${side}_HANDS2` : frame?.sheet;
  };
  const leftHand = firstFrame(parts.LEFT_HANDS?.[look.leftHand]);
  drawPart(ctx, env, leftHand, BODY_X, BODY_Y, { sheetKey: handSheet('LEFT', leftHand), rowOffset: handRow, tint: look.tint.hands });
  const rightHand = firstFrame(parts.RIGHT_HANDS?.[look.rightHand]);
  drawPart(ctx, env, rightHand, BODY_X, BODY_Y, { sheetKey: handSheet('RIGHT', rightHand), rowOffset: handRow, tint: look.tint.hands });

  drawPart(ctx, env, firstFrame(lookupPart(parts.BODIES, look.body, suffix)), BODY_X, BODY_Y, { tint: look.tint.body });

  const hidesHead = env.data.noHeadHelmets.includes(look.helmet);
  if (!hidesHead) {
    drawPart(ctx, env, firstFrame(parts.HEADS?.[look.head]), BODY_X, BODY_Y);
    drawPart(ctx, env, firstFrame(parts.FACIAL_HAIR?.[look.facialHair]), BODY_X, BODY_Y);
  }

  const helmet = firstFrame(lookupPart(parts.HELMETS, look.helmet, suffix));
  const helmetPos = posOf(helmet);
  // 女性頭盔整體上移 1px（遊戲內固定行為），隱藏頭部的頭盔不套用
  const helmetShift = female && !hidesHead ? -1 : 0;
  drawPart(ctx, env, helmet, BODY_X + helmetPos.x, BODY_Y + helmetShift + helmetPos.y, { tint: look.tint.helmet });

  const shield = firstFrame(parts.SHIELDS?.[look.shield]);
  const shieldPos = posOf(shield);
  drawPart(ctx, env, shield, BODY_X + shieldPos.x, BODY_Y + shieldPos.y, { tint: look.tint.shield });

  const weapon = firstFrame(parts.WEAPONS?.[look.weapon]);
  const weaponPos = posOf(weapon);
  drawPart(ctx, env, weapon, BODY_X + weaponPos.x, BODY_Y + weaponPos.y, { tint: look.tint.weapon });
}

/**
 * 找出「單穿這一件、畫出來與空外觀完全相同」的選項（Invisible 系列、本機圖檔缺漏或空白的視覺）。
 * 以男性預設外觀比對；這類選項不該被隨機抽到，手動清單中也會標示。
 */
export function findBlankOptions(catalog: VisualCatalog, env: RenderEnv): Set<string> {
  const canvas = document.createElement('canvas');
  canvas.width = LOOK_WIDTH;
  canvas.height = LOOK_HEIGHT;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const blank = new Set<string>();
  if (!ctx) return blank;
  const base: BaseLook = defaultBase(env.data, 0);
  const read = (equipment: Equipment) => {
    drawLook(ctx, composeLook({ base, equipment, tints: emptyTints() }, env.data), env);
    return ctx.getImageData(0, 0, LOOK_WIDTH, LOOK_HEIGHT).data;
  };
  const empty = read(emptyEquipment()).slice();
  for (const def of SLOT_DEFS) {
    for (const option of catalog[def.id]) {
      const pixels = read({ ...emptyEquipment(), [def.id]: option.visible });
      let same = true;
      for (let i = 0; i < pixels.length; i++) {
        if (pixels[i] !== empty[i]) {
          same = false;
          break;
        }
      }
      if (same) blank.add(optionId(def.id, option));
    }
  }
  return blank;
}
