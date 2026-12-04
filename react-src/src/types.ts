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

export interface NpcBaseItem {
  b_i: number;
  name: string;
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

export interface PetItem {
  b_i: number;
  name: string;
  params?: Dict<any>;
}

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
  itemPacks: Array<Dict<any>>;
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
  recycle: {
    /** FORGE_FORMULAS 的 key，不是 item id */
    exceptionFormulaIds: number[];
  };
  monsterWorth: {
    hideNameKeywords: string[];
  };
}

