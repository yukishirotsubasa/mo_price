---
keywords: [新舊版對照, parity, 側欄入口, 欄位對照, 抽樣數值, localStorage, 上傳前檢查]
updated: 2026-11-30
---

# 新舊版整站對照結論

舊版（`index.html`）與 React 子站（`react/index.html`）逐頁對照「顯示欄位」與「計算數值」的
結論，供決定能否上傳。本文只記錄對照結果，不含修改。

## 對照方法與環境

- 兩版都由同一個 origin 提供：專案根目錄起 `python -m http.server 8777`，舊版在
  `http://127.0.0.1:8777/index.html`，新版在 `http://127.0.0.1:8777/react/index.html`。
  同 origin 才能驗 `localStorage` 共用。
- 新版產物由 `npm ci && npm run build` 當場建出（commit `28bc7da` 之後、本輪 `i18n1`／`pages10`
  已套用）。
- 對照時 `localStorage` 的 `price_data` 不存在、`selectedLanguage` 為 `en`、`theme` 為 `light`，
  欄位名稱才是未翻譯的原始 key，可逐字比對。
- 每頁的欄位數與欄位名稱用 `table > thead > tr` 的 `th` 逐一讀出（排除嵌套表格），
  抽樣值用 `table > tbody > tr` 的第一列、中段列（`floor(n/2)`）、最後一列。
- 有按鈕或篩選的頁面另外逐狀態取第一列：Key Worth 7 個箱子全取、Rare Key 28 把鑰匙全取、
  Present 5 種禮物全取、Open Item 16 個箱子全取、Firelord Set 取 5 個目標（index 0/1/2/11/21，
  共 22 個）、Monster Worth 3 個 toggle 各單獨開啟、Skill Quest 3 個難度加 `skill=fishing`。
- 舊版側欄實際啟用的入口數以指令實測為 24：
  `python -c "import re;h=re.sub(r'<!--.*?-->','',open('index.html',encoding='utf-8').read(),flags=re.S);print(len(re.findall(r'class=\"[^\"]*tab-button', h)))"`
  輸出 `24`。新版側欄的路由連結實測也是 24 條，一一對應。

## 逐頁對照

欄位數為「舊版 / 新版」實際數到的 `th` 數量。

| 舊版入口 | 新版路由 | 欄位數 | 欄位名稱與順序 | 抽樣數值 |
|---|---|---|---|---|
| Version Comparison (`tab11`) | `version-comparison` | 5 / 5 | 相同（`Id,Name,Image,Inventory Slots,Params`；新版首欄顯示 `ID`） | 相同（n=25，首列 `5611`、末列 `5587`） |
| 說明 (`explanation-page`) | `explanation` | 無表格 / 無表格 | — | 內容相同（英文版 `explanation_en.html`、中文版 `explanation.html` 皆載入成功） |
| 市價編輯 (`tab10`) | `market` | 無資料時無表格 / 同 | — | 無 `price_data` 時兩版皆顯示空狀態 |
| 鍛造 (`forging-cost-page`) | `forging-cost` | 8 / 8 | 順序相同；名稱差異見差異 D4 | 相同（n=1247；三個抽樣點全同） |
| 木工 (`carpentry-cost-page`) | `carpentry-cost` | 5 / 5 | 順序相同；名稱差異見 D4 | 相同（n=272） |
| 怪物價值 (`monster-worth-page`) | `monster-worth` | 11 / 11 | 順序相同；大小寫差異見 D5 | 相同（n=357；三個 toggle 各 447 / 390 / 564 也相同） |
| 附魔 (`enchanting-cost-page`) | `enchanting-cost` | 9 / 9 | **第 7、8 欄順序相反**，見 D1 | 相同（n=1670） |
| 開箱 (`open-item-page`) | `open-item` | 4 / 4 | 順序相同 | 相同（16 個箱子逐一比對；列數差 1 的原因見 D2） |
| 鑰匙 (`key-page`) | `key` | 彙總表逐箱不同；掉落表 5 / 5 | **彙總表欄位數在切換箱子後與資料對不上**，見 D6 | 數值相同（7 個箱子的彙總值與掉落表首列全同） |
| 稀有鑰匙 (`rare-key-page`) | `rare-key` | 彙總表逐鑰匙不同；掉落表 5 / 5 | 相同 | 相同（28 把鑰匙逐一比對，欄位數與值皆符） |
| 禮物 (`present-page`) | `present` | 3 / 3 | 順序相同；`Value` 改名 `Wiki Price` | 相同（5 種禮物；列數差 1 的原因見 D2） |
| 飼養 (`breeding-page`) | `breeding` | 9 / 9 | 順序相同 | 成本與經驗相同（n=62）；`plan` 欄呈現不同，見 D3 |
| 回收 (`recycle-page`) | `recycle` | 7 / 7 | 順序相同 | 相同（n=879） |
| Firelord Set (`firelord-set-page`) | `firelord-set` | 9 / 9 | 順序相同 | 相同（22 個目標中抽 5 個，列數 19/20/14 與值皆同） |
| MOS 市場 (`mos-market-page`) | `mos-market` | 5 / 5 | 順序相同 | 相同（n=115） |
| 物品 (`tab1`) | `item` | 36 / 36 | 完全相同（含順序） | 相同（n=5612） |
| 木工 Wiki (`tab2`) | `carpentry` | 4 / 4 | 順序相同；首欄 `Item` → `Image` | 相同（n=272） |
| 鍛造 Wiki (`tab3`) | `forging` | 8 / 8 | 順序相同 | 相同（n=1253）；`Chance` 呈現不同，見 D7 |
| npc (`tab4`) | `npc` | 11 / 11 | 順序相同 | 相同（n=912） |
| 寵物 (`tab5`) | `pet` | 11 / 11 | 順序相同 | 相同（n=500）；缺值呈現不同，見 D8 |
| 技能任務 (`tab6`) | `skill-quest` | 10 / 10 | 完全相同 | 相同（n=1169；三個難度 Count 30/35/38、`skill=fishing` n=91 皆同） |
| 物件 (`tab7`) | `objects` | **2 / 3** | 新版多一欄 `Params`，見 D9 | `id`、`name` 兩欄相同（n=1109） |
| 造化之書 (`monster-book`) | `monster-book` | 5 / 5 | 順序相同 | 相同（n=130） |
| Monster Book Debuff (`monster-book-debuff`) | `monster-book-debuff` | 7 張表各 3 / 3 | 區塊數與欄位數相同；表頭名稱不同 | 相同（展開後 7 張表逐一比對） |

