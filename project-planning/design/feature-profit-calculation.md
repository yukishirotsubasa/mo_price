---
keywords: [損益計算, 利潤, 每經驗花費, 價格來源, 期望成本, 期望經驗, getMaterialPrice, getItemSellPrice, 就地調價, Recycle]
updated: 2026-12-08
---

# 損益計算

## 需求

Price Calculator 底下的成本頁（Forging、Carpentry、Enchant、Recycle、Breeding）目前只並排成本與售價，
使用者要自己心算賺多少。使用者要在表格直接看到利潤、看得出每個價格從哪來、
缺價格時不被誤導，也能就地修改價格。

## 使用者故事

- 身為玩家，我要在成本頁直接看到利潤並依它排序，以便找出值得做的項目
- 身為玩家，我要知道每個價格是自訂價、市價還是 wiki 估價，以便判斷結果可不可信
- 身為玩家，我要缺價格的列顯示 `—` 而不是被算成 0，以便不被假利潤誤導
- 身為玩家，我要在計算頁直接改某個材料或成品的價格，以便立刻看到結果變化
- 身為玩家，我要看到期望經驗，以便評估練技能的效率
- 身為玩家，我要在同時有利潤與經驗的表格看到每經驗花費（利潤 ÷ 經驗），以便比較不同配方練技能的划算程度

## 範圍

- 做：Forging、Carpentry、Enchant、Recycle、Breeding（寵物）加利潤相關欄位；價格來源徽章；缺價格處理；材料明細；就地調價；DataTable 的「只看有賺」「隱藏缺價格」「欄位預設隱藏」；期望經驗；價格層重構
- 做：Recycle 排除規則改版，且新舊兩站同步
- 不做：DataTable 匯出 CSV（使用者指示移除；市價頁的匯出 CSV 是另一個功能，見 ui-market-price）
- 不做：賺錢排行首頁（使用者指示）
- 不做：NPC 固定價的特殊處理（極少數道具，使用者指示不特別製作）
- 不做：ROI 欄位（使用者指示移除）
- 不做：每小時收益（使用者指示改為加算經驗值）
- 不做：Ctrl+K、排序與篩選等介面狀態的持久化（使用者指示）
- 不做：Firelord、MonsterWorth、Open Item、Key、Rare Key、Present、MOS Market 的版面改動（它們只受價格層重構影響）

## 設計

**價格優先序**（已存在的行為，來源：`priceStore.ts` 的 `getMaterialPrice`、`getItemSellPrice` 與 `views/explanation.html`）：

| 用途 | 優先序 |
|---|---|
| 材料、食物（買入） | 自訂價（第 4 欄）> 市場買價（第 2 欄）> wiki 價 ×100% |
| 成品、掉落物、開箱（賣出） | 自訂價 > 市場賣價（第 3 欄）> wiki 價 ×0.5（NPC 指定收購品項，即 `npc_base[].temp.content` 中 `spawn === true` 的物品 id）或 ×0.4（其餘） |

自訂價、市價與社群價的順序由使用者排列，wiki 價固定最後（見 feature-community-price）；上表是預設順序，社群價排在市價之後。

**價格來源**：每次取價同時回傳來源 `custom`、`market`、`community`、`base`（材料的 wiki 價）、`npc50`、`npc40`、`none`（以上都沒有、價格為 0）。
徽章用文字：自訂、市價、社群、Wiki、NPC 50%、NPC 40%、無價格（翻譯在各頁加字串時補）。徽章顯示在成品價與材料明細的單價旁，可點擊開啟就地調價。

**價格層**：計算函式為純函式，價格列由呼叫端傳入（取自 Context 的 `priceRows`），不在函式內讀 localStorage。
價格列建成以物品 id 為鍵的 `Map`；NPC 指定收購名單每份資料只算一次。頁面用 `useMemo` 依資料與價格列重算，
點選方案等無關的 state 變動不重算整張表。

**缺價格**：該列任一材料或成品的來源是 `none` 時，利潤與每經驗花費顯示 `—`，該列在「隱藏缺價格」開啟時被濾掉，
並且不得被「只看有賺」命中。

**計算定義**：

| 頁面 | 期望成本 | 售價 | 利潤 |
|---|---|---|---|
| Forging | 材料價 ÷ 成功率（現有欄位 `cost`） | `sellPrice` | 售價 − 期望成本 |
| Carpentry | 材料價（沒有失敗機制） | `sellPrice` | 售價 − 材料價 |
| Enchant | 所選方案的 `expectedCost` | `productPrice` | 售價 − 期望成本，隨方案切換 |
| Recycle | `price`（鍛造成品價） | `worth` | `worth − price`，欄名為差額 |
| Breeding | `cost` | 所選方案的 `totalValue` | 售價 − 成本，隨方案切換 |

