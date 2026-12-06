# forging2 — Forging 頁新增 Furnace 冶煉表

## 目標

Forging 頁在原本的公式表下方多一張冶煉表，列出 Furnace 與 Magma Furnace 的 23 筆 forging 配方，顯示依玩家 forging 等級計算的成功率、每次的材料成本、期望產值、淨利、ROI 與期望經驗。

## 範圍

- 做：以配方轉換層取 `forging` 技能的配方（7649 版 23 筆，依 `object_base` 索引再依 results 順序排列：Furnace（35）先於 Magma Furnace（1095））
- 做：新表欄位：物件名稱、成品圖、需求等級（等級不足變色，技能為 forging）、材料、材料成本、成功率（有玩家等級時為該等級的成功率，沒有時為 `base_chance`）、期望產值、淨利、ROI、期望經驗；材料可展開明細；產出價旁放來源徽章
- 做：工具列「只看有賺」「隱藏缺價格」；本任務新增字串補 `translations/ui_translations_zh-tw.json` 與 `ui_translations_zh.json`
- 不做：`FORGE_FORMULAS` 主表的任何改動（屬於 forging1）
- 不做：把這 23 筆混進主表（本次計畫不涵蓋；兩者計算單位不同，主表是每件成品、這張是每次動作）

## 依賴

- `react-src/src/lib/recipes.ts` — 配方轉換與期望值（由前序任務加入）
- `react-src/src/components/LevelCell.tsx`、`react-src/src/lib/profit.ts` — 等級變色與利潤（由前序任務加入）
- `react-src/src/components/DataTable.tsx` › `DataTable` — `filters` 屬性（由前序任務加入）
- `react-src/src/pages/common.tsx` › `Page`、`itemCell`

## 切入點

- `react-src/src/pages/ForgingCostPage.tsx` › `ForgingCostPage` — 在主表下方加冶煉表
- `translations/ui_translations_zh-tw.json`、`translations/ui_translations_zh.json` — 本任務新增字串

## 驗收

### 指令驗收

1. `npm run typecheck && npm run test` — 失敗 0
2. `npm run build` — 建置成功

### 人工驗收

1. `npm run dev` → 開 `#/forging-cost` → 捲到主表下方
   預期：出現第二張表，工具列計數 `23 / 23`；主表仍為 `1,247 / 1,247`
2. 看冶煉表第一列（產出 id 291、需求等級 40、`base_chance` 0.4，資料來源為 `object_base[35]` 的第一筆 forging）
   預期：沒有玩家 forging 資料時成功率顯示 40%；側欄新增玩家並把 forging 設為 60 後，成功率變 60%（`min(0.4 + (60 − 40) ÷ 100, 1)`）
   前提的查法：2026-12-06 在 dev server 讀 `window.object_base[35].params.results[0]`，`skill` 為 `forging`，其唯一 return 的 `id` 為 291、`level` 為 40、`base_chance` 為 0.4、無 `max_chance`；它是 Furnace 第一筆 results，所以也是表中第一列
3. 把玩家 forging 設為 30
   預期：第一列的需求等級數字變成警示色（30 低於 40），沒有多出文字
4. 打開「只看有賺」
   預期：計數變小，可見列的淨利皆為綠色 ▲

## 設計決策

- Forging 頁另開一張冶煉表放 object_base 的 23 筆，不與 `FORGE_FORMULAS` 列混在同一張表
- 成功率三種算法；沒有玩家等級時以技能等級等於需求等級計算，也就是 `base_chance`
- 製作類配方以「每次動作」計算：淨利 = 期望產值 − 材料成本；沒有成功時材料全部消失
- 等級不足只變色，不加文字
