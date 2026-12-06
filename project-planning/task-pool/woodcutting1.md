# woodcutting1 — gather/woodcutting 頁與共用的 gather 技能頁元件

## 目標

Price Calculator 底下新增 gather 群組與 woodcutting 頁，列出 16 個樹木物件，顯示依玩家 woodcutting 等級計算的各產出成功率、每次採集的期望產值與期望經驗。頁面做成可由技能參數驅動的共用元件，供 mining、fishing、farming、mushroom 重用。

## 範圍

- 做：共用的 gather 技能頁元件（以技能名稱為參數）：資料取自配方轉換層（已排除 `we_only`）；欄位為物件名稱、需求等級（最低~最高，玩家低於最低才變色）、產出（物品圖加各項自身的成功率）、期望產值（Σ 實際機率 × 售價）、期望經驗（Σ 實際機率 × `xp`）；沒有材料成本與利潤欄
- 做：工具列「隱藏缺價格」；缺價格的列期望產值顯示 `—`；產出價來源徽章可點擊調價
- 做：側欄 Price Calculator 新增 gather 群組，其中新增 woodcutting 項目與路由 `gather-woodcutting`；本任務新增字串（群組、選單標籤、欄位標題）補 `translations/ui_translations_zh-tw.json` 與 `ui_translations_zh.json`
- 不做：mining、fishing、farming、mushroom 的路由與選單項目（屬於 mining1、fishing1、farming1、mushroom1）
- 不做：每小時收益與 `duration`（本次計畫不涵蓋）

## 依賴

- `react-src/src/lib/recipes.ts` — 配方轉換、成功率、期望值（由前序任務加入）
- `react-src/src/components/LevelCell.tsx`、`react-src/src/lib/profit.ts` — 等級變色與格式（由前序任務加入）
- `react-src/src/components/DataTable.tsx` › `DataTable` — `filters` 屬性（由前序任務加入）
- `react-src/src/pages/common.tsx` › `Page`、`itemCell`
- `react-src/src/context/AppContext.tsx` › `useAppContext` — `data`、`priceRows`、目前玩家

## 切入點

- `react-src/src/App.tsx` — 新增 gather 群組與 woodcutting 項目、路由
- `react-src/src/pages/` — 新增 gather 技能頁元件與 woodcutting 頁面檔
- `translations/ui_translations_zh-tw.json`、`translations/ui_translations_zh.json` — 本任務新增字串

## 驗收

### 指令驗收

1. `npm run typecheck && npm run test` — 失敗 0；若本任務新增純函式（例如需求等級的最低~最高文字），需有對應測試
2. `npm run build` — 建置成功

### 人工驗收

1. `npm run dev` → 側欄 Price Calculator › gather › woodcutting
   預期：進入 `#/gather-woodcutting`；工具列計數 `16 / 16`；沒有利潤與每經驗花費欄（採集頁沒有材料成本，只有期望產值）
   前提的查法：2026-12-06 在 dev server 掃 `window.object_base`，`skill` 為 `woodcutting` 的 results 共 16 筆（排除 `we_only` 後共 34 個 return）
2. 把語言切成 English，在搜尋框輸入 `Graveyard`，再輸入 `Headless`
   預期：兩次都沒有任何列（活動限定的 5594、5599 號道具不顯示）
   前提的查法：2026-12-06 以 jsdom 載入 7649，`skill` 為 `woodcutting` 且 `we_only` 不為 true 的 return 中，`id` 為 5594 或 5599 的有 0 個；5594 名為 Headless Knight Sword、5599 名為 Graveyard Protector Helmet
3. 看第一列（Fir tree，`object_base[0]`，需求等級 1）：產出為 id 29 與 id 1421 兩項
   預期：沒有玩家資料時第一項成功率顯示 `25%~97%`、第二項 1.5%；側欄新增玩家並把 woodcutting 設為 51 後，第一項變成 75%（`min(0.25 + (51 − 1) ÷ 100, 0.97)`），第二項仍為 1.5%
   前提的查法：2026-12-06 以 jsdom 載入 7649，`object_base[0].params.results[0]` 排除 `we_only` 後的 returns：id 29（`level` 1、`base_chance` 0.25、`max_chance` 0.97、`xp` 5）、id 1421（`level` 1、`base_chance` 0.015、`max_chance` 0.015、`xp` 7）
4. 同一列的期望經驗
   預期：woodcutting 設為 51 時等於 `0.75 × 5 + (1 − 0.75) × 0.015 × 7`（約 3.78）
5. 把玩家 woodcutting 設為 1
   預期：需求等級最低值大於 1 的列數字變成警示色，沒有多出文字
6. 點任一產出價旁的徽章
   預期：開就地調價彈窗，儲存後該列期望產值重算

## 設計決策

- 每個技能各自一頁，共用同一個頁面元件；gather 為 Price Calculator 的子群組
- 採集頁需求等級欄顯示最低到最高，低於最低才變色；沒有材料成本，期望產值與期望經驗為每次採集
- 活動限定 `we_only` 的任何顯示與計算都不做
- 成功率三種算法；returns 依序擲；經驗成功才給；不算每小時
