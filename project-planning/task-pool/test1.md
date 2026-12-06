# test1 — 建立測試基礎並鎖住既有價格與計算行為

## 目標

專案能執行 `npm run test` 與 `npm run typecheck`；測試能載入 7649 版 release 資料；既有的價格優先序與成本列計算有基準測試保護，後續任務改動時能立刻發現數字偏移。

## 範圍

- 做：新增 devDependencies `vitest`、`jsdom`；`package.json` 新增 scripts `test`（`vitest run`）與 `typecheck`（`tsc --noEmit -p tsconfig.json`）；`vite.config.ts` 加 `test` 設定（環境 jsdom、只收 `react-src/src/**/*.test.ts`）
- 做：把 `loadReleaseData` 內由全域組出 `ReleaseData` 的那段抽成可由測試呼叫的函式（行為不變；`requireGlobal` 改為接受來源物件，預設仍是 `window`）
- 做：測試輔助檔（新檔）：以 `new JSDOM` 在其 window 內 `eval` `releaseJs/release_2026_1025.js`，回傳 `ReleaseData`，不啟用 SkillQuest 計算
- 做：基準測試：`getMaterialPrice`、`getItemSellPrice` 的價格優先序與 ×0.4／×0.5 規則（合成資料）；`flattenPattern`、`sequenceChanceRows`（合成資料）；7649 資料上 `forgeCostRows` 1247 列、`carpentryCostRows` 272 列、`recycleRows`（帶 `config/shared_lists.json` 現有的 `exceptionFormulaIds`）879 列
- 不做：任何計算行為的修改（屬於 price1 與其後各功能 task）
- 不做：UI 元件測試（本次計畫不涵蓋）

## 依賴

- `react-src/src/data/priceStore.ts` › `getMaterialPrice` — 被測
- `react-src/src/data/priceStore.ts` › `getItemSellPrice` — 被測
- `react-src/src/lib/calculations.ts` › `flattenPattern` — 被測
- `react-src/src/lib/calculations.ts` › `sequenceChanceRows` — 被測
- `react-src/src/lib/calculations.ts` › `forgeCostRows` — 被測
- `react-src/src/lib/calculations.ts` › `carpentryCostRows` — 被測
- `react-src/src/lib/calculations.ts` › `recycleRows` — 被測
- `react-src/src/types.ts` › `ReleaseData` — 測試輔助的回傳型別
- `jsdom` › `JSDOM` — 載入 release 的 DOM 環境

## 切入點

- `package.json` — 新增 devDependencies 與 scripts
- `vite.config.ts` — 新增 `test` 區塊
- `react-src/src/data/releaseData.ts` › `loadReleaseData`、`requireGlobal` — 抽出由全域組 `ReleaseData` 的函式
- `react-src/src/test/` — 新增測試輔助檔
- `react-src/src/data/priceStore.test.ts`、`react-src/src/lib/calculations.test.ts` — 新增測試檔

## 驗收

### 指令驗收

1. `npm run typecheck` — 無錯誤
2. `npm run test` — 全數通過，失敗 0；其中包含 7649 資料的列數斷言（`forgeCostRows` 1247、`carpentryCostRows` 272、`recycleRows` 879）
   前提的查法：2026-12-06 在 `jsdom` 載入 `release_2026_1025.js` 並用 `recycleRows` 相同的查找順序實算，得 879／272／1247（`FORGE_FORMULAS` 中 `chance === 0` 的有 6 筆，其餘 1247 筆）
3. `npm run build` — 建置成功（驗證 `releaseData.ts` 重構沒有破壞建置；改前 2026-12-06 `7bd726e` 已確認可建置）

### 人工驗收

1. `npm run dev` → 開 `http://localhost:5173/#/forging-cost`
   預期：表格正常顯示，工具列計數為 `1,247 / 1,247`，與重構前相同
2. 同一個 dev server 開 `#/recycle`
   預期：工具列計數為 `879 / 879`

## 設計決策

- 選用 vitest 作測試框架、jsdom 作測試環境；專案原本沒有測試框架
- 測試以 jsdom 載入 release 檔（`new JSDOM` 後在其 window 內 `eval` 檔案內容）；純 node `vm` 因 release 載入時讀 `navigator`、`document` 而不可行
- 測試的列數等斷言固定以 `releaseJs/release_2026_1025.js`（7649）為基準，不隨最新版變動
