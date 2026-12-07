---
keywords: [戰鬥等級, Combat Level, combatLevel, 模擬器, 技能等級試算]
updated: 2026-12-08
---

# 戰鬥等級試算

## 需求

依 <https://rpg-mo.fandom.com/wiki/Combat_Level> 的公式計算 Combat Level。使用者有設定技能等級時
預設自動填入，並可手動調整，查看調整後的 Combat Level。

## 使用者故事

- 身為玩家，我要看到目前技能換算出的 Combat Level，以便不用自己代公式
- 身為玩家，我要試著調整某項戰鬥技能，以便知道升級後 Combat Level 變多少

## 範圍

- 做：六項戰鬥技能的試算、帶入目前玩家的等級、與原值比較
- 不做：把試算值寫回玩家資料（修改等級走側欄「編輯等級」，見 [feature-player-profile.md](feature-player-profile.md)）
- 不做：裝備加成

## 設計

**公式**（`lib/combatLevel.ts`）：

- `CL = (accuracy + strength + defense + health) / 4 + magic / Dm + archery / Da`
- `Dm`：(accuracy + strength + defense + health + archery) / 4 大於 magic 時為 6，否則為 4
- `Da`：(accuracy + strength + defense + health + magic) / 4 大於 archery 時為 6，否則為 4

不取整，畫面最多顯示小數 2 位。公式來源是 2026-12-08 以網頁搜尋取得的該 wiki 頁摘要（原頁對自動抓取回
HTTP 402，沒有讀到原文）；兩個除數的門檻依使用者確認的結果修正（五項總和除以 4，不是平均）。

**與遊戲本體的關係**（版本 7649，`release_2026_1025.js`，搜尋 `combat_level` 與 `FIGHT.calculate_monster_level`）：
客戶端沒有玩家戰鬥等級的算式，玩家的值直接讀 `params.combat_level`（推測由伺服器計算，releaseJs 外）。
只有怪物的等級在客戶端計算：accuracy、strength、defense、health 的平均無條件捨去（已查原始碼，releaseJs 內）。
這條不能代表玩家公式，要核對只能比對遊戲畫面顯示的數字。

**資料**：預設值取目前玩家的六項戰鬥技能；沒有資料的技能輸入框留空、以 0 計。只有手動改過的欄位固定為
試算值，其餘跟著玩家資料更新。重設或切換玩家時丟棄試算值。

## 決策紀錄

- `2026-12-08` 選用 在 Emulator 分類新增頁面，帶入玩家技能等級並可手動調整（使用者要求）
- `2026-12-08` 選用 直接用 wiki 公式；未選 查 releaseJs 核對公式與進位
- `2026-12-08` 選用 試算值不寫回玩家資料、空白以 0 計、顯示到小數 2 位
- `2026-12-08` 推翻「除數門檻用其餘五項的平均」，改為五項總和除以 4（使用者確認）