## 抽樣明細

以下為英文、無 `price_data` 狀態下的抽樣值。格式為 `舊版` / `新版`，只在不同處並列。

```text
forging-cost   n=1247  第一列  0 | Bronze Dagger | 1 | 材料 | 140 | 100.00%→100% | 140 | 66
                       中段列  623 | Enchanted Star Diamond Box | 1 | 材料 | 15,229,054 | 15,229,054 | 6,091,621.6
                       最後列  1252 | Headless Knight Outfit Box | 1 | 材料 | 5 | 5 | 0.4
carpentry-cost n=272   Fir Floor 1 / 1,000 / 500 ；Jingle Gnome Statue 1 / 0 / 0.4 ；Royal Window 45 / 38,205 / 0.4
monster-worth  n=357   Gate 1000,999,,500,89,50,75,100 / 672,000
                       Bloodworm 150,260,150,100 / 289.44 ；Cave Worm 12,10,6,8 / 2.2
enchanting     n=1670  0 Bronze Dagger 1 / 0% / 132 / 97.6 / 505
                       2227 Elemental Dragon Scale Boots 90 / 0% / 59,040 / 43,689.6 / 2228
                       5369 The Excalibur 30 / -25% / 1 / 0.4 / 5370
recycle        n=879   0 Bronze Dagger 50% / 132 / 28.5 ；678 Flaming Emerald Staff 50% / 92,364 / 13,083.6
                       1223 Ender Gloves of Archery 50% / 23,924,371 / 2,638,756
breeding       n=62    1 Gray Wolf[C]×Gray Wolf[C] cost 16,330 exp 136
                       83 Efreet[R]×Adult Afrit[R] cost 460,062.5 exp 602
                       130 Saint Archangel[L]×Hrungnir[A] cost 3,621,650 exp 22000
mos-market     n=115   Firelord Platemail 150/4,000/26.67 ；Firelord Necklace of Power 150/16,000/106.67
                       Living Halloween Armor 500/0.4/0
item           n=5612  5,611 Count Beak-ula[A] 1 … 20 … yes … 500 … 12
                       2,805 Poltergeist Gloves 1 … 1 … yes … 5 ；0 Bronze Dagger 132 / 4 / 6 … 1 … 4
carpentry wiki n=272   Fir Floor / yes / 1 ；Jingle Gnome Statue / no / 1 ；Royal Window / yes / 45
forging wiki   n=1253  0 Bronze Dagger 1 Chance 1→100% ；626 Enchanted Bahamut Box hidden=yes
                       1252 Headless Knight Outfit Box hidden=yes
npc            n=912   0 Gray Wizard 10,2,3,3,1 ；456 Death Guardian 580,580,50,350,,45,45
                       911 [BOSS] Resurrected Monster Book 10000,620,10,500,700,40,80,80
pet            n=500   1 Baby Ruby Dragon[C] 3,1,5 / 669 / 100000
                       251 Dark Pegasus[Egg] 0 / 2840 ；500 Count Beak-ula[A] 20,1,30 / 5611
skill-quest    n=1169  1 fishing 0 Raw Perch 30 Fishing Net（Common）
                       585 breeding 1400 Manticore[C] 5 ；1169 fungiculture 13650 Black Trumpet Mushroom 60
objects        n=1109  0 Fir tree ；554 Redhodium ；1108 Halloween Outdoor Decoration
monster-book   n=130   Gray Wizard 75 Flash Bolt Medallion 3 ；Ice Wyvern 500 Ice Feather 300
                       [BOSS] Resurrected Monster Book 2 Pumpkin Pinata[L] 5
mb-debuff      表1 Low Weapon Enchant Scroll -2/2，Ancient Weapon Enchant Scroll -1/320
               表2 Low Weapon Enchant Scroll -1/1，Ancient Weapon Enchant Scroll -1/170
```

