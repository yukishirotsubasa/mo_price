# mining1 — gather/mining 頁

## 目標

Price Calculator › gather 底下新增 mining 頁，列出 57 個礦物物件，依玩家 mining 等級計算各產出成功率、每次採集的期望產值與期望經驗。

## 範圍

- 做：新增路由 `gather-mining` 與 gather 群組內的 mining 項目；以共用的 gather 技能頁元件、技能參數 `mining` 建頁
- 做：本任務新增字串（選單標籤與頁面標題）補 `translations/ui_translations_zh-tw.json` 與 `ui_translations_zh.json`
- 不做：共用元件本身的修改（屬於 woodcutting1）
- 不做：活動限定 `we_only` 的產出（本次計畫不涵蓋，不顯示也不計算）

## 依賴

- `react-src/src/pages/` — gather 技能頁元件（由前序任務加入）
- `react-src/src/lib/recipes.ts` — 配方轉換層（由前序任務加入）
- `react-src/src/pages/common.tsx` › `Page`

## 切入點

- `react-src/src/App.tsx` — 在 gather 群組新增 mining 項目與路由
- `react-src/src/pages/` — 新增 mining 頁面檔
- `translations/ui_translations_zh-tw.json`、`translations/ui_translations_zh.json` — 本任務新增字串

## 驗收

### 指令驗收

1. `npm run typecheck && npm run test` — 失敗 0
2. `npm run build` — 建置成功

### 人工驗收

1. `npm run dev` → 側欄 Price Calculator › gather › mining
   預期：進入 `#/gather-mining`；工具列計數 `57 / 57`
   前提的查法：2026-12-06 在 dev server 掃 `window.object_base`，`skill` 為 `mining` 的 results 共 57 筆（排除 `we_only` 後共 243 個 return）
2. 把語言切成 English，在搜尋框輸入 `Graveyard`
   預期：沒有任何列（活動限定的 5600、5601 號道具不顯示）
   前提的查法：2026-12-06 以 jsdom 載入 7649，`skill` 為 `mining` 且 `we_only` 不為 true 的 return 中，`id` 為 5600 或 5601 的有 0 個；它們是 Graveyard Protector Shirt 與 Pants
3. 看第一列（Copper，`object_base[31]`）：產出依序為 id 2696、2697、1300、32
   預期：沒有玩家資料時各項成功率為 0.3%、0.2%、0.15%、30%；側欄新增玩家並把 mining 設為 31 後，id 32 那項變成 60%（`min(0.3 + (31 − 1) ÷ 100, 1)`），前三項不變（它們的 `max_chance` 等於 `base_chance`）
   前提的查法：2026-12-06 以 jsdom 載入 7649，`object_base[31].params.results[0]` 排除 `we_only` 後的 returns：id 2696（`level` 1、`base_chance` 0.003、`max_chance` 0.003）、2697（0.002）、1300（0.0015）、32（`level` 1、`base_chance` 0.3、無 `max_chance`）
4. 把玩家 mining 設為 1
   預期：需求等級最低值大於 1 的列數字變成警示色，沒有多出文字
5. 打開「隱藏缺價格」
   預期：期望產值為 `—` 的列消失

## 設計決策

- 每個技能各自一頁，共用同一個頁面元件
- 成功率三種算法（只有 `base_chance` 者上限 100%）；returns 依序擲；經驗成功才給
- 活動限定 `we_only` 的任何顯示與計算都不做
