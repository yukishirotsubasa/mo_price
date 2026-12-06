# fishing1 — gather/fishing 頁

## 目標

Price Calculator › gather 底下新增 fishing 頁，列出 26 個釣具物件，依玩家 fishing 等級計算各產出成功率、每次釣魚的期望產值與期望經驗。

## 範圍

- 做：新增路由 `gather-fishing` 與 gather 群組內的 fishing 項目；以共用的 gather 技能頁元件、技能參數 `fishing` 建頁
- 做：本任務新增字串（選單標籤與頁面標題）補 `translations/ui_translations_zh-tw.json` 與 `ui_translations_zh.json`
- 不做：共用元件本身的修改（屬於 woodcutting1）
- 不做：`requires_one_from` 的釣具顯示、活動限定 `we_only` 的產出（本次計畫不涵蓋）

## 依賴

- `react-src/src/pages/` — gather 技能頁元件（由前序任務加入）
- `react-src/src/lib/recipes.ts` — 配方轉換層（由前序任務加入）
- `react-src/src/pages/common.tsx` › `Page`

## 切入點

- `react-src/src/App.tsx` — 在 gather 群組新增 fishing 項目與路由
- `react-src/src/pages/` — 新增 fishing 頁面檔
- `translations/ui_translations_zh-tw.json`、`translations/ui_translations_zh.json` — 本任務新增字串

## 驗收

### 指令驗收

1. `npm run typecheck && npm run test` — 失敗 0
2. `npm run build` — 建置成功

### 人工驗收

1. `npm run dev` → 側欄 Price Calculator › gather › fishing
   預期：進入 `#/gather-fishing`；工具列計數 `26 / 26`
   前提的查法：2026-12-06 在 dev server 掃 `window.object_base`，`skill` 為 `fishing` 的 results 共 26 筆（排除 `we_only` 後共 133 個 return）
2. 把語言切成 English，在搜尋框輸入 `Graveyard`
   預期：沒有任何列（活動限定的 5602、5603 號道具不顯示）
   前提的查法：2026-12-06 以 jsdom 載入 7649，`skill` 為 `fishing` 且 `we_only` 不為 true 的 return 中，`id` 為 5602 或 5603 的有 0 個
3. 看第一列（Fishing Rod [Fish Level 1-20]，`object_base[15]`）
   預期：需求等級欄顯示 `1~20`；有 7 個產出，其中 id 8 是最後一項，沒有玩家資料時成功率為 `50%~70%`，id 12 為 `35%~65%`；側欄新增玩家並把 fishing 設為 30 後，id 8 變成 70%（`min(0.5 + (30 − 1) ÷ 100, 0.7)`），id 12 變成 45%（`min(0.35 + (30 − 20) ÷ 100, 0.65)`）
   前提的查法：2026-12-06 以 jsdom 載入 7649，`object_base[15].params.results[0]` 排除 `we_only` 後的 7 個 returns：id 12（`level` 20、0.35 與 0.65）、72（15、0.5 與 0.65）、10（10、0.35 與 0.65）、68（1、0.001 與 0.001）、1396（1、0.001 與 0.001）、1368（1、0.15 與 0.15）、8（1、0.5 與 0.7）
4. 把玩家 fishing 設為 1
   預期：需求等級最低值大於 1 的列數字變成警示色，沒有多出文字
5. 打開「隱藏缺價格」
   預期：期望產值為 `—` 的列消失

## 設計決策

- 每個技能各自一頁，共用同一個頁面元件
- 採集頁需求等級欄顯示最低到最高，低於最低才變色
- 成功率三種算法；returns 依序擲；經驗成功才給
- 活動限定 `we_only` 的任何顯示與計算都不做
