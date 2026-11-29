// js/dataLoader.js - 負責載入外部 JS 檔案
import errorHandler from './core/ErrorHandler.js';

let _itemBase = null;
let _forgeFormulas = null;
let _carpentryFormulas = null;
let _npcBase = null;
let _pets = null;
let _skillQuest = null;
let _objectBase = null;
let _forge = null; // 新增 _forge 變數
let _imageSheet = null;
let _items = null; // 新增 _items 變數
let _monsterBook = null; // 新增 _monsterBook 變數
let _fletchingFormulas = null;
let _arrowMaterialImg = null;
let _sharedLists = null;

/**
 * 載入 config/shared_lists.json（各頁面的人工指定清單）。
 * 失敗時直接拋出，交由 loadData() 的錯誤處理顯示訊息；
 * 不得回退成空清單，否則 Recycle 等頁會靜默列出錯誤資料。
 * @returns {Promise<Object>} - shared_lists.json 的內容
 */
async function loadSharedLists() {
    const response = await fetch('config/shared_lists.json');
    if (!response.ok) {
        throw new Error(`無法載入 shared_lists.json: ${response.status}`);
    }
    return await response.json();
}

/**
 * 從 versions.json 獲取最新版本的檔案路徑
 * @returns {Promise<string>} - 最新版本的 JS 檔案路徑
 */
async function getLatestVersionFilePath() {
    try {
        const response = await fetch('config/versions.json');
        if (!response.ok) {
            throw new Error(`無法載入 versions.json: ${response.status}`);
        }
        const versions = await response.json();
        
        // 找到最新的版本號（最大的數字鍵）
        const versionNumbers = Object.keys(versions).map(Number).sort((a, b) => b - a);
        const latestVersionNumber = versionNumbers[0];
        const latestVersionDate = versions[latestVersionNumber];
        
        return `releaseJs/release_${latestVersionDate}.js`;
    } catch (error) {
        console.error('獲取最新版本失敗，使用預設版本:', error);
        // 如果獲取失敗，回退到硬編碼的最新版本
        return 'releaseJs/release_2025_0417.js';
    }
}

export function loadData() {
    return new Promise(async (resolve, reject) => {
        const jsFilePath = await getLatestVersionFilePath(); // 動態獲取最新版本的 JS 檔案路徑

        try {
            // 共用清單設定：載入失敗要讓整個 loadData() reject
            _sharedLists = await loadSharedLists();

            // 載入所有需要的變數
            _itemBase = await loadJsFileVariable(jsFilePath, 'item_base');
            _forgeFormulas = await loadJsFileVariable(jsFilePath, 'FORGE_FORMULAS');
            _carpentryFormulas = await loadJsFileVariable(jsFilePath, 'CARPENTRY_FORMULAS');
            _npcBase = await loadJsFileVariable(jsFilePath, 'npc_base');
            _pets = await loadJsFileVariable(jsFilePath, 'pets');
            _skillQuest = await loadJsFileVariable(jsFilePath, 'SkillQuest');
            _objectBase = await loadJsFileVariable(jsFilePath, 'object_base');
            _forge = await loadJsFileVariable(jsFilePath, 'Forge');
            _imageSheet = await loadJsFileVariable(jsFilePath, 'IMAGE_SHEET');
            _items = await loadJsFileVariable(jsFilePath, 'Items');
            _monsterBook = await loadJsFileVariable(jsFilePath, 'MonsterBook');
            _fletchingFormulas = await loadJsFileVariable(jsFilePath, 'FLETCHING_FORMULAS');
            _arrowMaterialImg = await loadJsFileVariable(jsFilePath, 'ARROW_MATERIAL_IMG');
            
            // 載入 ItemPacks 變數並設置為全域變數
            try {
                window.ItemPacks = await loadJsFileVariable(jsFilePath, 'ItemPacks');
            } catch (error) {
                console.warn('ItemPacks 變數未找到，MOS Market 功能將不可用:', error);
                window.ItemPacks = [];
            }

            resolve({
                itemBase: _itemBase,
                FORGE_FORMULAS: _forgeFormulas,
                CARPENTRY_FORMULAS: _carpentryFormulas,
                npcBase: _npcBase,
                pets: _pets,
                skillQuest: _skillQuest,
                objectBase: _objectBase,
                forge: _forge,
                imageSheet: _imageSheet,
                items: _items,
                monsterBook: _monsterBook,
                fletchingFormulas: _fletchingFormulas,
                arrowMaterialImg: _arrowMaterialImg,
                sharedLists: _sharedLists
            });
        } catch (error) {
            console.error("數據載入失敗:", error);
            errorHandler.logDataError('loadData', error, { jsFilePath });
            reject(error);
        }
    });
}

