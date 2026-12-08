---
name: ui-translation
description: 新增、修改或刪除 translations/ui_translations_*.json 的條目，或在 UI 加入任何需要翻譯的字串（t() / i18n.translate 的新 key）時使用。先查官方遠端翻譯是否已有可用的 key，避免重複命名或自創同義詞。就算只加一個字也要先讀這份。
---

# ui-translation

## 翻譯來源

| 檔案 | 內容 | 版控 |
|---|---|---|
| `translations/lang_names_zh-tw.json` | 官方專有名稱（道具、怪物等） | 否，本地快照 |
| `translations/lang_zh-tw.json` | 官方一般字串（介面、說明、任務、成就等） | 否，本地快照 |
| `translations/ui_translations_zh-tw.json` | 本專案自訂字串（繁中） | 是 |
| `translations/ui_translations_zh.json` | 本專案自訂字串（簡中） | 是 |

查找順序是**遠端 → ui_translations → 原 key**（`react-src/src/lib/i18n.ts` › `createTranslator`、`js/managers/TranslationManager.js`）。
所以 `ui_translations` 裡和遠端同名的 key 永遠不會生效。`en` 直接顯示 key。

## 流程

1. **查詢**：英文候選詞和中文意思都要查，同義詞一起丟進去。

   ```powershell
   node .claude/skills/ui-translation/lookup.mjs "experience" "exp" "經驗"
   ```

2. **依結果決定**

   | 查到什麼 | 做法 |
   |---|---|
   | 遠端有完全相同的 key，意思相符 | 程式直接用該 key，不加本地條目 |
   | 遠端只有大小寫、單複數、分隔符不同的 key | 改用遠端的 key 拼法（需要不同大小寫就在顯示端處理） |
   | 遠端有同譯文但不同英文的 key | 改用遠端的 key |
   | 遠端有相同 key，但意思不符 | 換一個更明確的 key，再查一次 |
   | 本地已有相同或同義的 key | 重用，不新增 |
   | 都沒有 | 進第 3 步 |

   只有「key 包含」的結果通常是不相干的長句，看過即可。

3. **新增本地條目**
   - key 用英文顯示字串本身。
   - `zh-tw` 與 `zh` 兩個檔一起加，key 一致。
   - 句子裡的遊戲名詞（技能、道具、怪物、地點）沿用官方譯名，先用第 1 步查出來。

4. **回報**：列出哪些字串沿用官方 key、哪些是新增的本地條目。

## 快照不存在或可能過期

- 缺檔時腳本會直接中止。請使用者提供，或取得同意後從 `https://data.mo.ee/lang/lang_zh-tw.json`、`https://data.mo.ee/lang/lang_names_zh-tw.json` 下載。
- 官方簡中沒有本地快照，`zh` 以 `zh-tw` 快照的查詢結果為準。

## 稽核

使用者要求清理翻譯，或更新快照後執行：

```powershell
node .claude/skills/ui-translation/lookup.mjs --audit
```

列出已被遠端覆蓋的本地條目，以及 `zh-tw`／`zh` 的 key 差異。刪除前先給使用者確認。
