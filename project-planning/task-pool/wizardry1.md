# wizardry1 — craft/Wizardry 頁

## 目標

Price Calculator › craft 底下新增 Wizardry 頁，列出 29 筆各元素祭壇的配方，依玩家 wizardry 等級計算成功率、淨利、期望經驗與每經驗花費。

## 範圍

- 做：新增路由 `craft-wizardry` 與 craft 群組內的 Wizardry 項目；以共用的 craft 技能頁元件、技能參數 `wizardry` 建頁
- 做：本任務新增字串（選單標籤與頁面標題）補 `translations/ui_translations_zh-tw.json` 與 `ui_translations_zh.json`
- 不做：共用元件本身的修改（屬於 jewelry1）
- 不做：Forging 頁中 `wizardry_level` 的公式（屬於 forging1，維持在 Forging 頁）

## 依賴

- `react-src/src/pages/` — craft 技能頁元件（由前序任務加入）
- `react-src/src/lib/recipes.ts` — 配方轉換層（由前序任務加入）
- `react-src/src/pages/common.tsx` › `Page`

## 切入點

- `react-src/src/App.tsx` — 在 craft 群組新增 Wizardry 項目與路由
- `react-src/src/pages/` — 新增 Wizardry 頁面檔
- `translations/ui_translations_zh-tw.json`、`translations/ui_translations_zh.json` — 本任務新增字串

## 驗收

### 指令驗收

1. `npm run typecheck && npm run test` — 失敗 0
2. `npm run build` — 建置成功

### 人工驗收

1. `npm run dev` → 側欄 Price Calculator › craft › Wizardry
   預期：進入 `#/craft-wizardry`；工具列計數 `29 / 29`
   前提的查法：2026-12-06 在 dev server 掃 `window.object_base`，`skill` 為 `wizardry` 的 results 共 29 筆，分布於索引 432–436、524、525、679 的祭壇物件
2. 任選一列，記下需求等級 L 與成功率 b（沒有玩家資料）→ 側欄新增玩家並把 wizardry 設為 L+10
   預期：成功率變成 `min(b + 0.10, 100%)`（7649 版 wizardry 的 29 筆都沒有 `max_chance`，上限為 100%）
   前提的查法：2026-12-06 以 jsdom 載入 7649，`skill` 為 `wizardry` 的 returns 中沒有 `max_chance` 的有 29 個，即全部
3. 把玩家 wizardry 設為 1
   預期：需求等級大於 1 的列數字變成警示色，沒有多出文字
4. 打開「只看有賺」
   預期：可見列淨利皆為綠色 ▲

## 設計決策

- 以 `object_base` 為製作配方的單一來源；`wizardry` 的 `FORGE_FORMULAS` 公式留在 Forging 頁
- 成功率三種算法（只有 `base_chance` 者上限 100%）；經驗成功才給
- 每個技能各自一頁，共用同一個頁面元件
