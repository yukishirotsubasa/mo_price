# carpentry1 — Carpentry 頁：排除不可製作、利潤、ROI、期望經驗、等級變色

## 目標

Carpentry 成本頁不再列出不可製作的家具，並為每列補上利潤、ROI、期望經驗、材料明細、成品價來源徽章與等級不足變色；Wiki 的 carpentry 頁不受影響。

## 範圍

- 做：`carpentryCostRows` 排除沒有 `consumes` 或 `craftable` 為 false 的公式（只影響 Price Calculator 這頁）；7649 版由 272 列變 208 列
- 做：補利潤（售價 − 材料價，沒有失敗機制）、ROI、期望經驗（`CARPENTRY_MATERIAL_XP` 加總，無折扣）、缺價格旗標、材料明細資料
- 做：`CarpentryCostPage` 新欄位：利潤、ROI、期望經驗；成品價旁的來源徽章；材料可展開明細；`level` 欄用等級不足變色（技能 carpentry）；工具列「只看有賺」「隱藏缺價格」
- 做：本任務新增字串補 `translations/ui_translations_zh-tw.json` 與 `ui_translations_zh.json`
- 不做：Wiki carpentry 頁的排除（維持顯示全部，屬於本次計畫不涵蓋）
- 不做：Forging 頁（屬於 forging1）

## 依賴

- `react-src/src/lib/xp.ts` — 期望經驗（由前序任務加入）
- `react-src/src/components/LevelCell.tsx`、`react-src/src/lib/profit.ts` — 等級變色與利潤（由前序任務加入）
- `react-src/src/components/DataTable.tsx` › `DataTable` — `filters` 屬性（由前序任務加入）
- `react-src/src/lib/calculations.ts` › `carpentryAll` — 展開三類公式（只讀）
- `react-src/src/pages/common.tsx` › `Page`、`itemCell`、`materialList`

## 切入點

- `react-src/src/lib/calculations.ts` › `carpentryCostRows` — 排除條件與新欄位
- `react-src/src/pages/CarpentryCostPage.tsx` › `CarpentryCostPage` — 欄位、徽章、明細、工具列
- `react-src/src/lib/calculations.test.ts` — 更新列數斷言並新增新欄位測試
- `translations/ui_translations_zh-tw.json`、`translations/ui_translations_zh.json` — 本任務新增字串

## 驗收

### 指令驗收

1. `npm run typecheck && npm run test` — 失敗 0；`carpentryCostRows` 在 7649 資料為 208 列（原 272 列，被排除的 64 筆全是沒有 `consumes` 且 `craftable` 為 false 的家具）；合成資料驗證：`consumes` 缺或 `craftable` 為 false 任一成立即排除；利潤等於售價減材料價；期望經驗等於材料經驗加總
   前提的查法：2026-12-06 以 jsdom 載入 7649 實算：floors 18、furniture 206、walls 48 共 272；沒有 `consumes` 的 64 筆與 `craftable` 為 false 的 64 筆完全重疊
2. `npm run build` — 建置成功

### 人工驗收

1. 改前先開 `#/carpentry`（Wiki carpentry）記下工具列計數，改後再開（對照：實作前取基準）
   預期：計數相同，沒有因本任務減少
2. `npm run dev` → 開 `#/carpentry-cost`
   預期：工具列計數 `208 / 208`；欄位含利潤、ROI、期望經驗
3. 把玩家（側欄新增）carpentry 設為 50
   預期：`level` 欄數字大於 50 的列變成警示色（7649 版有 64 列大於 50），不大於 50 的不變
4. 展開任一列材料明細
   預期：小計加總等於該列成本
5. 打開「只看有賺」
   預期：可見列利潤皆為綠色 ▲

## 設計決策

- Carpentry 只在 Price Calculator 排除「沒有 consumes 或 craftable 為 false」，Wiki 頁不排除
- 利潤 = 售價 − 材料價（沒有失敗機制）；ROI = 利潤 ÷ 期望成本
- 期望經驗：Carpentry 為 `CARPENTRY_MATERIAL_XP` 加總，缺表視為 0
- 等級不足只變色，不加文字；carpentry 公式的需求等級對應 carpentry 技能