// 提供 getter 函數，以便其他模組可以獲取數據
export function getItemBase() {
    return _itemBase;
}

export function getForgeFormulas() {
    return _forgeFormulas;
}

export function getCarpentryFormulas() {
    return _carpentryFormulas;
}

export function getNpcBase() {
    return _npcBase;
}

export function getPets() {
    return _pets;
}

export function getSkillQuest() {
    return _skillQuest;
}

export function getObjectBase() {
    return _objectBase;
}

export function getEnchantingChances() {
    return _forge; // 返回 Forge 物件，因為 enchantingChances 在其中
}

export function getImageSheet() {
    return _imageSheet;
}

export function getItems() {
    return _items;
}

export function getMonsterBook() {
    return _monsterBook;
}

export function getSharedLists() {
    return _sharedLists;
}

/**
 * 從 Google Sheet 載入數據。
 * @param {string} urlOrId - Google Sheet 的 URL 或 ID。
 * @param {string} [sheetName=''] - 工作表名稱 (可選)。
 * @returns {Promise<Array<Array<string>>>} - 解析後的 Google Sheet 數據 (陣列的陣列)。
 */
export async function loadGoogleSheetData(urlOrId, sheetName = '') {
    const CACHE_KEY = 'price_data';

    // 1. 從 Google Sheet 載入新資料
    const newData = await new Promise((resolve, reject) => {
        let spreadsheetId;
        const urlMatch = urlOrId.match(/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
        if (urlMatch) {
            spreadsheetId = urlMatch[1];
        } else {
            spreadsheetId = urlOrId;
        }

        if (!spreadsheetId) {
            return reject(new Error("無效的 Google Sheet URL 或 ID。"));
        }

        const actualSheetName = sheetName || 'Sheet1';
        const query = new google.visualization.Query(
            `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?sheet=${encodeURIComponent(actualSheetName)}`
        );

        query.send(response => {
            if (response.isError()) {
                const error = new Error('Google Charts Query Error: ' + response.getMessage());
                console.error('Google Charts Query Error: ' + response.getMessage());
                errorHandler.logApiError(`Google Sheets: ${spreadsheetId}`, error, { sheetName: actualSheetName });
                return reject(error);
            }

            const dataTable = response.getDataTable();
            const rowCount = dataTable.getNumberOfRows();
            const colCount = Math.min(dataTable.getNumberOfColumns(), 4);
            const rawSheetData = [];

            const headers = [];
            for (let i = 0; i < colCount; i++) {
                headers.push(dataTable.getColumnLabel(i));
            }
            rawSheetData.push(headers);

            for (let i = 0; i < rowCount; i++) {
                const row = [];
                for (let j = 0; j < colCount; j++) {
                    row.push(dataTable.getValue(i, j));
                }
                rawSheetData.push(row);
            }

            const processedData = processRawData(rawSheetData);
            localStorage.setItem('lastSuccessfulGoogleSheetUrl', urlOrId); // 儲存成功的 Google Sheet URL
            resolve(processedData);
        });
    });

    // 2. 從 localStorage 讀取舊資料
    const cachedData = localStorage.getItem(CACHE_KEY);
    if (!cachedData) {
        // 如果沒有舊資料，直接儲存新資料並返回
        saveMarketDataToLocalStorage(newData);
        return newData;
    }

    try {
        const parsedData = JSON.parse(cachedData);
        const oldData = processRawDataFromLocalStorage(parsedData);
        
        // 3. 呼叫衝突處理函式
        return await handleDataConflict(newData, oldData);
    } catch (e) {
        console.error("解析或處理 localStorage 中的快取數據失敗，將使用新資料覆蓋。", e);
        // 如果解析或處理舊資料失敗，則直接儲存新資料
        saveMarketDataToLocalStorage(newData);
        return newData;
    }
}

/**
 * 處理新舊資料的衝突。
 * @param {Array<Array<any>>} newData - 從網路載入的新資料。
 * @param {Array<Array<any>>} oldData - 從 localStorage 載入的舊資料。
 * @returns {Promise<Array<Array<any>>>} - 合併後的最終資料。
 */
export async function handleDataConflict(newData, oldData) {
    const oldDataMap = new Map(oldData.map(row => [row[0], row]));
    const newDataMap = new Map(newData.map(row => [row[0], row]));

    const addedData = [];
    const conflictData = [];
    const unchangedData = [];
    const keptData = [];

    // 找出新增和衝突的資料
    for (const newRow of newData) {
        const itemId = newRow[0];
        if (oldDataMap.has(itemId)) {
            const oldRow = oldDataMap.get(itemId);
            // 比較價格是否相同 (比較到小數點後兩位)
            if (JSON.stringify(newRow.slice(1)) !== JSON.stringify(oldRow.slice(1))) {
                conflictData.push({
                    item_id: itemId,
                    old_price: oldRow.slice(1),
                    new_price: newRow.slice(1)
                });
            } else {
                // 新舊數據相同，保留舊數據
                unchangedData.push(oldRow);
            }
        } else {
            addedData.push(newRow);
        }
    }

    // 找出需要保留的舊資料（不在新數據中的舊數據應該被保留）
    for (const oldRow of oldData) {
        const itemId = oldRow[0];
        if (!newDataMap.has(itemId)) {
            // 舊數據中的項目在新數據中不存在，應該保留
            keptData.push(oldRow);
        }
        // 如果舊數據中的項目在新數據中存在，則會在上面的循環中處理
    }

    if (conflictData.length === 0) {
        // 沒有衝突，直接合併：保留的舊數據 + 無變化的數據 + 新增的數據
        const mergedData = [...keptData, ...unchangedData, ...addedData];
        console.log(`合併結果: 保留舊數據 ${keptData.length} 筆, 無變化數據 ${unchangedData.length} 筆, 新增數據 ${addedData.length} 筆`);
        saveMarketDataToLocalStorage(mergedData);
        return mergedData;
    } else {
        // 有衝突，呼叫 UI 進行處理
        try {
            // 假設 main.js 會將 showConflictResolutionModal 掛載到 window.ui
            const resolution = await window.ui.showConflictResolutionModal(conflictData);
            
            let resolvedConflicts;
            if (resolution === 'apply_new') {
                resolvedConflicts = conflictData.map(c => [c.item_id, ...c.new_price]);
            } else { // 'keep_old'
                resolvedConflicts = conflictData.map(c => [c.item_id, ...c.old_price]);
            }

            // 合併所有數據：保留的舊數據 + 無變化的數據 + 解決衝突的數據 + 新增的數據
            const finalData = [...keptData, ...unchangedData, ...resolvedConflicts, ...addedData];
            saveMarketDataToLocalStorage(finalData);
            return finalData;

        } catch (error) {
            console.error("解決衝突時發生錯誤:", error);
            errorHandler.logUIError('conflictResolution', error, { conflictCount: conflictData.length });
            // 發生錯誤時，預設保留舊資料並合併新增資料
            const mergedData = [...keptData, ...unchangedData, ...addedData];
            saveMarketDataToLocalStorage(mergedData);
            return mergedData;
        }
    }
}

/**
 * 處理從 localStorage 載入的原始數據，轉換為所需格式。
 * localStorage 儲存的數據包含 item id, item name, market buy price, market sell price。
 * @param {Array<Array<any>>} rawData - 從 localStorage 載入的原始數據。
 * @returns {Array<Array<any>>} - 處理後的數據，每行包含 [item id, item name, market buy price, market sell price]。
 */
export function processRawDataFromLocalStorage(rawData) {
    const processedData = [];
    for (const row of rawData) {
        if (row.length < 4) {
            console.warn("processRawDataFromLocalStorage: 行數據不足 4 個欄位，跳過。", row);
            continue;
        }

        const id = parseNumericField(row[0]);
        const marketBuy = parseNumericField(row[1]);
        const marketSell = parseNumericField(row[2]);
        const customPrice = parseNumericField(row[3]);

        if (id === null || marketBuy === null || marketSell === null || customPrice === null) {
            console.warn("processRawDataFromLocalStorage: 欄位轉型失敗，跳過。", row);
            continue;
        }

        if (marketBuy === 0 && marketSell === 0 && customPrice === 0) {
            console.warn("processRawDataFromLocalStorage: 後 3 個數字皆為 0，跳過。", row);
            continue;
        }

        processedData.push([id, marketBuy, marketSell, customPrice]);
    }
    return processedData;
}

/**
 * 處理原始數據，過濾無效行並轉換為所需格式。
 * @param {Array<Array<string>>} rawData - 原始的 Google Sheet 或 CSV 數據 (可能包含標頭行)。
 * @returns {Array<Array<any>>} - 處理後的數據，每行包含 [item id, item name, market buy price, market sell price]。
 */
export function processRawData(rawData) {
    const processedData = [];
    for (let i = 0; i < rawData.length; i++) {
        const row = rawData[i];
        // 只考慮前 4 個欄位
        if (row.length < 4) {
            console.warn("processRawData: 行數據不足 4 個欄位，跳過。", row);
            continue; // 行數據不足，跳過
        }

        // 欄位對應：id, market buy, market sell, custom price
        const id = parseNumericField(row[0]);
        const marketBuy = parseNumericField(row[1]);
        const marketSell = parseNumericField(row[2]);
        const customPrice = parseNumericField(row[3]);

        // 嘗試轉型為數字，如轉型失敗捨棄該行
        if (id === null || marketBuy === null || marketSell === null || customPrice === null) {
            console.warn("processRawData: 欄位轉型失敗，跳過。", row);
            continue; // 轉型失敗，視為無效行
        }

        // 轉型後如後 3 個數字皆為 0 捨棄該行 (market buy, market sell, custom price)
        if (marketBuy === 0 && marketSell === 0 && customPrice === 0) {
            console.warn("processRawData: 後 3 個數字皆為 0，跳過。", row);
            continue; // 後 3 個數字皆為 0，視為無效行
        }

        // 只保留 id, market buy, market sell, custom price 這四個欄位
        processedData.push([id, marketBuy, marketSell, customPrice]);
    }
    return processedData;
}

/**
 * 將市場價格數據儲存到 localStorage。
 * localStorage 應儲存一個二維陣列，其中包含 item id, item name, market buy price 和 market sell price。
 * 不儲存標頭行。
 * @param {Array<Array<any>>} marketData - 處理後的市場價格數據。
 */
export function saveMarketDataToLocalStorage(marketData) {
    const CACHE_KEY = 'price_data'; // 將鍵名設定為 price_data
    // 儲存 id, market buy, market sell, custom price 這四個欄位
    const dataToStore = marketData.map(row => [row[0], row[1], row[2], row[3]]);
    try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(dataToStore));
    } catch (e) {
        console.error("儲存數據到 localStorage 失敗。", e);
    }
}

