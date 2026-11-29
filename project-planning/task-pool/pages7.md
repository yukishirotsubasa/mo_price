# pages7 — Enchanting 頁補 prod id 欄並可切換附魔方案

## 目標

Enchanting 頁有 9 欄（與舊版相同），且每一列可在該物品所有可用的附魔方案之間切換，切換後機率與期望成本跟著變。

## 範圍

- 做：在 `Product` 之後補 `prod id` 欄，值為 `params.enchant_id`
- 做：`Best Plan` 欄改為可切換的方案清單，列出 `enchantRows` 已算好的全部 `plans`（已按期望成本遞增排序），預設選第一個；每個方案顯示卷軸物品、Lucky Stone 數量、機率、期望成本
- 做：切換方案時只影響該列，其他列維持各自的選擇
- 做：UI 沿用 Firelord 頁現有的方案按鈕清單（`renderPlanOptions` 的樣式），不做手風琴結構
- 不做：方案的產生與過濾規則（`getEnchantingPlans` 與同機率取最低成本的過濾新舊版已一致）
- 不做：Firelord 頁的方案切換（已於 pages2 完成）

## 依賴

- `react-src/src/lib/calculations.ts` › `enchantRows` — 每列的 `plans`、`price`、`productId`、`productPrice`
- `react-src/src/lib/calculations.ts` › `getEnchantingPlans` — 方案來源，不修改
- `react-src/src/components/ItemDisplay.tsx` › `ItemDisplay` — 卷軸與 Lucky Stone 的圖片
- `react-src/src/lib/format.ts` › `percent`、`formatNumber`

## 切入點

- `react-src/src/pages/Pages.tsx` › `EnchantPage` — 新增欄位與每列選中方案的狀態

## 驗收

### 指令驗收

1. `node node_modules/typescript/bin/tsc --noEmit` — 無錯誤
2. `npm run build` — 建置成功

### 人工驗收

1. `npm run dev` → 開 `#/enchanting-cost`
   預期：9 欄，順序 `ID / Image / level / Bonus / price / plan / Product / Product Price / prod id`，最後一欄為數字 ID
2. 找一列其方案數大於 1 的物品（方案按鈕超過一顆），點第二個方案
   預期：該列顯示的機率與期望成本換成第二個方案的值，被選中的按鈕有選中樣式
3. 接著點另一列的第二個方案
   預期：前一列仍停在它自己選的方案，兩列的選擇互不影響
4. 另開舊版 `index.html` → 側欄 Price → Enchanting，對照任一列展開後的方案清單
   預期：方案筆數相同，每個方案的卷軸、Lucky Stone 數量、機率一致
   前提確認：兩邊都在 localStorage 沒有 `price_data` 的狀態下比對（開發者工具 Application → Local Storage 確認 `price_data` 不存在）
