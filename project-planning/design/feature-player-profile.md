---
keywords: [玩家設定, 玩家技能, playerskills, 技能等級匯入, 玩家切換, 更新失敗, 等級不足變色, player.profiles]
updated: 2026-12-08
---

# 玩家技能設定

## 需求

製作公式的成功率與可製作與否取決於玩家的製作技能等級，Equipment 頁也要輸入戰鬥技能等級。
使用者要能從遊戲排行榜抓取自己的技能等級（新增玩家時抓第一次，之後手動點擊更新），記住上次抓取的結果，
並能在多個玩家之間切換，讓計算頁與 Equipment 頁都用同一份等級資料。

## 使用者故事

- 身為玩家，我要輸入角色名稱並按更新就取得所有技能等級，以便不用逐項手填
- 身為玩家，我要在計算頁一眼看出哪些公式我的等級還不夠，以便只看做得出來的
- 身為玩家，我要在多個角色之間切換，以便替不同角色算損益
- 身為玩家，我要在抓不到資料時仍能手動填等級，以便不被排行榜限制

## 範圍

- 做：玩家清單（含內建「手動」）、新增玩家時的第一次抓取、手動更新按鈕、技能等級手動修改、切換、localStorage 保存、等級不足變色、提供等級給成功率計算與 Equipment
- 不做：定時抓取，以及新增玩家以外的自動抓取（使用者要求手動點擊）
- 不做：技能等級以外的排行榜項目（total、total_xp、skill_quest、br_s_p、br_s_d、party、cathedral）
- 不做：玩家技能以外的任何狀態持久化（使用者指示本次僅添加玩家技能等級相關內容）

## 設計

**資料來源**：`https://rpg-de2.mo.ee/playerskills?n={玩家名稱}`。回傳 JSON 陣列，每筆
`{ player, board, score, position, last_score, last_position }`；`board` 等於技能名稱的那筆，
`score` 為該技能等級（使用者說明可從排行榜獲取玩家等級資訊）。查無玩家回傳 `{}`。
來源：使用者提供的回覆樣本；2026-12-06 於 dev server 以測試名稱實測，HTTP 200、回傳 `{}`，
且從另一個網域（`https://example.com`）發起的 `fetch` 成功（已實測，資料來源：releaseJs 外）。
靜態站可直接抓，不需要代理。

**技能清單**（19 項，取自回覆樣本的 `board`）：

| 類別 | 技能 | 用途 |
|---|---|---|
| 戰鬥（6） | health、accuracy、strength、defense、magic、archery | Equipment 的「我的數值」；不用於製作與採集 |
| 製作（8） | forging、jewelry、fletching、wizardry、carpentry、alchemy、cooking、breeding | 製作公式的成功率與等級需求 |
| 採集（5） | woodcutting、mining、fishing、farming、fungiculture | 採集頁的成功率；fungiculture 同時是製作 |

**公式需求欄位對應的技能**：

| 欄位 | 技能 | 來源 |
|---|---|---|
| `FORGE_FORMULAS` 的 `level` | forging | 遊戲端 `Forge.available_formulas` 以 `forging.current` 比對（已實測，releaseJs 內，7649） |
| `FORGE_FORMULAS` 的 `fletching_level` | fletching | 同上 |
| `FORGE_FORMULAS` 的 `wizardry_level` | wizardry | 同上 |
| `KETTLE_FORMULAS` 的 `cooking_level`、`alchemy_level` | cooking、alchemy | 遊戲端 `Kettle.calculate_chance`（已實測，releaseJs 內，7649） |
| `ALCHEMY_TABLE_FORMULAS` 的 `alchemy_level` | alchemy | 遊戲端 `AlchemyTable.calculate_chance`（同上） |
| `object_base` results 的 `skill` | 該欄位自帶技能名稱 | 見 feature-craft-recipes |
| `CARPENTRY_FORMULAS` 的 `level`、`FLETCHING_FORMULAS` 的 `level`、寵物的 `breeding_level` | carpentry、fletching、breeding | 依欄位所屬系統（採用的對應，沒有遊戲端程式佐證） |

