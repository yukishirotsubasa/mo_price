# mushroom1 — gather/mushroom 頁（蘑菇採集）

## 目標

Price Calculator › gather 底下新增 mushroom 頁，列出 24 個蘑菇物件的採集，依玩家 fungiculture 等級計算成功率、每次採集的期望產值與期望經驗。

## 範圍

- 做：新增路由 `gather-mushroom` 與 gather 群組內的 mushroom 項目；以共用的 gather 技能頁元件、技能參數 `fungiculture` 建頁，只收沒有 `consumes` 的配方（蘑菇物件的 24 筆）
- 做：本任務新增字串（選單標籤與頁面標題）補 `translations/ui_translations_zh-tw.json` 與 `ui_translations_zh.json`
- 不做：共用元件本身的修改（屬於 woodcutting1）
- 不做：孢子製作的 24 筆（屬於 fungiculture1）

## 依賴

- `react-src/src/pages/` — gather 技能頁元件（由前序任務加入）
- `react-src/src/lib/recipes.ts` — 配方轉換層（由前序任務加入）
- `react-src/src/pages/common.tsx` › `Page`

## 切入點

- `react-src/src/App.tsx` — 在 gather 群組新增 mushroom 項目與路由
- `react-src/src/pages/` — 新增 mushroom 頁面檔
- `translations/ui_translations_zh-tw.json`、`translations/ui_translations_zh.json` — 本任務新增字串

## 驗收

### 指令驗收

1. `npm run typecheck && npm run test` — 失敗 0
2. `npm run build` — 建置成功

### 人工驗收

1. `npm run dev` → 側欄 Price Calculator › gather › mushroom
   預期：進入 `#/gather-mushroom`；工具列計數 `24 / 24`
   前提的查法：2026-12-06 在 dev server 掃 `window.object_base`，`skill` 為 `fungiculture` 的 results 共 48 筆，其中沒有 `consumes` 的 24 筆是蘑菇物件（索引 908 起）
2. 看第一列（Russula Mushroom，`object_base[908]`）
   預期：需求等級為 10；只有一個產出（id 227）；成功率 100%；期望經驗為 19
   前提的查法：2026-12-06 以 jsdom 載入 7649，`object_base[908].params.results[0]` 唯一的 return 為 id 227、`level` 10、`base_chance` 1、`xp` 19、無 `max_chance`
3. 把玩家 fungiculture 設為 1
   預期：第一列需求等級 10 變成警示色，沒有多出文字；把 fungiculture 設為 115（7649 版最高需求等級）後整頁沒有任何數字被變色
   前提的查法：2026-12-06 以 jsdom 載入 7649，這 24 個物件的 returns 中 `level` 範圍為 1 至 115（fungiculture 全部 48 筆合計範圍同為 1 至 115）
4. 打開「隱藏缺價格」
   預期：期望產值為 `—` 的列消失

## 設計決策

- 每個技能各自一頁，共用同一個頁面元件
- fungiculture 的製作（有 `consumes`）與採集（蘑菇物件）分屬 craft 與 gather 兩頁
- 採集頁需求等級欄顯示最低到最高，低於最低才變色；成功率三種算法；經驗成功才給
