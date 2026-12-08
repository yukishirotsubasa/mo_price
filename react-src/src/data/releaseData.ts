import { prepareSkillQuest } from '../lib/skillQuest';
import type { ReleaseData, SharedLists, VersionMap } from '../types';

declare global {
  interface Window {
    item_base?: unknown;
    FORGE_FORMULAS?: unknown;
    CARPENTRY_FORMULAS?: unknown;
    npc_base?: unknown;
    pets?: unknown;
    SkillQuest?: unknown;
    object_base?: unknown;
    Forge?: unknown;
    IMAGE_SHEET?: unknown;
    Items?: unknown;
    MonsterBook?: unknown;
    FLETCHING_FORMULAS?: unknown;
    ARROW_MATERIAL_IMG?: unknown;
    FORGE_MATERIAL_XP?: unknown;
    FLETCHING_MATERIAL_XP?: unknown;
    CARPENTRY_MATERIAL_XP?: unknown;
    ItemPacks?: unknown;
    BODY_PARTS?: unknown;
    GENDER_HEADS?: unknown;
    GENDER_BODYS?: unknown;
    GENDER_PANTS?: unknown;
    NO_HEAD_HELMETS?: unknown;
    Tower?: unknown;
    Magic?: unknown;
    Level?: unknown;
  }
}

/**
 * `release_*.js` 會寫入的全部 window 全域。
 * 每支版本檔寫同一組名字，少寫某個變數時舊值會留在 window 上，
 * 因此注入前必須把整組清掉，否則比較結果會混進前一版的資料。
 */
const releaseGlobalNames = [
  'item_base',
  'FORGE_FORMULAS',
  'CARPENTRY_FORMULAS',
  'npc_base',
  'pets',
  'SkillQuest',
  'object_base',
  'Forge',
  'IMAGE_SHEET',
  'Items',
  'MonsterBook',
  'FLETCHING_FORMULAS',
  'ARROW_MATERIAL_IMG',
  'ItemPacks',
  'BODY_PARTS',
  'GENDER_HEADS',
  'GENDER_BODYS',
  'GENDER_PANTS',
  'NO_HEAD_HELMETS',
  'Tower',
  'Magic',
  'Level',
  // SkillQuest.prepare() 以全域名稱讀取的配方表與素材 xp 表；
  // 少寫其中一個的版本不能讀到上一版殘留的值，否則算出的獎勵會是錯的
  'ALCHEMY_TABLE_FORMULAS',
  'KETTLE_FORMULAS',
  'FORGE_MATERIAL_XP',
  'FLETCHING_MATERIAL_XP',
  'CARPENTRY_MATERIAL_XP',
] as const;

function clearReleaseGlobals() {
  for (const name of releaseGlobalNames) {
    Reflect.deleteProperty(window, name);
  }
}

const runtimePrefix = '../';

