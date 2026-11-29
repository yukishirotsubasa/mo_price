# deploy1 — GitHub Pages 發布流程改為在 CI 建置 React 子站

## 目標

推上 main 或資料更新觸發部署時，React 子站由 CI 從 `react-src/` 建置後一併發布，`react/` 不再進版控，因此線上的新版永遠對應當前原始碼。

## 範圍

- 做：`.github/workflows/deploy.yml` 在 `actions/configure-pages` 之前插入 `actions/setup-node@v4`（node 20、`cache: npm`）、`npm ci`、`npm run build` 三步；建置失敗即整個 deploy job 失敗，不發布半成品
- 做：`package-lock.json` 納入版控（`npm ci` 必須有它）
- 做：`.gitignore` 加入 `/react/`，並確認 `react/` 目前尚未被 git 追蹤（`git ls-files react/` 為空），因此不需要 `git rm --cached`
- 做：`node_modules/` 已在 `.gitignore` 中，維持不變
- 不做：`update-release.yml` 的改動 —— 它以 `uses: ./.github/workflows/deploy.yml` 呼叫部署，會自動沿用新的建置步驟（本次不需要改）
- 不做：`upload-pages-artifact` 的 `path` 收斂與 artifact 體積優化（已評估 release 一年約 5 次、風險低，本次計畫不涵蓋）
- 不做：`inputs.date` 的 shell 注入修補（屬於 security1）

## 依賴

- `package.json` › `scripts.build` — 即 `vite build`，沿用不改
- `vite.config.ts` › `build.outDir` — 輸出到 `../react`，沿用不改
- `actions/setup-node@v4`、`actions/configure-pages@v5`、`actions/upload-pages-artifact@v3`、`actions/deploy-pages@v4` — 既有或新增的第三方 action

## 切入點

- `.github/workflows/deploy.yml` — 新增 node 與建置步驟
- `.gitignore` — 加入 `/react/`
- `package-lock.json` — 納入版控

## 驗收

### 指令驗收

1. `git ls-files react/` — 預期無輸出（確認 `react/` 從未入版控，可直接 ignore）
   改前實測（2026-11-29，`88225b7`）：無輸出
2. `grep -n "react" .gitignore` — 預期出現 `/react/`
   改前實測（2026-11-29，`88225b7`）：0 行
   - 本任務新增：`.gitignore` 的 `/react/`
3. `grep -rn "setup-node" .github/workflows/` — 預期 1 行，在 `deploy.yml`
   改前實測（2026-11-29，`88225b7`）：0 行
   - 本任務新增：`deploy.yml` 的 `uses: actions/setup-node@v4`
4. `git check-ignore -v react/index.html` — 預期指出被 `.gitignore` 的 `/react/` 規則忽略
5. `git status --short package-lock.json` — 預期無輸出（已入版控且無未提交變更）
6. 本機完整重現 CI 的建置：`npm ci` 後 `npm run build` — 兩者皆成功，且 `react/index.html` 與 `react/assets/` 重新產生
   注意：本機 `node_modules/` 曾缺 `@rollup/rollup-win32-x64-msvc` 而使 `npm run build` 失敗，已於 2026-11-29 以 `npm ci` 修復；本項仍必須先跑 `npm ci`，因為要重現的是 CI 的流程

### 人工驗收

1. 推一個只改 `react-src/` 的 commit 到 main → 到 GitHub Actions 看 `Deploy Pages` 這次的執行
   預期：步驟列表中有 `npm ci` 與 `npm run build` 且皆綠燈；job 總時長比改前多出數十秒屬正常
2. 部署完成後開線上站的 `/react/`
   預期：頁面載入正常，且剛才改動的內容已出現在線上（例如改一行側欄文字就能看到）
3. 故意在 `react-src/src/App.tsx` 寫入一個語法錯誤並推上 main
   預期：`Deploy Pages` 在 `npm run build` 失敗、job 紅燈、Pages 沒有更新（舊版網站也維持上一次成功的內容）。驗完記得還原
4. 手動觸發 `Update release data`（date 留空）
   預期：若有新版資料，`update` job 完成後接著跑的 `deploy` job 同樣含 `npm ci` 與 `npm run build`，線上新舊版同時更新到該版資料
