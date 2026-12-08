---
keywords: [技術棧, React, Vite, TypeScript, vitest, jsdom, 測試]
updated: 2026-12-08
---

# 技術棧

## 選型

| 層級 | 選用 | 版本 | 用途 |
|---|---|---|---|
| 語言 | TypeScript | ^5.7.0 | 新站（`react-src`）的程式 |
| 前端框架 | React | ^18.3.1 | 新站畫面 |
| 建置 | Vite | ^6.0.0 | 開發伺服器與靜態建置（輸出 `react/`） |
| 測試 | vitest | - | `react-src/src/lib` 與 `react-src/src/data` 的計算單元測試 |
| 測試環境 | jsdom | - | 提供 `localStorage` 與載入 release 全域的 DOM |
| 資料儲存 | Google Sheets | - | 社群價格的資料表，新站直接查詢 |
| 寫入端 | Google Apps Script | V8 | 社群價格的寫入與名稱代碼換取（原始碼在 `apps-script/`） |

前端版本取自 `package.json`（2026-12-06）；沒討論到版本的項目留 `-`。

## 決策紀錄

- `2026-12-06` 選用 vitest 作測試框架、jsdom 作測試環境；專案原本沒有測試框架
- `2026-12-06` 選用 測試以 jsdom 載入 release 檔：`new JSDOM` 後在其 window 內 `eval` 檔案內容，已實測 `release_2026_1025.js` 可載入（`FORGE_FORMULAS` 1253、`item_base` 5612、`object_base` 1109、`KETTLE_FORMULAS` 54）；純 node `vm` 因 release 載入時讀 `navigator`、`document` 而不可行
- `2026-12-06` 選用 UI 翻譯字串在各功能添加字串時才補進 `translations/ui_translations_*.json`，不做統一補齊（使用者指定：統一添加可能有未使用或更名的情況）
- `2026-12-06` 選用 測試的列數等斷言固定以 `releaseJs/release_2026_1025.js`（7649）為基準，不隨 `config/versions.json` 的最新版變動
- `2026-12-08` 選用 社群價格用 Google Sheets 加 Apps Script；否決 Supabase／Firebase，因為不管帳號；未選 Nostr
