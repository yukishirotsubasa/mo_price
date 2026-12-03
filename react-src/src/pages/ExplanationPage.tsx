import { useEffect, useState } from 'react';
import { useAppContext } from '../context/AppContext';
import { Page } from './common';

/**
 * 說明頁：抓舊版的 views/explanation*.html 並只插入其 body 內容。
 * 語言判斷與來源檔比照舊版 js/managers/PageRenderer.js › loadExplanationPage：
 * zh-tw / zh 走中文版，其餘語言走英文版。
 */
export function ExplanationPage() {
  const { language, t } = useAppContext();
  const [html, setHtml] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const file = language === 'zh-tw' || language === 'zh' ? 'explanation.html' : 'explanation_en.html';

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
    <Page title={t('explanation')}>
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
