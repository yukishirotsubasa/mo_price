# pages5 — Wiki Item 頁欄位改由 item_base_config.json 驅動

## 目標

Wiki Item 頁顯示的欄位與舊版完全相同，且兩版共用 `config/item_base_config.json` 這一份設定，之後改設定兩邊同時生效。

## 範圍

- 做：runtime 以 `fetch('../config/item_base_config.json')` 取設定，取 `fields` 中 `display.inTable` 為 true 者，依 `display.order` 遞增排序產生欄位；不在程式裡硬編欄位清單
- 做：表頭文字用 `field.label` 經翻譯函式處理；儲存格值依 `field.keyPath` 取巢狀屬性，支援舊版的 `params.contains[]` 形式（結尾 `[]` 時取該陣列並以 `, ` 串接）
- 做：值的格式化比照舊版 `js/tableGenerators/itemTable.js` › `formatCellValue`：`boolean` 顯示 yes/no 的翻譯、`number` 加千分位、`image` 以 `<img>` 顯示、其餘原樣；值為空字串時留白
- 做：`keyPath` 為 `name` 的欄位改以物品圖片呈現（沿用現有的物品顯示元件）
- 做：列仍依 `b_i` 遞減排序（與現況及舊版相同）
- 不做：`display.inTable` 為 false 的欄位（舊版也不顯示）
- 不做：`config/item_base_config.json` 的內容調整（本次計畫不涵蓋）

## 依賴

- `config/item_base_config.json` › `fields[].display.inTable`、`fields[].display.order`、`fields[].display.type`、`fields[].keyPath`、`fields[].label` — 欄位定義來源
- `react-src/src/components/ItemDisplay.tsx` › `ItemDisplay` — `name` 欄的圖片呈現
- `react-src/src/components/DataTable.tsx` › `DataTable` — 表格外殼
- `react-src/src/lib/format.ts` › `formatNumber` — `number` 型別的千分位

## 切入點

- `react-src/src/pages/Pages.tsx` › `WikiItemPage` — 欄位由設定驅動、載入設定的狀態

## 驗收

### 指令驗收

1. `python -c "import json;c=json.load(open('config/item_base_config.json',encoding='utf-8'));print(len([x for x in c['fields'] if x['display'].get('inTable')]))"` — 輸出即應顯示的欄位數
   改前實測（2026-11-29，`745cf2a`）：`36`
2. `node node_modules/typescript/bin/tsc --noEmit` — 無錯誤
3. `npm run build` — 建置成功

### 人工驗收

1. `npm run dev` → 開 `#/item` → 數表頭欄數
   預期：與上面指令驗收第 1 項的輸出相同（目前為 36）
2. 同一瀏覽器另開舊版 `index.html` → 側欄 Wiki → Item，兩邊對照表頭
   預期：欄位名稱與左右順序逐欄相同
3. 抽第一列（ID 最大的物品）逐欄對照兩邊的值
   預期：每一欄的值相同；`No Buy` / `No Present` / `No Smelt` / `Pet` / `Rare Key` 這類布林欄兩邊都顯示 yes/no 或都留白
4. 暫時把瀏覽器開發者工具的 Network 設為封鎖 `item_base_config.json` 後重載 `#/item`
   預期：頁面顯示可辨識的錯誤訊息，不是整頁空白或 console 未捕捉的例外
