# jewelry1 — craft/Jewelry 頁與共用的 craft 技能頁元件

## 目標

Price Calculator › craft 底下新增 Jewelry 頁，列出 235 筆珠寶配方，顯示依玩家 jewelry 等級計算的成功率、材料成本、期望產值、淨利、期望經驗與每經驗花費。頁面做成可由技能參數驅動的共用元件，供後續 Alchemy、Cooking、Wizardry、Fungiculture 重用。

## 範圍

- 做：共用的 craft 技能頁元件（以技能名稱為參數）：資料取自配方轉換層；欄位為物件名稱（station）、產出（物品圖加每一項自身的成功率）、需求等級（等級不足變色）、材料（可展開明細）、材料成本、期望產值、淨利、期望經驗、每經驗花費；產出價旁放來源徽章
- 做：成功率欄：有玩家該技能等級時顯示該等級下的成功率，沒有時顯示 `base_chance`；有 `max_chance` 且大於 base 時顯示 `base~max`
- 做：工具列「只看有賺」「隱藏缺價格」；缺價格列的淨利與每經驗花費顯示 `—`
- 做：每經驗花費 = 淨利 ÷ 期望經驗（兩者皆為每次動作的期望值）；淨利為空值或期望經驗為 0 時為空值；以 `profitCell` 同樣式顯示；計算放在新增的純函式內並有測試
- 做：新增路由 `craft-jewelry` 與 craft 群組內的 Jewelry 項目；本任務新增字串（含元件欄位標題）補 `translations/ui_translations_zh-tw.json` 與 `ui_translations_zh.json`
- 不做：Alchemy、Cooking、Wizardry、Fungiculture 的路由與選單項目（屬於 alchemy1、cooking1、wizardry1、fungiculture1）
- 不做：採集頁（屬於 woodcutting1 等）

## 依賴

- `react-src/src/lib/recipes.ts` — 配方轉換、成功率、期望值（由前序任務加入）
- `react-src/src/lib/profit.ts`、`react-src/src/components/LevelCell.tsx` — 利潤與等級變色（由前序任務加入）
- `react-src/src/components/ProfitCell.tsx` › `profitCell` — 每經驗花費沿用利潤欄的顯示（只讀）
- `react-src/src/components/DataTable.tsx` › `DataTable` — `filters` 屬性（由前序任務加入）
- `react-src/src/pages/common.tsx` › `Page`、`itemCell`、`materialList`
- `react-src/src/context/AppContext.tsx` › `useAppContext` — `data`、`priceRows`、目前玩家

## 切入點

- `react-src/src/App.tsx` — 在 craft 群組新增 Jewelry 項目與路由
- `react-src/src/pages/` — 新增 craft 技能頁元件與 Jewelry 頁面檔
- `react-src/src/lib/` — 新增 craft 頁列資料純函式檔（含每經驗花費計算與測試）
- `translations/ui_translations_zh-tw.json`、`translations/ui_translations_zh.json` — 本任務新增字串

## 驗收

### 指令驗收

1. `npm run typecheck && npm run test` — 失敗 0；新增測試涵蓋：每經驗花費（淨利 100、期望經驗 4 得 25；期望經驗 0 得空值；淨利為空值得空值）；若本任務另有純函式（例如成功率顯示文字 `base~max`），也需有對應測試
2. `npm run build` — 建置成功

### 人工驗收

1. `npm run dev` → 側欄 Price Calculator › craft › Jewelry
   預期：進入 `#/craft-jewelry`；工具列計數 `235 / 235`
   前提的查法：2026-12-06 在 dev server 掃 `window.object_base`，`skill` 為 `jewelry` 的 results 共 235 筆（Furnace 192、Inventory 41、Magma Furnace 2）
2. 把語言切成 English 後在搜尋框輸入 `Magma`
   預期：2 列
3. 任選一列，記下需求等級 L 與成功率 b（沒有玩家資料）→ 側欄新增玩家並把 jewelry 設為 L+10
   預期：該列成功率變成 `min(b + 0.10, 上限)`（上限為 `max_chance`，沒有則為 100%）；需求等級不變色
4. 把玩家 jewelry 設為 1
   預期：需求等級大於 1 的列數字變成警示色，沒有多出文字
5. 展開任一列材料明細
   預期：材料成本等於明細小計加總；點徽章可開就地調價
6. 打開「只看有賺」
   預期：可見列淨利皆為綠色 ▲
7. 任選一列，以計算機算淨利 ÷ 期望經驗
   預期：與該列「每經驗花費」欄一致（同一列的淨利與期望經驗取畫面上顯示的值，容許四捨五入差）；按該欄標題排序，缺價格列排最後

## 設計決策

- 每個技能各自一頁，共用同一個頁面元件
- 製作類配方以「每次動作」計算：淨利 = 期望產值 − 材料成本；沒有成功時材料全部消失
- 每經驗花費 = 淨利 ÷ 期望經驗；沿用利潤欄的顏色、符號與數字格式；期望經驗為 0 或淨利為空值時顯示 `—`
- 成功率三種算法；沒有玩家等級時顯示 `base_chance`，有 `max_chance` 且大於 base 時顯示 `base~max`
- 經驗成功才給；`requires` 不消耗、不計成本；等級不足只變色
- 缺價格顯示 `—`，且不被「只看有賺」命中
