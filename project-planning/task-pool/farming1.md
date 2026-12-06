# farming1 — gather/farming 頁

## 目標

Price Calculator › gather 底下新增 farming 頁，列出 54 個農作物件，依玩家 farming 等級計算各產出成功率、每次採收的期望產值與期望經驗。

## 範圍

- 做：新增路由 `gather-farming` 與 gather 群組內的 farming 項目；以共用的 gather 技能頁元件、技能參數 `farming` 建頁
- 做：本任務新增字串（選單標籤與頁面標題）補 `translations/ui_translations_zh-tw.json` 與 `ui_translations_zh.json`
- 不做：共用元件本身的修改（屬於 woodcutting1）
- 不做：`damage`、`damage_chance`（使用者指示不使用）、`requires_one_from`（本次計畫不涵蓋）

## 依賴

- `react-src/src/pages/` — gather 技能頁元件（由前序任務加入）
- `react-src/src/lib/recipes.ts` — 配方轉換層（由前序任務加入）
- `react-src/src/pages/common.tsx` › `Page`

## 切入點

- `react-src/src/App.tsx` — 在 gather 群組新增 farming 項目與路由
- `react-src/src/pages/` — 新增 farming 頁面檔
- `translations/ui_translations_zh-tw.json`、`translations/ui_translations_zh.json` — 本任務新增字串

## 驗收

### 指令驗收

1. `npm run typecheck && npm run test` — 失敗 0
2. `npm run build` — 建置成功

### 人工驗收

1. `npm run dev` → 側欄 Price Calculator › gather › farming
   預期：進入 `#/gather-farming`；工具列計數 `54 / 54`
   前提的查法：2026-12-06 在 dev server 掃 `window.object_base`，`skill` 為 `farming` 的 results 共 54 筆（共 61 個 return）
2. 看第一列（Green Leaf Bush，`object_base[306]`）
   預期：只有一個產出（id 220）；需求等級為 1；成功率 100%（只有 `base_chance` 1、沒有 `max_chance`，上限 100%）；期望經驗為 5
   前提的查法：2026-12-06 以 jsdom 載入 7649，`object_base[306].params.results[0]` 唯一的 return 為 id 220、`level` 1、`base_chance` 1、`xp` 5、無 `max_chance`
3. 把玩家 farming 設為 1
   預期：需求等級最低值大於 1 的列數字變成警示色，沒有多出文字；7649 版 farming 的最高需求等級為 120，把 farming 設為 120 後整頁沒有任何數字被變色
   前提的查法：2026-12-06 以 jsdom 載入 7649，farming 的 returns 中 `level` 範圍為 1 至 120
4. 打開「隱藏缺價格」
   預期：期望產值為 `—` 的列消失

## 設計決策

- 每個技能各自一頁，共用同一個頁面元件
- 採集頁需求等級欄顯示最低到最高，低於最低才變色
- 成功率三種算法（只有 `base_chance` 者上限 100%）；經驗成功才給
- 否決 farming 的 damage 欄位（使用者：不使用）
