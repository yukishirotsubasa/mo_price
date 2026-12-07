import { useEffect, useState } from 'react';
import { useAppContext } from '../context/AppContext';
import { MANUAL_PLAYER, MAX_NAMED_PLAYERS, cooldownRemaining } from '../lib/playerProfile';
import { EditLevelsModal } from './EditLevelsModal';
import { Modal } from './Modal';

const ADD_VALUE = 'action:add';
const DELETE_VALUE = 'action:delete';
const playerValue = (name: string) => `player:${name}`;

/** 側欄玩家區塊：玩家下拉、更新按鈕、編輯等級、上次更新時間與失敗訊息 */
export function PlayerPanel() {
  const { t, players, activePlayer, addPlayer, removePlayer, setActivePlayer, refreshPlayer } = useAppContext();
  const [dialog, setDialog] = useState<'add' | 'delete' | 'levels' | null>(null);
  const [newName, setNewName] = useState('');
  const [addError, setAddError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [failedFor, setFailedFor] = useState<string | null>(null);
  // 冷卻只存在記憶體；用計時器在冷卻結束時重新渲染，讓按鈕恢復可按
  const [, setTick] = useState(0);

  const isManual = activePlayer.name === MANUAL_PLAYER;
  const remaining = isManual ? 0 : cooldownRemaining(activePlayer.name);
  useEffect(() => {
    if (remaining <= 0) return;
    const timer = window.setTimeout(() => setTick((value) => value + 1), remaining + 20);
    return () => window.clearTimeout(timer);
  }, [remaining, activePlayer.name]);

  const onSelect = (value: string) => {
    if (value === ADD_VALUE) {
      setNewName('');
      setAddError(null);
      setDialog('add');
    } else if (value === DELETE_VALUE) {
      setDialog('delete');
    } else {
      setActivePlayer(value.slice('player:'.length));
    }
  };

  const confirmAdd = () => {
    const result = addPlayer(newName);
    if (result.ok) {
      setDialog(null);
      // 新玩家直接做第一次抓取
      void update(result.state.active);
      return;
    }
    setAddError(t(result.reason === 'full' ? 'Player limit reached' : result.reason === 'empty' ? 'Enter a name' : 'Name already exists'));
  };

  const update = async (name: string) => {
    setRefreshing(true);
    setFailedFor(null);
    try {
      const result = await refreshPlayer(name);
      if (result === 'failed') setFailedFor(name);
    } finally {
      setRefreshing(false);
    }
  };

  const namedCount = players.length - 1;
  return (
    <div className="player-panel">
      <select
        className="select"
        aria-label={t('Player')}
        value={playerValue(activePlayer.name)}
        onChange={(event) => onSelect(event.target.value)}
      >
        {players.map((player) => (
          <option key={player.name} value={playerValue(player.name)}>
            {player.name === MANUAL_PLAYER ? t('Manual') : player.name}
          </option>
        ))}
        {namedCount < MAX_NAMED_PLAYERS ? <option value={ADD_VALUE}>{t('Add player')}</option> : null}
        {!isManual ? <option value={DELETE_VALUE}>{t('Delete current player')}</option> : null}
      </select>
      <div className="control-row">
        {!isManual ? (
          <button className="button" type="button" disabled={refreshing || remaining > 0} onClick={() => update(activePlayer.name)}>
            {t('Update')}
          </button>
        ) : null}
        <button className="button" type="button" onClick={() => setDialog('levels')}>
          {t('Edit levels')}
        </button>
      </div>
      {!isManual && activePlayer.fetchedAt !== null ? (
        <div className="muted player-meta">
          {t('Last updated')}: {new Date(activePlayer.fetchedAt).toLocaleString()}
        </div>
      ) : null}
      {failedFor === activePlayer.name ? (
        <div className="player-meta player-error" role="status">
          {t('Update failed')}
        </div>
      ) : null}

      {dialog === 'add' ? (
        <Modal
          title={t('Add player')}
          onClose={() => setDialog(null)}
          actions={
            <>
              <button className="button" type="button" onClick={confirmAdd}>
                {t('Confirm')}
              </button>
              <button className="button" type="button" onClick={() => setDialog(null)}>
                {t('Cancel')}
              </button>
            </>
          }
        >
          <div className="field">
            <label htmlFor="player-name-input">{t('Player name')}</label>
            <input
              id="player-name-input"
              className="input"
              value={newName}
              maxLength={40}
              onChange={(event) => {
                setNewName(event.target.value);
                setAddError(null);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') confirmAdd();
              }}
            />
            {addError ? <div className="player-error">{addError}</div> : null}
          </div>
        </Modal>
      ) : null}
      {dialog === 'delete' ? (
        <Modal
          title={t('Delete current player')}
          onClose={() => setDialog(null)}
          actions={
            <>
              <button
                className="button danger"
                type="button"
                onClick={() => {
                  removePlayer(activePlayer.name);
                  setDialog(null);
                }}
              >
                {t('Delete')}
              </button>
              <button className="button" type="button" onClick={() => setDialog(null)}>
                {t('Cancel')}
              </button>
            </>
          }
        >
          <p>{activePlayer.name}</p>
        </Modal>
      ) : null}
      {dialog === 'levels' ? <EditLevelsModal onClose={() => setDialog(null)} /> : null}
    </div>
  );
}
