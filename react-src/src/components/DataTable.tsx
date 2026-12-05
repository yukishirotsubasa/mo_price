import {
  isValidElement,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useAppContext } from '../context/AppContext';
import { ItemDisplay, itemDisplayText } from './ItemDisplay';
import { PlanAccordion } from './PlanAccordion';

interface DataTableProps<T> {
  headers: string[];
  rows: T[];
  renderRow: (row: T, index: number) => ReactNode[];
  emptyText?: string;
  /** 搜尋／排序／欄位開關工具列；預設列數 ≥ 20 才出現 */
  toolbar?: boolean;
  /** 只渲染可視範圍的列（列高需固定），給上千列的大表用 */
  virtual?: boolean;
  /** 列的穩定 key；預設用 rows 內的原始索引，排序後狀態仍跟著同一列 */
  rowKey?: (row: T, index: number) => string | number;
  /** 凍結第一個可見欄；預設欄數 ≥ 4 時啟用 */
  freezeFirst?: boolean;
  /** 欄位開關存進 localStorage 的 key；預設由目前路由與欄數組成 */
  storageKey?: string;
}

type SortState = { col: number; dir: 'asc' | 'desc' } | null;

const TOOLBAR_MIN_ROWS = 20;
const VIRTUAL_MIN_ROWS = 100;
const ROW_HEIGHT_ESTIMATE = 44;
const OVERSCAN = 8;

/**
 * 從 cell 的 ReactNode 取出可搜尋／排序的純文字，不必真的渲染。
 * ItemDisplay 與 PlanAccordion 的內容不在 children 裡，需特別處理。
 */
function nodeText(node: ReactNode, forSort = false): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map((child) => nodeText(child, forSort)).filter(Boolean).join(' ');
  if (isValidElement(node)) {
    const props = node.props as any;
    // data-sort：排序時改用這個值（搜尋仍用顯示文字），例如把「magic 40, health 40」排成數字
    if (forSort && props['data-sort'] !== undefined) return String(props['data-sort']);
    if (node.type === ItemDisplay) {
      return itemDisplayText(props.itemId, props.data, props.translate, props.showId);
    }
    if (node.type === PlanAccordion) {
      const plans: unknown[] = props.plans ?? [];
      const index = plans[props.selectedIndex] ? props.selectedIndex : 0;
      return plans[index] ? nodeText(props.renderPlan(plans[index], index)) : '';
    }
    return nodeText(props.children, forSort);
  }
  return '';
}

const HIDDEN_COLUMNS_PREFIX = 'tableHiddenColumns:';

/** 預設以路由 + 欄數當 key：同頁不同表欄數通常不同；同欄數的表請明確傳 storageKey */
function defaultStorageKey(columnCount: number) {
  const route = window.location.hash.replace(/^#\/?/, '').split('?')[0] || 'home';
  return `${HIDDEN_COLUMNS_PREFIX}${route}:${columnCount}`;
}

/** 讀不到、格式不對或欄位索引超出範圍時一律當作沒存過，不讓壞資料擋住表格 */
function readHiddenColumns(key: string, columnCount: number): Set<number> {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((value): value is number => Number.isInteger(value) && value >= 0 && value < columnCount));
  } catch {
    return new Set();
  }
}

function toNumber(text: string) {
  const cleaned = text.trim().replace(/[,%\s]/g, '');
  return cleaned === '' ? NaN : Number(cleaned);
}

