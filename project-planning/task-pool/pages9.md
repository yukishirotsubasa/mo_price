# pages9 — Skill Quest 補齊欄位、難度與技能篩選

## 目標

Skill Quest 頁有 10 欄（與舊版相同），有難度按鈕與技能下拉兩組控制項；`experience` / `coins` / `mos` / `Points` 四欄固定留白，與舊版一致。

## 範圍

- 做：欄位補成 10 欄 `Id / Skills / request point / Requires / Count / experience / coins / mos / Reward / Points`
- 做：`experience` / `coins` / `mos` / `Points` 四欄固定輸出空字串。這四個值在新版資料格式中已從欄位改為需要邏輯計算的結果，該邏輯本網頁未實作，舊版 `js/tableGenerators/skillQuestTable.js` 同樣留白，本任務維持留白，不得改成 0 或 N/A
- 做：`Id` 欄改為列序號（`index + 1`），與舊版相同，不用 `quest.id`
- 做：`request point` 欄取 `quest.min_qp`
- 做：`Requires` 欄為 `quest.item_id` 的物品圖片；`Reward` 欄為 `quest.reward_item` 的物品圖片，`reward_item` 不存在時顯示 `none` 的翻譯
- 做：`Count` 欄為 `Math.round(quest.amount * multiplier)`，`multiplier = SkillQuest.ITEM_MULTIPLIER[difficulty] || 1`
- 做：難度控制項為一排按鈕，選項來自 `SkillQuest.GRADE_TO_NAME`，取不到時用 `{0:'Common',1:'Rare',2:'Legendary'}`，預設難度 0
- 做：技能控制項為下拉選單，第一項為 `All`（不篩選），其餘為 `quests` 中去重後的 `quest.skill`；選定後只顯示該 skill 的任務
- 不做：`EXP_MULTIPLIER` / `COINS_MULTIPLIER` / `MOS_MULTIPLIER` 的套用（舊版也已註解掉，對應四欄留白）
- 不做：舊版控制項的 CSS 外觀（畫面風格不強制相同）

## 依賴

- `react-src/src/components/ItemDisplay.tsx` › `ItemDisplay` — Requires / Reward 的物品圖片
- `react-src/src/components/DataTable.tsx` › `DataTable` — 表格外殼
- `react-src/src/context/AppContext.tsx` › `useAppContext` — 取 `data.skillQuest` 與翻譯函式
- `js/tableGenerators/skillQuestTable.js` › `createSkillQuestControls`、`createSkillQuestTable`、`getMultiplier` — 規格來源，不修改

## 驗收

### 指令驗收

1. `node node_modules/typescript/bin/tsc --noEmit` — 無錯誤
2. `npm run build` — 建置成功

### 人工驗收

1. 先確認資料現況：`npm run dev` → 開 `#/skill-quest` → 開發者工具 Console 執行 `Object.keys(window.SkillQuest.quests[0])`
   預期：印出目前任務物件實際有的欄位。若其中含 `min_qp`，`request point` 欄必須顯示該值；若不含 `min_qp`，`request point` 欄比照另外四欄留白，並在實作回報中說明
   同時執行 `Object.keys(window.SkillQuest)` 確認 `ITEM_MULTIPLIER` 與 `GRADE_TO_NAME` 是否存在；任一不存在時難度按鈕用上面的預設清單、multiplier 取 1
2. 開 `#/skill-quest`
   預期：10 欄，順序 `Id / Skills / request point / Requires / Count / experience / coins / mos / Reward / Points`；`experience` / `coins` / `mos` / `Points` 四欄每一列都是空白格（不是 0、不是 `-`、不是 `N/A`）
3. 另開舊版 `index.html` → 側欄 Wiki → Skill Quest，兩邊對照
   預期：表頭欄位名稱與順序逐欄相同；列數相同；第一列的 `Id` 皆為 `1`
4. 點難度按鈕中的第二個（預設之外的任一個）
   預期：`Count` 欄數值整體改變，被點的按鈕有選中樣式；與舊版點同一個難度後的 `Count` 值逐列相同。若 Console 第 1 步顯示 `ITEM_MULTIPLIER` 不存在，則預期 `Count` 不變，並以此為通過
5. 技能下拉選一個具體 skill
   預期：只剩該 skill 的列，`Id` 欄重新從 1 連號
6. 技能下拉切回 `All`
   預期：列數回到第 2 步的數量
