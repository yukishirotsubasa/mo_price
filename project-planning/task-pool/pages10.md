# pages10 — 新增說明頁路由

## 目標

React 子站的 Price 群組有「說明」入口，點進去會載入與舊版相同的說明內容，且依語言切換中英文版本。

## 範圍

- 做：新增 route `explanation`，放在 Price 群組的第一項（與舊版側欄順序相同）
- 做：當前語言為 `zh-tw` 或 `zh` 時抓 `../views/explanation.html`，其餘語言抓 `../views/explanation_en.html`，判斷比照舊版 `js/managers/PageRenderer.js` 第 247–252 行
- 做：抓回的 HTML 以 `DOMParser` 取其 `body` 內容後插入頁面，不整份塞入（舊版同樣只取 body，避免重複的 html/head 結構）
- 做：抓取失敗時顯示可辨識的錯誤訊息，不是空白頁
- 做：語言切換後重新抓取對應檔案
- 不做：說明頁內容本身的增修（`views/explanation.html` / `views/explanation_en.html` 不改）
- 不做：舊版 `js/themeManager.js` 對說明頁內元素逐一套 `data-theme-inherited` 的處理（新版以 CSS 變數上色，本次計畫不涵蓋）

## 依賴

- `react-src/src/hooks/useHashRoute.ts` › `useHashRoute` — 路由值
- `react-src/src/context/AppContext.tsx` › `useAppContext` — 取 `language` 決定抓哪一支檔案
- `views/explanation.html`、`views/explanation_en.html` — 內容來源，不修改

## 切入點

- `react-src/src/App.tsx` › `priceRoutes` — 新增路由項
- `react-src/src/pages/Pages.tsx` — 新增說明頁元件

## 驗收

### 指令驗收

1. `node node_modules/typescript/bin/tsc --noEmit` — 無錯誤
2. `npm run build` — 建置成功

### 人工驗收

1. `npm run dev` → 語言選 `繁體中文` → 側欄 Price 群組
   預期：第一項是「說明」；點進去後出現說明文字，不是空白或錯誤訊息
2. 語言切到 `English`
   預期：同一頁的內容換成英文版（`views/explanation_en.html` 的內容）
3. 用開發者工具 Network 封鎖 `explanation.html` 後重載
   預期：頁面出現可讀的錯誤訊息，不是整頁空白
4. 檢視說明頁的 DOM
   預期：容器內沒有嵌套的 `<html>` 或 `<head>` 節點
