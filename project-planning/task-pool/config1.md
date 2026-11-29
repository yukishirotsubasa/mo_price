# config1 — 建立 config/shared_lists.json 並讓舊版讀它

## 目標

七組人工指定的頁面清單集中在 `config/shared_lists.json` 一份檔案裡，舊版網站改由它取值，程式內不再有這些清單的字面值。舊版每一頁的顯示結果與改前完全相同。

## 範圍

- 做：新增 `config/shared_lists.json`，頂層鍵與來源如下，值逐一從舊版現有程式搬過去（以舊版為準，不得趁機增刪）：
  - `openItem.boxItemIds` ← `js/tableGenerators/openItemTable.js` › `itemIdsToFilter`（16 筆）
  - `keyWorth.objectIds` ← `js/tableGenerators/keyWorth.js` › `targetIds`（7 筆）
  - `keyWorth.excludedLevels` ← `js/tableGenerators/keyWorth.js` 第 117 行的 `level === 13 || level === 132`（`[13, 132]`）
  - `rareKey.objectId` ← `js/tableGenerators/rareKeyWorth.js` 第 7 行的 `objectBase[726]`（`726`）
  - `present.targetItemIds` ← `js/tableGenerators/presentTable.js` › `targetIds`（5 筆）
  - `firelordSet.targetItemRows` ← `js/tableGenerators/firelordSet.js` › `targetItems`，保留二維結構（3 列、共 22 筆），因為舊版按鈕靠它換行
  - `recycle.exceptionFormulaIds` ← `js/recycleCost.js` › `exception_list`（224 筆，去重後亦 224 筆）；這是 `FORGE_FORMULAS` 的 key 而非 item id，鍵名要反映這點
  - `monsterWorth.hideNameKeywords` ← `js/tableGenerators/monsterWorth.js` 第 79/82/85 行的 `'boss'` / `'rare'` / `'elite'`
- 做：舊版的載入管線放在 `js/dataLoader.js` › `loadData()`，以 `fetch('config/shared_lists.json')` 取得後併入它回傳的物件；`js/main.js` 已把 `loadData()` 的結果整份寫進 `window.allData`，各 generator 比照既有的 `window.allData?.imageSheet` 取法改讀 `window.allData.sharedLists`。選這個做法而不是各 generator 自己 fetch，是為了全站只發一次請求、generator 不必改成 async
- 做：六支 generator 與 `js/recycleCost.js` 移除清單字面值，改讀設定；`firelordSet.js` 只改 `targetItems` 這一處，其餘 608/1048 相關常數不動
- 做：`shared_lists.json` 載入失敗時，`loadData()` reject 並由現有的錯誤處理顯示訊息，不得退回空清單 —— 空的 `recycle.exceptionFormulaIds` 會讓 Recycle 頁多列出 224 個不該分解的項目，是靜默的錯誤資料
- 不做：新版 React 子站改讀設定（屬於 config2）
- 不做：Firelord 的 608 / 1048 → 鍛造公式分支（散在 `firelordSet.js` 18 處，屬於 config3）
- 不做：價格係數 `0.4` / `0.5` / 繁殖的 `0.25` / `recycle_chance` 預設 `0.5`（屬計算規則，抽出後易被誤改且影響全站數值，本次計畫不涵蓋）
- 不做：附魔常數（`593` / 幸運石上限 3 / 加成 0.1）、slot → `enchantingChances*` 對應、`min_*` 等級鍵、SkillQuest 難度名稱 fallback（盤點到但評估為幾乎不變動的遊戲規則，本次計畫不涵蓋）
- 不做：`localStorage` 的 `price_data` / `theme` / `selectedLanguage` / `lastSuccessfulGoogleSheetUrl` 鍵名（是兩版共用的契約而非清單，抽成設定反而讓兩邊有機會讀到不同鍵，本次計畫不涵蓋）
- 不做：側欄頁面清單（兩版 DOM 結構不同，共用需要共用渲染層，本次計畫不涵蓋）
- 不做：`js/tableGenerators/enchantingChancesTable.js` › `materialLevels`（該頁在 `index.html` 已被註解停用，新版也沒有，本次計畫不涵蓋）
- 不做：根目錄 `MonsterBook.scrolls.json` 的去留（全 repo 無任何程式引用，不是共用清單，本次計畫不涵蓋）

## 依賴

