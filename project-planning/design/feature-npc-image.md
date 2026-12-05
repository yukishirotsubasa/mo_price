---
keywords: [npc 圖片, NpcImage, monster-worth, npc_base img, hash, IMAGE_SHEET, 怪物價值]
updated: 2026-12-05
---

# npc 圖片欄

## 需求

在 Wiki › npc 與價格計算 › monster-worth 兩個表格，於 Name 與 health 之間加一欄圖片，
讓使用者直接看到每隻 npc／怪物長什麼樣。圖片資訊在 `npc_base[].img`：
可用它查 `IMAGE_SHEET`，或用 hash 重建人形圖（參照 Player Vision）。

## 使用者故事

- 身為玩家，我要在 npc／怪物表格直接看到圖片，以便不必靠名字猜是哪一隻

## 範圍

- 做：兩個頁面的圖片欄，位置在 Name 與 health 之間，欄名用既有翻譯 `Image`
- 做：`sheet/x/y` 型與 `hash` 型兩種來源都顯示
- 不做：動畫幀（多幀只取第一幀）、`pos` 繪製偏移

## 設計

### 資料

`npc_base[].img` 有兩種形狀，版本 7649 共 912 筆：

| 形狀 | 筆數 | 顯示方式 |
|---|---|---|
| `{sheet, x, y, pos?}` | 592 | 以 `IMAGE_SHEET[sheet]` 的 `url` 與 tile 尺寸裁出第 (x, y) 格 |
| `{hash}` | 320 | `hashToLook` 解析 hash，交給 Player Vision 同一支 `drawLook` 畫成 64×54 的站立人形 |

- 23 筆 `img` 是 4 幀陣列，只取 `img[0]`。
- `hash` 為 12 或 13 欄（缺 `gender`，13 欄者多一欄 `ground`）；缺 `gender` 時由頭編號是否在 `GENDER_HEADS[1]` 推得。
  解析器也還原 `<色相字元><飽和度字元>¶<值>` 的染色寫法，7649 版資料內沒有出現。
- 這批 `sheet` 全部可解析到本機 `sheet/` 下的圖檔，tile 尺寸有 32×32、46×46、54×49、64×96 四種。

### 顯示

- `sheet` 型以 CSS 背景裁切，圖檔路徑與 `ItemDisplay` 相同（`../${url.toLowerCase()}`）。
- tile 高度 > 64（boss 的 64×96）縮成一半（transform），其餘維持原尺寸，避免表格列過高。
- `hash` 型需要 `BODY_PARTS` 的穿戴圖，由 `useNpcRenderEnv` 在資料含 hash 型 npc 時載入一次（以 `ReleaseData` 為 key 快取）；
  載入完成前先佔位，不影響表格其餘欄位。
- 圖片欄沒有文字，搜尋與排序不受影響。
- `LookCanvas` 從 Player Vision 頁抽成共用元件，兩邊共用。

### 資料依據

| 結論 | 驗證狀態 | 資料來源 |
|---|---|---|
| `npc_base[].img` 兩種形狀、筆數、hash 欄數、tile 尺寸（版本 7649） | 已實測：dev server 內對 `window.npc_base`、`window.IMAGE_SHEET` 做聚合統計 | releaseJs 內 |
| 兩頁渲染數量與圖片數相符（npc 頁 912 列 = 592 sprite + 320 canvas） | 已實測：dev server 頁面計數 | releaseJs 內 |

## 決策紀錄

- `2026-12-05` 選用 圖片欄放在 Name 與 health 之間；`sheet` 型走 IMAGE_SHEET、`hash` 型走 Player Vision 的組圖
- `2026-12-05` 選用 多幀只取第一幀、不套用 `pos`
- `2026-12-05` 選用 tile 高度 > 64 縮成一半，其餘原尺寸
