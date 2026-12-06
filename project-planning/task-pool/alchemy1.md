# alchemy1 — craft/Alchemy 頁

## 目標

Price Calculator › craft 底下新增 Alchemy 頁，列出 192 筆煉金配方（Alchemy Table、Kettle、Furnace、Water Well），依玩家 alchemy 等級計算成功率、淨利、期望經驗與每經驗花費，多個產出依序抽。

## 範圍

- 做：新增路由 `craft-alchemy` 與 craft 群組內的 Alchemy 項目；以共用的 craft 技能頁元件、技能參數 `alchemy` 建頁
- 做：本任務新增字串（選單標籤與頁面標題）補 `translations/ui_translations_zh-tw.json` 與 `ui_translations_zh.json`
- 不做：共用元件本身的修改（屬於 jewelry1）
- 不做：Kettle 的 cooking 配方（屬於 cooking1）；`ALCHEMY_TABLE_FORMULAS`、`KETTLE_FORMULAS` 不另外讀

## 依賴

- `react-src/src/pages/` — craft 技能頁元件（由前序任務加入）
- `react-src/src/lib/recipes.ts` — 配方轉換層（由前序任務加入）
- `react-src/src/pages/common.tsx` › `Page`

## 切入點

- `react-src/src/App.tsx` — 在 craft 群組新增 Alchemy 項目與路由
- `react-src/src/pages/` — 新增 Alchemy 頁面檔
- `translations/ui_translations_zh-tw.json`、`translations/ui_translations_zh.json` — 本任務新增字串

## 驗收

### 指令驗收

1. `npm run typecheck && npm run test` — 失敗 0
2. `npm run build` — 建置成功

### 人工驗收

1. `npm run dev` → 側欄 Price Calculator › craft › Alchemy
   預期：進入 `#/craft-alchemy`；工具列計數 `192 / 192`
   前提的查法：2026-12-06 在 dev server 掃 `window.object_base`，`skill` 為 `alchemy` 的 results：Alchemy Table（索引 656）173、Kettle（438）11、Furnace（35）4、Water Well（46）4，共 192
2. 把語言切成 English，依序在搜尋框輸入 `Alchemy Table`、`Kettle`
   預期：分別為 173 列、11 列（`Kettle` 的搜尋結果不含 cooking 的 43 筆，因為它們不在這一頁）
3. 找一列有多個產出的配方（產出欄有多個物品圖）
   預期：各產出標示自身成功率；期望產值 = 前項失敗率連乘後的實際機率 × 售價 加總；期望經驗不超過各產出 `xp` 的最大值
4. 側欄新增玩家，把 alchemy 設為 1
   預期：需求等級大於 1 的列數字變成警示色，沒有多出文字；成功率低於需求等級的列依算式下降並以 0% 為下限；把 alchemy 設為 125 後，整頁沒有任何需求等級被變成警示色（7649 版 alchemy 的最大需求等級為 125）
   前提的查法：2026-12-06 以 jsdom 載入 7649，`skill` 為 `alchemy` 的 returns 中 `level` 最大值為 125
5. 打開「只看有賺」
   預期：可見列淨利皆為綠色 ▲

## 設計決策

- 以 `object_base` 為製作配方的單一來源，Alchemy Table 與 Kettle 不再另讀 `*_FORMULAS`
- returns 依序擲；成功率三種算法；經驗成功才給
- 每個技能各自一頁，共用同一個頁面元件
