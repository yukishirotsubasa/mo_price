# test2 — 上傳前新舊版整站對照結論

## 目標

產出一份可覆核的結論文件，逐頁記錄新版 React 子站與舊版網站在「顯示欄位」與「計算數值」上的一致狀況，並確認新舊版可雙向切換。結論是後續決定能否上傳的依據。

## 範圍

- 做：對舊版側欄的 24 個入口逐一與新版對應路由對照，每頁記錄：欄位數、欄位名稱與順序是否相同、抽樣列的數值是否相同（抽樣規則見驗收）
- 做：記錄仍存在的差異，每筆註明是刻意保留（畫面風格、顯示格式）或待修（功能或數值）
- 做：確認雙向切換 —— 舊版側欄的 React Version 連結、新版側欄的 Legacy Version 連結
- 做：確認新舊版共用 `localStorage` 的 `price_data` / `theme` / `selectedLanguage` 三個 key 在互相切換後都仍可用
- 做：結論落成 `project-planning/` 下的文件並依 `design-notes` 登記到 `planning-index.md`
- 不做：修改任何程式 —— 改不改、改哪些，由結論列出的差異清單決定（發現功能或數值差異時，把對應任務在 `task-list.md` 標為 `待確認` 並回報，不在本任務內修）
- 不做：線上環境的驗證（屬於 deploy1 的人工驗收）

## 依賴

- `index.html` › `.sidebar-menu` — 舊版入口清單，對照基準
- `react-src/src/App.tsx` › `priceRoutes`、`wikiRoutes`、`rootRoute` — 新版路由清單
- `js/renderers/CostTableRenderer.js`、`js/tableGenerators/` 下各 `generate*Table` — 舊版欄位定義，對照基準

## 切入點

- `project-planning/` — 新增對照結論文件

## 驗收

### 指令驗收

1. `npm ci && npm run build` — 皆成功（確認對照用的新版產物是當前原始碼建出來的）
2. `python -c "import re;h=re.sub(r'<!--.*?-->','',open('index.html',encoding='utf-8').read(),flags=re.S);print(len(re.findall(r'class=\"[^\"]*tab-button', h)))"` — 輸出舊版側欄實際啟用的入口數，作為「24 個入口」的實測依據
   改前實測（2026-11-29，`88225b7`）：24 —— Version Comparison 根項 1 + Price 子選單 14（含「說明」）+ Wiki 子選單 9
   樣式先剝除 HTML 註解再比對：Wiki 子選單裡 `data-tab="tab8"`（Enchanting）與 `data-tab="tab9"`（image_sheet）兩行已被 `<!-- -->` 停用，不剝除會多算這 2 個而得到 26
   本指令的輸出若與 24 不符，以輸出為準並在結論中說明

### 人工驗收

1. 啟動新版 `npm run dev`，另開舊版 `index.html`，兩邊都在 `localStorage` 沒有 `price_data` 的狀態（開發者工具 Application → Local Storage 確認 `price_data` 不存在）
   預期：結論文件對每一頁都有一列記錄，欄位數欄填的是兩邊實際數的數字，不是「相同」這種字眼
2. 抽樣規則：每頁取 3 列 —— 第一列、最後一列、以及表格中段任一列；有篩選或按鈕的頁面（Open Item、Key Worth、Rare Key、Present、Firelord Set、Monster Worth、Skill Quest）另外每個按鈕／篩選狀態各取第一列
   預期：結論文件列出每個抽樣點的新舊數值；不一致的每一筆都寫出頁面、欄位、新值、舊值
3. 在舊版點側欄最下方的 React Version
   預期：跳到 `react/index.html` 並正常載入
4. 在新版點側欄 Legacy 群組的 Legacy Version
   預期：回到 `index.html` 並正常載入
5. 在舊版 Market Price Integration 匯入一份 CSV 建立 `price_data` → 切到新版 Market Price Integration
   預期：新版預覽表顯示相同筆數的價格列；再切回舊版，資料仍在
6. 在新版把主題切成 Dark → 切回舊版
   預期：舊版也是深色；`localStorage.theme` 為 `dark`
7. 在舊版選一個語言 → 切到新版
   預期：新版語言下拉選中同一個語言（若此步失敗且該語言不在新版清單中，記為 i18n1 的待驗項，不在本任務內修）
8. 結論文件覆核
   預期：另一個人只讀該文件就能知道「哪幾頁完全一致、哪幾頁還有哪些差異、每筆差異是刻意保留還是待修」，不需要回來問
