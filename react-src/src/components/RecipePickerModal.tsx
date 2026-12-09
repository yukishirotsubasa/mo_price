import { useMemo, useState } from 'react';
import { useAppContext } from '../context/AppContext';
import { formatNumber } from '../lib/format';
import { matchesSearch, recipeSearchText, type ActionValue, type TrainingOption } from '../lib/training';
import { itemCell } from '../pages/common';
import { Modal } from './Modal';
import { profitCell } from './ProfitCell';

/** 一次只畫這麼多列；鍛造一段可能有好幾百個配方 */
const MAX_ROWS = 100;

export interface RecipeChoice {
  option: TrainingOption;
  action: ActionValue;
}

export function RecipePickerModal({
  title,
  choices,
  names,
  selectedKey,
  excluded,
  multiplier,
  onPick,
  onToggleExclude,
  onClose,
}: {
  title: string;
  /** 已依目前指標排序 */
  choices: RecipeChoice[];
  /** 配方 key → 顯示名稱 */
  names: Map<string, string>;
  selectedKey: string | undefined;
  /** 被排除的配方留在原位變淡，不能選 */
  excluded: ReadonlySet<string>;
  multiplier: number;
  onPick: (key: string) => void;
  onToggleExclude: (key: string) => void;
  onClose: () => void;
}) {
  const { data, t } = useAppContext();
  const [search, setSearch] = useState('');
  const searchable = useMemo(
    () => choices.map((choice) => ({ ...choice, text: recipeSearchText(choice.option, choice.action.materials, data?.itemBase ?? [], t) })),
    [choices, data, t],
  );
  if (!data) return null;
  const matched = searchable.filter((choice) => matchesSearch(choice.text, search));

  return (
    <Modal
      title={title}
      onClose={onClose}
      closeOnBackdrop
      wide
      actions={
        <button className="button" type="button" onClick={onClose}>
          {t('Close')}
        </button>
      }
    >
      <input
        className="input recipe-search"
        type="search"
        placeholder={t('Search')}
        aria-label={t('Search')}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {matched.length ? (
        <div className="table-wrap recipe-list">
          <table>
            <thead>
              <tr>
                <th>{t('Recipe')}</th>
                <th>{t('Level')}</th>
                <th>{t('XP per action')}</th>
                <th>{t('Cost per XP')}</th>
                <th>{t('Material')}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {matched.slice(0, MAX_ROWS).map(({ option, action }) => {
                const xp = action.xp * multiplier;
                const isExcluded = excluded.has(option.key);
                const className = [option.key === selectedKey && 'selected', isExcluded && 'recipe-excluded'].filter(Boolean).join(' ');
                return (
                  <tr key={option.key} className={className || undefined}>
                    <td>
                      <button
                        className="button recipe-pick"
                        type="button"
                        aria-current={option.key === selectedKey}
                        disabled={isExcluded}
                        onClick={() => onPick(option.key)}
                      >
                        {option.itemIds.map((itemId, index) => (
                          <span key={index}>{itemCell(data, t, itemId)}</span>
                        ))}
                        <span>{names.get(option.key)}</span>
                      </button>
                    </td>
                    <td>{option.level}</td>
                    <td>{formatNumber(xp, 1)}</td>
                    <td>{profitCell(action.missingPrice ? null : (action.value - action.cost) / xp)}</td>
                    <td>
                      <div className="training-materials">
                        {action.materials.length
                          ? action.materials.map(([itemId, count]) => (
                              <span key={itemId}>
                                {itemCell(data, t, itemId)} × {formatNumber(count)}
                              </span>
                            ))
                          : '—'}
                      </div>
                    </td>
                    <td className="nowrap">
                      <button className="button" type="button" onClick={() => onToggleExclude(option.key)}>
                        {t(isExcluded ? 'Restore' : 'Exclude')}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="muted">{t('No data')}</p>
      )}
      {matched.length > MAX_ROWS ? (
        <p className="muted">
          {MAX_ROWS} / {matched.length}
        </p>
      ) : null}
    </Modal>
  );
}
