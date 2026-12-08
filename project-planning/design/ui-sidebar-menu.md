---
keywords: [側邊欄, 多層選單, Sidebar, RouteItem, craft, gather, lottery, Price Calculator, 玩家下拉]
updated: 2026-12-08
---

# 側邊欄選單

## 畫面用途

全站導覽。使用者從這裡進入各頁、切換語言與主題、切換玩家與更新技能等級。僅針對 PC 瀏覽器設計。

## 區塊

| 區塊 | 內容 | 來源資料 |
|---|---|---|
| 語言與主題 | 語言下拉、主題切換按鈕（現有） | 全站設定 |
| 玩家 | 玩家下拉（手動、各玩家、新增玩家、刪除目前玩家）、更新按鈕、編輯等級按鈕、上次更新時間、更新失敗訊息 | [feature-player-profile.md](feature-player-profile.md) |
| 編輯等級彈窗 | 按編輯等級開啟，無標題、不分組，列出 19 項技能的數字輸入（技能名稱走翻譯），左右兩欄依固定順序排列，修改即寫回目前玩家 | 目前玩家的技能 |
| 頂層連結 | 版本比較、Wiki 價格比較 | 路由設定 |
| 選單樹 | Price Calculator、Wiki、Emulator 三個群組，群組內可再有子群組，皆可展開收合 | 路由設定 |
| 底部 | old website 連結、目前版本標籤 | 現有 |

**Price Calculator 選單樹**（路徑欄位的路徑沿用既有 hash，新頁為新路徑）：

| 項目 | 路徑 |
|---|---|
| 價格設定（子群組） | 說明與設定 `explanation`、Community Price `community-price`、我的價格 `market` |
| monster worth | `monster-worth` |
| lottery（子群組） | Open Item `open-item`、Key `key`、Rare Key `rare-key`、Present `present` |
| craft（子群組） | Anvil `anvil`、forging Furnace `forging-furnace`、Jewelry `craft-jewelry`、Fletching `craft-fletching`、Carpentry `carpentry-cost`、Alchemy `craft-alchemy`、Cooking `craft-cooking`、Wizardry `craft-wizardry`、Fungiculture `craft-fungiculture`、Enchanting `enchanting-cost`、Recycle `recycle`、Firelord Set `firelord-set` |
| gather（子群組） | woodcutting `gather-woodcutting`、mining `gather-mining`、fishing `gather-fishing`、farming `gather-farming`、fungiculture `gather-fungiculture` |
| Breeding | `breeding` |
| MOS Market | `mos-market` |

Wiki 群組內容不變。Emulator 群組：Player Vision `player-vision`、Equipment `equipment`、Combat Level `combat-level`、Tower `tower`。

## 互動流程

1. 點群組或子群組標題 → 展開或收合，可多層；同層可同時展開多個
2. 點選單項 → 切換頁面；每次換頁（含網址列、上一頁／下一頁）後，該頁的所有上層群組都會補展開，不收合使用者已展開的群組
3. 切換玩家 → 全站的成功率、等級變色與 Equipment 的「我的數值」同步改用該玩家
4. 按更新或新增玩家成功 → 向排行榜請求，成功更新「上次更新」，失敗顯示「更新失敗」
5. 按編輯等級 → 開彈窗，修改任一技能的數字即寫回目前玩家；清空代表沒有資料；Esc、關閉鈕或點彈窗外都會關閉

## 狀態

| 狀態 | 觸發條件 | 畫面呈現 |
|---|---|---|
| 初始 | 首次進入 | 群組全部收合，僅目前頁的上層群組展開；玩家為「手動」 |
| 載入中 | 更新請求中 | 更新按鈕停用 |
| 空結果 | 沒有任何已存玩家 | 下拉只有「手動」，更新按鈕停用 |
| 錯誤 | 更新失敗 | 顯示「更新失敗」，舊等級保留 |
| 冷卻 | 同一玩家 60 秒內再次按更新 | 更新按鈕停用 |

## 導航

- 已分享的連結不失效：路徑改名時舊路徑轉址（`forging-cost` → `anvil`）
- 選單樹的展開狀態不記住，重新整理後回到初始
- 沒有 Ctrl+K 頁面搜尋

## 決策紀錄

- `2026-12-06` 選用 側邊欄改為多層選單（使用者提出：Price Calculator 底下有 explanation、Market Price Integration、monster worth、lottery、craft，craft 底下有各技能分頁）
- `2026-12-06` 選用 選單樹內容如上；lottery 含 Open Item、Key、Rare Key、Present；craft 含 Enchanting、Recycle、Firelord Set
- `2026-12-06` 選用 既有 hash 路徑不變，選單層級只影響顯示
- `2026-12-06` 選用 技能等級的手動修改放在側欄「編輯等級」按鈕開啟的彈窗，沿用既有 `Modal` 元件
- `2026-12-06` 選用 編輯等級彈窗不顯示標題、不分戰鬥／製作／採集區塊；技能名稱可翻譯；左欄由上而下 accuracy、defense、health、woodcutting、mining、fishing、cooking、farming、alchemy、fungiculture，右欄由上而下 strength、magic、archery、forging、wizardry、fletching、jewelry、breeding、carpentry；點彈窗外可關閉（使用者指定）
- `2026-12-06` 選用 換頁後補展開新頁的上層群組（使用者指示修復）
- `2026-12-06` 選用 僅針對 PC 版，不做手機版（使用者指定）
- `2026-12-06` 否決 Ctrl+K 頁面搜尋（使用者：不做）
- `2026-12-06` 否決 選單展開狀態的持久化（使用者：其他持久化項目不進行）
- `2026-12-08` 選用 Emulator 群組最底下加 Tower（使用者指定）
- `2026-12-08` 選用 Price Calculator 群組在 Market Price Integration 後加 Community Price 與 Price Settings
- `2026-12-08` 選用 Price Calculator 底下建立「價格設定」子群組，放說明與設定、社群價格、我的價格（使用者指定）
- `2026-12-08` 選用 craft 群組的 Forging 改名 Anvil，其下加 forging Furnace（使用者指定）
- `2026-12-08` 推翻「既有 hash 路徑不變」於 Anvil 一頁：改為 `anvil`（使用者指定），舊路徑 `forging-cost` 轉址
- `2026-12-08` 推翻「gather 項目 mushroom」，改為 fungiculture（依技能名稱，使用者指定）；路徑 `gather-fungiculture`，舊路徑轉址
