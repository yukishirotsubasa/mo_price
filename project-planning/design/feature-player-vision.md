---
keywords: [玩家視覺配裝, Player Vision, 組圖, 染色, Visible, 分享字串, Mimicry, playerLook]
updated: 2026-12-05
---

# 玩家視覺配裝

## 需求

製作玩家的視覺配裝功能：使用者能在頁面上組出一個玩家角色圖，看到各部位實際會長什麼樣子，
並知道每個視覺對應哪些物品。不需要真的擁有物品，也不需要連線遊戲。

需要的能力：

- 自動亂數配裝，可查看各部位的視覺圖片所對應的物品名稱
- 手動配裝，每個部位顯示可選的視覺圖片
- 存到 localStorage
- 分享配裝字串
- 染色
- Mimicry：列出所有以 hash 組圖的 npc 外觀，點選即整套複製

## 使用者故事

- 身為玩家，我要隨機產生一套外觀，以便找靈感
- 身為玩家，我要逐部位挑選視覺並看到物品名稱，以便知道要去收集哪件物品
- 身為玩家，我要替每個部位染色，以便預覽配色
- 身為玩家，我要暫時隱藏某個部位而不移除裝備，以便比較有無該部位的樣子
- 身為玩家，我要把配裝存起來或分享字串給別人，以便之後或對方還原同一套外觀
- 身為玩家，我要一鍵複製某隻 npc 的整套外觀，以便在它的基礎上再改

## 範圍

- 做：靜態站立姿勢的角色圖（頭、鬍、身體、褲、披風、左右手、盾、武器、頭盔、靴子）
- 做：8 個會影響視覺的裝備部位（見「設計」）
- 做：手動配裝、三種隨機、染色、Visible 暫時隱藏、基礎外觀（性別／頭／鬍／身體／褲）
- 做：分享字串、localStorage 自動還原、命名存檔
- 做：Mimicry 頁籤（資料與 hash 解析見 [feature-npc-image.md](feature-npc-image.md)）
- 不做：走路、攻擊等動畫（使用者指示先不做）

## 設計

### 資料鏈

| 步驟 | 說明 |
|---|---|
| 物品 → 視覺 | `item_base[].params.slot` 是裝備部位，`params.visible` 是「部位 key → 編號」 |
| 視覺 → 圖片資訊 | 以部位與編號查 `BODY_PARTS`，得到 `img: {sheet, x, y, pos?}` |
| 圖片資訊 → 圖檔 | 以 `sheet` 查 `IMAGE_SHEET`，得到 `url` 與 tile 尺寸 |

資料來源是 `loadLatestReleaseData()` 載入的最新版 release（目前為 `release_2026_1025.js`，7649）。
`releaseData.ts` 因此多載入 `BODY_PARTS`、`GENDER_HEADS`、`GENDER_BODYS`、`GENDER_PANTS`、
`NO_HEAD_HELMETS`，也加進換版時清除的全域清單。

### 部位

只有 `ArmorStand.allowed_categories` 內的 `slot` 會影響視覺，其餘裝備不進清單。

| 部位 | `slot` | 寫入的 `visible` key |
|---|---|---|
| head | 0 | `helmet` |
| back | 1 | `cape` |
| body | 2 | `body` |
| hands | 5 | `hands` |
| pants | 11 | `pants` |
| legs | 6 | `boots` |
| left hand | 4 | `left_hand`、`right_hand`、`shield`、`weapon` |
| right hand | 3 | `right_hand`、`shield` |

- 沒有 `visible` 的 slot 3／4 物品（約 900 件）不進清單。
- 套用順序依上表由上而下，left hand 在 right hand 之前，兩者都寫 `right_hand` 時以盾為準。
- 雙手武器：`visible` 同時含 `shield`。穿上後 right hand 部位停用並清空。
- 選擇單位是「視覺」不是物品；同一組視覺常對應多件物品，名稱全部列出。

### 組圖

靜態站立姿勢，畫布 64×54，角色本體左上角固定在 (11, 11)。繪製順序：地面效果 → 披風 → 褲 → 靴 →
左手 → 右手 → 身體 → 頭 → 鬍 → 頭盔 → 盾 → 武器。

