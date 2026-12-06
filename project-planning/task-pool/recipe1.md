# recipe1 — object_base 配方轉換層與期望值計算

## 目標

有一個純函式層，把 `object_base[i].params.results[]` 轉成統一的配方列，並能依玩家技能等級與價格算出成功率、依序抽的實際機率、材料成本、期望產值、淨利、ROI 與期望經驗。頁面尚未使用，但數字由 7649 資料的測試證明。

## 範圍

- 做：新檔 `react-src/src/lib/recipes.ts`：載入配方時丟掉 `we_only` 為 true 的 return；轉換 `skill`、物件（索引與名稱）、`requires`（不計成本）、`consumes`、`returns[]`（`id`、`level`、`base_chance`、`max_chance`、`xp`、`count`）
- 做：成功率三種算法（`base_chance` 加 `max_chance`；只有 `base_chance` 上限 100%；只有 `chance` 固定）與依序抽的實際機率（前項失敗率連乘）
- 做：材料成本、期望產值（Σ 實際機率 × 售價 × 產出數量，`count` 沒有則 1）、淨利、ROI（材料成本 0 時為空值）、期望經驗（Σ 實際機率 × `xp`）、缺價格旗標
- 做：沒有玩家等級時，以技能等級等於 return 的 `level` 計算（即顯示 `base_chance`）
- 不做：craft 與 gather 的頁面（屬於 jewelry1、woodcutting1 等各頁 task）
- 不做：Breeding 祭壇（本輪不做）、`health` 寶箱表、farming 的 `damage`、`duration`（本次計畫不涵蓋）
- 不做：Alchemy Table 與 Kettle 另讀 `ALCHEMY_TABLE_FORMULAS`、`KETTLE_FORMULAS`（本次計畫不涵蓋，一律以 `object_base` 為單一來源）

## 依賴

- `react-src/src/lib/calculations.ts` › `sequenceChanceRows` — 依序抽的累乘邏輯（只讀，不改）
- `react-src/src/data/priceStore.ts` › `getMaterialPrice`、`getItemSellPrice` — 取價（帶來源版本；本任務使用其回傳的價格與來源）
- `react-src/src/types.ts` › `ReleaseData` — `objectBase` 欄位

## 切入點

- `react-src/src/lib/` — 新增 `recipes.ts` 與 `recipes.test.ts`

## 驗收

### 指令驗收

1. `npm run typecheck && npm run test` — 失敗 0；新增測試涵蓋：
   - 合成資料：只有 `base_chance` 的 return 在技能高於需求時上限為 1；有 `max_chance` 時不超過它；只有 `chance` 時為固定值
   - 合成資料：技能等級遠低於需求使算式為負時，成功率下限為 0
   - 合成資料：三項 `[0.5, 0.5, 1]` 的實際機率為 `0.5、0.25、0.25`，總和 1
   - 合成資料：`base_chance` 0.7、`max_chance` 0.9、技能等級比 `level` 高 10 時成功率為 0.8；高 30 時為 0.9（算式與遊戲端 `Kettle.calculate_chance` 相同）
2. `npm run test -- recipes` — 7649 資料的轉換筆數：forging 23、jewelry 235、alchemy 192、cooking 118、wizardry 29、fungiculture 48（其中有 `consumes` 的 24 筆屬製作、其餘 24 筆屬採集）、woodcutting 16、mining 57、fishing 26、farming 54；被丟掉的 `we_only` return 共 190 個
   前提的查法：2026-12-06 在 dev server 掃 `window.object_base` 各物件 `params.results[].skill` 與 `returns[].we_only` 實算（190 個全為 `true`，分布於 woodcutting、mining、fishing 各物件的前兩個 return）
3. `npm run build` — 建置成功

### 人工驗收

1. `npm run dev` → 開 `#/forging-cost`
   預期：頁面與本任務前相同（本任務不改畫面）；主控台沒有新增錯誤

## 設計決策

- 以 `object_base` 的 `results` 為製作與採集配方的單一來源，轉換成統一格式；Alchemy Table 與 Kettle 不再另讀 `*_FORMULAS`
- 成功率三種算法；成功率下限為 0；returns 依序擲；`requires` 不消耗；經驗成功才給；不算每小時
- 活動限定 `we_only` 的任何顯示與計算都不做
- 淨利 = 期望產值 − 材料成本（沒有成功時材料全部消失）；ROI = 淨利 ÷ 材料成本
