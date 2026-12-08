import { useEffect, useState } from 'react';
import { useAppContext } from '../context/AppContext';
import { PREFIX_MAX_LENGTH, createWriteName, normalizeWriteName, shareString } from '../lib/communityPrice';
import { Modal } from './Modal';

/**
 * 回報身分：寫入名稱（等同密碼，預設遮蔽）與分享用的讀取代碼。
 * 建立時只能填前綴，尾碼一律由網站產生；換裝置則貼上完整的寫入名稱。
 */
export function ReporterIdentity() {
  const { t, community } = useAppContext();
  const { writeName, readCode } = community.settings;
  const [prefix, setPrefix] = useState('');
  const [existing, setExisting] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState('');
  const [changing, setChanging] = useState(false);

  // 上次沒換到讀取代碼時，進頁再試一次
  useEffect(() => {
    void community.fetchMyCode();
  }, [community.config]);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
    } catch {
      setCopied('');
    }
  };
  const copyButton = (text: string, label: string) => (
    <button className="button" type="button" onClick={() => void copy(text)}>
      {copied === text ? t('Copied') : t(label)}
    </button>
  );

  if (!writeName) {
    return (
      <>
        <form
          className="control-row"
          onSubmit={(event) => {
            event.preventDefault();
            void community.setWriteName(createWriteName(prefix));
          }}
        >
          <input
            className="input"
            value={prefix}
            maxLength={PREFIX_MAX_LENGTH}
            placeholder={t('Name prefix')}
            aria-label={t('Name prefix')}
            onChange={(event) => setPrefix(event.target.value)}
          />
          <button className="button primary" type="submit">
            {t('Create')}
          </button>
        </form>
        <form
          className="control-row"
          onSubmit={(event) => {
            event.preventDefault();
            if (!normalizeWriteName(existing)) {
              setInvalid(true);
              return;
            }
            setInvalid(false);
            setExisting('');
            void community.setWriteName(existing.trim());
          }}
        >
          <input
            className="input"
            value={existing}
            autoComplete="off"
            placeholder={t('Write name')}
            aria-label={t('Write name')}
            onChange={(event) => setExisting(event.target.value)}
          />
          <button className="button" type="submit">
            {t('Use existing name')}
          </button>
          {invalid ? <span className="muted">{t('Invalid write name')}</span> : null}
        </form>
      </>
    );
  }

  const shared = readCode ? shareString(writeName, readCode) : '';
  return (
    <>
      <div className="control-row">
        <span className="priority-label">{t('Write name')}</span>
        <input className="input identity-value" readOnly type={revealed ? 'text' : 'password'} value={writeName} aria-label={t('Write name')} />
        <button className="button" type="button" onClick={() => setRevealed((value) => !value)}>
          {revealed ? t('Hide') : t('Show')}
        </button>
        {copyButton(writeName, 'Copy write name')}
        <button className="button" type="button" onClick={() => setChanging(true)}>
          {t('Change name')}
        </button>
      </div>
      <div className="control-row">
        <span className="priority-label">{t('Read code')}</span>
        {shared ? (
          <>
            <input className="input identity-value" readOnly value={shared} aria-label={t('Read code')} />
            {copyButton(shared, 'Copy read code')}
          </>
        ) : (
          <button className="button" type="button" disabled={community.fetching} onClick={() => void community.fetchMyCode()}>
            {t('Get read code')}
          </button>
        )}
      </div>
      <div className="muted">{t('Keep your write name private and share only the read code')}</div>
      {changing ? (
        <Modal
          title={t('Change name')}
          onClose={() => setChanging(false)}
          actions={
            <>
              <button
                className="button danger"
                type="button"
                onClick={() => {
                  setChanging(false);
                  setRevealed(false);
                  void community.setWriteName('');
                }}
              >
                {t('Confirm')}
              </button>
              <button className="button" type="button" onClick={() => setChanging(false)}>
                {t('Cancel')}
              </button>
            </>
          }
        >
          <p>{t('Copy the write name first, or you cannot edit these prices again')}</p>
        </Modal>
      ) : null}
    </>
  );
}
