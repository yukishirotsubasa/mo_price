import { useState } from 'react';
import { useAppContext } from '../context/AppContext';
import {
  COMMUNITY_METHODS,
  effectiveMethod,
  type CommunityMethod,
  type CommunitySource,
} from '../lib/communityPrice';
import { ReporterIdentity } from './ReporterIdentity';

const SOURCE_KEYS: Record<CommunitySource, string> = {
  custom: 'custom price',
  market: 'My market price',
  community: 'Community Price',
};

const METHOD_KEYS: Record<CommunityMethod, string> = {
  priority: 'Priority',
  median: 'Median',
  average: 'Average',
  latest: 'Latest',
};

function move<T>(list: T[], index: number, delta: number): T[] {
  const next = [...list];
  [next[index], next[index + delta]] = [next[index + delta], next[index]];
  return next;
}

/** 社群價設定：放在「說明與設定」頁的上半部 */
export function PriceSettings() {
  const { t, community } = useAppContext();
  const { config, settings, updateSettings } = community;
  const [code, setCode] = useState('');
  const [nickname, setNickname] = useState('');
  const [status, setStatus] = useState('');

  const add = () => {
    if (!code.trim()) return;
    const result = community.addCode(code, nickname);
    if (result === 'invalid') setStatus(t('Invalid read code'));
    else if (result === 'duplicate') setStatus(t('Already in the whitelist'));
    else {
      setStatus('');
      setCode('');
      setNickname('');
    }
  };

  const arrows = (index: number, length: number, onMove: (delta: number) => void) => (
    <>
      <button className="button" type="button" title={t('Move up')} aria-label={t('Move up')} disabled={index === 0} onClick={() => onMove(-1)}>
        ▲
      </button>
      <button className="button" type="button" title={t('Move down')} aria-label={t('Move down')} disabled={index === length - 1} onClick={() => onMove(1)}>
        ▼
      </button>
    </>
  );

  return (
    <div className="stack">
      {config === null ? <div className="notice">{t('Community price is not set up')}</div> : null}
      {config ? (
        <div className="panel panel-pad stack">
          <h2>{t('Reporter identity')}</h2>
          <ReporterIdentity />
        </div>
      ) : null}

      <div className="settings-columns">
        <div className="panel panel-pad stack">
          <h2>{t('Whitelist')}</h2>
          <form
            className="control-row"
            onSubmit={(event) => {
              event.preventDefault();
              add();
            }}
          >
            <input className="input code-input" value={code} placeholder={t('Read code')} aria-label={t('Read code')} onChange={(event) => setCode(event.target.value)} />
            <input className="input" value={nickname} placeholder={t('Nickname')} aria-label={t('Nickname')} onChange={(event) => setNickname(event.target.value)} />
            <button className="button primary" type="submit">
              {t('Add')}
            </button>
          </form>
          {status ? <div className="muted" role="status">{status}</div> : null}
          {settings.whitelist.length ? (
            <ol className="stack priority-list">
              {settings.whitelist.map((entry, index) => (
                <li key={entry.id} className="control-row">
                  <span className="priority-label">
                    {index + 1}. {entry.name}
                    {entry.id === settings.readCode ? ` (${t('Me')})` : ''}
                  </span>
                  <span className="muted">{entry.id.slice(0, 10)}…</span>
                  {arrows(index, settings.whitelist.length, (delta) => updateSettings({ whitelist: move(settings.whitelist, index, delta) }))}
                  {entry.id === settings.readCode ? null : (
                    <button
                      className="button danger"
                      type="button"
                      onClick={() => updateSettings({ whitelist: settings.whitelist.filter((other) => other !== entry) })}
                    >
                      {t('Delete')}
                    </button>
                  )}
                </li>
              ))}
            </ol>
          ) : (
            <div className="notice">{t('No data')}</div>
          )}
        </div>

        <div className="panel panel-pad stack">
          <h2>{t('Price priority')}</h2>
          <ol className="stack priority-list">
            {settings.order.map((source, index) => (
              <li key={source} className="control-row">
                {/* 沒勾使用社群價時，社群價這一項不參與取價 */}
                <span className={`priority-label ${source === 'community' && !settings.enabled ? 'muted' : ''}`}>
                  {index + 1}. {t(SOURCE_KEYS[source])}
                </span>
                {arrows(index, settings.order.length, (delta) => updateSettings({ order: move(settings.order, index, delta) }))}
              </li>
            ))}
            <li className="control-row">
              <span className="priority-label muted">{settings.order.length + 1}. Wiki</span>
            </li>
          </ol>
          <hr className="divider" />
          <label className="table-filter">
            <input type="checkbox" checked={settings.enabled} onChange={(event) => updateSettings({ enabled: event.target.checked })} />
            {t('Use community price')}
          </label>
          <label className="table-filter">
            <input
              type="checkbox"
              checked={settings.whitelistOnly}
              onChange={(event) => updateSettings({ whitelistOnly: event.target.checked })}
            />
            {t('Whitelist only')}
          </label>
          <label className="control-row">
            {t('Price method')}
            <select
              className="select"
              value={effectiveMethod(settings)}
              onChange={(event) => updateSettings({ method: event.target.value as CommunityMethod })}
            >
              {COMMUNITY_METHODS.map((method) => (
                <option key={method} value={method} disabled={method === 'priority' && !settings.whitelistOnly}>
                  {t(METHOD_KEYS[method])}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
    </div>
  );
}
