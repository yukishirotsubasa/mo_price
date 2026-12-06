# parts2 — 就地調價彈窗

## 目標

任何頁面都能開啟「就地調價」彈窗，修改某物品的市場買價、市場賣價與自訂價；儲存後寫入同一份 `price_data`，並讓全站計算立即重算。

## 範圍

- 做：Context 新增「開啟調價彈窗（物品 id）」的操作，App 層掛一個彈窗（沿用 `Modal`）：三個數字欄位、儲存、取消
- 做：儲存的規則：沿用市價頁的寫入方式（`upsertPriceRow` 與 Context 的 `setPriceRows`）；三欄全為 0 的列依 `writePriceRows` 既有行為被濾掉
- 做：來源徽章元件可帶入此操作（點徽章開彈窗）
- 做：本任務新增字串補 `translations/ui_translations_zh-tw.json` 與 `ui_translations_zh.json`
- 不做：把徽章放進頁面（屬於 forging1 與其後各頁 task）
- 不做：價格最後更新時間（屬於 market1）

## 依賴

- `react-src/src/data/priceStore.ts` › `upsertPriceRow` — 寫入單筆價格
- `react-src/src/components/Modal.tsx` › `Modal` — 彈窗
- `react-src/src/context/AppContext.tsx` › `useAppContext` — `priceRows`、`setPriceRows`
- `react-src/src/components/ItemDisplay.tsx` › `itemName` — 彈窗標題顯示物品名稱

## 切入點

- `react-src/src/context/AppContext.tsx` › `AppContextValue` — 新增開啟彈窗的操作
- `react-src/src/App.tsx` › `AppContent` — 掛彈窗
- `react-src/src/components/` — 新增彈窗元件，並修改前序任務建立的來源徽章元件接上點擊
- `translations/ui_translations_zh-tw.json`、`translations/ui_translations_zh.json` — 本任務新增字串

## 驗收

### 指令驗收

1. `npm run typecheck && npm run test` — 失敗 0；新增測試涵蓋把一組輸入值轉成價格列（含三欄全 0 時該物品被移除、既有列被覆蓋而非重複）
2. `npm run build` — 建置成功

### 人工驗收

1. 本任務沒有頁面入口，彈窗的操作驗收併入 forging1 的人工驗收（點成品價旁的徽章開彈窗、儲存後該列重算）

## 設計決策

- 就地調價：點來源徽章開彈窗，欄位為市場買價、市場賣價、自訂價，沿用市價頁的寫入方式，儲存後所有計算立即重算