- `js/main.js` 第 129–131 行的 `allData = await loadData(); window.allData = allData;` — 既有的全域傳遞管線，沿用不改
- `js/core/ErrorHandler.js` › `errorHandler` — `loadData()` 既有的錯誤記錄
- `config/item_base_config.json` — 同一目錄下既有的共用設定，`config/` 作為共用設定位置的先例

## 切入點

- `config/shared_lists.json` — 新增
- `js/dataLoader.js` › `loadData` — 新增 `shared_lists.json` 的載入
- `js/recycleCost.js` › `exception_list`
- `js/tableGenerators/openItemTable.js` › `itemIdsToFilter`
- `js/tableGenerators/keyWorth.js` › `targetIds`、第 117 行的 level 排除判斷
- `js/tableGenerators/rareKeyWorth.js` › 第 7 行的 `objectBase[726]`
- `js/tableGenerators/presentTable.js` › `targetIds`
- `js/tableGenerators/firelordSet.js` › `targetItems`
- `js/tableGenerators/monsterWorth.js` › 第 79/82/85 行的名稱關鍵字

## 驗收

### 指令驗收

1. `grep -rhoE "const (itemIdsToFilter|targetIds|targetItems|exception_list) *=" js/ | wc -l` — 預期 `0`
   改前實測（2026-11-29，`745cf2a`）：5
   - 會被改掉：`js/recycleCost.js:15`（`exception_list`）、`js/tableGenerators/firelordSet.js:46`（`targetItems`）、`js/tableGenerators/keyWorth.js:6`（`targetIds`）、`js/tableGenerators/openItemTable.js:4`（`itemIdsToFilter`）、`js/tableGenerators/presentTable.js:20`（`targetIds`）
2. `grep -rn "objectBase\[726\]" js/` — 預期無輸出
   改前實測（2026-11-29，`745cf2a`）：1 行，`js/tableGenerators/rareKeyWorth.js:7`，本任務會改掉
   樣式刻意只比對 `objectBase[726]` 這個程式形狀；同檔第 6、18、23、28 行的 `726` 分別在註解與錯誤訊息字串中，不在本條驗收範圍
3. `grep -rn "sharedLists" js/` — 預期至少 7 行
   改前實測（2026-11-29，`745cf2a`）：0 行
   - 本任務新增：`js/dataLoader.js` 的載入與回傳，以及 `recycleCost.js`、`openItemTable.js`、`keyWorth.js`、`rareKeyWorth.js`、`presentTable.js`、`firelordSet.js`、`monsterWorth.js` 各自的讀取
4. `python -c "import json;d=json.load(open('config/shared_lists.json',encoding='utf-8'));print(len(d['openItem']['boxItemIds']),len(d['keyWorth']['objectIds']),len(d['present']['targetItemIds']),sum(len(r) for r in d['firelordSet']['targetItemRows']),len(d['recycle']['exceptionFormulaIds']),len(set(d['recycle']['exceptionFormulaIds'])))` — 預期輸出 `16 7 5 22 224 224`
   這六個數字取自改前舊版程式的實測：`openItemTable.js` 16 筆、`keyWorth.js` 7 筆、`presentTable.js` 5 筆、`firelordSet.js` 三列 8+6+8=22 筆、`recycleCost.js` 224 筆且無重複（2026-11-29 以 Python 解析原始陣列實測）

### 人工驗收

1. 開舊版 `index.html` → Price → Open Item
   預期：按鈕 16 顆，第一顆為 ID 1396 的箱子且預設選中；表格內容與改前相同
2. 舊版 → Price → Key Worth 點每一顆按鈕；再到 Rare Key
   預期：Key Worth 7 顆按鈕；兩頁明細與期望值彙總表的數值與改前相同；Key Worth 的彙總表沒有 `Level 13` 與 `Level 132` 欄
3. 舊版 → Price → Present 點每一顆按鈕；再到 Firelord Set
   預期：Present 5 顆按鈕；Firelord Set 的目標按鈕分 3 列、依序為 8 / 6 / 8 顆
4. 舊版 → Price → Recycle，記下表格列數，與改前（先 `git stash` 回改前狀態量一次）比對
   預期：列數完全相同。若列數變多，代表 `exceptionFormulaIds` 沒吃到或筆數不足
5. 舊版 → Price → monster worth，三個隱藏開關各自勾／取消
   預期：篩選行為與改前相同
6. 用開發者工具 Network 封鎖 `shared_lists.json` 後重載舊版
   預期：出現可辨識的載入失敗訊息，且 Recycle 頁不會列出比平常更多的列（不得靜默退回空清單）
