# sidebar1 — 側邊欄改為多層選單

## 目標

Price Calculator 底下出現 lottery、craft 兩個子群組，既有頁面依設計歸位；選單支援多層展開收合；所有既有 hash 路徑不變，進入某頁時它的所有上層群組自動展開。

## 範圍

- 做：路由設定改為樹狀（群組、子群組、頁面）；`Sidebar` 以遞迴渲染多層，群組標題可展開收合（`aria-expanded`），每層縮排
- 做：既有頁面歸位：Price Calculator 直屬為 explanation、Market Price Integration、monster worth、Breeding、MOS Market；lottery 為 Open Item、Key、Rare Key、Present；craft 為 Forging、Carpentry、Enchanting、Recycle、Firelord Set
- 做：初始展開狀態：只展開目前頁的所有上層；使用者展開收合的狀態不記住
- 做：找出某頁所有上層群組的純函式與測試；本任務新增的群組標籤（lottery、craft）在 `translations/ui_translations_zh-tw.json` 與 `ui_translations_zh.json` 補翻譯
- 不做：gather 群組與 craft 底下的新技能頁（gather 群組屬於 woodcutting1，craft 底下的新技能頁屬於 jewelry1、fletching1 等各頁 task）
- 不做：玩家區塊（屬於 profile2）
- 不做：Ctrl+K 頁面搜尋、手機版、展開狀態持久化（本次計畫不涵蓋）

## 依賴

- `react-src/src/hooks/useHashRoute.ts` › `useHashRoute` — 目前路由
- `react-src/src/context/AppContext.tsx` › `useAppContext` — 語言、主題、`t`

## 切入點

- `react-src/src/App.tsx` › `priceRoutes`、`wikiRoutes`、`emulatorRoutes`、`topRoutes`、`allRoutes`、`Sidebar`、`RouteItem` — 改為樹狀與遞迴渲染
- `react-src/src/lib/` — 新增路由樹輔助函式與測試
- `react-src/src/styles.css` › `.route-group`、`.nav-list` — 多層縮排
- `translations/ui_translations_zh-tw.json`、`translations/ui_translations_zh.json` — 本任務新增字串

## 驗收

### 指令驗收

1. `npm run typecheck && npm run test` — 失敗 0；新增測試涵蓋：給路徑回傳所有上層群組（含兩層深的 `forging-cost` 回 Price Calculator 與 craft）、不存在的路徑回空、同一路徑不會出現在兩個群組
2. `npm run build` — 建置成功

### 人工驗收

1. `npm run dev` → 直接開 `http://localhost:5173/#/forging-cost`
   預期：側欄中 Price Calculator 與其下的 craft 展開並標出 Forging；lottery、Wiki、Emulator 收合
2. 逐一點開 `#/explanation`、`#/market`、`#/monster-worth`、`#/open-item`、`#/key`、`#/rare-key`、`#/present`、`#/forging-cost`、`#/carpentry-cost`、`#/enchanting-cost`、`#/recycle`、`#/firelord-set`、`#/breeding`、`#/mos-market`
   預期：14 個既有路徑都能開啟且顯示與先前相同的頁面；各項都在設計指定的群組內
3. 展開 lottery 再收合 craft，重新整理頁面
   預期：重新整理後回到初始狀態（只展開目前頁的上層），不記住先前的展開
4. 用鍵盤 Tab 到群組標題按 Enter
   預期：可展開收合，`aria-expanded` 隨之改變

## 設計決策

- 側邊欄改為多層選單；選單樹如設計（Price Calculator 含 lottery、craft 子群組）；lottery 含 Open Item、Key、Rare Key、Present；craft 含 Enchanting、Recycle、Firelord Set
- 既有 hash 路徑不變，選單層級只影響顯示
- 展開狀態不持久化；僅針對 PC 版