| 規則 | 內容 |
|---|---|
| 性別 | 由頭的編號是否在 `GENDER_HEADS[1]` 決定，女性優先取 `編號f` 的部位圖，沒有才退回原編號 |
| 頭盔隱藏頭部 | 頭盔編號在 `NO_HEAD_HELMETS` 時不畫頭與鬍；女性頭盔上移 1px（隱藏頭部的頭盔不套用） |
| `hands` 欄位 | 除以 126：商為 1 表示使用 `*_HANDS2` 分頁，餘數是該分頁的列偏移；女性固定走 `*_FEMALE` 分頁 |
| 預設外觀佔位 | `body` 為 190、`pants` 為 168 時改用基礎外觀，色碼一併失效 |
| 隱藏的部位 | 與未裝備相同處理，不寫入也不染色 |

hash 為 14 欄、空白分隔：head、facial_hair、body、pants、cape、left_hand、right_hand、shield、
weapon、helmet、boots、hands、ground_effect、gender。頁面左側顯示此 hash 供與遊戲比對。

### 染色

- 8 個部位都能染色；頭、鬍與左右手底圖不吃色碼。
- 色碼綁在物品上：該物品寫入的每個 `visible` 欄位都帶同一個顏色，後面的部位覆蓋前面。
- 色碼兩個值，各存 0–100 的整數：色相（3.6 度一階，角度 = 值 × 3.6 四捨五入）、飽和度。亮度固定 50，不可調。
- 合成：在暫存畫布畫原圖 → 疊飽和度 → 疊色相 → 以原圖作遮罩 → 蓋回主畫布。

### 隨機

| 按鈕 | 裝備 | 染色 | Visible |
|---|---|---|---|
| Random all | 隨機重抽 | 對重抽後的每個部位隨機 | 全部勾回 |
| Random equipment | 隨機重抽 | 清除 | 全部勾回 |
| Random dye | 不變 | 對目前已裝備的部位重抽 | 全部勾回 |

隨機不會抽到「畫不出東西」的視覺。判定方式：單穿該視覺、畫出來與空外觀逐像素相同。

### Visible

- 取消勾選：裝備與染色設定保留，只是不參與組圖；移除裝備才是真的卸下，之後要重新挑選。
- 重新挑選或移除某部位的裝備時，該部位自動回到可見。
- 表頭總開關：全部已裝備部位都可見時為勾選；任一取消即自動取消；點擊時全選或全取消；沒有任何裝備時停用。

### 分享字串與保存

| 項目 | 格式 |
|---|---|
| 無染色 | `PV1/<head>,<facialHair>,<body>,<pants>/<8 個部位>` |
| 有染色 | `PV2/…/<8 個部位>/<8 個染色>`，染色為 `色相.飽和度`，未染為 `-` |
| 有隱藏 | 在最後多一組 `H<數字>`，為依部位順序的位元遮罩；沒有隱藏時不輸出 |
| 部位 | 該部位寫入的 `visible` 值依上表順序以逗號相接，未寫入的欄位留空，未裝備為 `-` |

- 存的是視覺編號，不是物品 id，所以同一組視覺有多件物品時不會有歧義。
- 解析失敗回傳 null，頁面顯示 Invalid code!；基礎外觀的編號不存在時退回預設外觀。
- 目前外觀自動寫入 localStorage 的 `playerVision.current`，命名存檔寫入 `playerVision.saved`；
  兩者都用同一種字串，網址 `#/player-vision?look=<字串>` 也可還原。localStorage 讀寫失敗時不影響操作。

### Mimicry

資料來源是 `npc_base[].img.hash`（與 npc 圖片欄同一批，版本 7649 共 320 筆、還原後去重為 247 組外觀）。
`hashToLook` 解析 hash，`stateFromLook` 還原成配裝狀態，縮圖與點選複製用的是同一個狀態。

