import { useEffect, useState } from 'react';
import { DataTable } from '../components/DataTable';
import { ReporterIdentity } from '../components/ReporterIdentity';
import { useAppContext } from '../context/AppContext';
import { parsePriceInput } from '../data/priceStore';
import { MANUAL_COOLDOWN_MS, normalizeWriteName, visibleRows, whitelistIds } from '../lib/communityPrice';
import { formatNumber } from '../lib/format';
import { Page, itemCell } from './common';

const SEARCH_LIMIT = 50;
const SUBMIT_LIMIT = 500;

/** 腳本錯誤代碼 → 翻譯 key；其他（網路錯誤等）顯示「連線失敗」加原訊息 */
const ERROR_KEYS: Record<string, string> = {
  busy: 'Server busy, try again later',
  cooldown: 'Please wait before submitting again',
  full: 'Community sheet is full',
  not_ready: 'Community price is not set up',
};

type Draft = { buy: string; sell: string };

const timeText = (at: number) => (at ? new Date(at).toLocaleString() : '');

export function CommunityPricePage() {
  const { data, t, community, communityPrices, ownPriceRows } = useAppContext();
  const { config, settings, cache, fetching } = community;
  const [search, setSearch] = useState('');
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const [status, setStatus] = useState('');
  const [sending, setSending] = useState(false);
  const [focus, setFocus] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (config) void community.refreshIfStale();
  }, [config]);

  // 冷卻結束時重新渲染，讓按鈕恢復可按
  useEffect(() => {
    setNow(Date.now());
    const remaining = cache.attemptedAt + MANUAL_COOLDOWN_MS - Date.now();
    if (remaining <= 0) return;
    const timer = setTimeout(() => setNow(Date.now()), remaining);
    return () => clearTimeout(timer);
  }, [cache.attemptedAt]);

  if (!data) return null;
  const title = t('Community Price');
  if (config === undefined) return <Page title={title}><div className="notice">Loading...</div></Page>;
  if (config === null) return <Page title={title}><div className="notice">{t('Community price is not set up')}</div></Page>;

  const errorText = (code: string) => (ERROR_KEYS[code] ? t(ERROR_KEYS[code]) : `${t('Request failed')}: ${code}`);

  const term = search.trim().toLowerCase();
  const searchIds = term
    ? data.itemBase
        .filter((item) => String(item.b_i) === term || item.name.toLowerCase().includes(term) || t(item.name).toLowerCase().includes(term))
        .slice(0, SEARCH_LIMIT)
        .map((item) => item.b_i)
    : [];
  const filled = Object.entries(drafts).filter(([, draft]) => draft.buy.trim() || draft.sell.trim());
  // 搜尋結果排前面：打字時列的位置才不會跳動
  const formIds = [...new Set([...searchIds, ...filled.map(([id]) => Number(id))])];

  const parsed = filled.map(([id, draft]) => [Number(id), parsePriceInput(draft.buy), parsePriceInput(draft.sell)] as const);
  const invalid = parsed.some(([, buy, sell]) => buy === null || sell === null);
  const items = parsed
    .filter(([, buy, sell]) => buy || sell)
    .map(([id, buy, sell]) => [id, buy ?? 0, sell ?? 0] as [number, number, number]);
  const nameValid = normalizeWriteName(settings.writeName) !== null;

  const setDraft = (itemId: number, patch: Partial<Draft>) =>
    setDrafts((current) => ({ ...current, [itemId]: { ...(current[itemId] ?? { buy: '', sell: '' }), ...patch } }));

  const submit = async () => {
    setSending(true);
    setStatus('');
    try {
      const result = await community.submit(items);
      setDrafts({});
      const hidden = settings.whitelistOnly && !whitelistIds(settings).includes(result.saverId);
      setStatus(
        `${t('Submitted')}: ${result.saved}${hidden ? `　${t('Add your own read code to the whitelist to see your reports')}` : ''}`,
      );
    } catch (err) {
      setStatus(errorText(err instanceof Error ? err.message : String(err)));
    } finally {
      setSending(false);
    }
  };

  const names = new Map(settings.whitelist.map((entry) => [entry.id, entry.name]));
  const adopted = [...communityPrices.entries()];
  const details = visibleRows(cache.rows, settings).filter((row) => focus === null || row[0] === focus);
  const price = (value: number) => <span data-sort={value || ''}>{value ? formatNumber(value) : '—'}</span>;
  const time = (at: number) => <span data-sort={at || ''}>{timeText(at)}</span>;

  return (
    <Page title={title} tools={<a className="button" href="#/price-settings">{t('Price Settings')}</a>}>
      <div className="stack">
        <div className="panel panel-pad stack">
          <div className="control-row">
            <button
              className="button"
              type="button"
              disabled={fetching || now - cache.attemptedAt < MANUAL_COOLDOWN_MS}
              onClick={() => void community.refresh()}
            >
              {t('Refresh')}
            </button>
            {cache.fetchedAt ? (
              <span className="muted">
                {t('Last updated')}: {timeText(cache.fetchedAt)}
              </span>
            ) : null}
          </div>
          {community.error ? <div className="muted">{errorText(community.error)}</div> : null}
          {settings.whitelistOnly && !settings.whitelist.length ? (
            <div className="muted">{t('Add read codes to the whitelist in Price Settings')}</div>
          ) : null}
        </div>

        <div className="panel panel-pad stack">
          <ReporterIdentity />
          <div className="control-row">
            <input className="input" value={search} placeholder={t('enter id or name')} onChange={(event) => setSearch(event.target.value)} />
            <button
              className="button primary"
              type="button"
              disabled={sending || invalid || !nameValid || !items.length || items.length > SUBMIT_LIMIT}
              onClick={() => void submit()}
            >
              {t('Submit')} ({items.length})
            </button>
          </div>
          {status ? <div className="muted" role="status">{status}</div> : null}
          {formIds.length ? (
            <DataTable
              toolbar={false}
              headers={[t('Id'), t('Image'), t('market buy'), t('market sell'), '']}
              rows={formIds}
              rowKey={(itemId) => itemId}
              renderRow={(itemId) => {
                const draft = drafts[itemId] ?? { buy: '', sell: '' };
                const own = ownPriceRows.find((row) => row[0] === itemId);
                const input = (side: 'buy' | 'sell', label: string) => (
                  <input
                    className={`input ${parsePriceInput(draft[side]) === null ? 'is-invalid' : ''}`}
                    type="text"
                    inputMode="decimal"
                    aria-label={label}
                    value={draft[side]}
                    onChange={(event) => setDraft(itemId, { [side]: event.target.value })}
                  />
                );
                return [
                  itemId,
                  itemCell(data, t, itemId),
                  input('buy', t('market buy')),
                  input('sell', t('market sell')),
                  <button
                    className="button"
                    type="button"
                    disabled={!own?.[1] && !own?.[2]}
                    onClick={() => setDraft(itemId, { buy: own?.[1] ? String(own[1]) : '', sell: own?.[2] ? String(own[2]) : '' })}
                  >
                    {t('Use my market price')}
                  </button>,
                ];
              }}
            />
          ) : null}
        </div>

        <h2>{t('Adopted price')}</h2>
        <DataTable
          toolbar
          virtual
          storageKey="tableHiddenColumns:community:adopted"
          headers={[t('Image'), t('market buy'), t('market sell'), t('Reporters')]}
          rows={adopted}
          rowKey={([itemId]) => itemId}
          rowClassName={([itemId]) => (itemId === focus ? 'is-selected' : undefined)}
          onRowClick={([itemId]) => setFocus((current) => (current === itemId ? null : itemId))}
          renderRow={([itemId, value]) => [itemCell(data, t, itemId), price(value.buy), price(value.sell), value.savers]}
        />

        <h2>{t('Report details')}</h2>
        <DataTable
          toolbar
          virtual
          storageKey="tableHiddenColumns:community:detail"
          headers={[
            t('Image'),
            t('Name'),
            t('market buy'),
            `${t('market buy')} ${t('Last updated')}`,
            t('market sell'),
            `${t('market sell')} ${t('Last updated')}`,
          ]}
          rows={details}
          rowKey={(row) => `${row[0]}:${row[1]}`}
          renderRow={(row) => [
            itemCell(data, t, row[0]),
            names.get(row[1]) ?? t('Anonymous'),
            price(row[2]),
            time(row[3]),
            price(row[4]),
            time(row[5]),
          ]}
        />
      </div>
    </Page>
  );
}
