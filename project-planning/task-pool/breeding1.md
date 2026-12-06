# breeding1 — Breeding（寵物）頁：依所選方案的利潤與等級變色

## 目標

Breeding 頁每列顯示依「目前所選方案」計算的利潤與 ROI，切換方案時同步改變並可排序；需求等級欄在玩家繁殖等級不足時變色；工具列可篩選。

## 範圍

- 做：利潤 = 所選方案的 `totalValue` − `cost`，ROI = 利潤 ÷ `cost`（`cost` 為 0 時為空值）；缺價格時為空值
- 做：`BreedingPage` 新增利潤、ROI 欄（排序值隨所選方案變動）；`level` 欄改用等級不足變色元件（技能 breeding）；工具列「只看有賺」「隱藏缺價格」
- 做：本任務新增字串補 `translations/ui_translations_zh-tw.json` 與 `ui_translations_zh.json`
- 不做：Breeding 祭壇配方（本次計畫不涵蓋）
- 不做：方案選擇的持久化（本次計畫不涵蓋）

## 依賴

- `react-src/src/lib/profit.ts` — 利潤與 ROI（由前序任務加入）
- `react-src/src/components/LevelCell.tsx` — 等級變色（由前序任務加入）
- `react-src/src/components/DataTable.tsx` › `DataTable` — `filters` 屬性（由前序任務加入）
- `react-src/src/lib/calculations.ts` › `breedingRows` — 每列的方案與成本（只讀）
- `react-src/src/components/PlanAccordion.tsx` › `PlanAccordion` — 方案欄（只讀）

## 切入點

- `react-src/src/pages/BreedingPage.tsx` › `BreedingPage` — 新欄位、等級變色、工具列
- `react-src/src/lib/` — 若需要，新增以方案算利潤的純函式與測試
- `translations/ui_translations_zh-tw.json`、`translations/ui_translations_zh.json` — 本任務新增字串

## 驗收

### 指令驗收

1. `npm run typecheck && npm run test` — 失敗 0；新增測試涵蓋：合成資料（方案 `totalValue` 500、`cost` 200）利潤 300、ROI 1.5；`cost` 為 0 時 ROI 為空值；方案切換後利潤跟著該方案
2. `npm run build` — 建置成功

### 人工驗收

1. `npm run dev` → 開 `#/breeding`
   預期：欄位含利潤、ROI
2. 展開任一列的方案欄改選另一個調整值
   預期：利潤等於該方案顯示的 `= 總值` 減 `cost` 欄的總和
3. 側欄新增玩家 → 編輯等級把 breeding 設為 50
   預期：`level` 欄數字大於 50 的列變成警示色，不大於 50 的不變，沒有多出文字
4. 打開「只看有賺」
   預期：可見列利潤皆為綠色 ▲

## 設計決策

- Breeding：利潤 = 所選方案的 `totalValue` − `cost`，隨方案切換
- 寵物的 `breeding_level` 對應 breeding 技能；等級不足只變色，不加文字
- 缺價格顯示 `—`
