export interface LanguageOption {
  code: string;
  name: string;
}

/** 語言清單端點與舊版 `js/i18n.js` › `loadLanguages` 同一個，兩版下拉才會逐項相同。 */
const LANGUAGES_URL = 'https://rpg-us2.mo.ee/languages';

/** 清單抓不到時只留 en：下拉不能空，頁面仍要能用英文 key 顯示。 */
const FALLBACK_LANGUAGES: LanguageOption[] = [{ code: 'en', name: 'English' }];

/**
 * 取得可選語言清單。回傳物件的 key 是語言代碼、`value.name` 是語言名稱。
 * 任何失敗（網路錯誤、非 200、回傳不是物件、空物件）都退回單一 `en`，不拋出。
 */
export async function loadLanguageOptions(): Promise<LanguageOption[]> {
  try {
    const response = await fetch(LANGUAGES_URL);
    if (!response.ok) return FALLBACK_LANGUAGES;
    const raw: unknown = await response.json();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return FALLBACK_LANGUAGES;
    const options = Object.entries(raw as Record<string, { name?: string } | null>).map(([code, value]) => ({
      code,
      name: value?.name ?? code,
    }));
    return options.length > 0 ? options : FALLBACK_LANGUAGES;
  } catch {
    return FALLBACK_LANGUAGES;
  }
}

/**
 * 載入 UI 字串翻譯，來源是兩版共用的 `translations/ui_translations_{lang}.json`。
 * `en` 直接用 key，不發請求；缺檔或解析失敗回空物件，查找時自動落回原 key。
 */
export async function loadUiTranslation(lang: string): Promise<Record<string, string>> {
  if (lang === 'en') return {};
  try {
    const response = await fetch(`../translations/ui_translations_${lang}.json`);
    if (!response.ok) return {};
    const raw: unknown = await response.json();
    if (!raw || typeof raw !== 'object') return {};
    return raw as Record<string, string>;
  } catch {
    return {};
  }
}

/**
 * 翻譯查找順序與舊版一致：遠端 mo.ee 翻譯優先，沒有才查共用 UI 翻譯檔，再沒有才回原 key。
 * 舊版 `js/managers/TranslationManager.js` 的 `if (!i18n.translations[langCode][key])`
 * 就是「檔案翻譯只補遠端沒有的 key」這個優先序。
 */
export function createTranslator(
  lang: string,
  remoteTranslations: Record<string, string>,
  uiTranslations: Record<string, string> = {},
) {
  return (key: string) => {
    if (!key) return '';
    if (lang === 'en') return key;
    return remoteTranslations[key] ?? uiTranslations[key] ?? key;
  };
}

/**
 * 首次造訪的瀏覽器語言推測，照舊版 `js/i18n.js` › `init`：
 * 先試 `navigator.language` 全小寫，再試其 `-` 前段，都不在清單中才用 `en`。
 */
export function guessBrowserLanguage(availableCodes: string[]): string {
  const browserLang = navigator.language;
  if (browserLang) {
    const lower = browserLang.toLowerCase();
    if (availableCodes.includes(lower)) return lower;
    const prefix = lower.split('-')[0];
    if (availableCodes.includes(prefix)) return prefix;
  }
  return 'en';
}

/**
 * 決定清單載入後該選中的語言。
 * 已存過的語言不在清單中就退回 `en`（否則下拉會顯示空值）；沒存過才做瀏覽器推測。
 */
export function resolveLanguage(stored: string | null, availableCodes: string[]): string {
  if (stored) return availableCodes.includes(stored) ? stored : 'en';
  return guessBrowserLanguage(availableCodes);
}

export async function loadRemoteTranslation(lang: string) {
  if (lang === 'en') return {};
  try {
    const [langData, nameData] = await Promise.all([
      fetch(`https://data.mo.ee/lang/lang_${lang}.json`).then((res) => (res.ok ? res.json() : {})),
      fetch(`https://data.mo.ee/lang/lang_names_${lang}.json`).then((res) => (res.ok ? res.json() : {})),
    ]);
    const flat: Record<string, string> = {};
    for (const group of [langData, nameData]) {
      Object.values(group as Record<string, Record<string, string>>).forEach((chunk) => {
        if (chunk && typeof chunk === 'object') Object.assign(flat, chunk);
      });
    }
    return flat;
  } catch {
    return {};
  }
}
