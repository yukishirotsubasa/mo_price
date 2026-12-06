# fletching1 — craft/Fletching 頁

## 目標

Price Calculator › craft 底下新增 Fletching 頁，列出 `FLETCHING_FORMULAS` 的 155 筆箭矢配方，顯示材料成本、成功率、期望成本、售價、利潤、期望經驗與每經驗花費，需求等級依玩家 fletching 等級變色。

## 範圍

- 做：新增路由 `craft-fletching` 與選單項目（craft 群組內，標籤 Fletching）
- 做：新頁以 `FLETCHING_FORMULAS` 為資料：欄位 Id（預設隱藏）、成品圖、需求等級（等級不足變色，技能 fletching）、材料（`pattern` 的 3 個材料 id，各算 1 個）、材料價、成功率（`chance`，固定）、期望成本（材料價 ÷ 成功率）、售價（含來源徽章）、利潤、期望經驗（`FLETCHING_MATERIAL_XP` 加總 × 成功率）、每經驗花費（利潤 ÷ `FLETCHING_MATERIAL_XP` 加總，不乘成功率；加總為 0 或利潤為空值時顯示 `—`，以 `profitCell` 同樣式顯示）；材料可展開明細
- 做：工具列「只看有賺」「隱藏缺價格」；本任務新增字串（含選單標籤與頁面標題）補 `translations/ui_translations_zh-tw.json` 與 `ui_translations_zh.json`
- 不做：`FORGE_FORMULAS` 中 `fletching_level` 的公式（屬於 forging1，維持在 Forging 頁）
- 不做：Wiki 頁（本次計畫不涵蓋）

## 依賴

- `react-src/src/lib/xp.ts` — 期望經驗（由前序任務加入）
- `react-src/src/lib/profit.ts`、`react-src/src/components/LevelCell.tsx` — 利潤與等級變色（由前序任務加入）
- `react-src/src/components/ProfitCell.tsx` › `profitCell` — 每經驗花費沿用利潤欄的顯示（只讀）
- `react-src/src/components/DataTable.tsx` › `DataTable` — `filters`、`defaultHidden` 屬性（由前序任務加入）
- `react-src/src/lib/calculations.ts` › `flattenPattern` — 材料攤平（只讀）
- `react-src/src/components/ItemDisplay.tsx` › `ItemDisplay` — 成品圖（箭矢圖由 `fletchingFormulas` 組出，只讀）
- `react-src/src/types.ts` › `ReleaseData` — `fletchingFormulas` 欄位

## 切入點

- `react-src/src/App.tsx` — 在 craft 群組新增 Fletching 項目與路由
- `react-src/src/pages/` — 新增 Fletching 頁面檔
- `react-src/src/lib/calculations.ts` — 新增 Fletching 成本列函式（沿用 `forgeCostRows` 的形狀）
- `react-src/src/lib/calculations.test.ts` — 新增測試
- `translations/ui_translations_zh-tw.json`、`translations/ui_translations_zh.json` — 本任務新增字串

## 驗收

### 指令驗收

1. `npm run typecheck && npm run test` — 失敗 0；新增測試涵蓋：合成配方（3 個材料、`chance` 1）材料價、期望成本、利潤；每經驗花費：利潤 100、經驗加總 4 得 25，經驗加總 0 得空值，利潤為空值得空值；7649 資料列數 155；期望經驗等於 `FLETCHING_MATERIAL_XP` 加總乘成功率
   前提的查法：2026-12-06 以 jsdom 載入 7649 實算：`FLETCHING_FORMULAS` 155 筆，`chance` 皆為 1（小於 1 的有 0 筆），`level` 最大 200、大於 50 的有 111 筆
2. `npm run build` — 建置成功

### 人工驗收

1. `npm run dev` → 側欄 Price Calculator › craft › Fletching
   預期：進入 `#/craft-fletching`；工具列計數 `155 / 155`；欄位含利潤、期望經驗、每經驗花費；Id 欄預設不顯示；任選一列，每經驗花費等於該列利潤 ÷ 該列材料經驗加總（以畫面上的利潤與期望經驗手算；因成功率皆為 1，期望經驗即經驗加總）
2. 側欄新增玩家 → 編輯等級把 fletching 設為 50
   預期：需求等級大於 50 的列數字變成警示色（共 111 列），不大於 50 的不變，沒有多出文字
3. 展開任一列材料明細
   預期：3 個材料各一列、數量 1（若有重複材料則合併為數量 2 以上），小計加總等於該列材料價
4. 打開「只看有賺」
   預期：可見列利潤皆為綠色 ▲

## 設計決策

- Fletching 與 Forging 同屬公式型：期望成本是成功一件的材料成本 ÷ 成功率，成功率固定
- Fletching 用 `FLETCHING_FORMULAS`（155 筆，欄位 `item_id`、`level`、`chance`、`pattern`），`pattern` 為 3 個材料 id，每個材料算 1 個
- 期望經驗：`FLETCHING_MATERIAL_XP` 加總 × 成功率；缺表視為 0
- 每經驗花費 = 利潤 ÷ 成功一件的經驗（不乘成功率），與「每次嘗試的期望利潤 ÷ 期望經驗」數值相同；沿用利潤欄的顏色、符號與數字格式
- 每個技能各自一頁（craft 底下）