| 規則 | 內容 |
|---|---|
| 基礎外觀 | hash 的頭、鬍直接當基礎外觀 |
| 身體／褲 | hash 的 body／pants 是玩家可選的基礎外觀時當基礎外觀；否則若某件身體（slot 2）／褲子（slot 11）裝備的 `visible` 用到同一個值，改放進 body／pants 裝備部位並把基礎外觀退回預設（這個值本來就是裝備覆蓋的結果）；有染色時一律放裝備部位；兩者都不是才留在基礎外觀並標紅 |
| 頭 | 不做類似轉換：npc 的頭是 `HEADS` 的編號，與頭盔 `visible.helmet` 是不同的表，見下方依據 |
| 脫除 | hash 欄位為 0 的部位視為沒穿，複製時該部位裝備清空；Visible 全部回到可見 |
| 左右手 | `shield` 非 0 時，`shield` 與 `right_hand` 寫進 right hand 部位，`left_hand`、`weapon` 寫進 left hand 部位；`shield` 為 0 時 `right_hand` 歸 left hand 部位（與組圖的覆蓋順序一致） |
| 染色 | 複製時以 hash 內的染色取代目前染色；hash 沒有染色的部位即未染色 |
| 不保留 | `ground`（地面效果）不屬於配裝狀態；性別由頭編號決定 |
| 去重 | 還原後分享字串相同的 npc 合併成一格，滑過列出全部 npc 名稱 |

- npc 的頭、身體、褲多半不在玩家可選清單內（見下方依據）。玩家能不能選由 `BODY_PARTS` 的 `available: true` 旗標決定
  （`HEADS`、`BODIES`、`PANTS`、`FACIAL_HAIR` 都有），鬍子另受該頭的 `facial_hairs` 限制；這些旗標與 `GENDER_*` 清單完全重合。
  基礎外觀（頭、身體、褲）下拉先列玩家可選的編號，後面接上 `BODY_PARTS` 內畫得出來、但兩個性別都選不到的編號並標紅（`--danger` 色，滑過顯示 Not selectable by players）；
  另一個性別的可選項不列也不標紅（切換性別即可選到）。目前值不在可選清單時（含複製來的 npc 外觀、不在該頭清單的鬍子）下拉框本身也標紅，值不在任何清單內時補在紅色項目中。
  標紅只在這幾個欄位，Mimicry 縮圖不標；
  `sanitizeState` 也放寬為「性別清單內，或 `BODY_PARTS` 有該編號的圖」就保留，否則分享字串還原時會被換成預設外觀。
- 複製來的左右手視覺多半是 npc 專用，不在 `item_base` 內，裝備表顯示 Not in this version，但仍會繪出。

### 圖檔

穿戴圖的 `url` 是 `sheet/wearable/xxx.png`，本機位置與 url 一致。`fetch_sheet.py` 與
`image_downloader.py` 下載時保留 `wearable/` 子資料夾，避免與同名的物品圖互相覆蓋。

### 已知限制

- `BODY_PARTS` 內 4 筆使用 `sheet_file` 精靈圖（`CAPES` 72、`GROUND_EFFECT` 1–3），目前不繪製。
  實際用到的只有 `cape=72`（NPC Tag），會畫不出東西。
- 不支援組隊地面效果與動畫。
- 縮圖以 1.6 倍平滑縮放，非整數倍，不能用像素化縮放。

### 資料依據

標註依 `release-js-inspect` 的規則：驗證狀態與資料來源各自獨立。

