# cooking1 — craft/Cooking 頁

## 目標

Price Calculator › craft 底下新增 Cooking 頁，列出 118 筆烹飪配方（Campfire、Kettle），依玩家 cooking 等級計算成功率、淨利、期望經驗與每經驗花費。

## 範圍

- 做：新增路由 `craft-cooking` 與 craft 群組內的 Cooking 項目；以共用的 craft 技能頁元件、技能參數 `cooking` 建頁
- 做：本任務新增字串（選單標籤與頁面標題）補 `translations/ui_translations_zh-tw.json` 與 `ui_translations_zh.json`
- 不做：共用元件本身的修改（屬於 jewelry1）
- 不做：Kettle 的 alchemy 配方（屬於 alchemy1）

## 依賴

- `react-src/src/pages/` — craft 技能頁元件（由前序任務加入）
- `react-src/src/lib/recipes.ts` — 配方轉換層（由前序任務加入）
- `react-src/src/pages/common.tsx` › `Page`

## 切入點

- `react-src/src/App.tsx` — 在 craft 群組新增 Cooking 項目與路由
- `react-src/src/pages/` — 新增 Cooking 頁面檔
- `translations/ui_translations_zh-tw.json`、`translations/ui_translations_zh.json` — 本任務新增字串

## 驗收

### 指令驗收

1. `npm run typecheck && npm run test` — 失敗 0
2. `npm run build` — 建置成功

### 人工驗收

1. `npm run dev` → 側欄 Price Calculator › craft › Cooking
   預期：進入 `#/craft-cooking`；工具列計數 `118 / 118`
   前提的查法：2026-12-06 在 dev server 掃 `window.object_base`，`skill` 為 `cooking` 的 results：Campfire（索引 16）75、Kettle（438）43，共 118
2. 把語言切成 English，依序搜尋 `Campfire`、`Kettle`
   預期：分別為 75 列、43 列
3. 任選一列，記下需求等級 L 與成功率 b（沒有玩家資料）→ 側欄新增玩家並把 cooking 設為 L+20
   預期：該列成功率變成 `min(b + 0.20, 上限)`（上限為 `max_chance`，沒有則為 100%）
4. 把玩家 cooking 設為 1
   預期：需求等級大於 1 的列數字變成警示色，沒有多出文字
5. 打開「只看有賺」
   預期：可見列淨利皆為綠色 ▲

## 設計決策

- 以 `object_base` 為製作配方的單一來源
- 成功率三種算法；經驗成功才給；`requires` 不消耗
- 每個技能各自一頁，共用同一個頁面元件