/**
 * 載入指定的 JS 檔案並從中提取一個全域變數。
 * @param {string} filePath - JS 檔案的路徑。
 * @param {string} variableName - 要提取的全域變數名稱。
 * @returns {Promise<any>} - 包含提取到的變數值的 Promise。
 */
export function loadJsFileVariable(filePath, variableName) {
    return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = filePath;
        script.onload = () => {
            // 添加一個小的延遲，確保全域變數完全可用
            setTimeout(() => {
                if (window[variableName]) {
                    resolve(window[variableName]);
                } else {
                    console.error(`變數 ${variableName} 在 ${filePath} 中未找到。`);
                    reject(new Error(`變數 ${variableName} 在 ${filePath} 中未找到。`));
                }
                document.head.removeChild(script); // 清理 DOM
            }, 50); // 50 毫秒延遲
        };
        script.onerror = () => {
            const error = new Error(`載入 JS 檔案失敗: ${filePath}`);
            errorHandler.logApiError(filePath, error, { variableName });
            reject(error);
            document.head.removeChild(script); // 清理 DOM
        };
        document.head.appendChild(script);
    });
}

/**
 * 輔助函數：將欄位內容轉型為數字。
 * - 如果內容為空字串，轉型為 0。
 * - 如果內容非空但無法轉型為有效數字，返回 null。
 * @param {string} value - 欄位原始字串內容。
 * @returns {number|null} - 轉型後的數字或 null。
 */
function parseNumericField(value) {
    if (value === '' || value === null) {
        return 0;
    }
    const num = Number(value);
    if (isNaN(num)) {
        return null;
    }
    return num;
}