利潤為正用綠色、為負用警示色，並加 ▲、▼ 符號，為 0 不上色。期望成本為 0（或不是有限數字）時利潤照算，不另外顯示報酬率。

**每經驗花費**：表格同時有經驗值欄（固定經驗或期望經驗皆算）與利潤欄時，多一欄「每經驗花費」，定義為每次嘗試的期望利潤 ÷ 每次嘗試的期望經驗。
利潤為空值、經驗為 0 或不是有限數字時顯示 `—`，排序排最後；顏色、符號與數字格式沿用利潤欄。

| 表格 | 利潤欄 | 經驗欄 | 每經驗花費 |
|---|---|---|---|
| Forging 公式表、Forging 冶煉表、Carpentry、Recycle（差額視同利潤） | 有 | 有 | 有 |
| Fletching、craft 的 Jewelry、Alchemy、Cooking、Wizardry、Fungiculture | 有 | 有 | 有 |
| Enchant、Breeding | 有 | 沒有 | 沒有 |
| gather 的五個採集頁 | 沒有（只有期望產值） | 有 | 沒有 |

兩種配方定義的算法：
- craft 技能頁（每次動作）：淨利 ÷ 期望經驗，兩者都是每次嘗試的期望值。
- Fletching（公式型，利潤為成功一件的利潤，成本已含失敗重做）：利潤 ÷ `FLETCHING_MATERIAL_XP` 加總（成功一件的經驗，不乘成功率）。
  推導：每次嘗試的期望利潤 = 成功率 × 公式型利潤，每次嘗試的期望經驗 = 成功率 × 成功一件的經驗，兩者相除成功率約掉，所以兩種算法的值相同；
  Fletching 不得用「利潤 ÷ 已乘成功率的期望經驗」，那會多除一次成功率。
- Forging 公式表（公式型，利潤為成功一件的利潤，但失敗仍拿一半經驗，成功率不會約掉）：成功率 × 利潤 ÷ 期望經驗（`forgeExpectedXp`，已含失敗的一半經驗）。
  每次嘗試的期望利潤 = 成功率 × 售價 − 材料價 = 成功率 × 利潤。
- Forging 冶煉表、Carpentry：淨利 ÷ 期望經驗（每次動作，沒有失敗拿經驗的設定）。
- Recycle：差額 ÷ 期望經驗；差額的 `worth` 已乘回收成功率，期望經驗也已乘回收成功率，兩者同為每次嘗試的期望值。

**材料明細**：Forging 與 Carpentry 的每一列可展開，列出材料、單價（含來源徽章）、數量、小計、佔比，花費最高的一項標出。

**就地調價**：點來源徽章開彈窗，欄位為市場買價、市場賣價、自訂價，沿用市價頁的寫入方式（`upsertPriceRow` 與 Context 的 `setPriceRows`），
儲存後所有計算立即重算。

**DataTable 擴充**：

| 項目 | 規則 |
|---|---|
| 「只看有賺」「隱藏缺價格」 | 工具列開關，預設關，不持久化；由頁面傳入判斷函式才會出現 |
| 欄位預設隱藏 | 頁面可指定哪幾欄預設隱藏；使用者用欄位選單改過後以既有的 `tableHiddenColumns:*` 為準 |

Enchant 與 Forging 的 Id、prod id 欄預設隱藏。

**期望經驗**：

| 來源 | 經驗值 | 期望經驗（每次嘗試） |
|---|---|---|
| `FORGE_FORMULAS` | 所有材料的 `FORGE_MATERIAL_XP[材料 id] × 數量` 加總 | 經驗 × (1 + 成功率) ÷ 2（失敗時拿一半） |
| `FLETCHING_FORMULAS` | `FLETCHING_MATERIAL_XP` 同樣加總 | 經驗 × 成功率 |
| Carpentry | `CARPENTRY_MATERIAL_XP` 同樣加總 | 經驗（沒有失敗機制） |
| Recycle | 產出材料的 `FORGE_MATERIAL_XP[材料 id] × 數量` 加總 | 回收成功率 × 經驗 |
| object_base、Kettle、Alchemy | 配方自帶的 `xp` | 依序抽的實際機率 × `xp`（見 feature-craft-recipes） |

材料不在對應的 `*_MATERIAL_XP` 表時視為 0。7649 版缺值：Forging 7059 個材料位置缺 1829 個（872 種）、Carpentry 297 個缺 12 個、
Fletching 465 個全有（已實測，releaseJs 內，2026-12-06）。經驗成功才拿是使用者說明（成功產出物品才有經驗；`FORGE_FORMULAS` 失敗拿一半，其他沒有此設定）。

