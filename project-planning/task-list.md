# Task List

> MO Price 新舊版並行上線前的對齊與發布流程追蹤。

---

## Suggested Implementation Order

目前沒有未結案任務。

---

## Modules / Tasks

### React Static Shell Module

Owns Vite/React/TypeScript setup, static build output, hash routing, app shell, theme, language controls, and legacy-site entry links.

| Task | 狀態 | 優先級 | 依賴 | 交付物 |
|---|---|---|---|---|

### Release Data / Pricing Module

Owns runtime `releaseJs` loading, typed release snapshots, item imagery, local market price storage, CSV, and Google Sheet integration.

| Task | 狀態 | 優先級 | 依賴 | 交付物 |
|---|---|---|---|---|

### React Pages Module

Owns React route implementations for Wiki, price calculators, market tools, version comparison, and feature-specific pages.

| Task | 狀態 | 優先級 | 依賴 | 交付物 |
|---|---|---|---|---|

### Maintenance / Other

Cross-module validation、發布流程與 workflow 安全性。

| Task | 狀態 | 優先級 | 依賴 | 交付物 |
|---|---|---|---|---|

---

## Module Dependencies

- React Static Shell Module -> Release Data / Pricing Module
- Release Data / Pricing Module -> React Pages Module
