// 社群價格寫入端（Google Apps Script，V8）。部署步驟見同目錄 README.md。
// 讀取不經過這支腳本：網站直接查詢試算表。

// 腳本是從試算表的「擴充功能」建立的就留空；獨立專案要填試算表網址中 /d/ 與 /edit 之間那串
const SPREADSHEET_ID = '';
const SHEET_NAME = 'prices';
const HEADERS = ['item_id', 'saver_id', 'buy', 'buy_at', 'sell', 'sell_at'];
// 寫入名稱：自訂前綴（1–20 字）- 6 碼亂數。字元表不含容易看錯的 i、l、o、0、1
const WRITE_NAME_PATTERN = /^.{1,20}-[abcdefghjkmnpqrstuvwxyz23456789]{6}$/u;
const MAX_ITEMS = 500;
const MAX_ITEM_ID = 1000000;
const MAX_PRICE = 1000000000000;
const MAX_ROWS = 100000;
const COOLDOWN_SECONDS = 10;
const LOCK_TIMEOUT_MS = 20000;

/** 在編輯器手動執行一次：建立分頁與私密金鑰 */
function setup() {
  const spreadsheet = SPREADSHEET_ID ? SpreadsheetApp.openById(SPREADSHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) throw new Error('獨立的 Apps Script 專案要先填 SPREADSHEET_ID');
  const sheet = spreadsheet.getSheetByName(SHEET_NAME) || spreadsheet.insertSheet(SHEET_NAME);
  sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
  sheet.setFrozenRows(1);
  const properties = PropertiesService.getScriptProperties();
  // 金鑰換掉的話，所有名稱的代碼都會改變，既有資料就對不起來，所以只在沒有時產生
  if (!properties.getProperty('secret')) properties.setProperty('secret', Utilities.getUuid() + Utilities.getUuid());
  properties.setProperty('spreadsheetId', spreadsheet.getId());
  console.log('sheetId: ' + spreadsheet.getId());
}

function doPost(e) {
  let result;
  try {
    result = handleRequest(JSON.parse(e.postData.contents), Date.now());
  } catch (err) {
    console.error(err);
    result = { ok: false, error: err instanceof SyntaxError ? 'invalid' : 'server' };
  }
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}

function handleRequest(request, now) {
  const properties = PropertiesService.getScriptProperties();
  const secret = properties.getProperty('secret');
  const spreadsheetId = properties.getProperty('spreadsheetId');
  if (!secret || !spreadsheetId) return { ok: false, error: 'not_ready' };

  // 一次只換一個：寫入名稱是密碼，批次換取會讓人試得更快
  if (request && request.action === 'code') {
    const name = normalizeName(request.name);
    return name ? { ok: true, saverId: saverId(name, secret) } : { ok: false, error: 'invalid' };
  }

  if (request && request.action === 'save') {
    const name = normalizeName(request.name);
    const items = parseItems(request.items);
    if (!name || !items) return { ok: false, error: 'invalid' };
    return saveItems(spreadsheetId, saverId(name, secret), items, now);
  }

  return { ok: false, error: 'invalid' };
}

function normalizeName(name) {
  if (typeof name !== 'string') return null;
  const normalized = name.normalize('NFKC').trim().toLowerCase();
  return WRITE_NAME_PATTERN.test(normalized) ? normalized : null;
}

/** 寫入名稱不落地：試算表只存 HMAC 代碼（即讀取代碼）。前綴讓試算表一定把它當文字 */
function saverId(normalizedName, secret) {
  const bytes = Utilities.computeHmacSha256Signature(normalizedName, secret, Utilities.Charset.UTF_8);
  const hex = bytes
    .map(function (byte) {
      return ('0' + (byte & 255).toString(16)).slice(-2);
    })
    .join('');
  return 's_' + hex.slice(0, 32);
}

/** 格式不對回 null；買賣都是 0 的道具略過 */
function parseItems(items) {
  if (!Array.isArray(items) || items.length > MAX_ITEMS) return null;
  const parsed = [];
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (!Array.isArray(item)) return null;
    const id = item[0];
    const buy = item[1];
    const sell = item[2];
    if (!Number.isInteger(id) || id < 0 || id > MAX_ITEM_ID || !isPrice(buy) || !isPrice(sell)) return null;
    if (buy > 0 || sell > 0) parsed.push([id, buy, sell]);
  }
  return parsed;
}

function isPrice(value) {
  return typeof value === 'number' && value >= 0 && value <= MAX_PRICE;
}

/**
 * 把一次回報併進整張表（直接改 rows）。新蓋舊；0 不寫入，保留舊值與舊時間。
 * 回傳新增列數與變動範圍（rows 的索引），呼叫端只寫回這一段。
 */
function mergeRows(rows, id, items, now) {
  const index = new Map();
  rows.forEach(function (row, position) {
    if (row[1] === id) index.set(Number(row[0]), position);
  });
  let added = 0;
  let first = Infinity;
  let last = -1;
  items.forEach(function (item) {
    let position = index.get(item[0]);
    if (position === undefined) {
      position = rows.push([item[0], id, '', '', '', '']) - 1;
      index.set(item[0], position);
      added += 1;
    }
    const row = rows[position];
    if (item[1] > 0) {
      row[2] = item[1];
      row[3] = now;
    }
    if (item[2] > 0) {
      row[4] = item[2];
      row[5] = now;
    }
    first = Math.min(first, position);
    last = Math.max(last, position);
  });
  return { added: added, first: first, last: last };
}

function saveItems(spreadsheetId, id, items, now) {
  const success = { ok: true, saverId: id, updatedAt: now, saved: items.length };
  if (!items.length) return success;

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(LOCK_TIMEOUT_MS)) return { ok: false, error: 'busy' };
  try {
    const cache = CacheService.getScriptCache();
    if (cache.get('cooldown:' + id)) return { ok: false, error: 'cooldown' };

    const sheet = SpreadsheetApp.openById(spreadsheetId).getSheetByName(SHEET_NAME);
    if (!sheet) return { ok: false, error: 'not_ready' };
    const count = sheet.getLastRow() - 1;
    const rows = count > 0 ? sheet.getRange(2, 1, count, HEADERS.length).getValues() : [];
    const merged = mergeRows(rows, id, items, now);
    if (merged.added > 0 && rows.length > MAX_ROWS) return { ok: false, error: 'full' };

    // setValues 不會自動長出新列，不夠時要先插入
    const missing = rows.length + 1 - sheet.getMaxRows();
    if (missing > 0) sheet.insertRowsAfter(sheet.getMaxRows(), missing);
    sheet
      .getRange(merged.first + 2, 1, merged.last - merged.first + 1, HEADERS.length)
      .setValues(rows.slice(merged.first, merged.last + 1));
    SpreadsheetApp.flush();
    cache.put('cooldown:' + id, '1', COOLDOWN_SECONDS);
    return success;
  } finally {
    lock.releaseLock();
  }
}
