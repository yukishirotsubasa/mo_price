import { useState } from 'react';
import { DataTable } from '../components/DataTable';
import { Modal } from '../components/Modal';
import { PriceCell } from '../components/PriceCell';
import { useAppContext } from '../context/AppContext';
import { formatNumber } from '../lib/format';
import {
  deletePriceRow,
  findPriceConflicts,
  mergePriceRowsByChoice,
  parseCsv,
  processRawData,
  readLastSheetUrl,
  readPriceUpdatedAt,
  rowsToCsv,
  savePriceEdit,
  upsertPriceRow,
  writeLastSheetUrl,
  type PriceConflict,
} from '../data/priceStore';
import { type PriceRow } from '../types';
import { Page, itemCell } from './common';

async function loadGoogleSheetRows(urlOrId: string): Promise<PriceRow[]> {
  const spreadsheetId = urlOrId.match(/spreadsheets\/d\/([a-zA-Z0-9-_]+)/)?.[1] ?? urlOrId;
  if (!spreadsheetId) throw new Error('無效 Google Sheet URL 或 ID');
  if (!(window as any).google?.visualization) {
    await new Promise<void>((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>('script[data-google-charts="true"]');
      if (existing) {
        existing.addEventListener('load', () => resolve(), { once: true });
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://www.gstatic.com/charts/loader.js';
      script.dataset.googleCharts = 'true';
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Google Charts loader 載入失敗'));
      document.head.appendChild(script);
    });
  }
  const google = (window as any).google;
  await new Promise<void>((resolve) => {
    google.charts.load('current', { packages: ['corechart', 'table'] });
    google.charts.setOnLoadCallback(resolve);
  });
  return new Promise((resolve, reject) => {
    const query = new google.visualization.Query(
      `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?sheet=${encodeURIComponent('Sheet1')}`,
    );
    query.send((response: any) => {
      if (response.isError()) {
        reject(new Error(response.getMessage()));
        return;
      }
      const table = response.getDataTable();
      const raw: unknown[][] = [];
      for (let rowIndex = 0; rowIndex < table.getNumberOfRows(); rowIndex += 1) {
        raw.push([0, 1, 2, 3].map((col) => table.getValue(rowIndex, col)));
      }
      resolve(processRawData(raw));
    });
  });
}

export function MarketPricePage() {
  const { data, t, priceRows, setPriceRows } = useAppContext();
  const [url, setUrl] = useState(readLastSheetUrl);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  // 載入或匯入的列與本機有衝突時暫存在這裡，等使用者逐筆選擇
  const [pending, setPending] = useState<{ rows: PriceRow[]; conflicts: PriceConflict[]; choices: Record<number, 'old' | 'new'> } | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  if (!data) return null;

  const applyRows = (rows: PriceRow[], choices: Record<number, 'old' | 'new'>) => {
    setPriceRows(mergePriceRowsByChoice(rows, priceRows, choices));
  };

  // 沒有衝突（新增列不算衝突）就直接合併；有衝突才開視窗
  const startMerge = (rows: PriceRow[]) => {
    const conflicts = findPriceConflicts(rows, priceRows);
    if (!conflicts.length) {
      applyRows(rows, {});
      return;
    }
    setPending({ rows, conflicts, choices: Object.fromEntries(conflicts.map((conflict) => [conflict.itemId, 'new' as const])) });
  };

  const resolvePending = (choices: Record<number, 'old' | 'new'>) => {
    if (!pending) return;
    applyRows(pending.rows, choices);
    setPending(null);
  };

  const setAllChoices = (choice: 'old' | 'new') =>
    Object.fromEntries((pending?.conflicts ?? []).map((conflict) => [conflict.itemId, choice]));

  const updatedAt = readPriceUpdatedAt();

  const conflictValues = (row: PriceRow) => (
    <div className="cell-list">
      <span>
        {t('market buy')}: {formatNumber(row[1])}
      </span>
      <span>
        {t('market sell')}: {formatNumber(row[2])}
      </span>
      <span>
        {t('custom price')}: {formatNumber(row[3])}
      </span>
    </div>
  );

  const searchItems = data.itemBase.filter((item) => {
    const term = search.trim().toLowerCase();
    if (!term) return false;
    return String(item.b_i) === term || item.name.toLowerCase().includes(term) || t(item.name).toLowerCase().includes(term);
  });

  const searchMonsters = data.npcBase.filter((monster) => {
    const term = search.trim().toLowerCase();
    return term && (String(monster.b_i) === term || monster.name.toLowerCase().includes(term) || t(monster.name).toLowerCase().includes(term)) && monster.params?.drops?.length;
  });

  const editRow = (itemId: number, col: 1 | 2 | 3, value: number) => {
    const existing = priceRows.find((row) => row[0] === itemId) ?? [itemId, 0, 0, 0];
    const next: PriceRow = [...existing] as PriceRow;
    next[col] = value;
    setPriceRows(upsertPriceRow(priceRows, next));
  };

  // 總表儲存格寫入：三欄都變 0 時整列移除（與就地調價相同）
  const commitPrice = (itemId: number, col: 1 | 2 | 3, value: number) => {
    const existing = priceRows.find((row) => row[0] === itemId);
    if (!existing) return;
    const next: PriceRow = [...existing] as PriceRow;
    next[col] = value;
    setPriceRows(savePriceEdit(priceRows, next));
  };

  const editorIds = [
    ...new Set([
      ...searchItems.map((item) => item.b_i),
      ...searchMonsters.flatMap((monster) => monster.params?.drops?.map((drop) => drop.id) ?? []),
    ]),
  ];

  return (
    <Page title={t('Market Price Integration')}>
      <div className="stack">
        <div className="panel panel-pad stack">
          <div className="control-row">
            <input className="input" value={url} placeholder="Google Sheet URL / ID" onChange={(event) => setUrl(event.target.value)} />
            <button
              className="button primary"
              type="button"
              onClick={async () => {
                setStatus('loading...');
                try {
                  const rows = await loadGoogleSheetRows(url.trim());
                  writeLastSheetUrl(url.trim());
                  startMerge(rows);
                  setStatus(`loaded ${rows.length} rows`);
                } catch (err) {
                  setStatus(err instanceof Error ? err.message : String(err));
                }
              }}
            >
              {t('load data')}
            </button>
            <button
              className="button"
              type="button"
              onClick={() => {
                const blob = new Blob([rowsToCsv(priceRows)], { type: 'text/csv;charset=utf-8' });
                const anchor = document.createElement('a');
                anchor.href = URL.createObjectURL(blob);
                anchor.download = 'market_prices.csv';
                anchor.click();
                URL.revokeObjectURL(anchor.href);
              }}
            >
              {t('export as csv')}
            </button>
            <label className="button">
              {t('import csv')}
              <input
                type="file"
                accept=".csv"
                hidden
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  startMerge(parseCsv(await file.text()));
                  event.target.value = '';
                }}
              />
            </label>
          </div>
          {status ? <div className="muted">{status}</div> : null}
          {updatedAt ? (
            <div className="muted">
              {t('Last updated')}: {new Date(updatedAt).toLocaleString()}
            </div>
          ) : null}
          <div className="control-row">
            <input className="input" value={search} placeholder={t('enter id or name')} onChange={(event) => setSearch(event.target.value)} />
          </div>
          {editorIds.length ? (
            <DataTable
              toolbar={false}
              headers={[t('Id'), t('Image'), t('market buy'), t('market sell'), t('custom price'), '']}
              rows={editorIds}
              renderRow={(itemId) => {
                const row = priceRows.find((entry) => entry[0] === itemId) ?? [itemId, 0, 0, 0];
                return [
                  itemId,
                  itemCell(data, t, itemId),
                  <input className="input" type="number" value={row[1]} onChange={(event) => editRow(itemId, 1, Number(event.target.value))} />,
                  <input className="input" type="number" value={row[2]} onChange={(event) => editRow(itemId, 2, Number(event.target.value))} />,
                  <input className="input" type="number" value={row[3]} onChange={(event) => editRow(itemId, 3, Number(event.target.value))} />,
                  <button className="button danger" type="button" onClick={() => setDeleteId(itemId)}>
                    {t('Delete')}
                  </button>,
                ];
              }}
            />
          ) : null}
        </div>
        <DataTable
          toolbar
          storageKey="tableHiddenColumns:market:price-list"
          headers={[t('Id'), t('Image'), t('Value'), t('market buy'), t('market sell'), t('custom price')]}
          rows={priceRows}
          rowKey={(row) => row[0]}
          renderRow={(row) => {
            const item = data.itemBase.find((entry) => entry.b_i === row[0]);
            // 買價、賣價、自訂價可直接編輯；離開儲存格或按 Enter 寫入，排序以數值為準
            const priceCell = (col: 1 | 2 | 3, label: string) => (
              <span data-sort={row[col]}>
                <PriceCell value={row[col]} label={label} onCommit={(value) => commitPrice(row[0], col, value)} />
              </span>
            );
            return [
              row[0],
              itemCell(data, t, row[0]),
              formatNumber(item?.params?.price ?? ''),
              priceCell(1, t('market buy')),
              priceCell(2, t('market sell')),
              priceCell(3, t('custom price')),
            ];
          }}
        />
      </div>
      {pending ? (
        <Modal
          title={t('Price conflicts')}
          wide
          actions={
            <>
              <button className="button primary" type="button" onClick={() => resolvePending(pending.choices)}>
                {t('Confirm')}
              </button>
              <button className="button" type="button" onClick={() => resolvePending(setAllChoices('new'))}>
                {t('apply all new')}
              </button>
              <button className="button" type="button" onClick={() => resolvePending(setAllChoices('old'))}>
                {t('keep all old')}
              </button>
            </>
          }
        >
          <p>
            {t('Items with different prices')} ({pending.conflicts.length})
          </p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t('Image')}</th>
                  <th>{t('Old')}</th>
                  <th>{t('New')}</th>
                  <th>{t('Use')}</th>
                </tr>
              </thead>
              <tbody>
                {pending.conflicts.map((conflict) => (
                  <tr key={conflict.itemId}>
                    <td>{itemCell(data, t, conflict.itemId)}</td>
                    <td>{conflictValues(conflict.oldRow)}</td>
                    <td>{conflictValues(conflict.newRow)}</td>
                    <td>
                      {(['old', 'new'] as const).map((choice) => (
                        <label key={choice} className="table-filter">
                          <input
                            type="radio"
                            name={`conflict-${conflict.itemId}`}
                            checked={pending.choices[conflict.itemId] === choice}
                            onChange={() =>
                              setPending({ ...pending, choices: { ...pending.choices, [conflict.itemId]: choice } })
                            }
                          />
                          {choice === 'old' ? t('Keep old') : t('Use new')}
                        </label>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Modal>
      ) : null}
      {deleteId !== null ? (
        <Modal
          title={t('Delete price')}
          onClose={() => setDeleteId(null)}
          actions={
            <>
              <button
                className="button danger"
                type="button"
                onClick={() => {
                  setPriceRows(deletePriceRow(priceRows, deleteId));
                  setDeleteId(null);
                }}
              >
                {t('Confirm')}
              </button>
              <button className="button" type="button" onClick={() => setDeleteId(null)}>
                {t('Cancel')}
              </button>
            </>
          }
        >
          <p>{t('Delete the price of this item?')}</p>
          {itemCell(data, t, deleteId)}
        </Modal>
      ) : null}
    </Page>
  );
}
