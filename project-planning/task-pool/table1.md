# table1 — DataTable 擴充：匯出 CSV、篩選開關、欄位預設隱藏

## 目標

所有有工具列的表格都能匯出目前看到的內容為 CSV；頁面可以選擇性地加上「只看有賺」「隱藏缺價格」這類開關，也可以指定哪些欄位預設隱藏。

## 範圍

- 做：工具列新增匯出 CSV 按鈕：匯出目前可見的列與欄（過濾、排序後），以儲存格純文字輸出，UTF-8 含 BOM，檔名為目前路由名稱加 `.csv`
- 做：`DataTable` 新增選用屬性 `filters`：頁面傳入開關（識別、標籤、判斷函式）後，工具列出現對應核取開關，預設關、不持久化
- 做：`DataTable` 新增選用屬性 `defaultHidden`：指定欄索引預設隱藏；使用者用欄位選單改過後，以既有的 `tableHiddenColumns:*` 為準
- 做：CSV 組裝與開關篩選抽成純函式並有測試；本任務新增字串補 `translations/ui_translations_zh-tw.json` 與 `ui_translations_zh.json`
- 不做：任何頁面實際使用 `filters`、`defaultHidden`（屬於 forging1 與其後各頁 task）
- 不做：排序、搜尋字、開關狀態的持久化（本次計畫不涵蓋）

## 依賴

- `react-src/src/components/ItemDisplay.tsx` › `itemDisplayText` — 物品儲存格的純文字
- `react-src/src/components/PlanAccordion.tsx` › `PlanAccordion` — 方案儲存格的純文字（DataTable 既有處理）

## 切入點

- `react-src/src/components/DataTable.tsx` › `DataTable`、`nodeText`、`readHiddenColumns`、`HIDDEN_COLUMNS_PREFIX` — 加匯出、`filters`、`defaultHidden`
- `react-src/src/lib/` — 新增 CSV 組裝與開關篩選的純函式檔與測試
- `react-src/src/styles.css` — 工具列新元素樣式
- `translations/ui_translations_zh-tw.json`、`translations/ui_translations_zh.json` — 本任務新增字串

## 驗收

### 指令驗收

1. `npm run typecheck && npm run test` — 失敗 0；新增測試涵蓋：CSV 內含逗號、雙引號、換行的儲存格被正確跳脫；輸出開頭有 BOM；欄位依顯示順序；開關全關時不過濾、多個開關同時開為且（AND）
2. `npm run build` — 建置成功

### 人工驗收

1. `npm run dev` → 開 `#/item`（Wiki Item，列數遠大於 20 所以有工具列）→ 在搜尋框輸入一個物品名稱 → 按匯出 CSV
   預期：瀏覽器下載 `item.csv`；用文字編輯器開啟，第一行是目前可見欄位的標題，其餘是符合搜尋的列，中文沒有亂碼
2. 在 `#/item` 用欄位選單隱藏一欄後再匯出
   預期：CSV 少了那一欄
3. 開 `#/forging-cost`
   預期：表格與本任務前相同（沒有任何頁面使用 `filters`、`defaultHidden`，工具列只多一個匯出按鈕）

## 設計決策

- 匯出 CSV 為 UTF-8 含 BOM；匯出目前可見的列與欄，檔名為目前路由名稱加 `.csv`
- 「只看有賺」「隱藏缺價格」為工具列開關，預設關，不持久化；由頁面傳入判斷函式才會出現
- 欄位預設隱藏：使用者用欄位選單改過後以既有的 `tableHiddenColumns:*` 為準
- 介面狀態不持久化
