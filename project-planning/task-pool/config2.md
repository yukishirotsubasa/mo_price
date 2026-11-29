# config2 — React 子站改讀 config/shared_lists.json 並補齊 recycle 例外清單

## 目標

新版 React 子站的七組頁面清單都來自 `config/shared_lists.json`，程式內不再有字面值；Recycle 頁的例外清單因此從目前的 54 筆補成與舊版相同的 224 筆，列數與舊版一致。

## 範圍

- 做：新增 `loadSharedLists()` 以 `fetch('../config/shared_lists.json')` 取設定，並定義對應的 TypeScript 型別；載入時機與 release 資料同階段，全站只發一次請求
- 做：`AppProvider` 把設定放進 context 供各頁取用；純函式（`recycleRows`、`monsterWorthRows`、`buildFirelordRows`）改為多收一個清單參數，由呼叫端傳入，而不是讓 `lib/` 自己 fetch 或讀 module 層快取 —— 選參數傳入是為了讓這些函式維持可單獨測試、簽章與現有 `recycleRows(data)` 風格一致
- 做：改讀設定的位置共七處：`OpenItemPage` 的箱子清單、`KeyPage` 的物件清單、`RareKeyPage` 的物件 ID、`PresentPage` 的目標清單、`FirelordSetPage` 的目標清單（二維設定攤平成按鈕順序即可，不需在新版複製換行）、`recycleRows` 的例外清單、`monsterWorthRows` 的名稱關鍵字
- 做：`recycleRows` 的例外清單改為吃設定後，筆數自然變成 224；不得保留程式內的 54 筆作為 fallback
- 做：設定載入失敗時，與 release 資料載入失敗走同一條錯誤路徑（畫面顯示錯誤、不渲染頁面），不得退回空清單
- 不做：`config/shared_lists.json` 的建立與舊版接線（屬於 config1）
- 不做：Firelord 的 608 / 1048 → 鍛造公式分支（屬於 config3）
- 不做：Key Worth 期望值彙總表的實作（屬於 pages8；本任務只提供它要用的 `keyWorth.excludedLevels`）
- 不做：Open Item 箱子清單的內容調整（已於先前直接補上 5587 / 5606 / 5607，config1 搬過去時以舊版 16 筆為準）

## 依賴

- `config/shared_lists.json` — 設定來源（由 config1 建立）
- `react-src/src/data/releaseData.ts` › `loadVersions` — 同樣是 `fetch` 共用設定的既有寫法，照同一個模式
- `react-src/src/types.ts` › `ReleaseData` — 型別檔的擺放位置
- `react-src/src/components/DataTable.tsx` › `DataTable` — 表格外殼，不改

## 切入點

- `react-src/src/data/releaseData.ts` — 新增共用清單的載入函式與型別
- `react-src/src/context/AppContext.tsx` › `AppProvider` — 載入與提供設定
- `react-src/src/lib/calculations.ts` › `recycleRows`、`monsterWorthRows`、`buildFirelordRows` — 改收清單參數
- `react-src/src/pages/Pages.tsx` › `OpenItemPage`、`KeyPage`、`RareKeyPage`、`PresentPage`、`FirelordSetPage`、`RecyclePage`、`MonsterWorthPage` — 改傳設定

## 驗收

### 指令驗收

1. `grep -rnE "const (itemIds|targetIds|targets|exceptionList) *=" react-src/src` — 預期無輸出
   改前實測（2026-11-29，`745cf2a`；`react-src/` 尚未入版控，以工作樹為基準）：5 行
   - 會被改掉：`pages/Pages.tsx:437`（`itemIds`）、`pages/Pages.tsx:487`（`targetIds`）、`pages/Pages.tsx:558`（`targetIds`）、`pages/Pages.tsx:674`（`targets`）、`lib/calculations.ts:90`（`exceptionList`）
2. `grep -rn "objectBase\[726\]" react-src/src` — 預期無輸出
   改前實測（2026-11-29，`745cf2a`）：1 行，`pages/Pages.tsx:515`，本任務會改掉
3. `grep -rnE "includes\('(boss|rare|elite)'\)" react-src/src` — 預期無輸出
   改前實測（2026-11-29，`745cf2a`）：3 行，`lib/calculations.ts:200`、`201`、`202`，三行都會被改掉
4. `node node_modules/typescript/bin/tsc --noEmit` — 無錯誤
5. `npm run build` — 建置成功

### 人工驗收

1. `npm run dev` → 開 `#/recycle`，記下列數；另開舊版 `index.html` → Price → Recycle 記下列數
   預期：兩邊列數相同
   改前此步必定失敗：新版例外清單只有 54 筆、舊版 224 筆，新版會多出約 170 列。筆數差異已於 2026-11-29 用 Python 解析兩邊原始陣列實測（舊 224、新 54、新版缺 170）
   前提確認：兩邊都在 `localStorage` 沒有 `price_data` 的狀態下比對（開發者工具 Application → Local Storage 確認 `price_data` 不存在）
2. 在新版 Recycle 頁用瀏覽器搜尋功能找 ID `276`（舊版例外清單中、改前新版缺少的其中一筆）
   預期：找不到該列。改前它會出現
3. 開 `#/open-item`
   預期：按鈕 16 顆，與舊版 Open Item 的按鈕數與順序相同
4. 開 `#/key`、`#/rare-key`、`#/present`、`#/firelord-set`
   預期：按鈕數依序為 7、與舊版相同、5、22，且各頁第一顆預設選中、表格有內容
5. 開 `#/monster-worth`，三個 hide 開關各自切換
   預期：篩選行為與舊版相同
6. 用開發者工具 Network 封鎖 `shared_lists.json` 後重載新版
   預期：畫面出現載入錯誤訊息，Recycle 頁不會列出比平常更多的列