**Carpentry 排除**：只在 Price Calculator 的成本計算排除沒有 `consumes`、或 `craftable` 為 false 的公式；Wiki 頁照常顯示。
7649 版兩個條件命中同樣 64 筆家具（已實測，releaseJs 內，2026-12-06）。

**Recycle 排除規則**：公式的 `only_smelt`、道具的 `params.no_smelt`、公式的 `no_smelt`，任一成立就不列。
`config/shared_lists.json` 的 `recycle.exceptionFormulaIds` 整個移除，新站與舊站（`js/recycleCost.js`）都不再讀它。
7649 版結果為 768 列（現況 879 列；公式 20 會重新出現）。
成功率沿用 `recycle_chance`，沒有就 50%；遊戲端 `Forge.recycle_open` 的顯示邏輯一致（已實測，releaseJs 內，7649）。
公式層級 `no_smelt` 的依據：遊戲端 `Forge.init` 建立可分解清單時跳過道具層級或公式層級 `no_smelt` 的公式（同上）。
沒有採用「同物品多公式只留編號最小」，試算顯示在公式層級 `no_smelt` 之後它不會多排任何一列。

## 決策紀錄

- `2026-12-06` 選用 利潤、期望經驗欄位與價格來源徽章；缺價格顯示 `—`
- `2026-12-06` 否決 賺錢排行首頁（使用者：不做）
- `2026-12-06` 否決 NPC 固定價特規（使用者：僅非常少數道具，不特別製作）
- `2026-12-06` 否決 每小時收益（使用者：不算每小時，加算經驗值）
- `2026-12-06` 選用 經驗規則：材料加總、`FORGE_FORMULAS` 失敗拿一半、其餘成功才拿、Recycle 為成功產出材料經驗總和（使用者說明）
- `2026-12-06` 選用 Carpentry 只在計算頁排除「沒有 consumes 或 craftable 為 false」，Wiki 頁不排除（使用者指定）
- `2026-12-06` 選用 Recycle 採規則「only_smelt、道具 no_smelt、公式 no_smelt」，拋棄 `exceptionFormulaIds`，新舊站同步（使用者指定）；否決 同物品只留編號最小的公式（使用者選擇 B）
- `2026-12-06` 選用 計算函式為純函式、價格列由呼叫端傳入；建價格 Map；頁面 useMemo
- `2026-12-06` 選用 缺 `*_MATERIAL_XP` 的材料視為 0
- `2026-12-06` 推翻「DataTable 匯出 CSV（UTF-8 含 BOM）」，改為 DataTable 不提供匯出（使用者指示移除）
- `2026-12-06` 選用 介面狀態不持久化（使用者指定）；說明頁不修改（使用者指定）
- `2026-12-06` 選用 各頁利潤定義如設計表（Forging 售價減材料價除成功率、Carpentry 售價減材料價、Enchant 與 Breeding 隨所選方案、Recycle 為差額）
- `2026-12-06` 選用 利潤為正用綠色、為負用警示色並加 ▲、▼ 符號，為 0 不上色
- `2026-12-06` 選用 徽章用文字（自訂、市價、Wiki、NPC 50%、NPC 40%、無價格），可點擊開就地調價；材料明細列出材料、單價、數量、小計、佔比並標出最高者
- `2026-12-06` 選用 Enchant 與 Forging 的 Id、prod id 欄預設隱藏；「只看有賺」「隱藏缺價格」預設關
- `2026-12-06` 選用 `FORGE_FORMULAS` 的 `level`、`fletching_level`、`wizardry_level` 分別對應 forging、fletching、wizardry 技能（依據見 feature-player-profile.md）
- `2026-12-06` 推翻「利潤與 ROI 並列」，改為不提供 ROI 欄位（使用者指示移除）
- `2026-12-06` 選用 表格同時有經驗值（固定或期望）與利潤時，多一欄每經驗花費 = 利潤 ÷ 經驗（使用者指定）
- `2026-12-06` 選用 已完成的 task（Forging 兩張表、Carpentry、Recycle）也要移除 ROI 並加每經驗花費欄，不修改 task 檔與狀態（使用者指定）；Recycle 的差額視同利潤
- `2026-12-06` 推翻「已完成的 task 不補每經驗花費欄」，改為 Forging 兩張表、Carpentry、Recycle 都有每經驗花費欄（使用者指定）
- `2026-12-06` 選用 每經驗花費的顏色、符號與數字格式沿用利潤欄；利潤與經驗以同一基準相除（Fletching 用成功一件的利潤除以成功一件的經驗）
- `2026-12-08` 選用 取價來源加入社群價，順序可由使用者排列（見 feature-community-price）
- `2026-12-08` 推翻「說明頁不修改」，說明頁併入社群價設定（使用者指定，見 ui-price-settings）
