# pages8 — Key Worth 與 Rare Key 補期望值彙總表

## 目標

Key Worth 與 Rare Key 兩頁在明細表之上各有一張彙總表，以 Level 為欄，顯示「從該 Level 起算到最後一筆」的期望價值總和，與舊版相同。

## 範圍

- 做：把明細的 returns 依 `level` 連續分組（相鄰且 level 相同者同組，level 一變就開新組），比照舊版 `js/tableGenerators/keyWorth.js` 的 `levelGroups` 建法
- 做：對第 i 組，把第 i 組到最後一組的 returns 攤平成一個序列，重新從 `cumulative = 1` 連乘算 `realChance`，總和 `Σ realChance * getItemSellPrice(ret.id)`，以 `toFixed(2)` 顯示
- 做：表頭為 `Level {level}`（取該組第一筆的 level），一列數值，欄序與分組順序相同
- 做：Key Worth 跳過 `level` 為 `13` 或 `132` 的組（該組不產生欄位），Rare Key 不跳過 —— 這是舊版兩頁既有的差異，要保留
- 做：彙總表放在明細表之前（舊版 `valueTableContainer` 在 `tableContainer` 之前）
- 不做：明細表的欄位與機率算法（新舊版已一致）
- 不做：Open Item 頁的 total 列（新版已有）

## 依賴

- `react-src/src/pages/Pages.tsx` › `keyValueRows` — 明細列的 level / itemId / baseChance / actualChance / price
- `react-src/src/data/priceStore.ts` › `getItemSellPrice` — 期望價值用的單價
- `react-src/src/components/DataTable.tsx` › `DataTable` — 表格外殼
- `js/tableGenerators/keyWorth.js`、`js/tableGenerators/rareKeyWorth.js` — 規格來源，不修改

## 切入點

- `react-src/src/pages/Pages.tsx` › `KeyPage`
- `react-src/src/pages/Pages.tsx` › `RareKeyPage`
- `react-src/src/lib/calculations.ts` — 新增分組與區段期望值的純函式

## 驗收

### 指令驗收

1. `node node_modules/typescript/bin/tsc --noEmit` — 無錯誤
2. `npm run build` — 建置成功

### 人工驗收

1. `npm run dev` → 開 `#/key` → 點第一顆按鈕
   預期：明細表上方出現一張單列彙總表，表頭為多個 `Level {數字}`
2. 另開舊版 `index.html` → 側欄 Price → Key Worth → 點同一顆按鈕，對照兩邊彙總表
   預期：欄數相同、每欄的 Level 數字相同、每欄的數值相同（小數兩位）
   前提確認：兩邊都在 localStorage 沒有 `price_data` 的狀態下比對
3. 在新版 Key Worth 的彙總表中搜尋 `Level 13` 與 `Level 132`
   預期：都不存在。若明細表中確實有 level 13 或 132 的列卻出現在彙總表，視為未完成；用瀏覽器搜尋功能在明細表 HP 欄確認是否存在 13 / 132 以區分「沒有該組」與「漏掉排除」
4. 開 `#/rare-key` → 點第一顆按鈕，與舊版 Rare Key 對照
   預期：彙總表欄數與數值相同，且不套用 level 13 / 132 的排除
5. 在 Key Worth 頁點第二顆按鈕
   預期：彙總表跟著換成該物件的分組，不是沿用上一顆的結果
