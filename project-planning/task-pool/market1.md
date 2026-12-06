# market1 — Market Price Integration：刪除確認、逐筆衝突、最後更新時間、總表搜尋

## 目標

市價頁刪除單筆價格前會確認；載入或匯入時與本機不同的列逐筆列出舊值與新值並可逐筆選擇（仍保留全部套用新的與全部保留舊的）；頁面顯示價格資料最後一次由新站寫入的時間；價格總表可搜尋。

## 範圍

- 做：刪除按鈕改為先開確認視窗（沿用 `Modal`），確認後才刪除
- 做：新增純函式找出新舊價格列的差異（新增列不算衝突，有同 id 但買價、賣價、自訂價任一不同才算），並依逐筆選擇合併；衝突視窗逐筆列出舊值、新值與選擇，另有全部套用新的與全部保留舊的
- 做：`writePriceRows` 寫入時同時寫 localStorage `price_data_updated_at`（毫秒時間戳）；市價頁顯示該時間，沒有時留白
- 做：價格總表（目前 `toolbar={false}`）開啟工具列，可搜尋與排序
- 做：本任務新增字串補 `translations/ui_translations_zh-tw.json` 與 `ui_translations_zh.json`
- 不做：說明頁的任何修改（本次計畫不涵蓋）
- 不做：舊站更新 `price_data_updated_at`（本次計畫不涵蓋，舊站不寫它）

## 依賴

- `react-src/src/components/Modal.tsx` › `Modal` — 確認視窗與衝突視窗
- `react-src/src/data/priceStore.ts` › `processRawData`、`parseCsv`、`rowsToCsv` — 載入與匯入格式（只讀）
- `react-src/src/context/AppContext.tsx` › `useAppContext` — `priceRows`、`setPriceRows`

## 切入點

- `react-src/src/data/priceStore.ts` › `mergePriceRows`、`writePriceRows` — 逐筆合併與寫入時間
- `react-src/src/pages/MarketPricePage.tsx` › `MarketPricePage` — 刪除確認、衝突視窗、時間顯示、總表工具列
- `react-src/src/data/priceStore.test.ts` — 新增差異與逐筆合併測試
- `translations/ui_translations_zh-tw.json`、`translations/ui_translations_zh.json` — 本任務新增字串

## 驗收

### 指令驗收

1. `npm run typecheck && npm run test` — 失敗 0；新增測試涵蓋：新增列不算衝突；三個價格欄任一不同才算衝突；逐筆選舊與選新合併結果；全部套用新的與全部保留舊的結果與逐筆全選相同；三欄全 0 的列依 `writePriceRows` 既有行為被濾掉
2. `npm run build` — 建置成功

### 人工驗收

1. `npm run dev` → 開 `#/market`（先在搜尋框輸入一個物品 id，在其市場買價欄輸入 100，再輸入另一個物品 id 並輸入買價 200，使價格總表至少有兩列）
   預期：頁面出現最後更新時間，數值為剛才的時間；重新整理後仍顯示
2. 按匯出 CSV，用文字編輯器把其中一列的市場買價改成 999，並新增一列新物品 id 後存檔，再按匯入 CSV 選該檔
   預期：衝突視窗只列出被改過的那一列（舊值 100 與新值 999 並列），新增的那一列不在衝突清單中；選「保留舊的」後確認，該列買價仍為 100，新增的那一列已加入
3. 再匯入同一個檔案，這次選「套用新的」
   預期：該列買價變 999
4. 按任一列的刪除
   預期：先出現確認視窗；取消則該列保留，確認才消失
5. 在價格總表上方搜尋框輸入其中一個物品 id
   預期：總表只留該列，並顯示計數

## 設計決策

- 保留 Market Price Integration 頁，說明頁不修改
- 刪除前確認、衝突視窗逐筆差異、顯示價格最後更新時間、價格總表加搜尋
- 最後更新時間存 `price_data_updated_at`，只反映新站的寫入，舊站不更新它