export function runtimePath(path: string) {
  if (/^https?:\/\//.test(path) || path.startsWith('/')) return path;
  return `${runtimePrefix}${path}`;
}

function displayVersionDate(date: string) {
  return date.replace(/(\d{4})_(\d{2})(\d{2})/, '$1-$2-$3');
}

function requireGlobal<T>(name: keyof Window, fallback?: T, source: Partial<Window> = window): T {
  const value = source[name] as T | undefined;
  if (value === undefined || value === null) {
    if (fallback !== undefined) return fallback;
    throw new Error(`releaseJs global ${String(name)} not found`);
  }
  return value;
}

export async function loadVersions(): Promise<VersionMap> {
  const response = await fetch(runtimePath('config/versions.json'));
  if (!response.ok) {
    throw new Error(`無法載入 versions.json: ${response.status}`);
  }
  return response.json() as Promise<VersionMap>;
}

/**
 * 載入 config/shared_lists.json（新舊版共用的頁面清單）。
 * 失敗時直接拋出，由 AppProvider 走與 release 資料相同的錯誤路徑；
 * 不得回退成空清單，否則 Recycle 等頁會靜默列出錯誤資料。
 */
export async function loadSharedLists(): Promise<SharedLists> {
  const response = await fetch(runtimePath('config/shared_lists.json'));
  if (!response.ok) {
    throw new Error(`無法載入 shared_lists.json: ${response.status}`);
  }
  return response.json() as Promise<SharedLists>;
}

export async function latestVersionPath(): Promise<{ path: string; label: string }> {
  const versions = await loadVersions();
  const sorted = Object.entries(versions).sort(([a], [b]) => Number(b) - Number(a));
  const [version, date] = sorted[0] ?? [];
  if (!version || !date) throw new Error('versions.json 沒有可用版本');
  return {
    path: `releaseJs/release_${date}.js`,
    label: `${displayVersionDate(date)} - ${version}`,
  };
}

export function versionOptions(versions: VersionMap) {
  return Object.entries(versions)
    .sort(([a], [b]) => Number(b) - Number(a))
    .map(([version, date]) => ({
      version,
      date,
      label: `${displayVersionDate(date)} - ${version}`,
      path: `releaseJs/release_${date}.js`,
    }));
}

export interface LoadReleaseOptions {
  /**
   * 載入後立刻呼叫 SkillQuest.prepare()（需要 window 上還是這一版的全域，所以只能在這裡做）。
   * 版本比較等只讀原始資料的流程不需要，預設不算。
   */
  prepareSkillQuest?: boolean;
}

/** 技能練功頁可選的最高目標等級 */
export const MAX_TRAINING_LEVEL = 200;

/** 在載入當下先算成表，之後載入別的版本也不受影響 */
function buildLevelXp(level: { xp_for_level?: (lv: number) => number }) {
  if (typeof level.xp_for_level !== 'function') return [];
  return Array.from({ length: MAX_TRAINING_LEVEL + 1 }, (_, lv) => (lv < 1 ? 0 : Number(level.xp_for_level!(lv))));
}

/**
 * 由全域（預設 window）組出 ReleaseData。
 * 測試傳入 jsdom window 以在 node 環境載入 release 檔。
 */
export function buildReleaseData(
  versionPath: string,
  versionLabel: string,
  options: LoadReleaseOptions = {},
  source: Partial<Window> = window,
): ReleaseData {
  const itemBase = requireGlobal('item_base', [], source) as ReleaseData['itemBase'];
  const skillQuest = requireGlobal('SkillQuest', {}, source) as ReleaseData['skillQuest'];
  const skillQuestReady = options.prepareSkillQuest ? prepareSkillQuest(skillQuest, itemBase) : false;

  return {
    versionPath,
    versionLabel,
    itemBase,
    forgeFormulas: requireGlobal('FORGE_FORMULAS', {}, source) as ReleaseData['forgeFormulas'],
    carpentryFormulas: requireGlobal('CARPENTRY_FORMULAS', {}, source) as ReleaseData['carpentryFormulas'],
    npcBase: requireGlobal('npc_base', [], source) as ReleaseData['npcBase'],
    pets: requireGlobal('pets', [], source) as ReleaseData['pets'],
    skillQuest,
    skillQuestReady,
    objectBase: requireGlobal('object_base', [], source) as ReleaseData['objectBase'],
    forge: requireGlobal('Forge', {}, source) as ReleaseData['forge'],
    imageSheet: requireGlobal('IMAGE_SHEET', {}, source) as ReleaseData['imageSheet'],
    items: requireGlobal('Items', {}, source) as ReleaseData['items'],
    monsterBook: requireGlobal('MonsterBook', {}, source) as ReleaseData['monsterBook'],
    fletchingFormulas: requireGlobal('FLETCHING_FORMULAS', {}, source) as ReleaseData['fletchingFormulas'],
    arrowMaterialImg: requireGlobal('ARROW_MATERIAL_IMG', {}, source) as ReleaseData['arrowMaterialImg'],
    forgeMaterialXp: requireGlobal('FORGE_MATERIAL_XP', {}, source) as ReleaseData['forgeMaterialXp'],
    fletchingMaterialXp: requireGlobal('FLETCHING_MATERIAL_XP', {}, source) as ReleaseData['fletchingMaterialXp'],
    carpentryMaterialXp: requireGlobal('CARPENTRY_MATERIAL_XP', {}, source) as ReleaseData['carpentryMaterialXp'],
    itemPacks: requireGlobal('ItemPacks', [], source) as ReleaseData['itemPacks'],
    bodyParts: requireGlobal('BODY_PARTS', {}, source) as ReleaseData['bodyParts'],
    genderHeads: requireGlobal('GENDER_HEADS', {}, source) as ReleaseData['genderHeads'],
    genderBodys: requireGlobal('GENDER_BODYS', {}, source) as ReleaseData['genderBodys'],
    genderPants: requireGlobal('GENDER_PANTS', {}, source) as ReleaseData['genderPants'],
    noHeadHelmets: requireGlobal('NO_HEAD_HELMETS', [], source) as ReleaseData['noHeadHelmets'],
    tower: requireGlobal('Tower', {}, source) as ReleaseData['tower'],
    magic: requireGlobal('Magic', {}, source) as ReleaseData['magic'],
    levelXp: buildLevelXp(requireGlobal('Level', {}, source) as Parameters<typeof buildLevelXp>[0]),
  };
}

export async function loadReleaseData(
  versionPath: string,
  versionLabel = versionPath,
  options: LoadReleaseOptions = {},
): Promise<ReleaseData> {
  clearReleaseGlobals();
  await new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = runtimePath(versionPath);
    script.async = true;
    script.onload = () => {
      document.head.removeChild(script);
      resolve();
    };
    script.onerror = () => {
      document.head.removeChild(script);
      reject(new Error(`載入 releaseJs 失敗: ${versionPath}`));
    };
    document.head.appendChild(script);
  });

  return buildReleaseData(versionPath, versionLabel, options);
}

export async function loadLatestReleaseData() {
  const latest = await latestVersionPath();
  return loadReleaseData(latest.path, latest.label, { prepareSkillQuest: true });
}

