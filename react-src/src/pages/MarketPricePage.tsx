import { useRef, useState } from 'react';
import { DataTable } from '../components/DataTable';
import { ItemDisplay, itemName } from '../components/ItemDisplay';
import { Modal } from '../components/Modal';
import { PriceCell } from '../components/PriceCell';
import { useAppContext } from '../context/AppContext';
import { communityErrorText, normalizeWriteName, uploadItems, writeNamePrefix } from '../lib/communityPrice';
import { formatNumber } from '../lib/format';
import { monsterDropIds, searchByName, searchMonsters } from '../lib/priceSearch';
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
import { queryGoogleSheet } from '../data/googleSheet';
import { type PriceRow } from '../types';
import { type UploadItem } from '../lib/uploadQueue';
import { Page, itemCell } from './common';

const UPLOAD_LOG_LIMIT = 5;
const NAMES_SHOWN = 3;

/** 一次上傳在畫面上的紀錄；全部上傳不列名稱，只記數量 */
interface UploadJob {
  key: number;
  ids: number[];
  all: boolean;
  state: 'uploading' | 'done' | 'failed';
  message?: string;
}

async function loadGoogleSheetRows(urlOrId: string): Promise<PriceRow[]> {
  const spreadsheetId = urlOrId.match(/spreadsheets\/d\/([a-zA-Z0-9-_]+)/)?.[1] ?? urlOrId;
  if (!spreadsheetId) throw new Error('無效 Google Sheet URL 或 ID');
  return processRawData(await queryGoogleSheet(spreadsheetId, 'sheet=Sheet1', 4));
}

