# security1 — update-release.yml 的 date 輸入不再內插進 shell

## 目標

`Update release data` 的 `date` 輸入值以環境變數傳給 `python`，不再被 GitHub Actions 展開成 shell 指令的一部分，因此任何輸入內容都只會被當成參數值。

## 範圍

- 做：把 `run: python update_release.py ${{ inputs.date != '' && format('--date {0}', inputs.date) || '' }}` 改為以 `env:` 傳 `inputs.date`，在 shell 內用加引號的變數判斷與傳參；`${{ }}` 不得再出現在該 `run` 的指令字串裡
- 做：維持原行為：`date` 留空時不帶 `--date`，有值時帶 `--date <值>`
- 不做：`update_release.py` 自身的參數解析改動（`argparse` 已正確處理單一字串參數）
- 不做：`deploy.yml` 的輸入檢查（該 workflow 沒有任何 `inputs` 內插，無此問題）
- 不做：CI 建置步驟的新增（屬於 deploy1）

## 依賴

- `update_release.py` › `--date` 參數（`argparse` 的 `--date`）— 介面不變
- `.github/workflows/update-release.yml` › `on.workflow_dispatch.inputs.date` — 輸入定義不變

## 切入點

- `.github/workflows/update-release.yml` — `update` job 中執行 `update_release.py` 的那一步

## 驗收

### 指令驗收

1. `grep -n "inputs.date" .github/workflows/update-release.yml` — 預期只剩「允許殘留」所列的行
   改前實測（2026-11-29，`88225b7`）：1 行
   - 會被改掉：第 31 行 `run: python update_release.py ${{ inputs.date != '' && format('--date {0}', inputs.date) || '' }}`
   - 允許殘留：改後在同一 step 的 `env:` 區塊會新增一行 `${{ inputs.date }}`（本任務新增）。判定標準是 `run:` 的指令字串內不得含 `${{`
2. `grep -n 'run:.*\${{' .github/workflows/update-release.yml .github/workflows/deploy.yml` — 預期無輸出
   改前實測（2026-11-29，`88225b7`）：1 行，即上面第 31 行，本任務會改掉
3. `python -c "import yaml,sys;yaml.safe_load(open('.github/workflows/update-release.yml',encoding='utf-8'));print('yaml ok')"` — 輸出 `yaml ok`（改動後 YAML 仍可解析）

### 人工驗收

1. GitHub → Actions → `Update release data` → Run workflow，`date` 留空
   預期：`upd` 這一步的日誌顯示下載與版本比對正常；若無新版則印「已是最新，無需更新」，`updated=false`
2. 再次 Run workflow，`date` 填一個明確值（例如今天的 `2026_1129`）
   預期：`upd` 步驟的日誌顯示使用了該日期（有新版時存成 `release_2026_1129.js`）；無新版時仍正常結束
3. 再次 Run workflow，`date` 填 `x; echo INJECTED`
   預期：`upd` 步驟日誌中不出現 `INJECTED` 這一行；`update_release.py` 以該字串當 `--date` 值執行（有新版時會嘗試用它組檔名而失敗，或無新版時直接結束）。日誌出現 `INJECTED` 即視為未完成
