# enchant1 — Enchanting 頁：依所選方案的利潤與 ROI

## 目標

Enchanting 頁的每列顯示依「目前所選方案」計算的利潤與 ROI，切換方案時利潤同步改變並可依它排序；成品價有來源徽章；Id 欄預設隱藏。

## 範圍

- 做：以所選方案的 `expectedCost` 與 `productPrice` 計算利潤（`productPrice − expectedCost`）與 ROI；缺價格（成品或方案材料來源為 `none`）時為空值
- 做：`EnchantPage` 新增利潤、ROI 欄（排序值隨所選方案變動）；成品價旁的來源徽章；工具列「只看有賺」「隱藏缺價格」；Id 與 prod id 欄預設隱藏
- 做：本任務新增字串補 `translations/ui_translations_zh-tw.json` 與 `ui_translations_zh.json`
- 不做：方案選擇的持久化（本次計畫不涵蓋）
- 不做：Firelord Set 頁的利潤（本次計畫不涵蓋）
- 不做：期望經驗（Enchanting 沒有對應的經驗資料，本次計畫不涵蓋）

## 依賴

- `react-src/src/lib/profit.ts` — 利潤與 ROI（由前序任務加入）
- `react-src/src/components/DataTable.tsx` › `DataTable` — `filters`、`defaultHidden` 屬性（由前序任務加入）
- `react-src/src/components/PlanAccordion.tsx` › `PlanAccordion` — 方案欄（只讀）
- `react-src/src/lib/calculations.ts` › `enchantRows` — 每列的方案與 `expectedCost`（只讀）
- `react-src/src/pages/common.tsx` › `Page`、`itemCell`

## 切入點

- `react-src/src/pages/EnchantPage.tsx` › `EnchantPage` — 新欄位、徽章、工具列、預設隱藏欄
- `react-src/src/lib/` — 若需要，新增以方案算利潤的純函式與測試
- `translations/ui_translations_zh-tw.json`、`translations/ui_translations_zh.json` — 本任務新增字串

## 驗收

### 指令驗收

1. `npm run typecheck && npm run test` — 失敗 0；新增測試涵蓋：合成資料（成品價 1000、方案 expectedCost 600）利潤 400、ROI 約 0.667；方案切換後利潤跟著該方案；成品來源為 `none` 時利潤為空值
2. `npm run build` — 建置成功

### 人工驗收

1. `npm run dev` → 開 `#/enchanting-cost`
   預期：欄位含利潤、ROI；Id 與 prod id 欄預設不顯示，從欄位選單可打開
2. 找一列有多個方案的列（方案欄右側有 ▼），記下利潤 → 展開方案改選另一個
   預期：利潤與 ROI 隨新方案改變，且等於 `prod price` 減新方案顯示的最後一個數字（期望成本）
3. 點利潤欄標題排序
   預期：依數值排序；改選方案後，再次排序的結果反映新方案
4. 打開「只看有賺」
   預期：可見列利潤皆為綠色 ▲

## 設計決策

- Enchant：利潤 = 成品價 − 所選方案的 `expectedCost`，隨方案切換
- 利潤與 ROI 為正用綠色、為負用警示色並加 ▲、▼ 符號；缺價格顯示 `—`
- Enchant 與 Forging 的 Id、prod id 欄預設隱藏
- 介面狀態不持久化
