import { useMemo, useState } from 'react';
import { itemName } from '../components/ItemDisplay';
import { profitCell } from '../components/ProfitCell';
import { RecipePickerModal, type RecipeChoice } from '../components/RecipePickerModal';
import { StockChip } from '../components/StockChip';
import { useAppContext } from '../context/AppContext';
import { useTrainingFavorites } from '../hooks/useTrainingFavorites';
import { MAX_TRAINING_LEVEL } from '../data/releaseData';
import { copyText } from '../lib/clipboard';
import { levelValue, parseLevelInput } from '../lib/equipment';
import { formatNumber, percent } from '../lib/format';
import { savedXp } from '../lib/playerProfile';
import {
  decodeFavorites,
  encodeFavorites,
  favoriteStatus,
  findFavorite,
  mergeFavorites,
  toggleFavorite,
  uncoveredRanges,
  updateRange,
} from '../lib/trainingFavorites';
import {
  TRAINING_SKILLS,
  affordableActions,
  ceilCount,
  defaultMetric,
  isGatherSkill,
  levelForXp,
  lockRecipe,
  metricScore,
  planTraining,
  stateBefore,
  trainingOptions,
  trainingTotals,
  type TrainingMetric,
  type TrainingOption,
  type TrainingSegment,
  type TrainingSkill,
} from '../lib/training';
import { Page, itemCell } from './common';

const clampLevel = (level: number) => Math.min(Math.max(level, 1), MAX_TRAINING_LEVEL);

export function SkillTrainingPage() {
  const { activePlayer } = useAppContext();
  // 換玩家就丟掉手動調整
  return <SkillTrainingSimulator key={activePlayer.name} />;
}

/** 使用者對目前技能做過的調整；換技能時整組清掉 */
interface Adjustments {
  current?: string;
  target?: string;
  metric?: TrainingMetric;
  excluded: string[];
  locks: Record<number, readonly string[]>;
  /** 限量材料的持有數量 */
  stock: Record<number, number>;
}

const NO_ADJUSTMENTS: Adjustments = { excluded: [], locks: {}, stock: {} };

