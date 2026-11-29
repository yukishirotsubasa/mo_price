# config3 — Firelord 鍛造分支設定收斂到 shared_lists.json

## 目標

Firelord Set 的「附魔產物 608 / 1048 要接哪幾個鍛造公式、預設選哪一個」改由 `config/shared_lists.json` 定義，新舊版共用同一份；舊版 `firelordSet.js` 內散落的這些數字字面值全部消失，兩邊的 Firelord 顯示結果與改前相同。

## 範圍

- 做：在 `config/shared_lists.json` 的 `firelordSet` 下新增 `forgeBranches`，以材料 item id 為鍵，值含該材料可用的鍛造公式 id 清單與預設公式 id；內容以舊版為準：`608` → 公式 `[232, 233]`、預設 `232`；`1048` → 公式 `[169, 170]`、預設 `169`
- 做：舊版 `js/tableGenerators/firelordSet.js` 內 18 處出現這些數字的地方收斂成一個查表函式，由該函式讀設定；含第 167/172/175/191 行的 608 分支、第 199/203/204/207/223 行的 1048 分支、第 352/353 行的「上一個 item 是 608 或 1048」判斷、第 513–518 行的 `relevantFormulas` 決定、第 818/821 行 `addForgeFormulaRow` 的預設參數
- 做：`addForgeFormulaRow` 的 `formulaIds` / `defaultFormulaId` 預設值改為必填或由查表函式提供，不再硬編 `[232, 233]` / `232`
- 做：新版 `forgeRuleForMaterial` 改為吃設定，`materialItemId === 608` / `=== 1048` 的判斷換成查設定；找不到該材料時回傳 null（與現況相同）
- 做：舊版第 191 / 223 行把 `608` / `1048` 插進 `extendedEnchantChain` 的地方，改用查表函式回傳的材料 id，不保留字面值
- 不做：Firelord 的目標物品清單（已由 config1 搬進 `firelordSet.targetItemRows`）
- 不做：Firelord 價格遞迴（舊版 `calculateItemPrice`）與新版 `buildFirelordRows` 的成本算法差異（本次計畫不涵蓋）
- 不做：附魔常數 `593` / 幸運石上限 / 加成（評估為幾乎不變動的遊戲規則，本次計畫不涵蓋）

## 依賴

- `config/shared_lists.json` › `firelordSet.targetItemRows` — 同一區塊的既有鍵（由 config1 建立），新鍵加在它旁邊
- `js/dataLoader.js` › `loadData` — 舊版的設定載入管線（由 config1 建立）
- `react-src/src/context/AppContext.tsx` › `AppProvider` — 新版的設定提供管線（由 config2 建立）
- `js/tableGenerators/firelordSet.js` › `generateEnchantChainTable` — 呼叫鍛造分支的入口，流程不改

## 切入點

- `config/shared_lists.json` — 新增 `firelordSet.forgeBranches`
- `js/tableGenerators/firelordSet.js` › `addForgeFormulaRow`、第 167–223 行的 608 / 1048 分支、第 352–353 行的判斷、第 513–518 行的 `relevantFormulas`
- `react-src/src/lib/calculations.ts` › `forgeRuleForMaterial`

## 驗收

### 指令驗收

1. `grep -cE "\[232, ?233\]|\[169, ?170\]|=== 608|=== 1048|\( ?608|\(1048|, 608,|, 1048," js/tableGenerators/firelordSet.js` — 預期 `0`
   改前實測（2026-11-29，`88225b7`）：18 行，行號 167、172、175、191、199、203、204、207、223、352、353、513、514、515、516、518、818、821，全部會被改掉（818 為 JSDoc 註解，連同參數預設值一併移除）
2. `grep -nE "\[232, 233\]|\[169, 170\]|=== 608|=== 1048" react-src/src/lib/calculations.ts` — 預期無輸出
   改前實測（2026-11-29，`88225b7`）：2 行，第 292、293 行，兩行都會被改掉
3. `python -c "import json;b=json.load(open('config/shared_lists.json',encoding='utf-8'))['firelordSet']['forgeBranches'];print(sorted(b),[b[k] for k in sorted(b)])"` — 預期印出鍵 `['1048','608']`，且 `608` 的公式清單為 `[232, 233]` 預設 `232`、`1048` 的為 `[169, 170]` 預設 `169`
4. `node node_modules/typescript/bin/tsc --noEmit` — 無錯誤
5. `npm run build` — 建置成功

### 人工驗收

1. 先在改前狀態取基準（對照：實作前取基準）：開舊版 `index.html` → Price → Firelord Set，對含鍛造分支的目標各截一張圖。產生方式：逐一點目標按鈕，記下哪些目標的表格裡出現「公式選擇」那一列，把這些目標的完整表格截圖存成 `config3.taskwork-baseline-legacy-*.png`
   前提確認：至少要有一個目標會走到 608 或 1048 分支 —— 在舊版 Firelord 頁用瀏覽器搜尋功能找「Formula」或公式 ID `232` / `169` 出現在哪個目標的表格中；找不到任何一個時，本步改為在 Console 檢查 `window.allData.itemBase.filter(i=>[608,1048].includes(Number(i?.params?.enchant_id))).map(i=>i.b_i)` 是否為空，並據此判定此驗收不適用並回報
2. 實作後重跑第 1 步的同一組目標
   預期：公式選擇列出現在相同的目標上、可選公式與預設選中的公式與基準圖相同、各列成本數值相同
3. 新版 `npm run dev` → `#/firelord-set` 點同一組目標
   預期：同樣出現 forge 類型的方案按鈕，可選公式與預設選中者與舊版一致
4. 把 `config/shared_lists.json` 的 `firelordSet.forgeBranches.608.defaultFormulaId` 暫時改成 `233` → 重載兩版
   預期：兩邊 Firelord 的 608 分支預設都選中公式 233。驗完還原設定
