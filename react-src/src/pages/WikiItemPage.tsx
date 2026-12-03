import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DataTable } from '../components/DataTable';
import { useAppContext } from '../context/AppContext';
import { formatNumber } from '../lib/format';
import { type ItemBaseItem } from '../types';
import { Page, itemCell } from './common';

/** config/item_base_config.json › fields[]；新舊版共用同一份設定，欄位清單不得硬編在程式裡 */
interface ItemFieldConfig {
  keyPath: string;
  label: string;
  display: { inTable?: boolean; order: number; type?: string };
}

/**
 * 取 Wiki Item 頁的欄位定義：只留 display.inTable 為 true，依 display.order 遞增。
 * 失敗時回傳 error 讓頁面顯示訊息，不回退成硬編欄位 —— 否則會靜默顯示與舊版不同的表格。
 */
function useItemBaseFields() {
  const [fields, setFields] = useState<ItemFieldConfig[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let mounted = true;
    fetch('../config/item_base_config.json')
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json() as Promise<{ fields?: ItemFieldConfig[] }>;
      })
      .then((config) => {
        if (!mounted) return;
        setFields(
          (config.fields ?? [])
            .filter((field) => field.display?.inTable)
            .sort((a, b) => a.display.order - b.display.order),
        );
        setError(null);
      })
      .catch((err: unknown) => {
        if (!mounted) return;
        setError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      mounted = false;
    };
  }, []);
  return { fields, error };
}

/** 比照舊版 itemTable.js › getNestedValue：缺值一律成空字串，`xxx[]` 取陣列並以 `, ` 串接 */
function nestedFieldValue(item: ItemBaseItem, keyPath: string): unknown {
  return keyPath.split('.').reduce<any>((current, key) => {
    if (key.endsWith('[]')) {
      const actualKey = key.slice(0, -2);
      return current && current[actualKey] ? current[actualKey].join(', ') : '';
    }
    return current && current[key] !== undefined && current[key] !== null ? current[key] : '';
  }, item as any);
}

/** 比照舊版 itemTable.js › formatCellValue；空字串留白 */
function formatFieldValue(value: unknown, type: string | undefined, t: (key: string) => string): ReactNode {
  if (value === '') return '';
  switch (type) {
    case 'image':
      return <img src={String(value)} alt="Icon" style={{ width: 32, height: 32 }} />;
    case 'boolean':
      return value ? t('yes') : t('no');
    case 'number':
      return typeof value === 'number' ? formatNumber(value) : String(value);
    default:
      return String(value);
  }
}

export function WikiItemPage() {
  const { data, t } = useAppContext();
  const { fields, error } = useItemBaseFields();
  // 5612 列：rows 與 renderRow 需穩定，表格的搜尋／排序才不會每次渲染都重算
  const rows = useMemo(
    () => (data ? [...data.itemBase].filter(Boolean).sort((a, b) => (b.b_i ?? 0) - (a.b_i ?? 0)) : []),
    [data],
  );
  const headers = useMemo(() => (fields ? fields.map((field) => t(field.label) || field.label) : []), [fields, t]);
  const renderRow = useCallback(
    (item: ItemBaseItem) =>
      data && fields
        ? fields.map((field) =>
            field.keyPath === 'name'
              ? itemCell(data, t, item.b_i)
              : formatFieldValue(nestedFieldValue(item, field.keyPath), field.display.type, t),
          )
        : [],
    [data, fields, t],
  );
  if (!data) return null;
  if (error) {
    return (
      <Page title={t('Item')}>
        <div className="notice">{`載入 config/item_base_config.json 失敗：${error}`}</div>
      </Page>
    );
  }
  if (!fields) {
    return (
      <Page title={t('Item')}>
        <div className="notice">Loading...</div>
      </Page>
    );
  }
  return (
    <Page title={t('Item')}>
      <DataTable headers={headers} rows={rows} renderRow={renderRow} virtual toolbar />
    </Page>
  );
}