**儲存**：localStorage 的 `player.profiles`，內容為 `{ active, players }`。`players` 是陣列，
每個玩家 `{ name, skills, fetchedAt, xp? }`（`skills` 為技能名稱到等級的對照，`fetchedAt` 為毫秒時間戳或 `null`；
`xp` 只在填過目前經驗時存在，為技能名稱到 `{ xp, level }` 的對照，`level` 是保存當下的技能等級或 `null`，
用法見 [feature-skill-training.md](feature-skill-training.md)）。
內建玩家「手動」（`name` 固定為 `manual`）永遠存在、不可刪除、沒有更新按鈕；其他玩家最多 10 人。
讀回時驗證：型別不符、技能名稱不在清單內、等級不是非負整數的項目一律丟棄，`active` 指向不存在的玩家時退回 `manual`。
localStorage 不可用時不報錯，等級只在本次頁面存活。

**更新**：新增玩家成功時自動請求一次，之後按鈕觸發才請求。同一個玩家 60 秒內不重複請求（以最近一次嘗試起算，成功與失敗都算；只存在記憶體）。
成功條件是回應為陣列且至少有一筆 `board` 對到技能清單。成功時只覆蓋回應有的技能，沒回應的技能保留原值
（包含手動值），並更新 `fetchedAt`。網路錯誤、HTTP 非 2xx、回應為 `{}`、不是陣列、一個技能都沒對到，一律視為失敗：
畫面顯示「更新失敗」，舊資料不動，失敗細節只寫 console。

**手動修改**：任何玩家（含手動）的技能等級都能直接修改，寫回該玩家。空白代表沒有資料。

**切換與顯示**：側欄頂端（語言選單下方）放玩家下拉、更新按鈕與「上次更新」時間；下拉選項含「手動」、各玩家、「新增玩家」、「刪除目前玩家」。
畫面佈局見 [ui-sidebar-menu.md](ui-sidebar-menu.md)。

**等級不足變色**：公式需求等級的欄位，目前玩家該技能等級低於需求時，數字改用警示色（`--danger`），
不加任何文字，也不加 `title`。沒有選到玩家（只有「手動」且該技能空白）或該技能沒有資料時不變色。

**提供給其他功能**：計算頁的成功率用目前玩家的技能等級（見 [feature-craft-recipes.md](feature-craft-recipes.md)）；
Equipment 的「我的數值」六格讀寫目前玩家的戰鬥技能（見 [ui-equipment.md](ui-equipment.md)）。

## 決策紀錄

- `2026-12-06` 選用 從排行榜 API 抓取技能等級，只在使用者手動點擊時請求，並把上次抓取記錄存 localStorage（使用者要求）
- `2026-12-06` 選用 玩家切換功能（使用者要求評估提供）；採用側欄下拉，最多 10 人，內建「手動」
- `2026-12-06` 選用 更新失敗一律顯示「更新失敗」（使用者指定；不再區分查無資料）
- `2026-12-06` 選用 等級不足只變色，不加文字（使用者指定）
- `2026-12-06` 選用 六項戰鬥技能不用於製作與採集（使用者指定「equipment 所填的 6 項技能為戰鬥用技能，從探索項目裡排除」）
- `2026-12-06` 選用 玩家技能是本次唯一持久化的項目，其餘介面狀態不持久化（使用者指定）
- `2026-12-06` 選用 60 秒冷卻、成功才覆蓋有回應的技能、失敗保留舊資料
- `2026-12-06` 選用 `player.profiles` 結構為 `{ active, players }`，玩家為 `{ name, skills, fetchedAt }`，內建「手動」（`manual`）不可刪除、沒有更新按鈕
- `2026-12-08` 選用 `player.profiles` 的玩家加選填的 `xp`，存技能練功的目前經驗
- `2026-12-08` 推翻「只在使用者手動點擊時請求」，改為新增玩家時自動做第一次抓取，之後仍手動（使用者要求）
