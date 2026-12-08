import { useEffect, useState } from 'react';
import { DataTable } from '../components/DataTable';
import { useAppContext } from '../context/AppContext';
import { MANUAL_COOLDOWN_MS, communityErrorText } from '../lib/communityPrice';
import { formatNumber } from '../lib/format';
import { Page, itemCell } from './common';

const timeText = (at: number) => (at ? new Date(at).toLocaleString() : '');

export function CommunityPricePage() {
  const { data, t, community, communityPrices } = useAppContext();
  const { config, settings, cache, fetching } = community;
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

  const price = (value: number) => <span data-sort={value || ''}>{value ? formatNumber(value) : '—'}</span>;

  return (
    <Page title={title}>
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
          {community.error ? <div className="muted">{communityErrorText(t, community.error)}</div> : null}
          {settings.whitelistOnly && !settings.whitelist.length ? (
            <div className="muted">{t('Add read codes to the whitelist in Price Settings')}</div>
          ) : null}
        </div>

        <DataTable
          toolbar
          virtual
          storageKey="tableHiddenColumns:community:adopted"
          headers={[t('Image'), t('market buy'), t('market sell'), t('Reporters')]}
          rows={[...communityPrices.entries()]}
          rowKey={([itemId]) => itemId}
          renderRow={([itemId, value]) => [itemCell(data, t, itemId), price(value.buy), price(value.sell), value.savers]}
        />
      </div>
    </Page>
  );
}
