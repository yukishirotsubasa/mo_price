# pages3 — 版本比較頁正確比對兩版並顯示修改明細

## 目標

版本比較頁選定兩個不同版本按 Compare 後，結果反映這兩版 `item_base` 的實際差異；Modified Item 區塊能看到每個變動物品的舊值與新值。切換版本不會殘留上一版的全域資料。

## 範圍

- 做：兩版資料改為序列載入（A 完成後才載 B），不得並行。並行時兩支 `release_*.js` 寫同一組 `window` 全域，後執行者覆蓋前者，比較結果會變成同一版自我比對
- 做：注入 `release_*.js` 前先清除該函式會讀取的全部 `window` 全域（`item_base`、`FORGE_FORMULAS`、`CARPENTRY_FORMULAS`、`npc_base`、`pets`、`SkillQuest`、`object_base`、`Forge`、`IMAGE_SHEET`、`Items`、`MonsterBook`、`FLETCHING_FORMULAS`、`ARROW_MATERIAL_IMG`、`ItemPacks`），使缺少某變數的版本不會沿用前一版的值
- 做：比對結果的 modified 項保留舊值與新值兩份（`name` 字串、`params` 物件），畫面比照舊版 `js/managers/VersionComparisonManager.js` 第 156–183 行：`name` 顯示 `舊 → 新`，`params` 以兩塊 `<pre>` 並列舊版 JSON 與新版 JSON
- 不做：比對 `item_base` 以外的資料（舊版也只比 `item_base`，本次計畫不涵蓋）
- 不做：New Item 與 Remove Item 兩區塊的欄位調整（屬於 pages11）

## 依賴

- `react-src/src/data/releaseData.ts` › `versionOptions` — 版本下拉的選項與 label，沿用
- `react-src/src/data/releaseData.ts` › `loadVersions` — 讀 `config/versions.json`，沿用
- `react-src/src/components/Accordion.tsx` › `Accordion` — 三個結果區塊的收合容器

## 切入點

- `react-src/src/pages/Pages.tsx` › `VersionComparisonPage` — 載入改序列、modified 區塊改顯示明細
- `react-src/src/pages/Pages.tsx` › `compareItemBase` — modified 項改為帶 old/new 值
- `react-src/src/data/releaseData.ts` › `loadReleaseData` — 注入前清全域

## 驗收

### 指令驗收

1. `grep -rn "Promise.all" react-src/src` — 預期只剩「允許殘留」所列的行
   改前實測（2026-11-30，`cf706c0`）：3 行
   - 會被改掉：`react-src/src/pages/Pages.tsx` › `VersionComparisonPage` 的 `await Promise.all([loadReleaseData(versionA, versionA), loadReleaseData(versionB, versionB)])`
   - 允許殘留：`react-src/src/lib/i18n.ts` › `loadRemoteTranslation` 的 `await Promise.all([` —— 並行抓兩支語言 JSON，與版本載入無關
   - 允許殘留：`react-src/src/context/AppContext.tsx` › `AppProvider` 的 `Promise.all([loadLatestReleaseData(), loadSharedLists()])` —— `loadSharedLists` 只是 `fetch` `config/shared_lists.json`，不寫任何 `window` 全域；此處同階段只有一次 release 載入，不存在本任務要消除的全域覆蓋問題
2. `node node_modules/typescript/bin/tsc --noEmit` — 無錯誤
3. `npm run build` — 建置成功

### 人工驗收

1. `npm run dev` → 開 `#/version-comparison` → Version A 選清單中最舊的版本、Version B 選最新的版本 → 按 Compare
   預期：New Item / Remove Item / Modified Item 三區塊標題的數字不全為 0
   這一步的前提（最舊與最新版之間確實有差異）用 `python -c "import json;d=json.load(open('config/versions.json'));print(len(d))"` 確認版本數 ≥ 2；改前實測（2026-11-30，`cf706c0`）：41 個版本。此數字每次發布資料都會增加，本步驟的前提只要求 ≥ 2
2. 展開 Modified Item，點開任一列
   預期：同時看到該物品的舊版 params JSON 與新版 params JSON 兩塊，各自標示新舊；若畫面只出現 `params` 或 `name, params` 這種欄位名文字，視為未完成
3. Version A 與 Version B 都選同一個版本 → 按 Compare
   預期：三區塊皆為 0。若出現差異，代表全域未清或仍在並行載入
4. 完成第 1 步的比較後，切到 `#/item`
   預期：Wiki Item 表格第一列的 ID 與比較前相同（比較用的載入沒有污染 app 啟動時載入的最新版資料）
