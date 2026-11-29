import i18n from '../i18n.js'; // 導入 i18n 模組
import { getItemSellPrice, formatNumberWithThousandsSeparator, getItemDisplayContent } from '../utils.js'; // 導入相關函數

export function generateMonsterWorthTable(containerId, npcBase, generateTableHTML, createItemNameMap, itemBase, fletchingFormulas, arrowMaterialImg) {
    const container = document.getElementById(containerId);

    if (!npcBase) {
        container.innerHTML = `<p>${i18n.translate('monster_worth_data_not_loaded')}</p>`;
        return;
    }

    // 獲取 imageSheet 數據
    const imageSheet = window.allData?.imageSheet || null;

    // 使用 i18n.translate 翻譯表頭
    const headerKeys = ['Name', 'health', 'accuracy', 'strength', 'defense', 'magic', 'Melee Block', 'Magic Block', 'Archery Block', 'drops', 'worth'];

    const rowMapper = (monster) => {
        // 篩選沒有 drops 資料的對象
        if (!monster.params || !monster.params.drops || monster.params.drops.length === 0) {
            return null; // 返回 null 表示跳過此行
        }

        let cumulativeChanceForTotal = 1;
        let finalTotalWorth = 0;
        // 首先計算所有 drops 的最終 totalWorth
        for (const drop of monster.params.drops) {
            const actualChance = cumulativeChanceForTotal * drop.chance;
            cumulativeChanceForTotal *= (1 - drop.chance);
            const npcBase = window.allData?.npcBase || null;
            const itemSellPrice = getItemSellPrice(drop.id, itemBase, npcBase);
            finalTotalWorth += itemSellPrice * actualChance;
        }

        let cumulativeChanceForDisplay = 1;
        const drops = monster.params.drops.map(drop => {
            const dropName = getItemDisplayContent(drop.id, itemBase, i18n.translate, 'image', imageSheet, fletchingFormulas, arrowMaterialImg);
            const actualChance = cumulativeChanceForDisplay * drop.chance;
            cumulativeChanceForDisplay *= (1 - drop.chance);

            const npcBase = window.allData?.npcBase || null;
            const itemSellPrice = getItemSellPrice(drop.id, itemBase, npcBase);
            const dropWorth = itemSellPrice * actualChance;
            // 判斷是否為重要掉落：大於最終 totalWorth 的 10%
            const isSignificantDrop = dropWorth > (finalTotalWorth * 0.1);
            const dropText = `${dropName} (${(actualChance * 100).toFixed(3).replace(/\.?0+$/, '')}%)`;
            return isSignificantDrop ? `<span style="color: red;">${dropText}</span>` : dropText;
        }).join(', ');
        
        return [
            i18n.translate(monster.name), // 直接翻譯 Monster 名稱
            monster.temp ? monster.temp.health : '',
            monster.temp.total_accuracy ? monster.temp.total_accuracy : '',
            monster.temp.total_strength ? monster.temp.total_strength : '',
            monster.temp.total_defense ? monster.temp.total_defense : '',
            monster.temp.magic ? monster.temp.magic : '',
            monster.temp.melee_block ? monster.temp.melee_block : '',
            monster.temp.magic_block ? monster.temp.magic_block : '',
            monster.temp.archery_block ? monster.temp.archery_block : '',
            drops,
            formatNumberWithThousandsSeparator(finalTotalWorth.toFixed(2)) // 新增 worth 欄位，並保留兩位小數，應用千分位分隔符號
        ];
    };

    // 獲取開關狀態
    const hideBoss = document.getElementById('hideBossToggle')?.checked || false;
    const hideRare = document.getElementById('hideRareToggle')?.checked || false;
    const hideElite = document.getElementById('hideEliteToggle')?.checked || false;

    // 隱藏開關對應的名稱關鍵字取自 config/shared_lists.json
    const [bossKeyword, rareKeyword, eliteKeyword] = window.allData.sharedLists.monsterWorth.hideNameKeywords;

    const filteredNpcBase = npcBase.filter(monster => {
        // 篩選沒有 drops 資料的對象
        if (!monster.params || !monster.params.drops || monster.params.drops.length === 0) {
            return false;
        }

        const monsterNameLower = monster.name.toLowerCase(); // 直接使用 monster.name 並轉換為小寫

        // 應用過濾邏輯 (不區分大小寫)
        if (hideBoss && monsterNameLower.includes(bossKeyword)) {
            return false;
        }
        if (hideRare && monsterNameLower.includes(rareKeyword)) {
            return false;
        }
        if (hideElite && monsterNameLower.includes(eliteKeyword)) {
            return false;
        }

        return true;
    });

    // 先轉換為 rows，並保留原始 monster 與其 worth 值
    const rowsWithWorth = filteredNpcBase.map(monster => {
        let cumulativeChance = 1;
        let totalWorth = 0;
        for (const drop of monster.params.drops) {
            const actualChance = cumulativeChance * drop.chance;
            cumulativeChance *= (1 - drop.chance);
            const npcBase = window.allData?.npcBase || null;
            const itemSellPrice = getItemSellPrice(drop.id, itemBase, npcBase);
            totalWorth += itemSellPrice * actualChance;
        }
        return { monster, worth: totalWorth };
    });

    // 依 worth 降序排序
    rowsWithWorth.sort((a, b) => b.worth - a.worth);

    // 擷取排序後的 monster 陣列
    const sortedMonsters = rowsWithWorth.map(entry => entry.monster);
    const tableHTML = generateTableHTML(headerKeys, sortedMonsters, rowMapper, i18n.translate);
    container.innerHTML = tableHTML;
}