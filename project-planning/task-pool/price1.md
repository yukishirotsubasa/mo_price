# price1 — 價格層重構：純函式、價格 Map、價格來源

## 目標

所有計算函式都由呼叫端傳入價格列，不再自己讀 localStorage；每次取價都能知道價格來源；價格列以物品 id 為鍵建 `Map`、NPC 指定收購名單每份資料只算一次；各頁用 `useMemo` 依資料與 Context 的 `priceRows` 重算。現有頁面的數值與重構前完全相同。

## 範圍

- 做：`priceStore.ts` 新增帶來源的取價函式（回傳價格與來源 `custom`、`market`、`base`、`npc50`、`npc40`、`none`），並提供把價格列建成 `Map` 的函式；`getMaterialPrice`、`getItemSellPrice` 改為必須傳入價格列，並以帶來源版本為基礎
- 做：`specialItemIds` 依 `npcBase` 快取，不再每次取價重掃
- 做：`calculations.ts` 內所有函式改為接收價格列參數；`readPriceRows()` 不再出現在計算函式內
- 做：所有呼叫端改成傳入 Context 的 `priceRows` 並以 `useMemo` 包住計算：ForgingCostPage、CarpentryCostPage、EnchantPage、RecyclePage、BreedingPage、FirelordSetPage、MonsterWorthPage、OpenItemPage、KeyPage、RareKeyPage、PresentPage、MosMarketPage
- 不做：利潤、ROI、來源徽章等任何畫面上的新欄位（屬於 parts1 與各頁 task）
- 不做：NPC 固定價的特殊處理（本次計畫不涵蓋）

## 依賴

- `react-src/src/context/AppContext.tsx` › `useAppContext` — 取得 `priceRows`
- `react-src/src/data/priceStore.ts` › `readPriceRows` — Context 初始值仍由它讀取
- `react-src/src/types.ts` › `PriceRow` — 價格列型別

## 切入點

- `react-src/src/data/priceStore.ts` › `getMaterialPrice`、`getItemSellPrice`、`specialItemIds`、`priceRowFor`
- `react-src/src/lib/calculations.ts` › `forgeCostRows`、`carpentryCostRows`、`recycleRows`、`getEnchantingPlans`、`enchantRows`、`monsterWorthRows`、`breedingPlans`、`breedingRows`、`buildFirelordRows`、`keyWorthSummaryColumns`、`cheapestBreedingFoodCost`
- `react-src/src/pages/BreedingPage.tsx`、`MosMarketPage.tsx`、`OpenItemPage.tsx`、`PresentPage.tsx`、`keyShared.tsx`、`ForgingCostPage.tsx`、`CarpentryCostPage.tsx`、`EnchantPage.tsx`、`RecyclePage.tsx`、`FirelordSetPage.tsx`、`MonsterWorthPage.tsx`、`KeyPage.tsx`、`RareKeyPage.tsx`（皆在 `react-src/src/pages/`）— 傳入價格列、加 `useMemo`
- `react-src/src/data/priceStore.test.ts`、`react-src/src/lib/calculations.test.ts` — 更新既有基準測試的呼叫方式並新增來源測試

## 驗收

### 指令驗收

1. `npm run typecheck && npm run test` — 無錯誤、失敗 0；test1 的 7649 列數斷言（1247、272、879）仍通過，且新增測試涵蓋六種來源各一例、`Map` 查價與線性查價結果相同
2. `git grep -n "readPriceRows" -- react-src ':!*.test.ts'` — 預期只剩 `priceStore.ts` 內 `readPriceRows` 的定義與 `AppContext.tsx` 的 import 和初始值
   改前實測（2026-12-06，`7bd726e`）：13 行
   - 會被改掉：`react-src/src/lib/calculations.ts` 內 8 行（1 行 import、7 處呼叫，含 `keyWorthSummaryColumns` 的預設參數）、`react-src/src/data/priceStore.ts` 內 2 行預設參數（`getMaterialPrice`、`getItemSellPrice`）
   - 允許殘留：`react-src/src/data/priceStore.ts` › `export function readPriceRows`；`react-src/src/context/AppContext.tsx` › `import { readPriceRows }` 與 `useState<PriceRow[]>(() => readPriceRows())`
3. `npm run build` — 建置成功

### 人工驗收

1. `npm run dev` → 依序開 `#/forging-cost`、`#/carpentry-cost`、`#/enchanting-cost`、`#/recycle`、`#/breeding`、`#/firelord-set`、`#/monster-worth`、`#/open-item`、`#/key`、`#/rare-key`、`#/present`、`#/mos-market`
   預期：每頁正常顯示，數值與重構前相同；`#/forging-cost` 工具列為 `1,247 / 1,247`，`#/recycle` 為 `879 / 879`
2. 開 `#/market`，在編輯器搜尋任一物品並改它的自訂價，再回 `#/forging-cost`
   預期：用到該物品的列，成本與售價隨自訂價改變（驗證價格改動經 Context 傳到計算）

## 設計決策

- 計算函式為純函式、價格列由呼叫端傳入；建價格 Map；頁面 useMemo
- 價格來源分為 `custom`、`market`、`base`、`npc50`、`npc40`、`none`；優先序維持：材料為自訂價 > 市場買價 > wiki 價 ×100%，成品為自訂價 > 市場賣價 > wiki 價 ×0.5 或 ×0.4
- NPC 固定價不特別處理
