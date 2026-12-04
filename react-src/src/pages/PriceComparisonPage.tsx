import { useEffect, useMemo, useState } from 'react';
import { DataTable } from '../components/DataTable';
import { itemName } from '../components/ItemDisplay';
import { useAppContext } from '../context/AppContext';
import { loadReleaseData, loadVersions, versionOptions } from '../data/releaseData';
import { formatNumber } from '../lib/format';
import { type ItemBaseItem } from '../types';
import { Page, itemCell } from './common';

type VersionOption = ReturnType<typeof versionOptions>[number];

/** b_i → wiki price（item_base.params.price）；null 代表該版這個物品沒有 price */
type PriceMap = Map<number, number | null>;

interface PriceRow {
  id: number;
  before: number | null;
  after: number | null;
  diff: number;
}

const ROUTE = 'price-comparison';

/** 版本號碼 → 價格表。每個 release 約 5MB，只留 id→price，且同一版不重複載入。 */
const priceCache = new Map<string, PriceMap>();

function buildPriceMap(itemBase: ItemBaseItem[]): PriceMap {
  const map: PriceMap = new Map();
  // item_base 可能有空洞（Wiki Item 頁也做 filter(Boolean)），且同 b_i 以第一筆為準
  for (const item of itemBase) {
    if (!item || typeof item.b_i !== 'number' || map.has(item.b_i)) continue;
    const raw = item.params?.price;
    const price = raw === undefined || raw === null || raw === '' ? NaN : Number(raw);
    map.set(item.b_i, Number.isFinite(price) ? price : null);
  }
  return map;
}

async function loadPrices(option: VersionOption): Promise<PriceMap> {
  const cached = priceCache.get(option.version);
  if (cached) return cached;
  // 載入會覆蓋 window 全域，呼叫端必須序列呼叫
  const release = await loadReleaseData(option.path, option.label);
  const map = buildPriceMap(release.itemBase);
  priceCache.set(option.version, map);
  return map;
}

/** 只列兩版都有的物品；缺 price 以 0 計，前後相等就不列 */
function comparePrices(before: PriceMap, after: PriceMap): PriceRow[] {
  const rows: PriceRow[] = [];
  for (const [id, beforePrice] of before) {
    if (!after.has(id)) continue;
    const afterPrice = after.get(id) ?? null;
    const diff = (afterPrice ?? 0) - (beforePrice ?? 0);
    if (diff === 0) continue;
    rows.push({ id, before: beforePrice, after: afterPrice, diff });
  }
  return rows.sort((x, y) => x.id - y.id);
}

function readUrlParams() {
  const params = new URLSearchParams(window.location.hash.split('?')[1] ?? '');
  return { a: params.get('a') ?? '', b: params.get('b') ?? '' };
}

function priceText(value: number | null) {
  return value === null ? '' : formatNumber(value);
}

function signedText(value: number) {
  return `${value > 0 ? '+' : ''}${formatNumber(value)}`;
}

export function PriceComparisonPage() {
  const { data, t } = useAppContext();
  const [options, setOptions] = useState<VersionOption[]>([]);
  const [versionA, setVersionA] = useState('');
  const [versionB, setVersionB] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ a: string; b: string; rows: PriceRow[] } | null>(null);

  async function run(list: VersionOption[], aVersion: string, bVersion: string) {
    const optionA = list.find((option) => option.version === aVersion);
    const optionB = list.find((option) => option.version === bVersion);
    if (!optionA || !optionB) return;
    setLoading(true);
    setError('');
    try {
      const before = await loadPrices(optionA);
      const after = await loadPrices(optionB);
      setResult({ a: optionA.label, b: optionB.label, rows: comparePrices(before, after) });
      // 不觸發 hashchange；已離開本頁就不要改網址
      if (window.location.hash.startsWith(`#/${ROUTE}`)) {
        window.history.replaceState(null, '', `#/${ROUTE}?a=${aVersion}&b=${bVersion}`);
      }
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let alive = true;
    loadVersions()
      .then((versions) => {
        if (!alive) return;
        const list = versionOptions(versions);
        setOptions(list);
        const params = readUrlParams();
        const known = (version: string) => list.some((option) => option.version === version);
        const initA = known(params.a) ? params.a : (list[1] ?? list[0])?.version ?? '';
        const initB = known(params.b) ? params.b : list[0]?.version ?? '';
        setVersionA(initA);
        setVersionB(initB);
        // 網址帶了兩個有效版本（分享連結）就直接比
        if (known(params.a) && known(params.b)) void run(list, initA, initB);
      })
      .catch((err: unknown) => {
        if (alive) setError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const headers = useMemo(
    () => [t('Id'), t('Image'), t('Name'), t('Before'), t('After'), t('Difference')],
    [t],
  );
  const renderRow = useMemo(
    () => (row: PriceRow) =>
      data
        ? [
            row.id,
            itemCell(data, t, row.id),
            itemName(row.id, data, t),
            priceText(row.before),
            priceText(row.after),
            signedText(row.diff),
          ]
        : [],
    [data, t],
  );
  if (!data) return null;

  const renderOption = (option: VersionOption) => (
    <option key={option.version} value={option.version}>
      {option.label}
    </option>
  );

  return (
    <Page title={t('Wiki Price Comparison')}>
      <div className="stack">
        <div className="control-row">
          <select className="select" value={versionA} onChange={(event) => setVersionA(event.target.value)}>
            {options.map(renderOption)}
          </select>
          <span aria-hidden="true">→</span>
          <select className="select" value={versionB} onChange={(event) => setVersionB(event.target.value)}>
            {options.map(renderOption)}
          </select>
          <button
            className="button primary"
            type="button"
            disabled={loading || !versionA || !versionB}
            onClick={() => void run(options, versionA, versionB)}
          >
            {t('compare')}
          </button>
          {loading ? <span className="muted">loading...</span> : null}
        </div>
        {error ? <div className="notice">{error}</div> : null}
        {result ? (
          <div className="stack">
            <div className="muted">{`${result.a} → ${result.b}: ${result.rows.length}`}</div>
            <DataTable
              headers={headers}
              rows={result.rows}
              renderRow={renderRow}
              rowKey={(row) => row.id}
              emptyText="No price changes"
              toolbar
            />
          </div>
        ) : null}
      </div>
    </Page>
  );
}
