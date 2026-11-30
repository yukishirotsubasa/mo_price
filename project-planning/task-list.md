# Task List

> MO Price 新舊版並行上線前的對齊與發布流程追蹤。

---

## Suggested Implementation Order

```text
pages3 -> pages11 -> pages4 -> pages9
pages5 -> pages6 -> pages7 -> pages8
i18n1 -> pages10 -> test2
```

---

## Modules / Tasks

### React Static Shell Module

Owns Vite/React/TypeScript setup, static build output, hash routing, app shell, theme, language controls, and legacy-site entry links.

| Task | 狀態 | 優先級 | 依賴 | 交付物 |
|---|---|---|---|---|
| `reactstatic1` | 完成 | High | - | React static subsite scaffold and legacy navigation entry |
| `i18n1` | 等待 | Medium | `reactstatic1` | 語言清單與 UI 翻譯改與舊版同源 |

### Release Data / Pricing Module

Owns runtime `releaseJs` loading, typed release snapshots, item imagery, local market price storage, CSV, and Google Sheet integration.

| Task | 狀態 | 優先級 | 依賴 | 交付物 |
|---|---|---|---|---|
| `releasedata1` | 完成 | High | `reactstatic1` | Runtime release adapter and price store |

### React Pages Module

Owns React route implementations for Wiki, price calculators, market tools, version comparison, and feature-specific pages.

| Task | 狀態 | 優先級 | 依賴 | 交付物 |
|---|---|---|---|---|
| `pages1` | 完成 | High | `releasedata1` | React routes for main wiki, calculator, market, and comparison pages |
| `pages2` | 完成 | Medium | `pages1` | Full Firelord Set parity for market toggle and forge branch interactions |
| `pages3` | 等待 | High | `pages1` | 版本比較頁序列載入、全域清理與修改明細 |
| `pages4` | 等待 | High | `pages1` | Breeding 頁含食物成本、組合去重與 9 欄 |
| `pages5` | 等待 | Medium | `pages1` | Wiki Item 欄位改由 item_base_config.json 驅動 |
| `pages6` | 等待 | Medium | `pages1` | npc / Pet / Monster Worth 補齊缺少欄位 |
| `pages7` | 等待 | Medium | `pages1` | Enchanting 頁 prod id 欄與方案切換 |
| `pages8` | 等待 | Medium | `pages1` | Key Worth 與 Rare Key 期望值彙總表 |
| `pages9` | 等待 | Medium | `pages1` | Skill Quest 10 欄與難度／技能篩選 |
| `pages10` | 等待 | Low | `pages1` | 說明頁路由與中英文切換 |
| `pages11` | 等待 | Medium | `pages3` | 版本比較頁 New / Remove 兩區塊欄位與舊版一致 |

### Maintenance / Other

Cross-module validation、發布流程與 workflow 安全性。

| Task | 狀態 | 優先級 | 依賴 | 交付物 |
|---|---|---|---|---|
| `test1` | 完成 | High | `pages1` | TypeScript and production build verification |
| `deploy1` | 完成 | High | - | GitHub Pages 流程在 CI 建置 React 子站 |
| `security1` | 完成 | High | - | update-release.yml 的 date 輸入不再內插進 shell |
| `config1` | 完成 | High | - | config/shared_lists.json 與舊版接線 |
| `config2` | 完成 | High | `config1` | React 子站改讀共用清單並補齊 recycle 例外 |
| `config3` | 完成 | Medium | `config2` | Firelord 鍛造分支設定收斂到共用清單 |
| `test2` | 等待 | High | `config2`, `config3`, `pages3`, `pages4`, `pages5`, `pages6`, `pages7`, `pages8`, `pages9`, `pages10`, `pages11`, `i18n1` | 上傳前新舊版整站對照結論 |

---

## Module Dependencies

- React Static Shell Module -> Release Data / Pricing Module
- Release Data / Pricing Module -> React Pages Module