按鈕／篩選狀態的抽樣（每狀態第一列，兩版相同者不重列）：

```text
key        7 箱彙總值與掉落表首列全同，例：Big Treasure Chest #1 彙總
           32927.07|30406.33|29577.36|21581.74|22282.51|16070.09|10593.98；掉落 n=118 首列
           100 Archdevil Wings 0.5% 0.5% 73,637.6
rare-key   28 把全同，例 Whiland 5488.51|5781.36|6104.35（掉落 n=15）、
           Devil's Triangle 18258.98|16711.78|18457.58|15077.05|16036.00（n=20）、
           Dungeon IV 36523.17|34029.65|35225.03|27137.62|22291.68（n=24）
present    Good 736→735 Iron Chainmail 3,726/1,863；Great 323→322 Gilded Gloves 88,000/35,200；
           Best 333→332 Steel Harpoon 400,000/160,000；Legendary 427→426 Enchanted Anti Dragon
           Shield 706,730/282,692；Rare 309→308 Reaper Scythe 1/0.4
open-item  16 箱首列全同，列數一律少 1（D2），例 Sunken Treasure 20→19 Uncut Superior Grade
           Crystal 20%/20%/800；Death's Deal 5→4 Spirit Fragment 8%/1,600
firelord   Soul Collector Helmet n=19、Monk Boots n=20、Firelord Quiver n=14，首列值全同
monster-worth  hide boss 447、hide rare 390、hide elite 564，首列 Gate 672,000 全同
skill-quest    Common 30 / Rare 35 / Legendary 38，skill=fishing n=91 Count 38，全同
```

## 差異清單

### 待修

| 編號 | 頁面 | 差異 | 對應任務 |
|---|---|---|---|
| D1 | `enchanting-cost` | 第 7、8 欄順序與舊版相反。舊版 `plan, prod price, prod, prod id`，新版 `plan, Product, Product Price, prod id`。兩版表頭與資料各自對齊，純粹是欄位順序不同 | `pages7` |
| D6 | `key` | 彙總表的 `th` 數量不隨箱子切換重置。重載後點第一個箱子為 `th=7 / td=7`（與舊版相同）；再點 Common Retaliation Chest 變成 `th=9 / td=8`；回到第一個箱子變成 `th=8 / td=7`。舊版每個狀態都是 `th` 與 `td` 相等。數值本身正確，但欄位對不上標題 | `pages8` |
| D9 | `objects` | 新版 3 欄（`ID,Name,Params`），舊版 2 欄（`id,name`）。多出來的 `Params` 欄舊版沒有 | `pages1` |
| D4 | `forging-cost`、`carpentry-cost`、側欄 | 新版把欄位標籤改成 `Materials`／`Material Price`／`Sell Price`／側欄 `Key Worth`，這些字串不在 `translations/ui_translations_*.json` 的 57 個 key 也不在 mo.ee 遠端翻譯裡，於是 `zh-tw` 下不翻譯。舊版同欄位用 `pattern`／`material price`／`sell price`／`鑰匙`，實測 `zh-tw` 顯示「材料／材料價格／賣價」 | `pages1` |

### 刻意保留

