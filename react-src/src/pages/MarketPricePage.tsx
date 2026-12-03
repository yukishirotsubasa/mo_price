import { useState } from 'react';
import { DataTable } from '../components/DataTable';
import { Modal } from '../components/Modal';
import { useAppContext } from '../context/AppContext';
import { formatNumber } from '../lib/format';
import { deletePriceRow, mergePriceRows, parseCsv, processRawData, readLastSheetUrl, rowsToCsv, upsertPriceRow, writeLastSheetUrl, writePriceRows } from '../data/priceStore';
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
  const [conflictRows, setConflictRows] = useState<PriceRow[] | null>(null);
  if (!data) return null;

  const applyRows = (rows: PriceRow[], useNewConflicts = true) => {
    const next = priceRows.length ? mergePriceRows(rows, priceRows, useNewConflicts) : rows;
    writePriceRows(next);
    setPriceRows(next);
  };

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
                  setConflictRows(rows);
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
                  setConflictRows(parseCsv(await file.text()));
                  event.target.value = '';
                }}
              />
            </label>
          </div>
          {status ? <div className="muted">{status}</div> : null}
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
                  <button className="button danger" type="button" onClick={() => setPriceRows(deletePriceRow(priceRows, itemId))}>
                    {t('Delete')}
                  </button>,
                ];
              }}
            />
          ) : null}
        </div>
        <DataTable
          toolbar={false}
          headers={[t('Id'), t('Image'), t('Value'), t('market buy'), t('market sell'), t('custom price')]}
          rows={priceRows}
          renderRow={(row) => {
            const item = data.itemBase.find((entry) => entry.b_i === row[0]);
            return [row[0], itemCell(data, t, row[0]), formatNumber(item?.params?.price ?? ''), formatNumber(row[1]), formatNumber(row[2]), formatNumber(row[3])];
          }}
        />
      </div>
      {conflictRows ? (
        <Modal
          title={t('data conflict')}
          actions={
            <>
              <button className="button primary" type="button" onClick={() => { applyRows(conflictRows, true); setConflictRows(null); }}>
                {t('apply all new')}
              </button>
              <button className="button" type="button" onClick={() => { applyRows(conflictRows, false); setConflictRows(null); }}>
                {t('keep all old')}
              </button>
            </>
          }
        >
          <p>
            {t('conflict_detected_message')} ({conflictRows.length})
          </p>
        </Modal>
      ) : null}
    </Page>
  );
}
