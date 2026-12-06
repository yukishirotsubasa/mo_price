# profile1 — 玩家技能資料層、Context 與等級不足變色

## 目標

全站有一份玩家技能資料：可建立多個玩家（含內建「手動」）、從排行榜解析並合併技能等級、存進 localStorage、由 Context 提供給任何頁面；有一個元件能把「需求等級」顯示成不足時變色的格子。畫面上的玩家切換與更新按鈕由 profile2 負責。

## 範圍

- 做：新檔 `react-src/src/lib/playerProfile.ts`：19 項技能清單（戰鬥 6、製作 8、採集 5）、`player.profiles` 的讀取驗證與寫入（無效項目丟棄、`active` 無效時退回 `manual`、最多 10 個命名玩家、`manual` 不可刪）、排行榜回應的解析與合併（只覆蓋回應有的技能；非陣列、`{}`、一個技能都沒對到視為失敗）
- 做：排行榜請求函式（`https://rpg-de2.mo.ee/playerskills?n={玩家名稱}`），網路錯誤與 HTTP 非 2xx 視為失敗；同一玩家 60 秒內不重複請求（記憶體內計時，成功與失敗都計）
- 做：`AppContext` 新增玩家狀態與操作（目前玩家、玩家清單、新增、刪除、切換、設定單一技能等級、更新）
- 做：元件 `LevelCell`（新檔）：給需求等級與技能名稱，目前玩家該技能等級低於需求時用警示色顯示數字，不加文字也不加 `title`；沒有資料時不變色；樣式加在 `styles.css`
- 不做：側欄的玩家下拉、更新按鈕與編輯等級彈窗（屬於 profile2）
- 不做：Equipment 頁接上玩家（屬於 equipment1）
- 不做：玩家技能以外的任何狀態持久化（本次計畫不涵蓋）

## 依賴

- `react-src/src/lib/storage.ts` › `readStorage`、`writeStorage` — localStorage 讀寫（不可用時不報錯）
- `react-src/src/styles.css` — 使用既有 `--danger` 變數

## 切入點

- `react-src/src/lib/` — 新增 `playerProfile.ts` 與 `playerProfile.test.ts`
- `react-src/src/context/AppContext.tsx` › `AppContextValue`、`AppProvider` — 新增玩家欄位與操作
- `react-src/src/components/` — 新增 `LevelCell.tsx`
- `react-src/src/styles.css` — 新增不足時的樣式

## 驗收

### 指令驗收

1. `npm run typecheck && npm run test` — 失敗 0；新增測試涵蓋：
   - 以 `fetch` 模擬回應：用你提供格式的陣列（含 `board` 為 `forging`、`score` 115 與非技能的 `total`、`party`）解析出 `forging` 115 且忽略非技能項目
   - `{}`、非陣列、陣列但沒有任何技能項目、HTTP 500、`fetch` 丟錯，五種情形都判為失敗，且舊資料不變
   - 成功合併只覆蓋回應有的技能，沒回應的技能（含手動值）保留
   - 60 秒內第二次更新被擋，60 秒後（模擬時間）可再更新
   - `player.profiles` 損毀（型別錯、技能名稱不在清單、等級為負或小數、`active` 指向不存在的玩家）時被清理，第 11 個命名玩家被拒，`manual` 不能刪
2. `npm run build` — 建置成功

### 人工驗收

1. `npm run dev` → 開任一頁 → 瀏覽器開發者工具 Application → Local Storage
   預期：沒有任何操作時不出現 `player.profiles`，或出現且內容為只含 `manual` 的合法 JSON（兩者皆可，頁面不得因它報錯）
2. 本任務尚無畫面入口可新增玩家，`LevelCell` 的視覺驗收併入 forging1 的人工驗收

## 設計決策

- 從排行榜 API 抓取技能等級，只在使用者手動點擊時請求，並把上次抓取記錄存 localStorage
- 玩家切換：最多 10 人，內建「手動」；`player.profiles` 為 `{ active, players }`，玩家為 `{ name, skills, fetchedAt }`
- 更新失敗一律視為失敗、保留舊資料；成功才覆蓋有回應的技能；60 秒冷卻
- 等級不足只變色，不加文字
- 玩家技能是唯一持久化的項目，其餘介面狀態不持久化
- 19 項技能中，六項戰鬥技能不用於製作與採集
