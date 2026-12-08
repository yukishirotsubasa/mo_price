---
keywords: [Equipment, EquipmentPage, 玩家數值, 裝備狀態, 已存配裝, 需求勾選器, 套裝, 顯示未附魔]
updated: 2026-12-08
---

# Equipment 畫面

## 畫面用途

在側欄「Emulator」分類下的頁面。使用者輸入自己的數值過濾裝備、挑出一套，查看換算後的戰鬥數值並存檔。
功能設計見 [feature-equipment-loadout.md](feature-equipment-loadout.md)。

## 區塊

單欄，由上而下依序為（除已存配裝外，各區塊沒有標題文字）：

| 區塊 | 內容 | 來源資料 |
|---|---|---|
| 已存配裝（Saved loadouts） | 名稱輸入與 Save；已存清單附 Load、Delete；分享代碼（唯讀）、Copy code、Copy link、貼上代碼與 Apply | localStorage、目前配裝 |
| 裝備狀態 | Accuracy、Strength、Defense、Magic、Archery、Speed 六格：大字總和，後接小字 `= 玩家數值 + 裝備加成 (換算前)` | 我的數值＋目前配裝 |
| 已裝備 | 右上 Unequip all；部位、圖示、名稱、Unequip 四欄，每個可配裝部位一列 | 目前配裝 |
| 我的數值 | Health、Accuracy、Strength、Defense、Magic、Archery 六張卡片：卡片上緣是數值名稱，同一列右側為該欄的需求勾選器（預設勾選），下方為數字輸入（寬 50px）；卡片有邊框與底色，彼此分隔 | 目前玩家的戰鬥技能（見 [feature-player-profile.md](feature-player-profile.md)），輸入會寫回該玩家 |
| 裝備表（item list） | 上方一列：部位下拉（全部之後為 `box`）、「隱藏 wiki price 為 1」勾選器（預設勾）、「顯示未附魔」勾選器（預設不勾）；表有圖示、名稱、部位、需求、Aim／Power／Armor／Magic／Archery／Speed、穿上或卸下按鈕，並有搜尋、排序、欄位開關。選 `box` 時改列收納箱：箱子圖示、箱名、箱內裝備圖示、需求、合計數值、穿上或卸下 | 過濾後的 `item_base` |

- 沒有玩家視覺預覽。
- 裝備表的需求欄以文字列出該裝備所有 `min_*`；排序只看其中最高的數值（沒有需求的排在最後），搜尋仍比對顯示文字。已穿的裝備按鈕為主色並顯示「卸下」。
- 我的數值排在裝備表正上方，方便一邊取消勾選一邊看過濾結果。

## 互動流程

1. 輸入數值 → 裝備表隱藏任一 `min_*` 高於該值的裝備；清空欄位恢復；裝備狀態的總和同步更新；數值同時寫回目前玩家，切換玩家或在側欄更新技能後這六格跟著變
2. 取消勾選某欄 → 該欄不再列入「必須有需求」的判斷；全部取消則不做需求過濾
3. 選部位（裝備表上方）→ 裝備表只留該部位
4. 點裝備表的穿上 → 該部位換成這件；再點同一件則卸下
5. 穿上雙手武器 → right hand 已穿的物品被移除，right hand 的裝備表按鈕停用並顯示提示
6. Save → 以名稱存下目前配裝（同名覆蓋）；Load → 還原；Delete → 刪除
7. Copy code／Copy link → 複製分享字串或連結；貼上代碼後 Apply → 還原該配裝
8. 部位下拉選 `box` → 表改列收納箱；按穿上換上整套，再按一次卸下整套
9. 切換兩個隱藏勾選器 → 裝備表與套裝表即時更新
10. 任何穿脫都自動寫入 `equipment.current`，重新整理後還原

## 狀態

| 狀態 | 觸發條件 | 畫面呈現 |
|---|---|---|
| 初始 | 未穿任何裝備 | 各格為 `玩家數值 = 玩家數值 + 0 (0)`，Speed 為 0；已裝備各列為 `-` |
| 載入中 | release 資料載入中 | 走全站共用的 Loading 呈現 |
| 空結果 | 過濾或搜尋後沒有裝備 | 表格顯示無資料，計數為 `0 / 0` |
| 雙手武器 | 已穿雙手武器 | 已裝備表 right hand 列顯示 Disabled by the equipped two-handed weapon |
| 無存檔 | 沒有任何命名存檔 | 顯示 No saved loadouts |
| 錯誤 | 貼上的代碼無法解析 | 分享區下方顯示 Invalid code! |

release 資料載入失敗時走全站共用的錯誤呈現，本頁不另外處理。

## 導航

- 從側欄 Emulator 分類 → Equipment 進入；直接輸入 `#/equipment`（或帶 `?eq=` 的分享連結）進入時 Emulator 預設展開
- 沒有前往其他畫面的出口

## 決策紀錄

- `2026-12-05` 選用 側欄 Emulator 分類新增 Equipment 頁；頁面不顯示玩家視覺外觀，只顯示裝備圖示
- `2026-12-05` 選用 版面改為全直條式，順序為 Saved loadouts、Your stats、Equipment status、Equipped、item list
- `2026-12-05` 選用 部位過濾器移到 item list 上方
- `2026-12-05` 選用 我的數值各輸入框寬度 50
- `2026-12-05` 推翻「版面順序 Saved loadouts、Your stats、Equipment status、Equipped、item list」，改為 Saved loadouts、Equipment status、Equipped、Your stats、item list
- `2026-12-05` 選用 Your stats、Equipment status、Equipped 三個標題文字移除（連同本輪新增的翻譯）
- `2026-12-05` 選用 需求勾選器移到各數值標題旁，每個數值自成一張卡片以區隔
- `2026-12-05` 選用 裝備表需求欄只依最高需求數值排序
- `2026-12-06` 選用 「我的數值」改由目前玩家供應（見 feature-player-profile.md）；需求勾選器與部位篩選不持久化
- `2026-12-08` 選用 部位下拉加「套裝」選項；兩個隱藏條件的勾選器放在部位下拉同一列
- `2026-12-08` 選用 套裝選項顯示為 `box`、不套用翻譯，排在全部的下一項
