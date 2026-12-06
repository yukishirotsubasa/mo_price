# recycle1 — Recycle：新排除規則（新舊站）、差額與期望經驗

## 目標

Recycle 頁（新站與舊站）改用「只看 `only_smelt`、道具 `no_smelt`、公式 `no_smelt`」的排除規則，不再依賴手動清單；新站的表格多出差額與期望經驗欄並可篩選。7649 版新站由 879 列變 768 列。

## 範圍

- 做：`recycleRows` 不再接收排除清單，改以三個條件排除：公式的 `only_smelt`、道具 `params.no_smelt`、公式的 `no_smelt`；`Formula` 型別補 `no_smelt`
- 做：移除 `config/shared_lists.json` 的 `recycle` 區塊與 `SharedLists.recycle` 型別，新站頁面不再傳清單
- 做：舊站 `js/recycleCost.js` 同步改成同樣的三個條件，不再讀 `sharedLists.recycle`
- 做：新站 `RecyclePage` 新欄位：差額（`worth − price`，帶顏色與 ▲▼）、期望經驗（`回收成功率 × Σ(FORGE_MATERIAL_XP × 數量)`）；`level` 欄用等級不足變色；成品價旁來源徽章；工具列「只看有賺」「隱藏缺價格」；Id 欄預設隱藏
- 做：更新 test1 留下的 `recycleRows` 基準測試（879 列改為新規則的 768 列）；本任務新增字串補 `translations/ui_translations_zh-tw.json` 與 `ui_translations_zh.json`
- 不做：「同物品多公式只留編號最小」（已否決，本次計畫不涵蓋）
- 不做：Wiki Forge 頁（本次計畫不涵蓋）

## 依賴

- `react-src/src/lib/xp.ts` — Recycle 期望經驗（由前序任務加入）
- `react-src/src/components/LevelCell.tsx`、`react-src/src/lib/profit.ts` — 等級變色與利潤（由前序任務加入）
- `react-src/src/components/DataTable.tsx` › `DataTable` — `filters`、`defaultHidden` 屬性（由前序任務加入）
- `react-src/src/lib/calculations.ts` › `flattenPattern` — 材料攤平（只讀）
- `react-src/src/pages/common.tsx` › `Page`、`itemCell`、`materialList`

## 切入點

- `react-src/src/lib/calculations.ts` › `recycleRows` — 新排除規則、差額與期望經驗
- `react-src/src/types.ts` › `Formula`、`SharedLists` — 補 `no_smelt`、移除 `recycle`
- `react-src/src/pages/RecyclePage.tsx` › `RecyclePage` — 新欄位與工具列、不再傳清單
- `config/shared_lists.json` › `recycle` — 移除整個區塊
- `js/recycleCost.js` › `generateRecycleCostTableData` — 舊站排除條件
- `react-src/src/lib/calculations.test.ts` — 基準測試改版
- `translations/ui_translations_zh-tw.json`、`translations/ui_translations_zh.json` — 本任務新增字串

## 驗收

### 指令驗收

1. `npm run typecheck && npm run test` — 失敗 0；`recycleRows` 在 7649 資料為 768 列；合成資料驗證三個排除條件各自生效；回收成功率沿用 `recycle_chance`、預設 50%；期望經驗等於成功率乘材料經驗加總
   前提的查法：2026-12-06 以 jsdom 載入 `release_2026_1025.js`，用 `recycleRows` 相同的查找順序（先用陣列索引再用 `b_i`）實算：舊規則 879 列、新規則 768 列，道具索引與 `b_i` 無不一致
2. `git grep -n "exceptionFormulaIds" -- . ':!releaseJs' ':!project-planning' ':!node_modules' ':!react'` — 預期沒有任何輸出
   改前實測（2026-12-06，`7bd726e`）：8 行
   - 會被改掉：`config/shared_lists.json`（1 行）、`js/recycleCost.js`（2 行）、`react-src/src/lib/calculations.ts`（3 行）、`react-src/src/pages/RecyclePage.tsx`（1 行）、`react-src/src/types.ts`（1 行）
   - 允許殘留：無
3. `npm run build` — 建置成功

### 人工驗收

1. `npm run dev` → 開 `#/recycle`
   預期：工具列計數 `768 / 768`；欄位含差額、期望經驗；Id 欄預設不顯示
2. 從欄位選單打開 Id 欄 → 在搜尋框輸入 `20`
   預期：結果中有 Id 恰為 20 的列（公式 20 沒有任何排除標記，原本只被手動清單排除，現在會出現）；其餘結果是 Id 含 20 的其他公式
   前提的查法：2026-12-06 以 jsdom 載入 7649，公式 20 的 `only_smelt`、道具 `no_smelt`、公式 `no_smelt` 皆未設定，且它在 `exceptionFormulaIds` 內（224 筆清單中唯一沒有任何標記的一筆）
3. 打開「只看有賺」
   預期：可見列差額皆為綠色 ▲
4. 舊站（對照：實作前取基準）：改前先在專案根目錄執行 `python -m http.server 8777`，開 `http://localhost:8777/index.html` 進入 Recycle 頁，記下表格資料列數；改後重新整理再數一次
   預期：改後比改前少 111 列（新舊站改前的排除規則相同，皆為 879 列；改後 768 列）；主控台沒有 `exceptionFormulaIds` 或 `recycle` 相關錯誤
   前提的查法：舊站 `js/recycleCost.js` 改前的條件與新站 `recycleRows` 改前相同（清單、`only_smelt`、道具 `no_smelt`），新站 879 列已於 2026-12-06 實算

## 設計決策

- Recycle 採規則「only_smelt、道具 no_smelt、公式 no_smelt」，拋棄 `exceptionFormulaIds`，新舊站同步；否決同物品只留編號最小的公式
- 成功率沿用 `recycle_chance`，沒有就 50%；差額 = `worth − price`；期望經驗 = 回收成功率 × 產出材料經驗加總
- 缺價格顯示 `—`；Id 欄預設隱藏
