# parts1 — 損益共用元件：利潤格、來源徽章、材料明細

## 目標

有一組可重用的損益顯示零件：利潤與 ROI 的計算與顯示（正負顏色加符號、缺價格顯示 `—`、可排序的數值）、價格來源徽章、材料明細表。各頁 task 直接取用，不必各寫一份。

## 範圍

- 做：新檔 `react-src/src/lib/profit.ts`：利潤 = 售價 − 期望成本；ROI = 利潤 ÷ 期望成本（成本為 0 或缺價格時為空值）；缺價格旗標的合併；排序用數值（空值排最後）
- 做：利潤與 ROI 的顯示元件：為正用綠色、為負用警示色、並加 ▲、▼ 符號，為 0 不上色，空值顯示 `—`；排序以 `data-sort` 帶數值
- 做：來源徽章元件：依價格來源顯示 Custom、Market、Wiki、NPC 50%、NPC 40%、No price；可選擇傳入點擊處理（供就地調價使用）
- 做：材料明細元件：列出材料、單價（含來源徽章）、數量、小計、佔比，花費最高的一項標出
- 做：本任務新增的字串在 `translations/ui_translations_zh-tw.json` 與 `ui_translations_zh.json` 補翻譯；樣式加在 `styles.css`
- 不做：把元件放進任何頁面（屬於 forging1 與其後各頁 task）
- 不做：就地調價彈窗（屬於 parts2）

## 依賴

- `react-src/src/data/priceStore.ts` — 帶來源的取價函式與價格來源型別（由前序任務加入；本任務只使用來源種類）
- `react-src/src/components/ItemDisplay.tsx` › `ItemDisplay` — 材料明細的物品圖
- `react-src/src/lib/format.ts` › `formatNumber`、`percent` — 數字與百分比格式
- `react-src/src/pages/common.tsx` › `itemCell` — 物品圖輔助

## 切入點

- `react-src/src/lib/` — 新增 `profit.ts` 與 `profit.test.ts`
- `react-src/src/components/` — 新增來源徽章、利潤顯示、材料明細三個元件
- `react-src/src/styles.css` — 正負色、徽章、明細表樣式
- `translations/ui_translations_zh-tw.json`、`translations/ui_translations_zh.json` — 本任務新增字串

## 驗收

### 指令驗收

1. `npm run typecheck && npm run test` — 失敗 0；新增測試涵蓋：利潤與 ROI 的正、負、零、成本為 0（ROI 為空值）、缺價格（兩者皆空值）；排序數值空值排最後；佔比加總為 100%（容許浮點誤差）
2. `npm run build` — 建置成功

### 人工驗收

1. 本任務的元件尚未放進頁面，視覺驗收併入 forging1 的人工驗收（`#/forging-cost` 利潤欄、徽章、材料明細）

## 設計決策

- 缺價格：該列任一材料或成品來源是 `none` 時，利潤與 ROI 顯示 `—`
- 利潤與 ROI 為正用綠色、為負用警示色並加 ▲、▼ 符號；ROI = 利潤 ÷ 期望成本，期望成本為 0 時顯示 `—`
- 徽章用文字（自訂、市價、Wiki、NPC 50%、NPC 40%、無價格），可點擊
- 材料明細列出材料、單價（含徽章）、數量、小計、佔比，花費最高的一項標出
