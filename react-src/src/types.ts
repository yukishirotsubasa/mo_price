export type Dict<T = unknown> = Record<string, T>;

export interface ItemImage {
  sheet?: string | number;
  x?: number;
  y?: number;
  arrow?: boolean;
}

export interface ItemBaseItem {
  b_i: number;
  b_t?: number;
  name: string;
  img?: ItemImage;
  params?: Dict<any>;
}

export interface DropEntry {
  id: number;
  chance: number;
  mon_book_only?: boolean;
  no_monster_book_entry_in_collection_book?: boolean;
}

/**
 * npc_base[].img 的單幀：不是 `sheet/x/y`（IMAGE_SHEET 的格子位置），就是 `hash`（玩家外觀字串，用 BODY_PARTS 組圖）。
 * 多幀時 `img` 是陣列（實測 4 幀），靜態顯示只取第一幀。
 */
export interface NpcImageFrame {
  sheet?: string | number;
  x?: number;
  y?: number;
  pos?: { _x?: number; _y?: number };
  hash?: string;
}

export interface NpcBaseItem {
  b_i: number;
  name: string;
  img?: NpcImageFrame | NpcImageFrame[];
  params?: Dict<any> & {
    drops?: DropEntry[];
  };
  temp?: Dict<any>;
}

export interface Formula {
  item_id: number;
  pattern?: Array<number | number[]>;
  level?: number;
  fletching_level?: number;
  wizardry_level?: number;
  chance?: number;
  hidden?: boolean;
  only_smelt?: boolean;
  recycle_chance?: number;
  no_smelt?: boolean;
}

export interface CarpentryFormula {
  item_id: number;
  level?: number;
  craftable?: boolean;
  consumes?: Array<{ id: number; count: number }>;
}

export interface ImageSheetInfo {
  tile_width?: number;
  tile_height?: number;
  url: string;
}

/** BODY_PARTS 內單張圖的描述；多幀時 `img` 是陣列，靜態組圖只取第一幀 */
export interface BodyPartImage {
  sheet?: string;
  x?: number;
  y?: number;
  pos?: { _x?: number; _y?: number };
  sheet_file?: string;
  file?: string;
}

export interface BodyPartEntry {
  img: BodyPartImage | BodyPartImage[];
  available?: boolean;
  facial_hairs?: number[];
  no_boots?: boolean;
  no_walk?: boolean;
}

export type BodyPartTable = Record<string, BodyPartEntry>;

export interface PetItem {
  b_i: number;
  name: string;
  params?: Dict<any>;
}

/** window.Magic 的一筆；沒有 params.basic_damage 的是純動畫，不是法術 */
export interface MagicEntry {
  name?: string;
  params?: {
    basic_damage?: number;
    penetration?: number;
    /** 毫秒 */
    cooldown?: number;
    min_cooldown?: number;
    xp?: number;
    item_id?: number;
  };
}

export type MaterialXpTable = Record<string, number>;

export interface ReleaseData {
  versionPath: string;
  versionLabel: string;
  itemBase: ItemBaseItem[];
  forgeFormulas: Record<string, Formula>;
  carpentryFormulas: {
    floors?: CarpentryFormula[];
    furniture?: CarpentryFormula[];
    walls?: CarpentryFormula[];
  };
  npcBase: NpcBaseItem[];
  pets: PetItem[];
  skillQuest: Dict<any>;
  /** SkillQuest.prepare() 已成功算出每筆任務的 exp / coins / mos / qp；false 時頁面這幾欄留白 */
  skillQuestReady: boolean;
  objectBase: Array<Dict<any>>;
  forge: Dict<any>;
  imageSheet: Record<string, ImageSheetInfo | string>;
  items: Dict<any>;
  monsterBook: Dict<any>;
  fletchingFormulas: Dict<any>;
  arrowMaterialImg: Dict<any>;
  /** FORGE_MATERIAL_XP：材料 id → 每個材料的製作經驗；不在表中視為 0 */
  forgeMaterialXp: MaterialXpTable;
  /** FLETCHING_MATERIAL_XP，規則同上 */
  fletchingMaterialXp: MaterialXpTable;
  /** CARPENTRY_MATERIAL_XP，規則同上 */
  carpentryMaterialXp: MaterialXpTable;
  itemPacks: Array<Dict<any>>;
  /** 玩家外觀部位圖表（HEADS／BODIES／HELMETS…），每筆指向 IMAGE_SHEET 的圖片位置 */
  bodyParts: Record<string, BodyPartTable>;
  /** 性別（0 男／1 女）可用的 head／body／pants id */
  genderHeads: Record<string, number[]>;
  genderBodys: Record<string, number[]>;
  genderPants: Record<string, number[]>;
  /** 穿了之後不畫頭與鬍子的頭盔 id */
  noHeadHelmets: number[];
  /** window.Tower 的資料欄位；舊版本沒有這個全域時為空物件 */
  tower: {
    /** 塔 key（tower_nature…）→ 第一層怪物的 npc id */
    start_monster?: Record<string, number>;
    /** 塔 key → 英文塔名 */
    obj_names?: Record<string, string>;
  };
  /** window.Magic：key 是法術 id */
  magic: Record<string, MagicEntry>;
  /** levelXp[lv] = 升到 lv 的累積經驗（遊戲 `Level.xp_for_level`）；沒有 `Level` 的版本為空陣列 */
  levelXp: number[];
}

export type PriceRow = [itemId: number, marketBuy: number, marketSell: number, customPrice: number];

export interface VersionMap {
  [version: string]: string;
}

/** config/shared_lists.json：新舊版共用的人工指定清單 */
export interface SharedLists {
  openItem: {
    boxItemIds: number[];
  };
  keyWorth: {
    objectIds: number[];
    excludedLevels: number[];
  };
  rareKey: {
    objectId: number;
  };
  present: {
    targetItemIds: number[];
  };
  firelordSet: {
    targetItemRows: number[][];
    /** 附魔產物 item id -> 可用鍛造公式與預設公式 */
    forgeBranches: Record<string, { formulaIds: number[]; defaultFormulaId: number }>;
  };
  monsterWorth: {
    hideNameKeywords: string[];
  };
}

