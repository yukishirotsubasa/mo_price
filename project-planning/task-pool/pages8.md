# pages8 — Key Worth 與 Rare Key 補期望值彙總表

## 目標

Key Worth 與 Rare Key 兩頁在明細表之上各有一張彙總表，以 Level 為欄，顯示「從該 Level 起算到最後一筆」的期望價值總和，與舊版相同；切換按鈕時彙總表完整換成該物件的分組。

## 範圍

- 做：把明細的 returns 依 `level` 連續分組（相鄰且 level 相同者同組，level 一變就開新組），比照舊版 `js/tableGenerators/keyWorth.js` 的 `levelGroups` 建法
- 做：對第 i 組，把第 i 組到最後一組的 returns 攤平成一個序列，重新從 `cumulative = 1` 連乘算 `realChance`，總和 `Σ realChance * getItemSellPrice(ret.id)`，以 `toFixed(2)` 顯示
- 做：表頭為 `Level {level}`（取該組第一筆的 level），一列數值，欄序與分組順序相同；同一個 level 會重複出現在不同欄（同一個箱子可以有多組 level 50），因此表格元件的表頭 React key 不得取自表頭文字 —— 重複 key 會讓切換按鈕時 `thead` 累積成前後狀態的聯集，欄數與數值對不上
- 做：Key Worth 跳過該組第一筆 `level` 落在 `config/shared_lists.json` › `keyWorth.excludedLevels` 的組（該組不產生欄位），Rare Key 不跳過 —— 這是舊版兩頁既有的差異，要保留
- 做：彙總表放在明細表之前（舊版 `valueTableContainer` 在 `tableContainer` 之前）
- 不做：明細表的五個欄位與 `realChance` 連乘算法（本次計畫不涵蓋；舊版 `keyWorth.js` 的表頭與連乘式與新版 `keyValueRows` 已逐字一致）
- 不做：Open Item 頁的 total 列（本次計畫不涵蓋；`Pages.tsx` › `OpenItemPage` 已有）

## 依賴

- `react-src/src/pages/Pages.tsx` › `keyValueRows` — 明細列的 level / itemId / baseChance / actualChance / price
- `react-src/src/data/priceStore.ts` › `getItemSellPrice` — 期望價值用的單價
- `config/shared_lists.json` › `keyWorth` — `objectIds` 與 `excludedLevels` 的唯一來源，任務裡不寫死數字
- `js/tableGenerators/keyWorth.js`、`js/tableGenerators/rareKeyWorth.js` — 規格來源，不修改

## 切入點

- `react-src/src/pages/Pages.tsx` › `KeyPage`
- `react-src/src/pages/Pages.tsx` › `RareKeyPage`
- `react-src/src/components/DataTable.tsx` › `DataTable` — 表頭的 React key
- `react-src/src/lib/calculations.ts` — 新增分組與區段期望值的純函式

## 驗收

### 指令驗收

1. `grep -rn "key={header}" react-src/src` — 預期無輸出
   改前實測（2026-11-30，`cd403be`）：1 行，即 `react-src/src/components/DataTable.tsx` › `DataTable` 的 `<th key={header}>`，本任務會改掉
   - 改後的表頭 key 取自欄位索引而非表頭文字，不含 `key={header}` 字樣，所以不會有「本任務新增」的命中
   - 若仍有輸出：命中落在 `DataTable.tsx` 代表沒改到；落在其他檔案代表另有一份以表頭文字當 key 的表格元件，該處不在本任務範圍內，但要回報
2. `node node_modules/typescript/bin/tsc --noEmit` — 無錯誤
3. `npm run build` — 建置成功

### 人工驗收

1. `npm run dev` → 開 `#/key` → 點第一顆按鈕
   預期：明細表上方出現一張單列彙總表，表頭為多個 `Level {數字}`，且表頭中不存在 `config/shared_lists.json` › `keyWorth.excludedLevels` 所列的 level（目前是 13 與 132）
   這一步的前提（該箱子的明細裡確實有被排除的那些 level，否則「沒有該組」與「漏掉排除」分不開）用瀏覽器搜尋功能在明細表 HP 欄查 13 與 132：查得到才算驗到排除邏輯，查不到就換下一顆按鈕再看
2. 另開舊版 `index.html` → 側欄 Price → Key Worth → 點同一顆按鈕，對照兩邊彙總表
   預期：欄數相同、每欄的 Level 數字相同、每欄的數值相同（小數兩位）
   前提確認：兩邊都在 localStorage 沒有 `price_data` 的狀態下比對
3. 在 `#/key` 依序點過全部按鈕（`config/shared_lists.json` › `keyWorth.objectIds` 目前 7 顆），每點一次就數彙總表的表頭格數與數值格數，最後再點回第一顆
   預期：每個狀態下表頭格數等於數值格數；回到第一顆時兩個數字與第一次點它時相同；同一顆重複點兩次結果不變
   這一步的前提（至少有兩顆按鈕的彙總表欄數不同，欄位沒重置才看得出聯集）在同一輪點選中確認：記下每顆的表頭格數，至少要出現兩個不同的數字。若七顆全部同欄數，改以表頭文字判定 —— 切換後若出現只有上一顆才有的 `Level` 數字，即為未重置
4. 開 `#/rare-key` → 點第一顆按鈕，與舊版 Rare Key 對照，並重複第 3 步的點選與數格子
   預期：彙總表欄數與數值與舊版相同、不套用 `excludedLevels` 的排除（`Level 13` / `Level 132` 若存在該組就應該出現），且表頭格數與數值格數在切換按鈕後仍相等
