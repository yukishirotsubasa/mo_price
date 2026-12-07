---
keywords: [塔, Tower, towerMonsters, Bonus Exp, next_cathedral_npc_id, 戰鬥經驗]
updated: 2026-12-08
---

# 塔怪物資料

## 需求

要一個計算戰鬥經驗值的功能。第一步是把 Nature Tower、Ice Tower、Fire Tower 的怪物數值與額外經驗列出來。

## 使用者故事

- 身為玩家，我要看每座塔的怪物數值與額外經驗，以便評估打塔的經驗收益
- 身為玩家，我要看整座塔的總生命與總額外經驗，以便不用自己加總

## 範圍

- 做：列出 Nature、Ice、Fire 三座塔的怪物與合計
- 不做：Cathedral（未列入需求；7649 版的 Cathedral 怪物沒有 `additional_xp`）

## 設計

- 來源：`window.Tower.start_monster` 給各塔第一層的 npc id，沿 `npc_base[].params.next_cathedral_npc_id` 串出樓層順序。`npc_base` 沒有塔名標示，id 也不一定連號
- 塔名取 `window.Tower.obj_names`；額外經驗取 `params.additional_xp`
- 合計範圍是第 1 層到使用者選的層（預設最後一層），依塔內序號，與表格排序無關
- 總生命永遠不含整座塔的最後一隻（出口的門）；總額外經驗把範圍內全部加總
- 7649 版的樓層數（含門）與總額外經驗：Nature 45／17,600、Ice 66／88,250、Fire 89／216,000（`react-src/src/lib/tower.test.ts`）

## 決策紀錄

- `2026-12-08` 選用 列三座塔的怪物表，欄位 id、image、health、acc、str、def、Bonus Exp（使用者指定）
- `2026-12-08` 推翻「id 欄列怪物的 npc 編號」，改為列塔內序號（使用者指定）
- `2026-12-08` 選用 total health 不計最後一隻（如門），另顯示 total bonus exp（使用者指定）
- `2026-12-08` 選用 可選算到第幾層，預設最後一列，合計只算到該層（使用者提出）
