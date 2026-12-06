# forging1 — Forging 頁：利潤、ROI、期望經驗、材料明細、等級變色

## 目標

Forging 頁的每一列能直接看到利潤、ROI 與期望經驗，成品價有來源徽章可點擊調價，材料可展開明細，需求等級不足時數字變色；工具列有「只看有賺」「隱藏缺價格」，Id 欄預設隱藏。

## 範圍

- 做：`forgeCostRows` 補出利潤（售價 − 期望成本）、ROI、期望經驗（`經驗 × (1 + 成功率) ÷ 2`）、缺價格旗標、材料明細資料、等級對應的技能（`level` 為 forging、`fletching_level` 為 fletching、`wizardry_level` 為 wizardry）
- 做：`ForgingCostPage` 新增欄位：利潤、ROI、期望經驗；成品價旁放來源徽章（點擊開就地調價）；pattern 欄可展開材料明細；`level` 欄改用等級不足變色的元件
- 做：工具列傳入「只看有賺」「隱藏缺價格」開關；Id 欄預設隱藏
- 做：本任務新增字串補 `translations/ui_translations_zh-tw.json` 與 `ui_translations_zh.json`
- 不做：Furnace、Magma Furnace 的冶煉表（屬於 forging2）
- 不做：`hidden` 公式的處理（本次計畫不涵蓋，維持現狀仍列出）
- 不做：Wiki Forge 頁（本次計畫不涵蓋）

## 依賴

- `react-src/src/lib/xp.ts` — 材料經驗與期望經驗函式（由前序任務加入）
- `react-src/src/components/LevelCell.tsx` — 等級不足變色元件（由前序任務加入）
- `react-src/src/lib/profit.ts` — 利潤與 ROI 計算（由前序任務加入）
- `react-src/src/components/DataTable.tsx` › `DataTable` — `filters`、`defaultHidden` 屬性（由前序任務加入）
- `react-src/src/pages/common.tsx` › `Page`、`itemCell`、`materialList`

## 切入點

- `react-src/src/lib/calculations.ts` › `forgeCostRows` — 補欄位
- `react-src/src/pages/ForgingCostPage.tsx` › `ForgingCostPage` — 欄位、徽章、明細、工具列
- `react-src/src/lib/calculations.test.ts` — 新增 `forgeCostRows` 新欄位測試
- `translations/ui_translations_zh-tw.json`、`translations/ui_translations_zh.json` — 本任務新增字串

## 驗收

### 指令驗收

1. `npm run typecheck && npm run test` — 失敗 0；新增測試涵蓋：合成公式（材料價 40、成功率 0.5、售價 100）得期望成本 80、利潤 20、ROI 0.25；經驗 100、成功率 0.5 時期望經驗 75；任一材料來源為 `none` 時利潤與 ROI 為空值；`level`、`fletching_level`、`wizardry_level` 各對應正確技能；7649 資料仍為 1247 列
2. `npm run build` — 建置成功

### 人工驗收

1. `npm run dev` → 開 `#/forging-cost`
   預期：工具列計數 `1,247 / 1,247`；欄位含利潤、ROI、期望經驗；Id 欄預設不顯示，從欄位選單可打開
2. 點「利潤」欄標題兩次
   預期：先由小到大、再由大到小，依數值而非字串排序；第一列的利潤等於該列 `sell price` 減 `cost`（用 `cost` 欄與 `sell price` 欄手算驗證）
3. 打開「只看有賺」
   預期：計數變小，可見列的利潤都是綠色 ▲；缺價格（利潤為 `—`）的列不出現
4. 關閉後打開「隱藏缺價格」
   預期：利潤為 `—` 的列消失
5. 點任一列成品價旁的徽章 → 彈窗把自訂價改成一個很大的數字 → 儲存
   預期：該列徽章變成「Custom」，利潤與 ROI 重算變大
6. 展開任一列的材料明細
   預期：列出材料、單價、數量、小計、佔比；小計加總等於該列 `material price`；最貴的一項被標出
7. 側欄 → 新增玩家 → 編輯等級把 forging 設為 100，其他技能留空
   預期：`level` 欄中屬於 `level` 欄位、數字大於 100 的列數字變成警示色且沒有多出文字；數字不大於 100 的列不變色；需求等級來自 wizardry 或 fletching 的列（玩家這兩項沒資料）不變色
   前提的查法：2026-12-06 以 jsdom 載入 7649 實算，`FORGE_FORMULAS` 中 `level` 大於 100 的有 169 筆

## 設計決策

- 利潤 = 售價 − 期望成本，ROI = 利潤 ÷ 期望成本；缺價格時顯示 `—`，且不被「只看有賺」命中
- 期望經驗：材料加總；`FORGE_FORMULAS` 失敗時拿一半，期望經驗 = 經驗 × (1 + 成功率) ÷ 2
- 材料明細列出材料、單價（含徽章）、數量、小計、佔比，花費最高的一項標出；就地調價從徽章開啟
- Enchant 與 Forging 的 Id、prod id 欄預設隱藏
- `FORGE_FORMULAS` 的 `level` 對應 forging、`fletching_level` 對應 fletching、`wizardry_level` 對應 wizardry
- 等級不足只變色，不加文字；沒有資料不變色
