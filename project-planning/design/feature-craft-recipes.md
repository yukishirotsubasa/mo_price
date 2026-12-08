---
keywords: [配方轉換層, object_base, results, craft, gather, 成功率, next, 期望經驗, we_only, Jewelry, Alchemy, Kettle]
updated: 2026-12-08
---

# 製作與採集配方

## 需求

Jewelry、Alchemy、Cooking、Wizardry 等製作，以及 woodcutting、mining、fishing、farming、fungiculture 的採集，
配方都在 `object_base` 裡，目前沒有任何計算頁。使用者要為這些配方看到每次動作的期望成本、期望產值、
利潤與期望經驗，成功率要隨玩家的技能等級變化。

## 使用者故事

- 身為玩家，我要在各製作技能頁看到每個配方做一次的淨利與期望經驗，以便挑要做的配方
- 身為玩家，我要成功率依我的技能等級算出來，以便結果貼近我的角色
- 身為玩家，我要在採集頁看到每次採集的期望產值與期望經驗，以便比較採集點

## 範圍

- 做：把 `object_base[i].params.results[]` 轉成統一的配方格式（含成功率、依序抽、期望值、期望經驗）
- 做：craft 頁 Jewelry、Fletching、Alchemy、Cooking、Wizardry、Fungiculture；gather 頁 woodcutting、mining、fishing、farming、mushroom
- 做：Fungiculture 頁含孢子種植（24 種孢子長成蘑菇），可用開關分開看製作與種植
- 做：forging Furnace 頁放 Furnace、Magma Furnace 的冶煉表（23 筆）；Anvil 頁（`FORGE_FORMULAS`）提供技能種類過濾
- 不做：Breeding 祭壇配方（使用者指示本輪不做）
- 不做：`health` 技能的寶箱掉落表（與製作無關）
- 不做：farming 的 `damage`、`damage_chance`（使用者指示不使用）
- 不做：`duration` 與每小時收益（使用者指示不算每小時）
- 不做：活動限定內容 `we_only`（使用者指示：活動期間限定、非常駐，不在公式裡顯示與計算）

## 設計

**資料位置**（已實測，資料來源：releaseJs 內，2026-12-06 於 dev server 讀 `window.object_base`，版本 7649）：每個物件的 `params.results[]`，
每筆 `{ skill, requires, continuous, returns[] }`；`returns[]` 每項有 `id`、`level`、`base_chance`、`max_chance`（部分有）、`next`、`duration`、`xp`，
製作類另有 `consumes[]`（`{ id, count }`），fungiculture 的 24 筆另有 `count`。

| 技能 | 物件（`object_base` 索引） | results 筆數 | 頁面 |
|---|---|---|---|
| forging | Furnace（35）14、Magma Furnace（1095）9 | 23 | craft/forging Furnace |
| jewelry | Furnace 192、Inventory（42）41、Magma Furnace 2 | 235 | craft/Jewelry |
| alchemy | Alchemy Table（656）173、Kettle（438）11、Furnace 4、Water Well（46）4 | 192 | craft/Alchemy |
| cooking | Campfire（16）75、Kettle 43 | 118 | craft/Cooking |
| wizardry | 各元素祭壇（432–436、524、525、679） | 29 | craft/Wizardry |
| fungiculture（製作） | Inventory 24 | 24 | craft/Fungiculture |
| woodcutting | 16 個樹木物件 | 16 | gather/woodcutting |
| mining | 57 個礦物物件 | 57 | gather/mining |
| fishing | 26 個釣具物件 | 26 | gather/fishing |
| farming | 54 個物件 | 54 | gather/farming |
| fungiculture（採集） | 24 個蘑菇物件 | 24 | gather/mushroom |

Alchemy Table 與 Kettle 的筆數與 `ALCHEMY_TABLE_FORMULAS`（173）、`KETTLE_FORMULAS`（54 = 11 + 43）一致，所以這兩張表不另外讀，一律以 `object_base` 為單一來源。
Fletching 例外：沒有 `fletching` 技能出現在 `object_base`，它用 `FLETCHING_FORMULAS`（155 筆，欄位 `item_id`、`level`、`chance`、`pattern`），成功率固定。
`pattern` 為 3 個材料 id，不含數量欄位，每個材料算 1 個。

