# Task List

> MO Price 開發任務追蹤。

---

## Suggested Implementation Order

```text
test1 -> price1 -> xp1 -> parts1 -> parts2
table1 -> sidebar1 -> profile1 -> profile2 -> equipment1
recipe1 -> forging1 -> forging2 -> carpentry1 -> recycle1
enchant1 -> breeding1 -> market1 -> fletching1
jewelry1 -> alchemy1 -> cooking1 -> wizardry1 -> fungiculture1
woodcutting1 -> mining1 -> fishing1 -> farming1 -> mushroom1
```

---

## Modules / Tasks

### React Static Shell Module

Owns Vite/React/TypeScript setup, static build output, hash routing, app shell, theme, language controls, and legacy-site entry links.

| Task | 狀態 | 優先級 | 依賴 | 交付物 |
|---|---|---|---|---|
| `sidebar1` | 等待 | High | test1 | 側邊欄多層選單（lottery、craft 子群組），既有路徑不變 |
| `profile2` | 等待 | High | profile1, sidebar1 | 側欄玩家下拉、更新按鈕、編輯等級彈窗 |

### Release Data / Pricing Module

Owns runtime `releaseJs` loading, typed release snapshots, item imagery, local market price storage, CSV, and Google Sheet integration.

| Task | 狀態 | 優先級 | 依賴 | 交付物 |
|---|---|---|---|---|
| `price1` | 等待 | High | test1 | 價格層重構：純函式、價格 Map、價格來源 |
| `xp1` | 等待 | High | test1 | 材料經驗表與期望經驗計算 |
| `recipe1` | 等待 | High | price1 | object_base 配方轉換層、成功率、依序抽、期望產值與經驗 |
| `profile1` | 等待 | High | test1 | 玩家技能資料層、Context、排行榜解析與等級不足變色元件 |
| `market1` | 等待 | Medium | test1, price1 | 市價頁：刪除確認、逐筆衝突、最後更新時間、總表搜尋 |

### React Pages Module

Owns React route implementations for Wiki, price calculators, market tools, version comparison, and feature-specific pages.

| Task | 狀態 | 優先級 | 依賴 | 交付物 |
|---|---|---|---|---|
| `parts1` | 等待 | High | price1 | 利潤與 ROI 顯示、來源徽章、材料明細元件 |
| `parts2` | 等待 | High | parts1, price1 | 就地調價彈窗 |
| `table1` | 等待 | High | test1 | DataTable：匯出 CSV、篩選開關、欄位預設隱藏 |
| `forging1` | 等待 | High | price1, xp1, parts1, parts2, table1, profile1, profile2 | Forging 頁利潤、ROI、期望經驗、材料明細、等級變色 |
| `forging2` | 等待 | Medium | forging1, recipe1 | Forging 頁 Furnace 冶煉表（23 筆） |
| `carpentry1` | 等待 | High | price1, xp1, parts1, parts2, table1, profile1, profile2 | Carpentry 頁排除不可製作與利潤、期望經驗、等級變色 |
| `recycle1` | 等待 | High | price1, xp1, parts1, parts2, table1, profile1, profile2 | Recycle 新排除規則（新舊站）、差額與期望經驗 |
| `enchant1` | 等待 | Medium | price1, parts1, parts2, table1 | Enchanting 頁依所選方案的利潤與 ROI |
| `breeding1` | 等待 | Medium | price1, parts1, table1, profile1, profile2 | Breeding 頁依所選方案的利潤與等級變色 |
| `equipment1` | 等待 | Medium | profile1, profile2 | Equipment「我的數值」改由目前玩家供應 |
| `fletching1` | 等待 | Medium | price1, xp1, parts1, parts2, table1, profile1, profile2, sidebar1 | craft/Fletching 頁 |
| `jewelry1` | 等待 | Medium | recipe1, parts1, parts2, table1, profile2, sidebar1 | craft/Jewelry 頁與共用 craft 技能頁元件 |
| `alchemy1` | 等待 | Medium | jewelry1 | craft/Alchemy 頁 |
| `cooking1` | 等待 | Medium | jewelry1 | craft/Cooking 頁 |
| `wizardry1` | 等待 | Medium | jewelry1 | craft/Wizardry 頁 |
| `fungiculture1` | 等待 | Medium | jewelry1 | craft/Fungiculture 頁（孢子製作） |
| `woodcutting1` | 等待 | Medium | recipe1, parts1, parts2, table1, profile2, sidebar1 | gather 群組、woodcutting 頁與共用 gather 技能頁元件 |
| `mining1` | 等待 | Medium | woodcutting1 | gather/mining 頁 |
| `fishing1` | 等待 | Medium | woodcutting1 | gather/fishing 頁 |
| `farming1` | 等待 | Medium | woodcutting1 | gather/farming 頁 |
| `mushroom1` | 等待 | Medium | woodcutting1 | gather/mushroom 頁（蘑菇採集） |

### Maintenance / Other

Cross-module validation、發布流程與 workflow 安全性。

| Task | 狀態 | 優先級 | 依賴 | 交付物 |
|---|---|---|---|---|
| `test1` | 等待 | High | - | vitest 與 jsdom 測試基礎、既有價格與計算的基準測試 |

---

## Module Dependencies

- React Static Shell Module -> Release Data / Pricing Module
- Release Data / Pricing Module -> React Pages Module