export function MarketPricePage() {
  const { data, t, language, ownPriceRows: priceRows, setPriceRows, community } = useAppContext();
  const [url, setUrl] = useState(readLastSheetUrl);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [searchMode, setSearchMode] = useState<'item' | 'monster'>('item');
  // 命中多隻怪物時使用者點選的那隻；換字詞後若不在結果內就視為未選
  const [monsterId, setMonsterId] = useState<number | null>(null);
  // 載入或匯入的列與本機有衝突時暫存在這裡，等使用者逐筆選擇
  const [pending, setPending] = useState<{ rows: PriceRow[]; conflicts: PriceConflict[]; choices: Record<number, 'old' | 'new'> } | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  // 等待確認的上傳：全部或勾選的
  const [confirmUpload, setConfirmUpload] = useState<'all' | 'selected' | null>(null);
  const [jobs, setJobs] = useState<UploadJob[]>([]);
  const jobKey = useRef(0);
  const [selected, setSelected] = useState<Set<string | number>>(() => new Set());
  const [needName, setNeedName] = useState(false);
  if (!data) return null;

  const hasCommunity = Boolean(community.config);
  const hasName = normalizeWriteName(community.settings.writeName) !== null;
  const allUploads = uploadItems(priceRows);
  const selectedUploads = uploadItems(priceRows.filter((row) => selected.has(row[0])));
  /** picked：按「上傳選取」當下勾的列，含沒有東西可傳的（只有自訂價） */
  const upload = async (items: UploadItem[], all = false, picked: Set<string | number> = new Set()) => {
    if (!hasName) {
      setNeedName(true);
      return;
    }
    const key = (jobKey.current += 1);
    const ids = items.map(([itemId]) => itemId);
    setJobs((current) => [...current, { key, ids, all, state: 'uploading' as const }].slice(-UPLOAD_LOG_LIMIT));
    const finish = (patch: Partial<UploadJob>) =>
      setJobs((current) => current.map((job) => (job.key === key ? { ...job, ...patch } : job)));
    try {
      await community.submit(items);
      finish({ state: 'done' });
      // 只取消這次勾的；等待期間新勾的保留
      if (picked.size) setSelected((current) => new Set([...current].filter((id) => !picked.has(id))));
    } catch (err) {
      finish({ state: 'failed', message: communityErrorText(t, err) });
    }
  };
  const askUpload = (kind: 'all' | 'selected') => (hasName ? setConfirmUpload(kind) : setNeedName(true));
  const nameList = (ids: number[], limit = NAMES_SHOWN) => {
    const names = ids.slice(0, limit).map((id) => itemName(id, data, t)).join(language.startsWith('zh') ? '、' : ', ');
    return ids.length > limit ? `${names} ${t('and {count} items in total').replace('{count}', String(ids.length))}` : names;
  };
  const jobStatus = (job: UploadJob) =>
    job.state === 'uploading' ? t('Uploading') : job.state === 'done' ? t('Submitted') : job.message;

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

  const monsters = searchMode === 'monster' ? searchMonsters(data.npcBase, search, t) : [];
  const monster = monsters.length === 1 ? monsters[0] : monsters.find((entry) => entry.b_i === monsterId);
  const editorIds =
    searchMode === 'item' ? searchByName(data.itemBase, search, t).map((item) => item.b_i) : monsterDropIds(monster);
  const noMatch = search.trim() !== '' && !(searchMode === 'item' ? editorIds.length : monsters.length);

  return (
    <Page title={t('My prices')}>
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
            {(['item', 'monster'] as const).map((mode) => (
              <button
                className={`button ${mode === searchMode ? 'selected' : ''}`}
                type="button"
                key={mode}
                aria-pressed={mode === searchMode}
                onClick={() => setSearchMode(mode)}
              >
                {t('Search')} {t(mode === 'item' ? 'Item' : 'monster')}
              </button>
            ))}
          </div>
          {monsters.length ? (
            <div className="button-list monster-picker" role="group" aria-label={t('select monster')}>
              {monsters.map((entry) => (
                <button
                  className={`button ${entry === monster ? 'selected' : ''}`}
                  type="button"
                  key={entry.b_i}
                  aria-pressed={entry === monster}
                  onClick={() => setMonsterId(entry.b_i)}
                >
                  {t(entry.name)} (ID: {entry.b_i})
                </button>
              ))}
            </div>
          ) : null}
          {noMatch ? <div className="notice">{t('No data')}</div> : null}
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
        {hasCommunity ? (
          <div className="panel panel-pad stack">
            <div className="control-row">
              <button
                className="button primary"
                type="button"
                disabled={!allUploads.length}
                onClick={() => askUpload('all')}
              >
                {t('Upload all')} ({allUploads.length})
              </button>
              <button className="button" type="button" disabled={!selectedUploads.length} onClick={() => askUpload('selected')}>
                {t('Upload selected')} ({selectedUploads.length})
              </button>
              {hasName ? (
                <span>
                  {t('Name prefix')}: <strong>{writeNamePrefix(community.settings.writeName)}</strong>
                </span>
              ) : null}
              {/* 離開本頁再回來時紀錄已清掉，仍要看得出還有東西在排隊 */}
              {community.uploading && !jobs.some((job) => job.state === 'uploading') ? (
                <span className="muted">
                  {t('Uploading')}: {community.uploading}
                </span>
              ) : null}
            </div>
            {jobs.length ? (
              <ul className="upload-log" role="status">
                {jobs.map((job) => (
                  <li key={job.key}>
                    <span>{job.all ? `${t('All')} (${job.ids.length})` : nameList(job.ids)}</span>
                    <span className={job.state === 'failed' ? 'upload-failed' : 'muted'}>{jobStatus(job)}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
        <DataTable
          toolbar
          storageKey="tableHiddenColumns:market:price-list"
          selection={
            hasCommunity ? { selected, onChange: setSelected, label: (row) => itemName(row[0], data, t) } : undefined
          }
          headers={[t('Id'), t('Image'), t('Value'), t('market buy'), t('market sell'), t('custom price'), ...(hasCommunity ? [''] : [])]}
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
              ...(hasCommunity
                ? [
                    <button
                      className="button"
                      type="button"
                      disabled={!uploadItems([row]).length}
                      onClick={() => void upload(uploadItems([row]))}
                    >
                      {t('Upload')}
                    </button>,
                  ]
                : []),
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
                    {/* 衝突視窗列的是匯入當下的舊值，這裡不給右鍵改價 */}
                    <td>
                      <ItemDisplay itemId={conflict.itemId} data={data} translate={t} priceEdit={false} />
                    </td>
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
      {needName ? (
        <Modal
          title={t('Upload')}
          onClose={() => setNeedName(false)}
          actions={
            <>
              <a className="button primary" href="#/explanation" onClick={() => setNeedName(false)}>
                {t('Guide and settings')}
              </a>
              <button className="button" type="button" onClick={() => setNeedName(false)}>
                {t('Cancel')}
              </button>
            </>
          }
        >
          <p>{t('Create a write name in Guide and settings first')}</p>
        </Modal>
      ) : null}
      {confirmUpload ? (
        <Modal
          title={t(confirmUpload === 'all' ? 'Upload all' : 'Upload selected')}
          onClose={() => setConfirmUpload(null)}
          actions={
            <>
              <button
                className="button primary"
                type="button"
                onClick={() => {
                  const all = confirmUpload === 'all';
                  setConfirmUpload(null);
                  void upload(all ? allUploads : selectedUploads, all, all ? undefined : selected);
                }}
              >
                {t('Confirm')}
              </button>
              <button className="button" type="button" onClick={() => setConfirmUpload(null)}>
                {t('Cancel')}
              </button>
            </>
          }
        >
          <p>
            {confirmUpload === 'all'
              ? `${t('All')} (${allUploads.length})`
              : nameList(selectedUploads.map(([itemId]) => itemId), selectedUploads.length)}
          </p>
          <p>{t('Uploaded prices cannot be withdrawn')}</p>
          <p className="muted">{t('Custom prices are not uploaded')}</p>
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