export function DataTable<T>({
  headers,
  rows,
  renderRow,
  emptyText = 'No data',
  toolbar,
  virtual = false,
  rowKey,
  freezeFirst,
  storageKey,
}: DataTableProps<T>) {
  const { t } = useAppContext();
  const hasToolbar = toolbar ?? rows.length >= TOOLBAR_MIN_ROWS;
  const frozen = freezeFirst ?? headers.length >= 4;

  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [sort, setSort] = useState<SortState>(null);
  const hiddenKey = storageKey ?? defaultStorageKey(headers.length);
  const [hidden, setHidden] = useState<Set<number>>(() => (hasToolbar ? readHiddenColumns(hiddenKey, headers.length) : new Set()));

  const wrapRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewHeight, setViewHeight] = useState(600);
  const [rowHeight, setRowHeight] = useState(ROW_HEIGHT_ESTIMATE);

  const visibleCols = useMemo(
    () => headers.map((_, index) => index).filter((index) => !hidden.has(index)),
    [headers, hidden],
  );

  const terms = hasToolbar ? deferredQuery.trim().toLowerCase().split(/\s+/).filter(Boolean) : [];
  const needText = hasToolbar && (terms.length > 0 || sort !== null);

  // 只有搜尋或排序時才把每列轉成文字；renderRow 換了（語言、資料變動）就重算
  const texts = useMemo(
    () => (needText ? rows.map((row, index) => renderRow(row, index).map((cell) => nodeText(cell))) : null),
    [needText, rows, renderRow],
  );
  // 排序專用文字：只在排序時才算，多數儲存格與 texts 相同
  const sortTexts = useMemo(
    () => (sort ? rows.map((row, index) => renderRow(row, index).map((cell) => nodeText(cell, true))) : null),
    [sort, rows, renderRow],
  );

  const order = useMemo(() => {
    let indices = rows.map((_, index) => index);
    if (!texts) return indices;
    if (terms.length > 0) {
      indices = indices.filter((index) => {
        const haystack = visibleCols.map((col) => texts[index][col] ?? '').join('\t').toLowerCase();
        return terms.every((term) => haystack.includes(term));
      });
    }
    if (sort) {
      const { col, dir } = sort;
      const cellTexts = indices.map((index) => (sortTexts ?? texts)[index][col] ?? '');
      const filled = cellTexts.filter((text) => text.trim() !== '');
      const numeric = filled.length > 0 && filled.every((text) => Number.isFinite(toNumber(text)));
      const factor = dir === 'asc' ? 1 : -1;
      const keyed = indices.map((index, i) => ({ index, text: cellTexts[i] }));
      keyed.sort((a, b) => {
        const aEmpty = a.text.trim() === '';
        const bEmpty = b.text.trim() === '';
        if (aEmpty || bEmpty) return aEmpty === bEmpty ? a.index - b.index : aEmpty ? 1 : -1;
        const diff = numeric
          ? toNumber(a.text) - toNumber(b.text)
          : a.text.localeCompare(b.text, undefined, { numeric: true, sensitivity: 'base' });
        return diff === 0 ? a.index - b.index : diff * factor;
      });
      indices = keyed.map((entry) => entry.index);
    }
    return indices;
    // terms 由 deferredQuery 衍生，用字串當依賴避免每次渲染都換陣列
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, texts, sortTexts, deferredQuery, sort, visibleCols]);

  const useVirtual = virtual && order.length > VIRTUAL_MIN_ROWS;

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!useVirtual || !wrap) return;
    const update = () => setViewHeight(wrap.clientHeight || 600);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(wrap);
    return () => observer.disconnect();
  }, [useVirtual]);

  // 以實際量到的列高為準，避免估計值與樣式差一點造成捲動條跳動
  useEffect(() => {
    if (!useVirtual) return;
    const row = wrapRef.current?.querySelector<HTMLElement>('tbody tr[data-row]');
    const measured = row?.getBoundingClientRect().height;
    if (measured && Math.abs(measured - rowHeight) > 0.5) setRowHeight(measured);
  });

  if (!rows.length) return <div className="notice">{t(emptyText)}</div>;

  const resetScroll = () => {
    setScrollTop(0);
    if (wrapRef.current) wrapRef.current.scrollTop = 0;
  };

  const cycleSort = (col: number) => {
    setSort((current) => {
      if (!current || current.col !== col) return { col, dir: 'asc' };
      return current.dir === 'asc' ? { col, dir: 'desc' } : null;
    });
    resetScroll();
  };

  const saveHidden = (next: Set<number>) => {
    setHidden(next);
    try {
      if (next.size === 0) localStorage.removeItem(hiddenKey);
      else localStorage.setItem(hiddenKey, JSON.stringify([...next].sort((a, b) => a - b)));
    } catch {
      // localStorage 不可用（隱私模式、容量滿）時只是不記住，不影響操作
    }
  };

  const toggleColumn = (col: number) => {
    const next = new Set(hidden);
    if (next.has(col)) next.delete(col);
    else next.add(col);
    saveHidden(next);
  };

  let start = 0;
  let end = order.length;
  if (useVirtual) {
    start = Math.max(0, Math.floor(scrollTop / rowHeight) - OVERSCAN);
    end = Math.min(order.length, Math.ceil((scrollTop + viewHeight) / rowHeight) + OVERSCAN);
  }
  const slice = order.slice(start, end);
  const colSpan = Math.max(visibleCols.length, 1);

  return (
    <div className="data-table-block">
      {hasToolbar ? (
        <div className="table-toolbar">
          <input
            className="input table-search"
            type="search"
            aria-label={t('Search')}
            placeholder={t('Search')}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              resetScroll();
            }}
          />
          <span className="muted table-count" aria-live="polite">
            {order.length.toLocaleString('en-US')} / {rows.length.toLocaleString('en-US')}
          </span>
          <details className="col-menu">
            <summary className="button">{t('Columns')}</summary>
            <div className="col-menu-list">
              {hidden.size > 0 ? (
                <button className="button" type="button" onClick={() => saveHidden(new Set())}>
                  {t('Show all')}
                </button>
              ) : null}
              {headers.map((header, col) => (
                <label key={col}>
                  <input type="checkbox" checked={!hidden.has(col)} onChange={() => toggleColumn(col)} />
                  {header || `#${col + 1}`}
                </label>
              ))}
            </div>
          </details>
        </div>
      ) : null}
      <div
        className={`table-wrap ${hasToolbar ? 'with-toolbar' : ''}`}
        ref={wrapRef}
        onScroll={useVirtual ? (event) => setScrollTop(event.currentTarget.scrollTop) : undefined}
      >
        <table className={useVirtual ? 'is-virtual' : undefined} aria-rowcount={order.length + 1}>
          <thead>
            <tr>
              {visibleCols.map((col, position) => {
                const active = sort?.col === col ? sort.dir : null;
                const sortable = hasToolbar && headers[col] !== '';
                return (
                  <th
                    key={col}
                    className={frozen && position === 0 ? 'freeze' : undefined}
                    aria-sort={active ? (active === 'asc' ? 'ascending' : 'descending') : undefined}
                  >
                    {sortable ? (
                      <button className="th-sort" type="button" onClick={() => cycleSort(col)}>
                        {headers[col]}
                        <span className="sort-mark" aria-hidden="true">
                          {active === 'asc' ? '▲' : active === 'desc' ? '▼' : ''}
                        </span>
                      </button>
                    ) : (
                      headers[col]
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {start > 0 ? (
              <tr className="virtual-spacer" aria-hidden="true" style={{ height: start * rowHeight }}>
                <td colSpan={colSpan} />
              </tr>
            ) : null}
            {slice.map((rowIndex, offset) => {
              const row = rows[rowIndex];
              const cells = renderRow(row, rowIndex);
              return (
                <tr key={rowKey ? rowKey(row, rowIndex) : rowIndex} data-row aria-rowindex={start + offset + 2}>
                  {visibleCols.map((col, position) => (
                    <td key={col} className={frozen && position === 0 ? 'freeze' : undefined}>
                      {cells[col]}
                    </td>
                  ))}
                </tr>
              );
            })}
            {end < order.length ? (
              <tr className="virtual-spacer" aria-hidden="true" style={{ height: (order.length - end) * rowHeight }}>
                <td colSpan={colSpan} />
              </tr>
            ) : null}
          </tbody>
        </table>
        {order.length === 0 ? <div className="notice">{t(emptyText)}</div> : null}
      </div>
    </div>
  );
}