**成功率**（遊戲端 `Kettle.calculate_chance`、`AlchemyTable.calculate_chance` 已實測，releaseJs 內；其餘兩種由使用者指定）：

| 欄位組合 | 成功率 |
|---|---|
| `base_chance` 與 `max_chance` | `min(base_chance + (技能等級 − 該 return 的 level) ÷ 100, max_chance)` |
| 只有 `base_chance` | `min(base_chance + (技能等級 − level) ÷ 100, 1)` |
| 只有 `chance` | 固定值 |

算出的成功率限制在 0 以上（技能等級低於需求時算式可能為負，顯示與計算都以 0% 為下限）。
技能等級取自目前玩家（見 [feature-player-profile.md](feature-player-profile.md)）。沒有選玩家或該技能沒資料時，以 `技能等級 = level` 計算，
也就是顯示 `base_chance`；成功率欄在有 `max_chance` 且大於 base 時顯示 `base~max`，否則顯示單一值。

**依序抽**：同一個 result 的 `returns[]` 依序擲，前一項沒中才輪到下一項（使用者確認；7649 版 Alchemy Table、Furnace、採集物件的 `next` 都是「除最後一項外皆為 true」）。
第 i 項的實際機率 = 前面各項失敗率的連乘 × 第 i 項成功率。

**每次動作的算法（object_base 與 Fletching 之外的 craft 頁）**：

| 欄位 | 定義 |
|---|---|
| 材料成本 | `consumes` 各項 `getMaterialPrice × count` 加總；`requires` 視為不消耗，不計成本；`requires_one_from` 視為工具，忽略 |
| 期望產值 | Σ 實際機率 × `getItemSellPrice(id)` × 產出數量（`count`，沒有則 1） |
| 淨利 | 期望產值 − 材料成本（沒有成功時材料全部消失） |
| 期望經驗 | Σ 實際機率 × `xp`（成功產出物品才有經驗，使用者說明） |
| 每經驗花費 | 淨利 ÷ 期望經驗；淨利為空值或期望經驗為 0 顯示 `—`（定義見 [feature-profit-calculation.md](feature-profit-calculation.md)） |

fungiculture 的 `count` 為產出數量：消耗 1 個蘑菇、成功時產出 2 個孢子（使用者確認）。
Fletching 與 Anvil 同屬公式型：期望成本是「成功一件」的材料成本 ÷ 成功率，期望經驗見 [feature-profit-calculation.md](feature-profit-calculation.md)。
兩種定義的每經驗花費數值相同（推導見 feature-profit-calculation）。

**Anvil 頁**（路徑 `anvil`，舊路徑 `forging-cost` 轉址）：`FORGE_FORMULAS` 以需求等級欄位區分技能，7649 版 1253 筆為 forging（`level`）709、fletching（`fletching_level`）210、wizardry（`wizardry_level`）334
（資料來源：releaseJs 內，2026-12-08 於 dev server 讀 `window.FORGE_FORMULAS`）。`chance` 為 0 的 6 筆（皆 forging、`only_smelt`）不列，表上 1247 列。
Anvil 與 Recycle（同樣來自 `FORGE_FORMULAS`）的工具列都有鍛造、製箭、巫術三個技能開關，可複選（彼此為或），再與利潤開關為且。箭矢在另一張 `FLETCHING_FORMULAS`（Fletching 頁），兩表成品不重複。

**孢子種植**（Fungiculture 頁，`plantingRecipes`）：孢子物品的 `params.fungiculture_id` 指向蘑菇物件（908–931），`min_fungiculture` 為需求等級
（資料來源：releaseJs 內，2026-12-08 於 dev server 讀 `window.item_base`、`window.object_base`，版本 7649，共 24 種）。
遊戲流程是 Sawdust（`item_base[4243]`）蓋成木屑田、澆水、撒孢子。每列消耗 1 個孢子、收 1 朵蘑菇（使用者確認），產出、成功率與經驗取自蘑菇物件，其餘欄位算法同製作類；木屑田可重複使用，不計成本。
工具列的「製作」`Make`、「添加孢子」`Add spore` 兩個開關彼此為或，再與利潤開關為且。

