---
keywords: [Player Vision, Emulator, player-vision, PlayerVisionPage, 裝備表, 縮圖, Mimicry]
updated: 2026-12-05
---

# Player Vision 畫面

## 畫面用途

在側欄「Emulator」分類下的頁面。使用者在這裡組出玩家外觀、替部位染色、查看視覺對應的物品、
保存與分享配裝。功能設計見 [feature-player-vision.md](feature-player-vision.md)。

## 區塊

寬度大於 1100px 時為雙欄（左欄 300–380px），以下為單欄。

| 區塊 | 內容 | 來源資料 |
|---|---|---|
| 預覽 | 角色圖，2 倍；下方為三個隨機按鈕、Unequip all、Clear dye | 組圖結果 |
| 基礎外觀 | 性別、頭、Facial hair、Body、Pants 的下拉；列出目前 hash | 使用者輸入 |
| Share | 分享字串（唯讀）、Copy code、Copy link、貼上字串與 Apply | 分享字串 |
| Saved looks | 命名輸入與 Save；已存清單附 Load、Delete | localStorage |
| 裝備表 | 欄位、Visible、物品、Dye 四欄；每列一個部位，表頭 Visible 有總開關 | 目前裝備與染色 |
| 配件區塊 | 右下角，兩個頁籤：Equipment（預設）與 Mimicry；頁籤列下方有分隔線 | 見下 |
| Equipment 頁籤 | 部位分頁（含選項數）、物品名稱搜尋、Unequip、縮圖格；縮圖格有獨立捲軸，最高 60vh | 視覺選項清單 |
| Mimicry 頁籤 | NPC 名稱搜尋與計數、縮圖格（與 Equipment 同一種格子） | `npc_base` 中以 hash 組圖的 npc |

- 基礎外觀（頭、Body、Pants）的下拉：玩家可選的編號在前，之後接上兩個性別都選不到的編號（標紅，滑過顯示 Not selectable by players）；目前值是玩家選不到的值（含 Mimicry 複製來的 npc 外觀）時下拉框也標紅。Facial hair 只列該頭的可選鬍子，複製來的不可選值補在清單內標紅。Mimicry 縮圖不標紅。
- 裝備表沒有 Visual 欄（已直接移除，不是隱藏）。
- 裝備表 Dye 欄：未染色顯示 Dye 按鈕；已染色顯示色塊、Clear dye、色相與飽和度滑桿。
- 縮圖為 1.6 倍，內容是目前基礎外觀只穿該件、套用該部位目前的染色；滑過顯示物品名稱。
- 畫不出東西的視覺在縮圖格中淡化並以虛線框標示，滑過時附註 Nothing to draw。
- 縮圖格一次顯示 120 個，其餘以 Show more 展開。
- Mimicry 縮圖畫的是「點下去會得到的結果」，外觀相同的 npc 合併為一格，滑過列出全部 npc 名稱；目前配裝與該格相同時以選中樣式標示。

## 互動流程

1. 點縮圖 → 該部位裝備該視覺，並回到可見；雙手武器會同時清空 right hand
2. 取消裝備表某列的 Visible → 預覽不再畫該部位，列上的物品與染色仍保留
3. 點表頭 Visible → 已裝備的部位全部勾選或全部取消（見功能設計）
4. 按任一隨機按鈕 → 所有部位勾回可見
5. 輸入物品名稱 → 縮圖格只留名稱含關鍵字的視覺
6. Copy code／Copy link → 複製分享字串或連結；Apply → 套用貼上的字串
7. Save → 以名稱存下目前配裝；Load → 還原；Delete → 刪除
8. 切到 Mimicry → 點縮圖整套複製該 npc 的外觀：基礎外觀、各部位裝備與染色全部取代，沒穿的部位脫除、Visible 全部回到可見
9. 輸入 NPC 名稱 → Mimicry 縮圖格只留名稱（翻譯後或原文）含關鍵字的外觀

## 狀態

| 狀態 | 觸發條件 | 畫面呈現 |
|---|---|---|
| 初始 | 未存過配裝 | 男性預設外觀，沒有任何裝備；裝備表各列為 `-` |
| 還原 | 網址有 `?look=` 或 localStorage 有紀錄 | 還原該配裝；網址參數優先 |
| 載入中 | 穿戴圖尚未載完 | 預覽與縮圖區顯示 Loading images... |
| 空結果 | 搜尋後沒有符合的視覺 | 縮圖格為空，計數顯示 `0 / <該部位總數>` |
| 雙手武器 | 左手裝備了雙手武器 | right hand 分頁縮圖全部停用，顯示 Disabled by the equipped two-handed weapon |
| 空結果 | Mimicry 搜尋後沒有符合的外觀 | 縮圖格為空，計數顯示 `0 / <外觀總數>` |
| 錯誤 | 分享字串無法解析 | 字串區下方顯示 Invalid code! |
| 錯誤 | 單張穿戴圖載入失敗 | 該圖略過，其餘部位照常繪製 |

release 資料載入失敗時走全站共用的錯誤呈現，本頁不另外處理。

## 導航

- 從側欄 Emulator 分類 → Player Vision 進入；直接輸入 `#/player-vision` 進入時 Emulator 預設展開
- 沒有前往其他畫面的出口

## 決策紀錄

- `2026-12-05` 選用 側欄左側新增「Emulator」分類，底下一個「Player Vision」頁
- `2026-12-05` 選用 圖片縮小為原本的 40%
- `2026-12-05` 選用 右下角各部位預覽的圖再放大 2 倍
- `2026-12-05` 選用 裝備表去除 Visual 欄（去除，不用隱藏）
- `2026-12-05` 選用 配件區塊（右下角各部位預覽）使用獨自的 scroll bar
- `2026-12-05` 選用 裝備表在「欄位」與「物品」之間加 Visible 勾選欄，表頭另有總開關
- `2026-12-05` 選用 本輪 UI 新增文字照使用者確認的繁中／簡中對照加入翻譯檔
- `2026-12-05` 選用 玩家無法選擇的基礎外觀（頭、鬍子、身體、褲子欄位）標紅，Mimicry 不標
- `2026-12-05` 選用 下拉清單內直接列出玩家選不到的編號並標紅
- `2026-12-05` 選用 移除 Mimicry 的操作提示文字（連同翻譯）
- `2026-12-05` 選用 右下角配件區塊拆成 Equipment／Mimicry 兩個頁籤，Equipment 為原本內容、預設頁籤
