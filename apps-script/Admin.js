// 社群價格的管理函式。貼到「同一個」Apps Script 專案的另一個檔案（Admin.gs），在編輯器選函式按執行。
// 沿用 Code.js 的 SHEET_NAME、HEADERS 與腳本屬性。網頁應用程式只會呼叫 doPost，外部呼叫不到這裡的函式，
// 所以新增或修改這個檔案不用重新部署。

// ---- 刪除目標：至少填一個；兩個都填代表「這個人的這個道具」----
const TARGET_CODE = ''; // 讀取代碼 s_...，貼整段分享字串 名稱#s_... 也可以
const TARGET_ITEM_ID = null; // 道具 id，例如 37

// ---- 清除過舊資料：超過幾天沒更新就清掉；null 代表還沒設定 ----
const PURGE_OLDER_THAN_DAYS = null; // 例如 90

/** 價格和比較基準差到幾倍算可疑 */
const OUTLIER_FACTOR = 5;
const OUTLIER_EXAMPLES = 5;

/** 列出每個回報者：道具數、最後更新時間、可疑價格。可疑的排前面 */
function adminListSavers() {
  const rows = withLock_(function (sheet) {
    return readRows_(sheet).filter(isDataRow_);
  });
  const savers = summarizeSavers_(rows);
  console.log('回報者 ' + savers.length + ' 人，共 ' + rows.length + ' 列');
  savers.forEach(function (saver) {
    console.log(
      saver.code + '｜道具 ' + saver.items + '｜最後更新 ' + formatTime_(saver.lastAt) + '｜可疑 ' + saver.outliers.length,
    );
    saver.outliers.slice(0, OUTLIER_EXAMPLES).forEach(function (outlier) {
      console.log('    道具 ' + outlier.itemId + ' ' + outlier.side + ' ' + outlier.price + '（比較基準 ' + outlier.reference + '）');
    });
  });
}

/** 只列出 adminDelete 會刪哪些列，不改資料 */
function adminPreviewDelete() {
  const target = readTarget_();
  const matched = withLock_(function (sheet) {
    return readRows_(sheet).filter(isDataRow_).filter(target.matches);
  });
  logRows_('預覽（沒有刪除任何資料）：' + target.label + '，符合 ' + matched.length + ' 列', matched);
}

/** 真的刪除。刪錯可以用試算表的「檔案 → 版本記錄」還原 */
function adminDelete() {
  const target = readTarget_();
  const removed = withLock_(function (sheet) {
    const rows = readRows_(sheet);
    const data = rows.filter(isDataRow_);
    const matched = data.filter(target.matches);
    if (!matched.length) return matched;
    const kept = data.filter(function (row) {
      return !target.matches(row);
    });
    writeRows_(sheet, rows.length, kept);
    return matched;
  });
  logRows_('已刪除：' + target.label + '，共 ' + removed.length + ' 列', removed);
}

/** 只列出 adminPurge 會清掉什麼，不改資料 */
function adminPreviewPurge() {
  const cutoff = readCutoff_();
  const plan = withLock_(function (sheet) {
    return planPurge_(readRows_(sheet).filter(isDataRow_), cutoff);
  });
  logPurge_('預覽（沒有清除任何資料）', plan, cutoff);
}

/** 清掉超過 PURGE_OLDER_THAN_DAYS 沒更新的價格。清錯可以用「檔案 → 版本記錄」還原 */
function adminPurge() {
  const cutoff = readCutoff_();
  const plan = withLock_(function (sheet) {
    const rows = readRows_(sheet);
    const result = planPurge_(rows.filter(isDataRow_), cutoff);
    if (result.removed.length || result.clearedSides) writeRows_(sheet, rows.length, result.kept);
    return result;
  });
  logPurge_('已清除', plan, cutoff);
}

/** 把 prices 複製到雲端硬碟裡一份新的試算表（預設只有你看得到） */
function adminBackup() {
  const values = withLock_(function (sheet) {
    return [HEADERS].concat(readRows_(sheet).filter(isDataRow_));
  });
  const name = 'mo-price-backup ' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HHmm');
  const backup = SpreadsheetApp.create(name);
  const sheet = backup.getSheets()[0];
  sheet.setName(SHEET_NAME);
  const missing = values.length - sheet.getMaxRows();
  if (missing > 0) sheet.insertRowsAfter(sheet.getMaxRows(), missing);
  sheet.getRange(1, 1, values.length, HEADERS.length).setValues(values);
  console.log('已備份 ' + (values.length - 1) + ' 列到「' + name + '」：' + backup.getUrl());
}

/** 和 doPost 用同一個鎖，否則整理資料時有人回報，列會錯位 */
function withLock_(task) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(LOCK_TIMEOUT_MS)) throw new Error('有人正在寫入，請稍後再執行');
  try {
    const spreadsheetId = PropertiesService.getScriptProperties().getProperty('spreadsheetId');
    if (!spreadsheetId) throw new Error('還沒執行過 setup');
    const sheet = SpreadsheetApp.openById(spreadsheetId).getSheetByName(SHEET_NAME);
    if (!sheet) throw new Error('找不到 ' + SHEET_NAME + ' 分頁');
    return task(sheet);
  } finally {
    lock.releaseLock();
  }
}

