# xp1 — 材料經驗表與期望經驗計算

## 目標

`ReleaseData` 帶有三張材料經驗表；有一組純函式能算出 Forging、Fletching、Carpentry 公式的經驗值與期望經驗，以及 Recycle 的期望經驗。頁面尚未使用，但數字已由測試證明。

## 範圍

- 做：`ReleaseData` 新增 `forgeMaterialXp`、`fletchingMaterialXp`、`carpentryMaterialXp`，由 `loadReleaseData` 與測試輔助都能讀到對應全域 `FORGE_MATERIAL_XP`、`FLETCHING_MATERIAL_XP`、`CARPENTRY_MATERIAL_XP`
- 做：新檔 `react-src/src/lib/xp.ts`：材料經驗加總（材料 id × 數量，不在表中視為 0）；`FORGE_FORMULAS` 期望經驗 `經驗 × (1 + 成功率) ÷ 2`；Fletching 期望經驗 `經驗 × 成功率`；Carpentry 期望經驗 = 經驗；Recycle 期望經驗 `回收成功率 × 產出材料經驗加總`
- 不做：把這些欄位顯示到頁面（屬於 forging1、fletching1、carpentry1、recycle1）
- 不做：object_base、Kettle、Alchemy 的 `xp`（屬於 recipe1）

## 依賴

- `react-src/src/lib/calculations.ts` › `flattenPattern` — 把公式 pattern 攤成材料與數量
- `react-src/src/types.ts` › `Formula`、`CarpentryFormula` — 公式欄位
- `react-src/src/data/releaseData.ts` › `releaseGlobalNames` — 三張表的全域名稱已在清單內

## 切入點

- `react-src/src/types.ts` › `ReleaseData` — 新增三個欄位
- `react-src/src/data/releaseData.ts` › `loadReleaseData` — 以 `requireGlobal` 讀三張表（缺時為空物件）
- `react-src/src/lib/` — 新增 `xp.ts` 與 `xp.test.ts`

## 驗收

### 指令驗收

1. `npm run typecheck && npm run test` — 失敗 0；新增測試涵蓋：材料不在表中視為 0、數量倍乘、`FORGE_FORMULAS` 失敗拿一半（成功率 0.5、經驗 100 時期望經驗 75）、Fletching 與 Carpentry 的期望經驗、Recycle 的期望經驗
2. `npm run test -- xp` — 其中一例以 7649 資料驗證覆蓋率：Forging 材料位置 7059 個、缺 1829 個，Carpentry 297 個缺 12 個，Fletching 465 個缺 0 個
   前提的查法：2026-12-06 在 dev server 以 `FORGE_FORMULAS`、`FLETCHING_FORMULAS`、`CARPENTRY_FORMULAS` 的材料對照各 `*_MATERIAL_XP` 表實算
3. `npm run build` — 建置成功

### 人工驗收

1. `npm run dev` → 開 `#/forging-cost`
   預期：頁面與本任務前相同、沒有新欄位（本任務不改畫面）；瀏覽器主控台沒有新增錯誤

## 設計決策

- 經驗規則：材料加總、`FORGE_FORMULAS` 失敗拿一半、其餘成功才拿、Recycle 為成功產出材料經驗總和
- 缺 `*_MATERIAL_XP` 的材料視為 0
