import { useEffect, useState } from 'react';
import { DataTable } from '../components/DataTable';
import { Accordion } from '../components/Accordion';
import { useAppContext } from '../context/AppContext';
import { loadReleaseData, loadVersions, versionOptions } from '../data/releaseData';
import { type ItemBaseItem, type ReleaseData } from '../types';
import { Page, itemCell } from './common';

/**
 * 比照舊版 VersionComparisonManager › renderAddedItemsTable：
 * 只有 `params.pet` 有值才查 `pets[params.pet].params.inventory_slots`，
 * 取不到就留空字串。`pets` 來自 app 啟動載入的最新版，不是被比較的那兩版。
 */
function inventorySlotsOf(data: ReleaseData, item: ItemBaseItem) {
  const petIndex = item.params?.pet;
  if (petIndex === undefined || petIndex === null) return '';
  const slots = data.pets?.[petIndex as number]?.params?.inventory_slots;
  return slots === undefined || slots === null ? '' : String(slots);
}

type ItemChanges = {
  name?: { old: string | undefined; new: string | undefined };
  params?: { old: ItemBaseItem['params']; new: ItemBaseItem['params'] };
};

function ModifiedDetails({ changes }: { changes: ItemChanges }) {
  const { t } = useAppContext();
  return (
    <div className="modified-details">
      {changes.name ? (
        <div>
          <strong>{t('Name')}:</strong> <span className="old-value">{changes.name.old || 'N/A'}</span>
          {' → '}
          <span className="new-value">{changes.name.new || 'N/A'}</span>
        </div>
      ) : null}
      {changes.params ? (
        <>
          <div>
            <strong>{t('Params')}:</strong>
          </div>
          <div className="params-comparison">
            <div className="old-params">
              <strong>{`${t('version')} old`}:</strong>
              <pre className="pre">
                {changes.params.old ? JSON.stringify(changes.params.old, null, 2) : 'N/A'}
              </pre>
            </div>
            <div className="new-params">
              <strong>{`${t('version')} new`}:</strong>
              <pre className="pre">
                {changes.params.new ? JSON.stringify(changes.params.new, null, 2) : 'N/A'}
              </pre>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

function compareItemBase(a: ItemBaseItem[], b: ItemBaseItem[]) {
  const mapA = new Map(a.map((item) => [item.b_i, item]));
  const mapB = new Map(b.map((item) => [item.b_i, item]));
  const added = b.filter((item) => !mapA.has(item.b_i));
  const removed = a.filter((item) => !mapB.has(item.b_i));
  const modified = b.flatMap((itemB) => {
    const itemA = mapA.get(itemB.b_i);
    if (!itemA) return [];
    // 比照舊版 VersionComparisonManager：每個變動欄位同時留舊值與新值，
    // 只記欄位名的話畫面無法顯示修改明細。
    const changes: ItemChanges = {};
    if (itemA.name !== itemB.name) changes.name = { old: itemA.name, new: itemB.name };
    if (JSON.stringify(itemA.params ?? {}) !== JSON.stringify(itemB.params ?? {})) {
      changes.params = { old: itemA.params, new: itemB.params };
    }
    const changed = Object.keys(changes).length > 0;
    return changed ? [{ id: itemB.b_i, itemA, itemB, changes }] : [];
  });
  return { added, removed, modified };
}

export function VersionComparisonPage() {
  const { data, t } = useAppContext();
  const [options, setOptions] = useState<ReturnType<typeof versionOptions>>([]);
  const [versionA, setVersionA] = useState('');
  const [versionB, setVersionB] = useState('');
  const [result, setResult] = useState<ReturnType<typeof compareItemBase> | null>(null);
  const [status, setStatus] = useState('');
  useEffect(() => {
    loadVersions().then((versions) => {
      const next = versionOptions(versions);
      setOptions(next);
      setVersionA(next[1]?.path ?? next[0]?.path ?? '');
      setVersionB(next[0]?.path ?? '');
    });
  }, []);
  if (!data) return null;
  return (
    <Page title={t('Version Comparison')}>
      <div className="stack">
        <div className="control-row">
          <select className="select" value={versionA} onChange={(event) => setVersionA(event.target.value)}>
            {options.map((option) => (
              <option key={`a-${option.path}-${option.label}`} value={option.path}>{option.label}</option>
            ))}
          </select>
          <select className="select" value={versionB} onChange={(event) => setVersionB(event.target.value)}>
            {options.map((option) => (
              <option key={`b-${option.path}-${option.label}`} value={option.path}>{option.label}</option>
            ))}
          </select>
          <button
            className="button primary"
            type="button"
            onClick={async () => {
              setStatus('loading...');
              // 必須序列載入：兩支 release_*.js 寫同一組 window 全域，
              // 並行時後執行者會覆蓋前者，結果變成同一版自我比對。
              const a = await loadReleaseData(versionA, versionA);
              const b = await loadReleaseData(versionB, versionB);
              setResult(compareItemBase(a.itemBase, b.itemBase));
              setStatus('');
            }}
          >
            {t('compare')}
          </button>
          {status ? <span className="muted">{status}</span> : null}
        </div>
        {result ? (
          <div className="stack">
            <Accordion title={`${t('New')} ${t('Item')} (${result.added.length})`} defaultOpen>
              <DataTable
                headers={[t('Id'), t('Name'), t('Image'), t('Inventory Slots'), t('Params')]}
                rows={[...result.added].sort((a, b) => b.b_i - a.b_i)}
                renderRow={(item) => [
                  item.b_i,
                  t(item.name || 'unknown_item'),
                  itemCell(data, t, item.b_i),
                  inventorySlotsOf(data, item),
                  <pre className="pre">{JSON.stringify(item.params ?? {}, null, 2)}</pre>,
                ]}
              />
            </Accordion>
            <Accordion title={`${t('Remove')} ${t('Item')} (${result.removed.length})`}>
              <DataTable
                headers={[t('Id'), t('Image')]}
                rows={result.removed}
                renderRow={(item) => [item.b_i, itemCell(data, t, item.b_i)]}
              />
            </Accordion>
            <Accordion title={`${t('modified')} ${t('Item')} (${result.modified.length})`}>
              <DataTable
                headers={[t('Id'), t('Name'), t('Changes')]}
                rows={result.modified}
                renderRow={(item) => [
                  item.id,
                  t(item.itemB.name || item.itemA.name || 'N/A'),
                  <ModifiedDetails changes={item.changes} />,
                ]}
              />
            </Accordion>
          </div>
        ) : null}
      </div>
    </Page>
  );
}
