# pages6 — npc / Pet / Monster Worth 三頁補齊缺少的欄位

## 目標

Wiki npc、Wiki Pet、Monster Worth 三頁的欄位數與順序都與舊版相同（各 11 欄）。

## 範圍

- 做：Wiki npc 在 `Magic` 之後、`Drops` 之前補 `Melee Block` / `Magic Block` / `Archery Block` 三欄，值取 `npc.temp.melee_block` / `npc.temp.magic_block` / `npc.temp.archery_block`，falsy 時留白（比照舊版 `js/tableGenerators/npcTable.js` 的 `npc.temp.melee_block ? npc.temp.melee_block : ''`）
- 做：Wiki Pet 在 `Insurance` 之後、`Likes` 之前補 `item id` / `level` 兩欄，值取 `pet.params.item_id` / `pet.params.level`
- 做：Monster Worth 在 `Defense` 之後、`drops` 之前補 `magic` / `Melee Block` / `Magic Block` / `Archery Block` 四欄，值與 falsy 處理同 Wiki npc
- 不做：三頁的排序與篩選邏輯（新舊版已一致）
- 不做：Monster Worth 重要掉落的紅字標示（新版已有對應樣式類別）

## 依賴

- `react-src/src/components/DataTable.tsx` › `DataTable` — 表格外殼
- `react-src/src/lib/calculations.ts` › `monsterWorthRows` — Monster Worth 的列資料，已帶整個 `monster` 物件，不需改

## 切入點

- `react-src/src/pages/Pages.tsx` › `WikiNpcPage`
- `react-src/src/pages/Pages.tsx` › `WikiPetsPage`
- `react-src/src/pages/Pages.tsx` › `MonsterWorthPage`

## 驗收

### 指令驗收

1. `grep -rn "archery_block" react-src/src` — 預期 2 行（`WikiNpcPage`、`MonsterWorthPage` 各 1 行）
   改前實測（2026-11-29，`745cf2a`；`react-src/` 尚未入版控，以工作樹為基準）：0 行
   - 本任務新增：`react-src/src/pages/Pages.tsx` 的 `WikiNpcPage` 與 `MonsterWorthPage` 各一處 `npc.temp?.archery_block` / `row.monster.temp?.archery_block`
2. `node node_modules/typescript/bin/tsc --noEmit` — 無錯誤
3. `npm run build` — 建置成功

### 人工驗收

1. `npm run dev` → 開 `#/npc`
   預期：11 欄，順序 `ID / Name / Health / Accuracy / Strength / Defense / Magic / Melee Block / Magic Block / Archery Block / Drops`
2. 開 `#/pet`
   預期：11 欄，順序 `ID / Image / Inventory / Breeding / Total Eat / Eats / Insurance / item id / level / Likes / XP`
3. 開 `#/monster-worth`
   預期：11 欄，順序 `Name / Health / Accuracy / Strength / Defense / magic / Melee Block / Magic Block / Archery Block / drops / worth`
4. 另開舊版 `index.html`，三頁各抽一列（取有 block 數值的怪物，例如在舊版 npc 頁用瀏覽器搜尋功能找出 Melee Block 欄非空的第一列）逐欄對照
   預期：新增的欄位值與舊版相同；舊版留白的格新版也留白
