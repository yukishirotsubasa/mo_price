---
keywords: [玩家數值配裝, Equipment, equipment-loadout, min_*, 需求過濾, 數值換算, EquipmentPage, equipment.ts]
updated: 2026-12-06
---

# 玩家數值配裝

## 需求

在側欄「Emulator」分類下新增 Equipment 頁，做玩家的數值配裝：依玩家自己的等級過濾穿得起的裝備，
挑好一套後統計裝備提供的 Accuracy、Strength、Defense、Magic、Archery（需要換算），並能存起來。
頁面要顯示裝備圖示，不需要顯示玩家視覺外觀。

## 使用者故事

- 身為玩家，我要輸入自己的 Health、Accuracy、Strength、Defense、Magic、Archery，以便隱藏我穿不了的裝備
- 身為玩家，我要只看「有等級需求」的裝備，並可依部位過濾，以便縮小挑選範圍
- 身為玩家，我要看到整套裝備換算後的戰鬥數值，以便比較配裝
- 身為玩家，我要把目前配裝存進瀏覽器，以便之後載入
- 身為玩家，我要把配裝分享成字串或連結，以便別人還原同一套

## 範圍

- 做：玩家數值輸入（空白不過濾）、需求過濾勾選器、部位過濾、命名存檔（localStorage）、分享字串與連結、換算統計
- 做：裝備圖示（沿用物品圖）
- 不做：玩家視覺外觀（使用者指示）；法術（slot 10）雖有數值，但不是穿在身上的裝備，不列入

## 設計

**資料來源**：`item_base[].params`。需求為 `min_health`、`min_accuracy`、`min_strength`、`min_defense`、
`min_magic`、`min_archery`；數值為 `aim`、`power`、`armor`、`magic`、`archery`、`speed`；部位為 `slot`。

**可配裝部位**（11 個，一部位一件）：head(0)、back(1)、body(2)、hands(5)、pants(11)、legs(6)、
left hand(4)、right hand(3)、necklace(7)、ring(8)、pet(12，物品為寵物，488 件有需求)。前 8 個與 Player Vision 的部位一致。
來源：dev server 執行期查 `item_base` 各 slot 的物品名稱與數值筆數（7 為項鍊、8 為戒指）；
`ArmorStand.num_categories` 只涵蓋前 8 個。

**過濾**（三者同時成立才顯示）：

| 過濾 | 規則 |
|---|---|
| 玩家數值 | 該欄有填，且裝備的 `min_*` 大於它 → 隱藏；欄位空白或裝備沒有該 `min_*` → 不過濾 |
| 需求過濾 | 每個數值標題旁一個勾選器，預設全勾。有勾選的欄位中，裝備至少要有其中一項 `min_*` 才顯示；全部取消勾選 → 不過濾 |
| 部位 | 下拉：全部或單一部位，選項為部位名稱（沿用遊戲部位名的翻譯，同名時補英文） |

**雙手武器**：`params.disable_slot === 3`（實測 116 件）穿上後 right hand 停用，並移除已穿的 right hand 物品。

**總和顯示**：每個戰鬥數值顯示 `總和 = 玩家數值 + 裝備加成 (換算前原值)`。總和為大字，等號後為小字。
玩家數值取自「我的數值」，空白當 0；Speed 沒有對應輸入，玩家數值固定為 0。Health 只用來過濾，不進總和。
「我的數值」六格（health、accuracy、strength、defense、magic、archery）讀寫目前玩家的戰鬥技能，
玩家的建立、更新與切換見 [feature-player-profile.md](feature-player-profile.md)；需求勾選與部位篩選不持久化。

**換算**（來源：release_2026_1025（7649）`Player.update_combat_attributes`，Grep 定位後讀相關行；
已實測：對照頁面輸出與手算，資料來源：releaseJs 內）。先把已穿物品的各欄位加總，再轉換：

| 顯示 | 裝備加成（換算後） | 換算前原值 |
|---|---|---|
| Accuracy | aim ÷ 2 | aim 加總 |
| Strength | power ÷ 2 | power 加總 |
| Defense | armor ÷ 3 | armor 加總 |
| Magic | magic（1:1） | magic 加總 |
| Archery | archery ÷ 2 | archery 加總 |
| Speed | min(round(speed ÷ 2) + 150, 180) | speed 加總 |

- 換算結果是「裝備提供的加成」；遊戲內另外加上玩家自己的技能等級，本頁以「我的數值」代入。
- Speed 不屬於使用者列的五項，但原始加總包含 speed，所以多顯示一格移動速度；完全沒有裝備時為 0，有任一件裝備時套用上表公式（含基礎 150）。
- 數值最多顯示兩位小數。

**分享**：字串格式 `EQ1/<部位>:<物品 id>,…`（空配裝為 `EQ1/`），只含配裝，不含玩家數值與過濾。連結為
`#/equipment?eq=<字串>`，開啟時優先於上次的 `equipment.current`。套用時丟棄不存在、不可配裝或部位不符的物品；
格式不符顯示 Invalid code!。

**存檔**：`equipment.current` 自動保存目前配裝；`equipment.saved` 為命名存檔（同名覆蓋）。
內容是 `部位 → 物品 id`，還原時丟棄不存在、不可配裝或部位不符的物品。

## 決策紀錄

- `2026-12-05` 選用 側欄 Emulator 分類新增 Equipment 頁（與 Player Vision 並列）
- `2026-12-05` 選用 換算公式取自 releaseJs（使用者授權本輪以最小範圍讀取）；未選 使用者自行提供公式、先以 1:1 暫代
- `2026-12-05` 選用 新增分享功能（使用者要求「嘗試添加」）；分享內容限配裝
- `2026-12-05` 選用 Speed 沒有裝備時為 0
- `2026-12-05` 選用 Equipment bonus 改名 Equipment status，顯示 `總和 = 玩家數值 + 裝備加成 (換算前原值)`，玩家數值沒有則當 0
- `2026-12-05` 推翻「寵物（slot 12）不列入可配裝部位」，改為列入，部位名稱 pet
- `2026-12-06` 選用 「我的數值」改由目前玩家供應並寫回該玩家（使用者要求玩家技能匯入對 Equipment 也有幫助）；需求勾選與部位篩選維持不持久化（使用者指定僅持久化玩家技能）