| 結論 | 驗證狀態 | 資料來源 |
|---|---|---|
| hash 14 欄的順序與組圖規則（版本 7649） | 已實測：隨機 400 組，hash 全部一致；像素約 95% 完全相同，其餘每張 1–4 個像素、每通道差 1 | releaseJs 內 |
| 染色合成步驟與色碼量化（版本 7649） | 已實測：隨機 400 組（394 組有染色），hash 一致，僅 2 組各 1 個像素差 1 | releaseJs 內 |
| 雙手武器共 116 件，與 `disable_slot === 3` 的物品完全重合（版本 7649） | 已實測：以 runtime 統計 `item_base` | releaseJs 內 |
| `ArmorStand` 不能直接使用：依賴 `Socket.send` 與遊戲 DOM 範本 | 推測：讀 `ArmorStand` 符號，未執行 | releaseJs 內 |
| 畫不出東西的視覺共 9 個（8 個 Invisible 系列加 `cape=72`），重新下載圖檔後數字 | 已實測：`findBlankOptions` | releaseJs 內（視覺）；圖檔內容在 releaseJs 外 |
| npc hash 還原：320 筆全部經 hash → 配裝 → 組圖後，前 12 欄與原 hash 一致；分享字串編碼、解析、`sanitizeState` 往返不變（版本 7649） | 已實測：在 dev server 對每筆 npc 執行 | releaseJs 內 |
| `BODY_PARTS` 的 `available: true`：`HEADS` 113、`BODIES` 20、`PANTS` 20、`FACIAL_HAIR` 8，與 `GENDER_HEADS`／`GENDER_BODYS`／`GENDER_PANTS`（54+59、10+10、10+10）逐項完全一致；其他表（披風、頭盔等）沒有此旗標（版本 7649） | 已實測：dev server 比對兩邊 id 集合 | releaseJs 內 |
| 依性別限制後，320 筆 npc 中頭 161、鬍 0、身體 318、褲 300 筆玩家選不到，4 項皆可選的只有 1 筆（版本 7649） | 已實測：dev server 聚合統計 | releaseJs 內 |
| 玩家選不到的 npc body 值有 290／316 筆、pants 值有 251／299 筆，與 `item_base` 某件身體／褲子裝備的 `visible.body`／`visible.pants` 相同；剩下 body 14 種值、pants 16 種值沒有任何裝備使用（版本 7649） | 已實測：dev server 比對 `item_base` | releaseJs 內 |
| 改放裝備部位後，320 筆 npc 的 hash 前 12 欄仍全部還原一致，分享字串往返不變；玩家選不到的比例：身體 316→28、褲 299→49 筆，頭維持 161 筆（版本 7649） | 已實測：dev server | releaseJs 內 |
| npc 玩家選不到的頭共 37 種：其編號與頭盔 `visible.helmet` 數字重疊 34 種但圖片從不相同；只有 2 種的圖片與某頭盔相同，編號不同；玩家可選的 113 個頭沒有與頭盔同圖者；頭盔圖在 sheet 28 與 19，npc 的頭全在 sheet 19（版本 7649） | 已實測：dev server 比對 `BODY_PARTS` 的圖片位置 | releaseJs 內 |
| npc hash 的頭 161／320、身體 316／320、褲 299／320 不在性別可選清單內，但 `BODY_PARTS` 都有圖；13 欄者有 9 筆 `ground` 為 1（版本 7649） | 已實測：dev server 聚合統計 | releaseJs 內 |
| `sheet/archery.png` 與 `sheet/wearable/archery.png` 同名，大小不同（92432／26311 bytes；`arrows.gif` 為 3628／2451） | 已實測：下載到暫存資料夾比對 | releaseJs 外（data.mo.ee 的圖檔） |

## 決策紀錄

- `2026-12-05` 選用 以 TS 自己重寫組圖；未選 直接呼叫遊戲函式（使用者先看重寫結果再決定，重寫已可用）
- `2026-12-05` 未選 直接使用 `ArmorStand`（使用者要求先研究是否可用）
- `2026-12-05` 選用 只處理 `ArmorStand.allowed_categories` 內的 8 個 slot，因為使用者指出影響視覺效果的僅有這些
- `2026-12-05` 選用 動畫先不做
- `2026-12-05` 選用 不實作遊戲內的隱藏顯示功能，不裝備即為隱藏
- `2026-12-05` 推翻「不實作隱藏顯示，不裝備即為隱藏」，改為 Visible 勾選欄；因為使用者要能在不移除裝備的情況下（移除須重找）暫時隱藏單個部位
- `2026-12-05` 選用 染色（使用者要求先評估，評估可行後要求實作）
- `2026-12-05` 選用 三種隨機：全隨機（裝備加染色）、隨機裝備（無染色）、隨機染色（對當前裝備）
- `2026-12-05` 選用 使用 random 時自動把所有部位勾回可見
- `2026-12-05` 選用 Visible 表頭總開關，任一未勾自動取消，勾選時全部勾選，取消時全部取消
- `2026-12-05` 選用 重新下載圖檔（使用者在確認圖檔過期後要求）
- `2026-12-05` 選用 Mimicry：點選 npc 外觀整套複製，沒裝的部位脫除，染色一併套用（照 hash 內的染色）
- `2026-12-05` 選用 外觀相同的 npc 合併成一格；`ground` 不保留
- `2026-12-05` 選用 玩家無法選擇的基礎外觀標紅，只標在頭、鬍子、身體、褲子欄位，不標在 Mimicry；判斷依據為資料內的 `available` 旗標
- `2026-12-05` 選用 下拉清單本身列出玩家選不到的編號並標紅（使用者回報只有複製 npc 當下才看得到紅色）；另一性別的可選項不標紅
- `2026-12-05` 選用 Mimicry 的 body／pants 優先對應到使用同一個 `visible` 值的裝備；頭不轉換（查無對應）