| 編號 | 頁面 | 差異 |
|---|---|---|
| D2 | `open-item`、`present` | 舊版把合計列放在 `tbody` 最後一列（所以列數多 1），新版放在表格外的文字。值相同：`open-item` 舊 `1,966.327`／新 `total: 1,966.33`；`present` 兩版都是 `avg: 11,599.97` |
| D3 | `breeding` | `plan` 欄呈現不同。舊版 `+15 Warg [Rare] (8.0%…`，新版 `+0Warg [Rare] 5% / 2,075.06…`。同列的 `cost`、`one bar`、`Full`、`comp`、`experience` 三個抽樣點全同 |
| D5 | 多頁 | 表頭大小寫與用字：`Id`→`ID`、`health`→`Health`、`base chance`→`Base Chance`、`Min Value`→`Min`、`Bonuses`→`Bonus`、`Item`→`Image`、`Value`→`Wiki Price`、`Kill counts`→`Kills`、`Experience`→`XP` 等 |
| D7 | 數字格式 | 新版加千分位、百分比去尾零：`100.00%`→`100%`、`0.50%`→`0.5%`、`73637.6`→`73,637.6`；wiki 鍛造的 `Chance` 舊版顯示 `1`、新版顯示 `100%` |
| D8 | `pet` | 缺值呈現：舊版出現 `undefined`、`NaN`、`無`，新版留空 |
| D10 | `version-comparison` | 舊版載入即以預設版本自動比較，新版要按 `Compare`（`pages3` 的序列載入設計）。新版的 `Remove Item` 區塊 0 筆時仍顯示 `(0)`，舊版 0 筆時不顯示該區塊 |
| D11 | `monster-book-debuff` | 新版 7 個區塊預設收合，舊版直接展開；展開後內容相同 |
| D12 | `market` | 舊版有 `Search Item`、`Search monster`、`refresh preview table` 三個按鈕，新版只有一個搜尋框即時過濾。實測輸入 `Bronze Dagger` 列出該物品與附魔版、輸入 `Gray Wizard` 列出該怪物掉落物，功能等價 |
| D13 | `enchanting-cost`、`firelord-set` | 材料／方案欄的呈現方式不同（舊版 `名稱 名稱 (價)*數量, …`，新版 `名稱 * 數量` 逐行），且材料排列順序不同；材料價格與成本的計算值相同 |

## 雙向切換與共用狀態

| 檢查 | 結果 |
|---|---|
| 舊版側欄 `React Version` 連結 | 存在，`href="react/index.html"`，實測載入新版 |
| 新版側欄 Legacy 群組 `Legacy Version` 連結 | 存在，`href="../index.html"`，實測回到舊版 |
| `price_data` | 在新版 `market` 把 Bronze Dagger 的 Market Buy／Sell 設為 `777`／`555`，`localStorage` 寫出 `[[0,777,555,0]]`；切到舊版後舊版讀到同一份，`forging-cost` 的賣價顯示 `555`（新版同頁也是 `555`）。檢查後已清掉這筆測試資料 |
| `theme` | 在新版切成 Dark → `localStorage.theme` 為 `dark`；切到舊版後舊版的 `documentElement[data-theme]` 也是 `dark` |
| `selectedLanguage` | 在新版選 `繁體中文` → `localStorage.selectedLanguage` 為 `zh-tw`；切到舊版後舊版 `#lang-select` 的值就是 `zh-tw` |
| 語言清單 | 兩版都是 25 個選項，代碼與名稱逐項相同、順序相同（`en, zh, zh-tw, es, pt-br, pt, ru, fr, de, id, vi, tr, pl, it, ko, uk, nl, cs, ro, sv, hu, da, lt, sk, et`），來源同為 `https://rpg-us2.mo.ee/languages` 回傳的 25 筆 |

## 結論

- 24 個入口全部有對應路由，欄位數只有 `objects` 一頁不同（D9）。
- 所有抽樣點的計算數值兩版一致，沒有任何一筆數值不符。
- 擋上傳的只有 D6（`key` 彙總表欄位與資料對不上），因為它會讓讀表的人把值對到錯的等級。
- D1、D9、D4 是欄位層面的落差，不影響數值，可在上傳前或上傳後處理。
- 其餘 D2、D3、D5、D7、D8、D10、D11、D12、D13 是呈現方式差異，維持現況。

## 決策紀錄

- `2026-11-30` 對照環境選用同一個 `http.server` 同時供兩版，未選分別起 `npm run dev` 與
  `file://`，因為 `localStorage` 共用必須同 origin 才驗得到
- `2026-11-30` D2、D3、D5、D7、D8、D10、D11、D12、D13 判為刻意保留；D1、D4、D6、D9 列為待修，
  其中 D6 判為擋上傳
