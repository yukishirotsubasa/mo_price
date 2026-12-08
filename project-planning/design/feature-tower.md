---
keywords: [塔, Tower, towerMonsters, towerExp, Bonus Exp, next_cathedral_npc_id, 戰鬥經驗, 魔法經驗]
updated: 2026-12-08
---

# 塔怪物資料與經驗試算

## 需求

要一個計算戰鬥經驗值的功能：列出 Nature Tower、Ice Tower、Fire Tower 的怪物數值與額外經驗，並依玩家的能力值、戰鬥模式與法術試算打塔拿到的經驗。僅針對打怪，不計玩家受到的傷害。

## 使用者故事

- 身為玩家，我要看每座塔的怪物數值與額外經驗，以便評估打塔的經驗收益
- 身為玩家，我要看整座塔的總生命與總額外經驗，以便不用自己加總
- 身為玩家，我要填入能力值與法術，以便知道打到某一層各技能拿多少經驗

## 範圍

- 做：列出 Nature、Ice、Fire 三座塔的怪物與合計
- 做：近戰與魔法的經驗、施放次數試算
- 不做：顯示總時間
- 不做：弓箭、玩家受到的傷害（不在需求內）
- 不做：Cathedral（未列入需求；7649 版的 Cathedral 怪物沒有 `additional_xp`）

## 設計

- 來源：`window.Tower.start_monster` 給各塔第一層的 npc id，沿 `npc_base[].params.next_cathedral_npc_id` 串出樓層順序。`npc_base` 沒有塔名標示，id 也不一定連號
- 塔名取 `window.Tower.obj_names`；額外經驗取 `params.additional_xp`
- 合計範圍是第 1 層到使用者選的層（預設最後一層），依塔內序號，與表格排序無關
- 總生命永遠不含整座塔的最後一隻（出口的門）；總額外經驗把範圍內全部加總
- 7649 版的樓層數（含門）與總額外經驗：Nature 45／17,600、Ice 66／88,250、Fire 89／216,000（`react-src/src/lib/tower.test.ts`）

### 經驗規則（使用者提供的遊戲規則）

- 戰鬥模式五選一，每 1 點近戰傷害給的經驗：

| 模式 | accuracy | strength | defense | health |
|---|---|---|---|---|
| controlled | 2/3 | 2/3 | 2/3 | 1 |
| accurate | 2 | | | 1 |
| aggressive | | 2 | | 1 |
| defensive | | | 2 | 1 |
| cordial | | | | 2 |

- 傷害以怪物 health 為上限；魔法造成的傷害不給上述經驗
- Bonus Exp 按上表比例拆分，總額不放大（aggressive：strength 2/3、health 1/3）
- 魔法經驗是法術的 `params.xp`，只要施放就給
- 近戰固定 3 秒一次；最多 5 個法術、不可相同，各自獨立冷卻
- 能力值與冷卻減免由玩家填入；精準、力量、魔法都是遊戲面板的總值

### 計算方式（`react-src/src/lib/towerExp.ts`）

- 逐怪平均 DPS：擊殺秒數＝health ÷（近戰 DPS＋各法術 DPS）；health 依 DPS 占比分給近戰與魔法；施放次數＝秒數 ÷ 冷卻秒數，可為小數
- 近戰單下期望傷害：遊戲 `FIGHT.calculate_damage(力量總值, 精準總值, 怪 defense, melee_block)` 的期望值。參數對應依 wiki「Defense」引用的 2015 原始碼；期望值與函式本身以 `towerExp.test.ts` 對照
- 有效魔法 M＝面板 magic − 已選法術中最小的 `penetration` ＋ 該法術的 `penetration`。面板值＝floor(裝備 magic ÷ 1.2＋魔法等級＋已裝法術中最小的 `penetration`)（客戶端 `Toolbar.update_stats`，與 wiki「Effective magic」一致）；前提是遊戲內裝的法術與頁面選的相同
- 法術期望傷害＝`basic_damage` × 0.625 × min(1, M ÷ 怪 defense) × (1 − `magic_block`%)。25%–100% 均勻浮動與遞減比例只有 wiki 來源，未實測
- 冷卻秒數＝max(`cooldown` × (1 − 減免), `min_cooldown`) ÷ 1000（客戶端 `Player.client_use_magic`）
- 門不打；換層不花時間

## 決策紀錄

- `2026-12-08` 選用 列三座塔的怪物表，欄位 id、image、health、acc、str、def、Bonus Exp（使用者指定）
- `2026-12-08` 推翻「id 欄列怪物的 npc 編號」，改為列塔內序號（使用者指定）
- `2026-12-08` 選用 total health 不計最後一隻（如門），另顯示 total bonus exp（使用者指定）
- `2026-12-08` 選用 可選算到第幾層，預設最後一列，合計只算到該層（使用者提出）
- `2026-12-08` 選用 擊殺過程用平均 DPS 計算；未選 逐次事件模擬、隨機模擬
- `2026-12-08` 選用 Bonus Exp 只給經驗分配選定的一項（使用者指定）
- `2026-12-08` 選用 魔法只要施放就給經驗、近戰固定 3 秒一次（使用者提供）
- `2026-12-08` 選用 計算用的能力值由玩家填入，不依經驗分配加減能力值（使用者指定）
- `2026-12-08` 推翻「經驗分配四選一」，改為遊戲的五種戰鬥模式，補上原本遺漏的 controlled（使用者指出）
- `2026-12-08` 推翻「Bonus Exp 只給選定的一項」，改為與傷害經驗相同的分配方式、只按比例拆分（使用者指定）；未選 把 Bonus Exp 當成傷害乘倍率
- `2026-12-08` 推翻「魔法等級與裝備魔法分開填」，改為單一魔法欄位填遊戲面板值；未選 等級與裝備直接相加、不含 `penetration` 的有效值
- `2026-12-08` 否決 顯示總時間（使用者指定）
