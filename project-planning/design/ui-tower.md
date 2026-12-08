---
keywords: [塔, Tower, TowerPage, TowerExpForm, tower, Emulator]
updated: 2026-12-08
---

# 塔頁

## 畫面用途

查看 Nature、Ice、Fire 三座塔的怪物數值、額外經驗與合計，並試算打到某一層的戰鬥經驗。

## 區塊

| 區塊 | 內容 | 來源資料 |
|---|---|---|
| 塔切換 | 三個塔名按鈕，一次顯示一座 | [feature-tower.md](feature-tower.md) |
| 試算表單 | 戰鬥模式、accuracy、strength、magic、cooldown (%)、5 個 magic slots 下拉（已選的不出現在其他格），各法術下方顯示施放次數 | 玩家輸入；法術清單來自 `window.Magic` |
| 怪物表 | 依樓層順序：Id（塔內序號，從 1 起）、圖片（滑過顯示怪物名）、health、accuracy、strength、defense、Bonus Exp；預設 Id 由小到大，可點欄名排序，沒有搜尋框與欄位開關。算到的層數小於最後一層時，範圍內的列上底色 | [feature-tower.md](feature-tower.md) |
| 合計列 | 貼在底部兩列。第一列：total health、total bonus exp、「樓層」輸入框（預設最後一層）；第二列：該戰鬥模式各技能的 experience、magic experience | [feature-tower.md](feature-tower.md) |

## 互動流程

1. 進入頁面 → 顯示 Nature Tower
2. 按塔名 → 換成該塔的表與合計，排序回到預設，算到層數回到最後一層；表單內容保留
3. 點某一列，或在「樓層」輸入數字 → 合計改為第 1 層到該層，兩者同步
4. 輸入框離開時，空白或超出範圍的值改回實際採用的層數

## 狀態

| 狀態 | 觸發條件 | 畫面呈現 |
|---|---|---|
| 初始 | 進入頁面 | Nature Tower，表單空白、戰鬥模式為 controlled；沒選法術時經驗照算 |
| 能力值未填齊 | accuracy、strength、magic 任一空白 | 施放次數不顯示；有選法術時各項經驗顯示 `—` |
| 載入中 | release 資料載入中 | 全站的載入提示 |
| 空結果 | 版本資料沒有 `window.Tower` | 表格顯示 `No data`，合計 0 |
| 錯誤 | release 資料載入失敗 | 全站的錯誤提示 |

## 導航

- 從側欄 Emulator 分類最下方的 Tower 進入，路徑 `#/tower`

## 決策紀錄

- `2026-12-08` 選用 放在模擬器分類最底下的 Tower 分頁（使用者指定）
- `2026-12-08` 選用 按鈕切換一次顯示一座塔；未選 三表由上到下、三欄並排
- `2026-12-08` 否決 搜尋框（使用者：不放搜尋框）
- `2026-12-08` 選用 預設以 Id 由小到大排序（使用者指定）
- `2026-12-08` 選用 點表格列與合計列數字輸入兩種方式都提供；未選 只做其中一種
- `2026-12-08` 選用 輸入框標籤用「樓層」（使用者指定）
- `2026-12-08` 否決 欄位開關按鈕（使用者：移除）
- `2026-12-08` 選用 Tower 與三座塔名用官方翻譯，不放進本地翻譯檔（使用者指出官方已有）
- `2026-12-08` 選用 試算放在塔頁、沿用「樓層」範圍
- `2026-12-08` 選用 欄位名稱用遊戲官方翻譯 key（`Fighting mode`、技能名、`cooldown`、`magic slots`、`experience`），不另做本地翻譯（使用者指定）
- `2026-12-08` 選用 total health 與 total bonus exp 排在「樓層」左方（使用者提出）
