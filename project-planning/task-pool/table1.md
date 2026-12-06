# table1 — DataTable 擴充：篩選開關、欄位預設隱藏

## 目標

頁面可以選擇性地在表格工具列加上「只看有賺」「隱藏缺價格」這類開關，也可以指定哪些欄位預設隱藏。DataTable 不提供匯出。

## 範圍

- 做：`DataTable` 新增選用屬性 `filters`：頁面傳入開關（識別、標籤、判斷函式）後，工具列出現對應核取開關，預設關、不持久化
- 做：`DataTable` 新增選用屬性 `defaultHidden`：指定欄索引預設隱藏；使用者用欄位選單改過後，以既有的 `tableHiddenColumns:*` 為準
- 做：開關篩選抽成純函式並有測試；本任務新增字串補 `translations/ui_translations_zh-tw.json` 與 `ui_translations_zh.json`
- 不做：DataTable 匯出 CSV（本次計畫不涵蓋；市價頁的匯出 CSV 屬於 market1 的既有功能，不受影響）
- 不做：任何頁面實際使用 `filters`、`defaultHidden`（屬於 forging1 與其後各頁 task）
- 不做：排序、搜尋字、開關狀態的持久化（本次計畫不涵蓋）

## 依賴

- `react-src/src/components/ItemDisplay.tsx` › `itemDisplayText` — 物品儲存格的純文字
- `react-src/src/components/PlanAccordion.tsx` › `PlanAccordion` — 方案儲存格的純文字（DataTable 既有處理）

## 切入點

- `react-src/src/components/DataTable.tsx` › `DataTable`、`readHiddenColumns`、`HIDDEN_COLUMNS_PREFIX` — 加 `filters`、`defaultHidden`
- `react-src/src/lib/tableFilters.ts` › `applyFilters` — 開關篩選純函式，測試在同目錄 `tableFilters.test.ts`
- `react-src/src/styles.css` — 工具列新元素樣式
- `translations/ui_translations_zh-tw.json`、`translations/ui_translations_zh.json` — 本任務新增字串

## 驗收

### 指令驗收

1. `npm run typecheck && npm run test` — 失敗 0；`tableFilters.test.ts` 涵蓋：開關全關時不過濾、單一開關只留命中的列、多個開關同時開為且（AND）、保留傳入的列順序、沒有定義 `filters` 時不過濾
2. `npm run build` — 建置成功

### 人工驗收

1. `npm run dev` → 開 `#/item`（Wiki Item，列數遠大於 20 所以有工具列）
   預期：工具列沒有匯出按鈕；搜尋、欄位選單、分頁照常運作
2. 在 `#/item` 用欄位選單隱藏一欄後重新整理
   預期：該欄仍隱藏（既有的 `tableHiddenColumns:*` 行為不變）
3. 開 `#/forging-cost`
   預期：表格與本任務前相同（沒有任何頁面使用 `filters`、`defaultHidden`，工具列沒有任何新元素）

## 設計決策

- DataTable 不提供匯出；推翻了「匯出 CSV（UTF-8 含 BOM）」，依使用者指示移除
- 「只看有賺」「隱藏缺價格」為工具列開關，預設關，不持久化；由頁面傳入判斷函式才會出現
- 欄位預設隱藏：使用者用欄位選單改過後以既有的 `tableHiddenColumns:*` 為準
- 介面狀態不持久化
