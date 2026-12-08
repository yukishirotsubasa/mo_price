import { useEffect, useState } from 'react';
import { PriceSettings } from '../components/PriceSettings';
import { useAppContext } from '../context/AppContext';
import { Page } from './common';

/**
 * 說明與設定頁：上半是社群價設定；下半抓 views/explanation_v2*.html 並只插入其 body 內容
 * （舊站仍用不帶 v2 的檔案）。zh-tw / zh 走中文版，其餘語言走英文版。
 */
export function ExplanationPage() {
  const { language, t } = useAppContext();
  const [html, setHtml] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const file = language === 'zh-tw' || language === 'zh' ? 'explanation_v2.html' : 'explanation_v2_en.html';

  useEffect(() => {
    let mounted = true;
    setHtml(null);
    setError(null);
    fetch(`../views/${file}`)
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.text();
      })
      .then((text) => {
        if (!mounted) return;
        // 只取 body：整份塞入會帶進第二層 html/head 結構
        const doc = new DOMParser().parseFromString(text, 'text/html');
        setHtml(doc.body.innerHTML);
      })
      .catch((err: unknown) => {
        if (!mounted) return;
        setError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      mounted = false;
    };
  }, [file]);

  return (
    <Page title={t('Guide and settings')}>
      <PriceSettings />
      <h2>{t('explanation')}</h2>
      {error ? (
        <div className="notice">{`載入說明頁面 views/${file} 失敗：${error}`}</div>
      ) : html === null ? (
        <p>Loading...</p>
      ) : (
        <div className="explanation-content" dangerouslySetInnerHTML={{ __html: html }} />
      )}
    </Page>
  );
}