**採集頁**：沒有材料成本，所以沒有淨利與每經驗花費。每個 result 一列，期望產值與期望經驗同上；欄位含物件名稱、需求等級、產出（物品圖加各項自身的成功率）、期望產值、期望經驗。
需求等級欄顯示該列所有 return 的 `最低~最高`（相同則只顯示一個數字），玩家該技能等級低於最低需求才變色。
`requires_one_from` 的工具不顯示。排序為 `object_base` 索引再 results 順序。

**排除 `we_only`**：載入配方時直接丟掉 `we_only` 為 true 的 return，之後的任何計算與顯示都看不到它。
7649 版共 190 筆，分布在 woodcutting、mining、fishing 各物件的前兩個 return。

**頁面共用**：craft 與 gather 各用一個共用頁面元件，以技能參數區分，每頁各自註冊路由（見 [ui-sidebar-menu.md](ui-sidebar-menu.md)）。
等級不足的配方，需求等級欄用玩家設定的變色規則。價格來源徽章、缺價格處理、材料明細等沿用 [feature-profit-calculation.md](feature-profit-calculation.md)。

## 決策紀錄

- `2026-12-06` 選用 以 `object_base` 的 `results` 為製作與採集配方的單一來源，轉換成統一格式；Alchemy Table 與 Kettle 不再另讀 `*_FORMULAS`
- `2026-12-06` 選用 每個技能各自一頁（craft 與 gather 底下），共用同一個頁面元件（使用者提出多層選單後確認）
- `2026-12-06` 選用 成功率三種算法（使用者指定：只有 base_chance 者上限 100%、只有 chance 者為固定值）
- `2026-12-06` 選用 製作類配方以「每次動作」計算（淨利 = 期望產值 − 材料成本）；Fletching 與 Forging 為公式型，期望成本以成功一件計
- `2026-12-06` 選用 沒有玩家等級時以技能等級等於 return 的 `level` 計算，成功率欄在有 `max_chance` 且大於 base 時顯示 `base~max`
- `2026-12-06` 選用 成功率下限為 0
- `2026-12-06` 選用 採集頁需求等級欄顯示最低到最高，低於最低才變色
- `2026-12-06` 選用 returns 依序擲（使用者確認）；`requires` 不消耗（使用者指定）
- `2026-12-06` 選用 經驗成功才給；不算每小時（使用者指定）
- `2026-12-06` 選用 fungiculture 的 `count` 為產出數量（使用者確認）
- `2026-12-06` 選用 Forging 頁另開一張冶煉表放 object_base 的 23 筆，不與 `FORGE_FORMULAS` 列混在同一張表
- `2026-12-06` 否決 活動限定 `we_only` 的任何顯示與計算（使用者指定）；否決 Breeding 祭壇頁（使用者：本輪不做）；否決 farming 的 damage 欄位（使用者：不使用）
- `2026-12-06` 推翻「craft 頁顯示 ROI」，改為不提供 ROI 欄位，並在有淨利與期望經驗的 craft 頁加每經驗花費欄（使用者指定）
- `2026-12-08` 推翻「Forging 頁另開一張冶煉表」，改為獨立的「forging Furnace」頁（官方 key `forging`、`Furnace` 分開翻譯），選單排在 Anvil 下（使用者指定）
- `2026-12-08` 選用 Forging Cost 頁改名 `Anvil`，fletching、wizardry 公式留在該頁（使用者指定改名；回報指出這些技能出現在 Forging Cost 頁）
- `2026-12-08` 選用 Anvil 頁加技能種類過濾器（使用者指定）
- `2026-12-08` 選用 Recycle 頁加同一組技能種類過濾器（使用者指定）
- `2026-12-08` 推翻「Anvil 沿用 `forging-cost` 路徑」，改為新路徑 `anvil`（使用者指定）
- `2026-12-08` 選用 Fungiculture 頁加孢子種植列：只算孢子成本、收 1 朵（使用者確認）；未選 Sawdust 每次計入成本
- `2026-12-08` 選用 種植列與製作列同一張表加過濾開關；未選 同頁兩張表、同表不加開關
