# pages11 — 版本比較頁 New / Remove 兩區塊欄位與舊版一致

## 目標

版本比較結果的 New Item 區塊顯示 Id、Name、Image、Inventory Slots、Params 五欄，Remove Item 區塊顯示 Id 與物品圖片兩欄，欄位與欄序都與舊版相同。

## 範圍

- 做：New Item 表格補上 `Name` 與 `Inventory Slots` 兩欄，欄序比照舊版 `js/managers/VersionComparisonManager.js` › `renderAddedItemsTable` 的表頭：Id、Name、Image、Inventory Slots、Params
- 做：`Inventory Slots` 的取值比照舊版同一函式 —— 僅當該物品 `params.pet` 有值時，取 `data.pets[params.pet].params.inventory_slots`，取不到或無 `pet` 則該格留空字串；`pets` 取自 `useAppContext` 的 `data`（即 app 啟動時載入的最新版），不是被比較的那兩版
- 做：Remove Item 的第二欄由物品名稱文字改為物品圖片，比照舊版 removed 區塊以圖片顯示
- 不做：Params 欄的文字呈現方式（舊版去掉 JSON 的大括號與引號，新版用 `<pre>` 直接輸出；畫面風格不強制與舊版相同，本次計畫不涵蓋）
- 不做：三區塊的載入順序與 `window` 全域清理（屬於 pages3）
- 不做：Modified Item 區塊的欄位與修改明細（屬於 pages3）

## 依賴

- `react-src/src/pages/Pages.tsx` › `itemCell` — 既有的物品圖片 cell，Image 欄與 Remove Item 第二欄沿用
- `react-src/src/components/DataTable.tsx` › `DataTable` — 表格外殼，`headers` 與 `renderRow` 的欄數需一致
- `react-src/src/context/AppContext.tsx` › `useAppContext` — 取 `data.pets` 與翻譯函式
- `js/managers/VersionComparisonManager.js` › `renderAddedItemsTable` — 欄位、欄序與 Inventory Slots 取值的規格來源，不修改

## 切入點

- `react-src/src/pages/Pages.tsx` › `VersionComparisonPage` — New Item 與 Remove Item 兩個 `DataTable` 的 `headers` 與 `renderRow`

## 驗收

### 指令驗收

1. `grep -n "headers={\['ID', t('Image'), 'Params'\]}" react-src/src/pages/Pages.tsx` — 預期無輸出
   改前實測（2026-11-30，`cf706c0`）：1 行，即 `VersionComparisonPage` 的 New Item 表頭，本任務會改掉
   - 本任務新增的表頭含五個元素，不會再被這條只比對三元素陣列的樣式命中
2. `grep -n "headers={\['ID', t('Name')\]}" react-src/src/pages/Pages.tsx` — 預期無輸出
   改前實測（2026-11-30，`cf706c0`）：1 行，即 `VersionComparisonPage` 的 Remove Item 表頭，本任務會改掉
   - 樣式刻意要求陣列在 `t('Name')` 後立即閉合，因此不會命中其他頁含 `t('Name')` 的較長表頭
3. `node node_modules/typescript/bin/tsc --noEmit` — 無錯誤
4. `npm run build` — 建置成功

### 人工驗收

1. `npm run dev` → 開 `#/version-comparison` → Version A 與 Version B 選兩個不同版本 → 按 Compare → 展開 New Item
   預期：表頭依序為 Id、Name、Image、Inventory Slots、Params 五欄，且每一列的欄數與表頭相同
   這一步的前提（所選版本之間確實有新增物品）看 New Item 標題括號內的數字 > 0；為 0 就改選間隔更大的兩版
2. 在 New Item 的列中找一個寵物類物品
   預期：Inventory Slots 欄顯示數字
   這一步的前提（被比較的兩版之間確實新增過寵物類物品）在瀏覽器 Console 執行 `window.allData.itemBase.filter(i => i.params?.pet !== undefined).length` 確認資料裡存在寵物類物品；若所選版本新增的物品都不含 `params.pet`，該欄整欄留白屬正常，此時改以第 4 步的新舊版對照判定（舊版同一組版本該欄也應整欄留白）
3. 展開 Remove Item
   預期：第二欄顯示物品圖片，不是名稱文字
   這一步的前提（所選版本之間確實有移除物品）看 Remove Item 標題括號內的數字 > 0；為 0 就改選間隔更大的兩版
4. 用同一組版本在舊版網站 `index.html` 的 Version Comparison 做一次比較
   預期：New Item 的列數與五欄每一格的內容、Remove Item 的列數與圖片，兩邊逐列相同