function SkillTrainingSimulator() {
  const { data, priceRows, t, activePlayer, setSkillXp } = useAppContext();
  const [skill, setSkill] = useState<TrainingSkill>(TRAINING_SKILLS[0]);
  const [doubleXp, setDoubleXp] = useState(false);
  const [adjustments, setAdjustments] = useState<Adjustments>(NO_ADJUSTMENTS);
  const patch = (change: Partial<Adjustments>) => setAdjustments((prev) => ({ ...prev, ...change }));
  // 開窗當下的路徑、那一段與配方清單；視窗裡排除配方會讓路徑重算，這份不跟著變，視窗才不會關掉或跳動
  const [favorites, updateFavorites] = useTrainingFavorites();
  const [importText, setImportText] = useState('');
  const [shareStatus, setShareStatus] = useState('');
  const [picking, setPicking] = useState<{ segments: TrainingSegment[]; segment: TrainingSegment; choices: RecipeChoice[] } | null>(null);

  const levelXp = data?.levelXp ?? [];
  // 有保存的目前經驗時，目前等級由經驗反推
  const startXp = savedXp(activePlayer, skill, (xp) => levelForXp(levelXp, xp));
  const currentText = startXp !== null ? String(levelForXp(levelXp, startXp)) : (adjustments.current ?? String(activePlayer.skills[skill] ?? 1));
  const from = clampLevel(levelValue(currentText));
  const progress = startXp !== null && from < MAX_TRAINING_LEVEL ? (startXp - levelXp[from]) / (levelXp[from + 1] - levelXp[from]) : null;
  const targetText = adjustments.target ?? String(clampLevel(from + 10));
  const to = clampLevel(levelValue(targetText));
  const metric = adjustments.metric ?? defaultMetric(skill);

  const options = useMemo(() => (data ? trainingOptions(skill, data, priceRows) : []), [data, priceRows, skill]);
  // 目前技能的收藏；配方已不在這個版本的不參與計算（面板仍列出，標示已失效）
  const skillFavorites = useMemo(
    () => favorites.items.filter((entry) => entry.skill === skill).sort((a, b) => a.from - b.from || a.to - b.to),
    [favorites.items, skill],
  );
  const preferred = useMemo(() => {
    const keys = new Set(options.map((option) => option.key));
    return skillFavorites.filter((entry) => keys.has(entry.key));
  }, [skillFavorites, options]);
  const segments = useMemo(
    () =>
      planTraining(options, {
        from,
        to,
        levelXp: data?.levelXp ?? [],
        startXp,
        metric,
        multiplier: doubleXp ? 2 : 1,
        excluded: new Set(adjustments.excluded),
        locks: adjustments.locks,
        stock: adjustments.stock,
        preferred: favorites.prefer ? preferred : undefined,
      }),
    [options, data, from, startXp, to, metric, doubleXp, adjustments.excluded, adjustments.locks, adjustments.stock, favorites.prefer, preferred],
  );
  // labels 給按鈕與已排除清單：同名的配方（同一成品、不同材料）補上材料才分得出來
  const { names, labels } = useMemo(() => {
    if (!data) return { names: new Map<string, string>(), labels: new Map<string, string>() };
    const base = (option: TrainingOption) => {
      const names = option.itemIds.map((id) => itemName(id, data, t)).join(' + ');
      return option.objectName ? `${names}（${t(option.objectName)}）` : names;
    };
    const seen = new Map<string, number>();
    options.forEach((option) => seen.set(base(option), (seen.get(base(option)) ?? 0) + 1));
    return {
      names: new Map(options.map((option) => [option.key, base(option)])),
      labels: new Map(
        options.map((option) => {
          let label = base(option);
          if (seen.get(label)! > 1) {
            const materials = option.evaluate(option.level).materials.map(([id, count]) => `${itemName(id, data, t)}×${count}`);
            if (materials.length) label = `${label}：${materials.join('、')}`;
          }
          return [option.key, `Lv${option.level} ${label}`];
        }),
      ),
    };
  }, [options, data, t]);

  if (!data) return null;
  const totals = trainingTotals(segments);
  const excluded = new Set(adjustments.excluded);

  /** 從這段的哪一級開始能用這個配方 */
  const startLevel = (segment: TrainingSegment, option: TrainingOption) => Math.max(segment.from, Math.ceil(option.level));

  /** 某段可換的配方（含段內途中才解鎖、限量材料還夠的，以及已排除的），依目前指標由好到差；不能自動挑的排在後面 */
  const choices = (segment: TrainingSegment) => {
    const { remaining, used } = stateBefore(segments, segment, adjustments.stock);
    return options
      .filter((option) => startLevel(segment, option) < segment.to)
      .map((option) => ({ option, action: option.evaluate(startLevel(segment, option)) }))
      .filter(({ option, action }) => action.xp > 0 && affordableActions(action.materials, remaining, used.get(option.key)) > 0)
      .map((entry) => ({ ...entry, score: metricScore(entry.action, metric) ?? -Infinity }))
      .sort((a, b) => (a.score === b.score ? b.action.xp - a.action.xp : b.score > a.score ? 1 : -1));
  };

  // 選到途中才解鎖的配方時，解鎖前的等級維持原樣
  const lockSegment = (plan: TrainingSegment[], segment: TrainingSegment, key: string) => {
    const option = options.find((entry) => entry.key === key);
    if (option) patch({ locks: lockRecipe(adjustments.locks, plan, segment, key, startLevel(segment, option)) });
  };

  const toggleExcluded = (key: string) =>
    patch({ excluded: excluded.has(key) ? adjustments.excluded.filter((entry) => entry !== key) : [...adjustments.excluded, key] });

  /** 累積經驗換成「等級」或「等級 百分比」 */
  const position = (xp: number) => {
    const level = levelForXp(levelXp, xp);
    const progress = (xp - levelXp[level]) / (levelXp[level + 1] - levelXp[level]);
    return progress > 0 ? `${level} ${percent(progress, 1)}` : String(level);
  };
  const range = (segment: TrainingSegment) => `${position(segment.fromXp)} → ${position(segment.toXp)}`;

  const setStock = (itemId: number, count: number | null) => {
    const stock = { ...adjustments.stock };
    if (count === null) delete stock[itemId];
    else stock[itemId] = count;
    patch({ stock });
  };

  /** 合計的材料清單：點一項可填持有量；填過的材料即使不在路徑上也留著 */
  const stockList = (materials: Map<number, number>) => {
    const itemIds = [...new Set([...materials.keys(), ...Object.keys(adjustments.stock).map(Number)])].sort((a, b) => a - b);
    if (!itemIds.length) return null;
    return (
      <>
        <p className="muted training-hint">{t('Click a material to enter how many you own')}</p>
        <div className="training-materials">
          {itemIds.map((itemId) => (
            <StockChip
              key={itemId}
              icon={itemCell(data, t, itemId)}
              label={`${t('Owned')} ${itemName(itemId, data, t)}`}
              used={ceilCount(materials.get(itemId) ?? 0)}
              owned={adjustments.stock[itemId]}
              onChange={(count) => setStock(itemId, count)}
            />
          ))}
        </div>
      </>
    );
  };

  const materialCell = (materials: Map<number, number>) =>
    materials.size ? (
      <div className="training-materials">
        {[...materials].map(([itemId, count]) => (
          <span key={itemId}>
            {itemCell(data, t, itemId)} × {formatNumber(ceilCount(count))}
          </span>
        ))}
      </div>
    ) : (
      '—'
    );

  /** 收藏這一段的配方：區間取這段的整數等級（練 from 級到 to 級）；已收藏就取消 */
  const toggleSegmentFavorite = (segment: TrainingSegment) => {
    if (!segment.option) return;
    const key = segment.option.key;
    updateFavorites((prev) => ({ ...prev, items: toggleFavorite(prev.items, skill, key, segment.from, segment.to) }));
  };

  const favoritePanel = () => {
    const gaps = to > from && favorites.prefer ? uncoveredRanges(preferred, from, to) : [];
    return (
      <div className="panel panel-pad training-favorites">
        <div className="control-row">
          <strong>{t('Favorite recipes')}</strong>
          <label className="table-filter">
            <input
              type="checkbox"
              checked={favorites.prefer}
              onChange={(event) => updateFavorites((prev) => ({ ...prev, prefer: event.target.checked }))}
            />
            {t('Use saved recipes')}
          </label>
        </div>
        {skillFavorites.length === 0 ? <p className="muted">{t('No favorite recipes yet')}</p> : null}
        {skillFavorites.length > 0 && to > from && favorites.prefer ? (
          <>
            <div className="training-coverage" aria-hidden="true">
              {Array.from({ length: to - from }, (_, index) => (
                <span key={index} className={preferred.some((entry) => entry.from <= from + index && from + index < entry.to) ? 'covered' : ''} />
              ))}
            </div>
            {gaps.length ? (
              <p className="muted training-hint">
                {t('Uncovered levels')}：{gaps.map(([start, end]) => `${start} → ${end}`).join('、')}
              </p>
            ) : null}
          </>
        ) : null}
        {skillFavorites.map((entry) => {
          const valid = options.some((option) => option.key === entry.key);
          const status = favoriteStatus(entry, from);
          return (
            <div key={entry.key} className={`training-favorite ${status}`} data-status={status}>
              <span className="training-favorite-name">
                {labels.get(entry.key) ?? entry.key}
                {valid ? null : <span className="significant"> · {t('No longer available')}</span>}
              </span>
              <span className="training-favorite-range">
                <input
                  className="input"
                  type="number"
                  min={1}
                  max={MAX_TRAINING_LEVEL - 1}
                  step={1}
                  aria-label={t('Range start')}
                  value={entry.from}
                  onChange={(event) => {
                    const value = Number(event.target.value);
                    if (event.target.value !== '' && Number.isInteger(value)) {
                      updateFavorites((prev) => ({ ...prev, items: updateRange(prev.items, skill, entry.key, { from: value }) }));
                    }
                  }}
                />
                →
                <input
                  className="input"
                  type="number"
                  min={2}
                  max={MAX_TRAINING_LEVEL}
                  step={1}
                  aria-label={t('Range end')}
                  value={entry.to}
                  onChange={(event) => {
                    const value = Number(event.target.value);
                    if (event.target.value !== '' && Number.isInteger(value)) {
                      updateFavorites((prev) => ({ ...prev, items: updateRange(prev.items, skill, entry.key, { to: value }) }));
                    }
                  }}
                />
              </span>
              <button
                className="button"
                type="button"
                onClick={() => updateFavorites((prev) => ({ ...prev, items: toggleFavorite(prev.items, skill, entry.key, entry.from, entry.to) }))}
              >
                {t('Delete')}
              </button>
            </div>
          );
        })}
      </div>
    );
  };

  const shareCode = encodeFavorites(skill, favorites.items);

  /** 貼上分享碼匯入：只合併進該代碼的技能，同配方以匯入的區間為準；不是目前技能就切過去 */
  const importCode = () => {
    const decoded = decodeFavorites(importText);
    if (!decoded) {
      setShareStatus(t('Invalid code!'));
      return;
    }
    updateFavorites((prev) => ({ ...prev, items: mergeFavorites(prev.items, decoded.items) }));
    if (decoded.skill !== skill) {
      setSkill(decoded.skill);
      setAdjustments(NO_ADJUSTMENTS);
      setPicking(null);
    }
    setShareStatus(`${t('Imported')} ${t(decoded.skill)} × ${decoded.items.length}`);
    setImportText('');
  };

  const sharePanel = () => (
    <section className="panel panel-pad stack training-share">
      <strong>{t('Share recipes')}</strong>
      <div className="field">
        <label htmlFor="training-share-code">{t('Share code')}</label>
        <input id="training-share-code" className="input" readOnly value={shareCode} onFocus={(event) => event.target.select()} />
      </div>
      <div className="button-list">
        <button
          className="button"
          type="button"
          disabled={skillFavorites.length === 0}
          onClick={async () => setShareStatus((await copyText(shareCode)) ? t('Copied') : t('Copy failed'))}
        >
          {t('Copy code')}
        </button>
      </div>
      <div className="control-row">
        <input
          className="input pv-grow"
          placeholder={t('Paste code')}
          aria-label={t('Paste code')}
          value={importText}
          onChange={(event) => setImportText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && importText.trim()) importCode();
          }}
        />
        <button className="button" type="button" disabled={!importText.trim()} onClick={importCode}>
          {t('Apply')}
        </button>
      </div>
      {shareStatus ? <div className="muted" role="status">{shareStatus}</div> : null}
    </section>
  );

  const levelInput = (label: string, value: string, onChange: (value: string) => void) => (
    <label className="field">
      <span className="muted">{label}</span>
      <input
        className="input"
        type="number"
        min={1}
        max={MAX_TRAINING_LEVEL}
        step={1}
        value={value}
        onChange={(event) => {
          if (parseLevelInput(event.target.value).ok) onChange(event.target.value);
        }}
      />
    </label>
  );

  return (
    <Page
      title={t('Skill Training')}
      tools={
        <button className="button" type="button" disabled={adjustments === NO_ADJUSTMENTS} onClick={() => setAdjustments(NO_ADJUSTMENTS)}>
          {t('Reset')}
        </button>
      }
    >
      <div className="stack training">
        <div className="panel panel-pad control-row">
          <label className="field">
            <span className="muted">{t('Skill')}</span>
            <select
              className="select"
              value={skill}
              onChange={(event) => {
                setSkill(event.target.value as TrainingSkill);
                setAdjustments(NO_ADJUSTMENTS);
                setPicking(null);
              }}
            >
              {TRAINING_SKILLS.map((name) => {
                const count = favorites.items.filter((entry) => entry.skill === name).length;
                return (
                  <option key={name} value={name}>
                    {t(name)}
                    {count ? ` ★${count}` : ''}
                  </option>
                );
              })}
            </select>
          </label>
          {levelInput(t('current level'), currentText, (current) => {
            setSkillXp(skill, null);
            patch({ current });
          })}
          <label className="field">
            <span className="muted">
              {t('Current experience')}
              {progress !== null ? ` · Lv${from} ${percent(progress, 1)}` : ''}
            </span>
            <input
              className="input training-xp"
              type="number"
              min={0}
              step={1}
              value={startXp ?? ''}
              onChange={(event) => {
                const parsed = parseLevelInput(event.target.value);
                if (!parsed.ok) return;
                // 清空經驗時，目前等級回到玩家資料
                if (adjustments.current !== undefined) patch({ current: undefined });
                setSkillXp(skill, parsed.level);
              }}
            />
          </label>
          {levelInput(t('Target level'), targetText, (target) => patch({ target }))}
          <label className="field">
            <span className="muted">{t('Recommendation')}</span>
            <select className="select" value={metric} onChange={(event) => patch({ metric: event.target.value as TrainingMetric })}>
              <option value="money">{t(isGatherSkill(skill) ? 'Highest income' : 'Cheapest')}</option>
              <option value="xp">{t('Fewest actions')}</option>
            </select>
          </label>
          <label className="table-filter">
            <input type="checkbox" checked={doubleXp} onChange={(event) => setDoubleXp(event.target.checked)} />
            {t('Double XP events')}
          </label>
        </div>

        {to <= from ? (
          <div className="notice">{t('Target level must be higher than current level')}</div>
        ) : (
          <>
            <div className="panel panel-pad" aria-live="polite">
              <dl className="training-totals">
                <div>
                  <dt>{t('Total experience')}</dt>
                  <dd>{formatNumber(totals.xpNeeded, 0)}</dd>
                </div>
                <div>
                  <dt>{t('Times')}</dt>
                  <dd>{formatNumber(ceilCount(totals.actions))}</dd>
                </div>
                <div>
                  <dt>{t('Profit')}</dt>
                  <dd>{profitCell(0 - totals.netCost)}</dd>
                </div>
              </dl>
              {stockList(totals.materials)}
              {totals.hasGap ? <p className="significant">{t('Some levels have no usable recipe, totals are incomplete')}</p> : null}
              {totals.missingPrice ? <p className="significant">{t('Profit excludes rows with no price')}</p> : null}
              <p className="muted">{t('Times and materials are expected values')}</p>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>{t('Level')}</th>
                    <th>{t('Recipe')}</th>
                    <th>{t('Times')}</th>
                    <th>{t('XP per action')}</th>
                    <th>{t('Material')}</th>
                    <th>{t('Profit')}</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {segments.map((segment) => {
                    const { option } = segment;
                    return (
                      <tr key={segment.fromXp}>
                        <td className="nowrap">{range(segment)}</td>
                        <td>
                          <div className="training-recipe">
                            {option?.itemIds.map((itemId, index) => <span key={index}>{itemCell(data, t, itemId)}</span>)}
                            <button
                              className="button training-choose"
                              type="button"
                              aria-haspopup="dialog"
                              aria-label={`${t('Recipe')} ${range(segment)}`}
                              onClick={() => setPicking({ segments, segment, choices: choices(segment) })}
                            >
                              {option ? labels.get(option.key) : t('No usable recipe')} ▼
                            </button>
                          </div>
                        </td>
                        <td>{option ? formatNumber(ceilCount(segment.actions)) : '—'}</td>
                        <td>{option ? formatNumber(segment.xpNeeded / segment.actions, 1) : '—'}</td>
                        <td>{materialCell(segment.materials)}</td>
                        <td>{profitCell(segment.netCost === null ? null : 0 - segment.netCost)}</td>
                        <td>
                          {option ? (
                            <div className="training-recipe">
                              <button
                                className="button"
                                type="button"
                                aria-pressed={!!findFavorite(favorites.items, skill, option.key)}
                                title={t(findFavorite(favorites.items, skill, option.key) ? 'Unfavorite' : 'Favorite')}
                                aria-label={t(findFavorite(favorites.items, skill, option.key) ? 'Unfavorite' : 'Favorite')}
                                onClick={() => toggleSegmentFavorite(segment)}
                              >
                                {findFavorite(favorites.items, skill, option.key) ? '★' : '☆'}
                              </button>
                              <button className="button" type="button" onClick={() => toggleExcluded(option.key)}>
                                {t('Exclude')}
                              </button>
                            </div>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {favoritePanel()}

        {picking ? (
          <RecipePickerModal
            title={`${t('Recipe')} ${range(picking.segment)}`}
            choices={picking.choices}
            names={names}
            selectedKey={picking.segment.option?.key}
            excluded={excluded}
            multiplier={doubleXp ? 2 : 1}
            onPick={(key) => {
              lockSegment(picking.segments, picking.segment, key);
              setPicking(null);
            }}
            onToggleExclude={toggleExcluded}
            onClose={() => setPicking(null)}
          />
        ) : null}

        {adjustments.excluded.length ? (
          <div className="panel panel-pad">
            <p className="muted">{t('Excluded')}</p>
            <div className="button-list">
              {adjustments.excluded.map((key) => (
                <button
                  key={key}
                  className="button"
                  type="button"
                  title={t('Restore')}
                  onClick={() => toggleExcluded(key)}
                >
                  {labels.get(key)} ✕
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {sharePanel()}
      </div>
    </Page>
  );
}
