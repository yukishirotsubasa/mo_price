# pages4 — Breeding 頁成本含食物、組合去重、欄位補齊

## 目標

Breeding 頁的 cost 與舊版相同（含每隻父代最便宜食物的總成本），同一對父代只出現一列，列依 level 遞增，欄位數與舊版相同的 9 欄。

## 範圍

- 做：cost = `parent1 基本成本 + parent1 最便宜食物總價 + parent2 基本成本 + parent2 最便宜食物總價`。食物成本定義比照 `js/tableGenerators/breedingCost.js` › `calculateCheapestFoodCost`：對 `params.eats` 的每個 `[itemId, eatValue]` 取 `quantity = Math.ceil((happiness - eat_interval) / (eatValue * eat_interval))`，只取 `quantity > 0` 者，單價用 `getMaterialPrice(itemId)`，在所有食物中取 `unitCost * quantity` 最小的那一種；`eats` 為空或無正數量時食物成本為 0
- 做：基本成本取 `Math.min(params.insurance_cost[0], getMaterialPrice(params.item_id) * 0.25)`，且 `params.item_id` 不存在時該項為 `0`（移除目前的 `|| Infinity`，回到舊版行為）
- 做：以父代 `b_i` 去重反向配對，比照舊版 `generateBreedingCombinations` 的 `completedCache`：外層走過的 parent1 記入快取，之後任何 `like.pet_id` 已在快取中的組合跳過
- 做：列依 level 遞增排序（level 仍取兩隻父代 `params.breeding_level` 的最大值）
- 做：欄位補成 9 欄 `level / Parent 1 / Parent 2 / plan / cost / one bar / Full / comp / experience`。`one bar` = `${p1.eat_interval} | ${p2.eat_interval} (min)`、`Full` = `${p1.happiness - p1.eat_interval} | ${p2.happiness - p2.eat_interval} (min)`、`comp` = `${p1.happiness} | ${p2.happiness} (min)`
- 做：`plan` 欄可切換 adjustment（0 到 `getMaxAdjustment(like.returns)`），每個 adjustment 下每筆 return 的機率為 `min(base_chance + adjustment/100, max_chance)` 再連乘前面各筆的失敗率，期望值為該機率乘 `getItemSellPrice(pets[pet_id].params.item_id)`；UI 沿用 Firelord 頁的方案按鈕清單樣式，不做手風琴
- 不做：cost 欄的逐行算式排版與保險價 ✓ 標記（畫面風格不強制相同，本次計畫不涵蓋）
- 不做：`Returns` 欄（被 `plan` 欄取代）

## 依賴

- `react-src/src/data/priceStore.ts` › `getMaterialPrice` — 食物與父代道具單價
- `react-src/src/data/priceStore.ts` › `getItemSellPrice` — plan 期望值用的產出價格
- `react-src/src/lib/format.ts` › `formatNumber`、`percent` — 數值與機率顯示
- `js/tableGenerators/breedingCost.js` › `calculateCheapestFoodCost`、`getMaxAdjustment`、`generateBreedingCombinations` — 規格來源，不修改

## 切入點

- `react-src/src/pages/Pages.tsx` › `BreedingPage` — 欄位、排序、plan 切換狀態
- `react-src/src/lib/calculations.ts` — 新增 breeding 列計算的純函式（食物成本、去重、adjustment 方案）

## 驗收

### 指令驗收

1. `node node_modules/typescript/bin/tsc --noEmit` — 無錯誤
2. `npm run build` — 建置成功

### 人工驗收

1. `npm run dev` → 開 `#/breeding`
   預期：表頭為 9 欄，順序 `level / Parent 1 / Parent 2 / plan / cost / one bar / Full / comp / experience`
2. 同一瀏覽器另開舊版 `index.html` → 側欄 Price → Breeding，兩邊對照
   預期：列數相同；隨機抽 3 列（含 level 最小與最大各 1 列），兩邊的 level、Parent 1、Parent 2、cost、one bar、Full、comp、experience 數值一致
   前提確認：兩邊都要在 localStorage 沒有 `price_data` 的狀態下比對（開發者工具 Application → Local Storage 確認 `price_data` 不存在），否則價格來源不同
3. 檢查任一列的 Parent 1 與 Parent 2
   預期：找不到任何兩列是同一對父代互換位置（例如同時存在 A|B 與 B|A）
4. 點 plan 欄中非第一個的 adjustment 方案
   預期：該列 plan 欄顯示的機率與期望值跟著變，其他列不受影響
5. 列由上到下檢視 level 欄
   預期：數值單調不遞減
