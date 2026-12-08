# 社群價格：Apps Script 部署步驟

寫入端是 `Code.js`，讀取由網站直接查試算表。需要一個 Google 帳號。

## 1. 建立試算表與腳本

1. 開啟 <https://sheets.new>，幫試算表取名（例如 `mo-price-community`）。
2. 上方選單 **擴充功能 → Apps Script**。
3. 左側 `Code.gs` 內容全部刪掉，貼上本目錄 `Code.js` 的全部內容，按 `Ctrl+S` 儲存。

打不開「擴充功能 → Apps Script」時，改用獨立專案：

1. 在雲端硬碟 **新增 → 更多 → Google Apps Script**（或開 <https://script.new>），帳號要對試算表有編輯權。
2. 貼上 `Code.js` 後，把開頭的 `SPREADSHEET_ID` 填成試算表網址 `/d/` 與 `/edit` 之間那串：

   ```js
   const SPREADSHEET_ID = '你的試算表ID';
   ```

3. 儲存，之後的步驟相同。這個值只留在 Apps Script 裡，不用改 repo 的 `Code.js`。

## 2. 初始化與授權

1. 編輯器上方的函式下拉選 `setup`，按 **執行**。
2. 跳出授權視窗時：**審查權限** → 選你的帳號 → 出現「Google 尚未驗證這個應用程式」時按 **進階** → **前往「（你的專案名）」** → **允許**。
   這是你自己貼上的腳本；它只會開啟這一份試算表。
3. 下方執行記錄會印出 `sheetId: ...`，記下來。回試算表應該多了 `prices` 分頁。

## 3. 部署成網頁應用程式

1. 右上 **部署 → 新增部署作業**。
2. 左上齒輪（選取類型）選 **網頁應用程式**。
3. 設定：
   - **執行身分**：我
   - **誰可以存取**：**所有人**（不要選「所有已登入 Google 帳戶的使用者」，否則訪客會被要求登入）
4. 按 **部署**，複製 **網頁應用程式網址**（以 `/exec` 結尾）。

## 4. 試算表分享權限

回到試算表，右上 **共用** → 一般存取權改成 **知道連結的任何人**，角色選 **檢視者**。

不要給編輯者：任何人都能直接改資料。

## 5. 填設定值

這兩個值不進 git。

**線上網站：** repo 的 **Settings → Secrets and variables → Actions → New repository secret**，建立 `COMMUNITY_SHEET_ID` 與 `COMMUNITY_WEB_APP_URL`。部署時會自動寫成設定檔。

**本機開發：** 自己建立 `config/community_price.json`：

```json
{
    "sheetId": "步驟 2 記下的 sheetId",
    "webAppUrl": "步驟 3 複製的 /exec 網址"
}
```

兩個值仍會公開在網站上（瀏覽器要用到），這是預期的。改了 secret 要重新部署（Actions → Deploy Pages → Run workflow）才生效。

## 6. 驗證

腳本是否可呼叫（PowerShell，網址換成你的）：

```powershell
Invoke-RestMethod -Method Post -Uri 'https://script.google.com/macros/s/XXXX/exec' -ContentType 'text/plain;charset=utf-8' -Body '{"action":"code","name":"test-abc234"}'
```

預期看到 `ok` 為 `True`、`saverId` 是一個 `s_` 開頭的字串。

網站端（瀏覽器跨網域是否讀得到回應，只有這步驗得到）：

1. `npm run dev`，開啟 <http://localhost:5173/#/community-price>。
2. 名稱前綴隨意填、按建立，幾秒後應出現讀取代碼。
3. 搜尋道具、填價格、按提交，應顯示「已提交」。
4. 試算表 `prices` 分頁出現一列。
5. 複製讀取代碼，到價格設定頁加進白名單，回社群價格頁應看到剛才的價格。

任何一步出現「連線失敗」，把訊息和瀏覽器主控台的錯誤留下來。

## 之後修改腳本

貼上新內容並儲存後：**部署 → 管理部署作業 → 鉛筆圖示 → 版本選「新版本」→ 部署**。這樣網址不變。

按「新增部署作業」會產生新網址，要連 secret `COMMUNITY_WEB_APP_URL` 和本機設定檔一起改。

## 注意

- 不要刪掉或改動腳本屬性裡的 `secret`：所有讀取代碼會改變，既有資料對不起來。重跑 `setup` 不會覆蓋它。
- 要清除垃圾資料，直接在試算表刪列。