/** 用 kept 取代原本的 oldCount 列資料 */
function writeRows_(sheet, oldCount, kept) {
  if (kept.length) sheet.getRange(2, 1, kept.length, HEADERS.length).setValues(kept);
  // 用清空而不是刪列：試算表不允許刪掉所有非凍結列
  if (oldCount > kept.length) sheet.getRange(2 + kept.length, 1, oldCount - kept.length, HEADERS.length).clearContent();
  SpreadsheetApp.flush();
}

function readCutoff_() {
  const days = PURGE_OLDER_THAN_DAYS;
  if (!(Number.isInteger(days) && days >= 1)) throw new Error('請先在檔案開頭把 PURGE_OLDER_THAN_DAYS 填成 1 以上的整數');
  return Date.now() - days * 86400000;
}

/**
 * 買價和賣價各自依更新時間判斷：過舊的那一邊清空，兩邊都沒了才移除整列。
 * 沒有更新時間的（手動填的資料）無法判斷，保留。
 */
function planPurge_(rows, cutoff) {
  const kept = [];
  const removed = [];
  let clearedSides = 0;
  rows.forEach(function (row) {
    const next = row.slice();
    let stale = 0;
    [
      [2, 3],
      [4, 5],
    ].forEach(function (side) {
      const at = Number(next[side[1]]);
      if (at > 0 && at < cutoff) {
        next[side[0]] = '';
        next[side[1]] = '';
        stale += 1;
      }
    });
    if (stale && next[2] === '' && next[4] === '') {
      removed.push(row);
    } else {
      kept.push(next);
      clearedSides += stale;
    }
  });
  return { kept: kept, removed: removed, clearedSides: clearedSides };
}

function logPurge_(action, plan, cutoff) {
  logRows_(
    action +
      '：' +
      formatTime_(cutoff) +
      ' 之前沒更新的資料。整列移除 ' +
      plan.removed.length +
      ' 列，另清空 ' +
      plan.clearedSides +
      ' 個單邊價格',
    plan.removed,
  );
}

function readRows_(sheet) {
  const count = sheet.getLastRow() - 1;
  return count > 0 ? sheet.getRange(2, 1, count, HEADERS.length).getValues() : [];
}

/** 手動編輯可能留下空列 */
function isDataRow_(row) {
  return row[0] !== '' && row[1] !== '';
}

function readTarget_() {
  const text = String(TARGET_CODE).trim().toLowerCase();
  const match = text.match(/s_[0-9a-f]{32}$/);
  // 填了卻解析不出代碼時要停下來，否則只剩道具 id，會刪到所有人的
  if (text && !match) throw new Error('TARGET_CODE 格式不對，應該是 s_ 加 32 個字元');
  const code = match ? match[0] : '';
  const itemId = TARGET_ITEM_ID;
  if (itemId !== null && !(Number.isInteger(itemId) && itemId >= 0)) throw new Error('TARGET_ITEM_ID 要是整數或 null');
  if (!code && itemId === null) throw new Error('請先在檔案開頭填 TARGET_CODE 或 TARGET_ITEM_ID');
  return {
    label: [code && '回報者 ' + code, itemId !== null && '道具 ' + itemId].filter(Boolean).join('、'),
    matches: function (row) {
      return (!code || row[1] === code) && (itemId === null || Number(row[0]) === itemId);
    },
  };
}

function summarizeSavers_(rows) {
  const savers = new Map();
  const quotes = new Map(); // 道具 + 買或賣 → 各人的價格
  rows.forEach(function (row) {
    const code = row[1];
    if (!savers.has(code)) savers.set(code, { code: code, items: 0, lastAt: 0, outliers: [] });
    const saver = savers.get(code);
    saver.items += 1;
    saver.lastAt = Math.max(saver.lastAt, Number(row[3]) || 0, Number(row[5]) || 0);
    [
      ['買價', row[2]],
      ['賣價', row[4]],
    ].forEach(function (side) {
      const price = Number(side[1]);
      if (!(price > 0)) return;
      const key = row[0] + '|' + side[0];
      if (!quotes.has(key)) quotes.set(key, []);
      quotes.get(key).push({ code: code, itemId: row[0], side: side[0], price: price });
    });
  });
  quotes.forEach(function (list) {
    if (list.length < 2) return;
    // 三人以上用全部的中位數：只拿「其他人」的話，一個亂填值會把正常的人也標成可疑。
    // 只有兩人時分不出誰錯，各自和對方比，兩邊都標出來
    const overall = median_(
      list.map(function (quote) {
        return quote.price;
      }),
    );
    list.forEach(function (quote, index) {
      const reference = list.length > 2 ? overall : list[1 - index].price;
      if (quote.price > reference * OUTLIER_FACTOR || quote.price * OUTLIER_FACTOR < reference) {
        savers.get(quote.code).outliers.push({ itemId: quote.itemId, side: quote.side, price: quote.price, reference: reference });
      }
    });
  });
  return Array.from(savers.values()).sort(function (a, b) {
    return b.outliers.length - a.outliers.length || b.items - a.items;
  });
}

function median_(values) {
  const sorted = values.slice().sort(function (a, b) {
    return a - b;
  });
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function formatTime_(ms) {
  return ms ? Utilities.formatDate(new Date(ms), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm') : '-';
}

function logRows_(title, rows) {
  console.log(title);
  rows.slice(0, 50).forEach(function (row) {
    console.log('    道具 ' + row[0] + '｜' + row[1] + '｜買 ' + (row[2] || '-') + '｜賣 ' + (row[4] || '-'));
  });
  if (rows.length > 50) console.log('    …其餘 ' + (rows.length - 50) + ' 列未列出');
}
