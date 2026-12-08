import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { buildReleaseData } from '../data/releaseData';
import type { ReleaseData, SharedLists } from '../types';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

/** 測試固定以 7649 版為基準，不隨最新版變動。 */
export const RELEASE_7649 = 'releaseJs/release_2026_1025.js';

/**
 * 在 jsdom window 內 eval release 檔後組出 ReleaseData。
 * release 載入時會讀 navigator、document，純 node vm 跑不起來。
 * 不啟用 SkillQuest 計算。
 */
export function loadReleaseForTest(releasePath = RELEASE_7649): ReleaseData {
  return buildReleaseData(releasePath, releasePath, {}, loadReleaseWindowForTest(releasePath) as unknown as Partial<Window>);
}

/** 執行過 release 檔的 jsdom window，給要呼叫遊戲函式做對照的測試用 */
export function loadReleaseWindowForTest(releasePath = RELEASE_7649) {
  const code = fs.readFileSync(path.join(projectRoot, releasePath), 'utf-8');
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    runScripts: 'outside-only',
  });
  dom.window.eval(code);
  return dom.window;
}

export function loadSharedListsForTest() {
  const text = fs.readFileSync(path.join(projectRoot, 'config/shared_lists.json'), 'utf-8');
  return JSON.parse(text) as SharedLists;
}
