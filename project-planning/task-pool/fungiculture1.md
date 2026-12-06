# fungiculture1 — craft/Fungiculture 頁（孢子製作）

## 目標

Price Calculator › craft 底下新增 Fungiculture 頁，列出 24 筆孢子製作配方：消耗 1 個蘑菇、成功時產出 2 個孢子，依玩家 fungiculture 等級計算成功率、淨利、期望經驗與每經驗花費。

## 範圍

- 做：新增路由 `craft-fungiculture` 與 craft 群組內的 Fungiculture 項目；以共用的 craft 技能頁元件、技能參數 `fungiculture` 建頁，只收有 `consumes` 的配方（Inventory 的 24 筆）
- 做：產出數量取 return 的 `count`（2），期望產值 = 實際機率 × `count` × 售價
- 做：本任務新增字串（選單標籤與頁面標題）補 `translations/ui_translations_zh-tw.json` 與 `ui_translations_zh.json`
- 不做：共用元件本身的修改（屬於 jewelry1）；若共用元件尚未支援 `count`，在本任務補上
- 不做：蘑菇採集物件的 24 筆（屬於 mushroom1）

## 依賴

- `react-src/src/pages/` — craft 技能頁元件（由前序任務加入）
- `react-src/src/lib/recipes.ts` — 配方轉換層（由前序任務加入）
- `react-src/src/pages/common.tsx` › `Page`

## 切入點

- `react-src/src/App.tsx` — 在 craft 群組新增 Fungiculture 項目與路由
- `react-src/src/pages/` — 新增 Fungiculture 頁面檔
- `translations/ui_translations_zh-tw.json`、`translations/ui_translations_zh.json` — 本任務新增字串

## 驗收

### 指令驗收

1. `npm run typecheck && npm run test` — 失敗 0
2. `npm run build` — 建置成功

### 人工驗收

1. `npm run dev` → 側欄 Price Calculator › craft › Fungiculture
   預期：進入 `#/craft-fungiculture`；工具列計數 `24 / 24`
   前提的查法：2026-12-06 在 dev server 掃 `window.object_base`，`skill` 為 `fungiculture` 的 results 共 48 筆，其中有 `consumes` 的 24 筆都在索引 42（Inventory）、其餘 24 筆是蘑菇物件
2. 看需求等級最低（1）的那一列（消耗物品 id 4215、產出物品 id 4239）
   預期：沒有玩家資料時成功率 90%；產出數量為 2；期望經驗為 1.8（0.9 × `xp` 2），每經驗花費等於淨利 ÷ 1.8；材料成本等於 4215 的買價
   前提的查法：2026-12-06 在 dev server 讀 `window.object_base[42].params.results[40]`，`skill` 為 `fungiculture`，`requires` 為 `[1016, 4215]`，其 return 為 `id` 4239、`level` 1、`base_chance` 0.9、`count` 2、`xp` 2、`consumes` 為 4215 一個，無 `max_chance`
3. 側欄新增玩家並把 fungiculture 設為 11
   預期：該列成功率變 100%（`min(0.9 + (11 − 1) ÷ 100, 1)`）；期望產值 = 2 × 產出物品的賣價
4. 把玩家 fungiculture 設為 1
   預期：需求等級大於 1 的列數字變成警示色，沒有多出文字
5. 打開「只看有賺」
   預期：可見列淨利皆為綠色 ▲

## 設計決策

- fungiculture 的 `count` 為產出數量：消耗 1 個蘑菇、成功時產出 2 個孢子
- 以 `object_base` 為單一來源；fungiculture 的製作（有 `consumes`）與採集（蘑菇物件）分屬 craft 與 gather 兩頁
- 成功率三種算法（只有 `base_chance` 者上限 100%）；經驗成功才給
- 每個技能各自一頁，共用同一個頁面元件
