import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { DataTable } from '../components/DataTable';
import { ItemDisplay } from '../components/ItemDisplay';
import { Accordion } from '../components/Accordion';
import { PlanAccordion } from '../components/PlanAccordion';
import { Modal } from '../components/Modal';
import { useAppContext } from '../context/AppContext';
import {
  breedingRows,
  buildFirelordRows,
  carpentryAll,
  carpentryCostRows,
  enchantRows,
  flattenPattern,
  forgeCostRows,
  keyWorthSummaryColumns,
  monsterWorthRows,
  recycleRows,
  sequenceChanceRows,
  type FirelordPlan,
  type FirelordState,
} from '../lib/calculations';
import { asArray, formatNumber, percent } from '../lib/format';
import {
  deletePriceRow,
  getItemSellPrice,
  getMaterialPrice,
  mergePriceRows,
  parseCsv,
  processRawData,
  readLastSheetUrl,
  rowsToCsv,
  upsertPriceRow,
  writeLastSheetUrl,
  writePriceRows,
} from '../data/priceStore';
import { loadReleaseData, loadVersions, versionOptions } from '../data/releaseData';
import type { DropEntry, ItemBaseItem, PriceRow, ReleaseData } from '../types';

function Page({ title, tools, children }: { title: string; tools?: ReactNode; children: ReactNode }) {
  return (
    <>
      <div className="page-head">
        <div>
          <h1>{title}</h1>
        </div>
        {tools ? <div className="page-tools">{tools}</div> : null}
      </div>
      {children}
    </>
  );
}

function itemCell(data: ReleaseData, t: (key: string) => string, itemId: number, showId = false) {
  return <ItemDisplay itemId={itemId} data={data} translate={t} showId={showId} />;
}

function materialList(data: ReleaseData, t: (key: string) => string, materials: Array<[number, number]>) {
  return (
    <div className="cell-list">
      {materials.map(([itemId, count]) => (
        <span key={`${itemId}-${count}`}>
          {itemCell(data, t, itemId)} * {count}
        </span>
      ))}
    </div>
  );
}

/** config/item_base_config.json › fields[]；新舊版共用同一份設定，欄位清單不得硬編在程式裡 */
interface ItemFieldConfig {
  keyPath: string;
  label: string;
  display: { inTable?: boolean; order: number; type?: string };
}

/**
 * 取 Wiki Item 頁的欄位定義：只留 display.inTable 為 true，依 display.order 遞增。
 * 失敗時回傳 error 讓頁面顯示訊息，不回退成硬編欄位 —— 否則會靜默顯示與舊版不同的表格。
 */
function useItemBaseFields() {
  const [fields, setFields] = useState<ItemFieldConfig[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let mounted = true;
    fetch('../config/item_base_config.json')
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json() as Promise<{ fields?: ItemFieldConfig[] }>;
      })
      .then((config) => {
        if (!mounted) return;
        setFields(
          (config.fields ?? [])
            .filter((field) => field.display?.inTable)
            .sort((a, b) => a.display.order - b.display.order),
        );
        setError(null);
      })
      .catch((err: unknown) => {
        if (!mounted) return;
        setError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      mounted = false;
    };
  }, []);
  return { fields, error };
}

/** 比照舊版 itemTable.js › getNestedValue：缺值一律成空字串，`xxx[]` 取陣列並以 `, ` 串接 */
function nestedFieldValue(item: ItemBaseItem, keyPath: string): unknown {
  return keyPath.split('.').reduce<any>((current, key) => {
    if (key.endsWith('[]')) {
      const actualKey = key.slice(0, -2);
      return current && current[actualKey] ? current[actualKey].join(', ') : '';
    }
    return current && current[key] !== undefined && current[key] !== null ? current[key] : '';
  }, item as any);
}

/** 比照舊版 itemTable.js › formatCellValue；空字串留白 */
function formatFieldValue(value: unknown, type: string | undefined, t: (key: string) => string): ReactNode {
  if (value === '') return '';
  switch (type) {
    case 'image':
      return <img src={String(value)} alt="Icon" style={{ width: 32, height: 32 }} />;
    case 'boolean':
      return value ? t('yes') : t('no');
    case 'number':
      return typeof value === 'number' ? formatNumber(value) : String(value);
    default:
      return String(value);
  }
}

export function WikiItemPage() {
  const { data, t } = useAppContext();
  const { fields, error } = useItemBaseFields();
  if (!data) return null;
  if (error) {
    return (
      <Page title={t('Item')}>
        <div className="notice">{`載入 config/item_base_config.json 失敗：${error}`}</div>
      </Page>
    );
  }
  if (!fields) {
    return (
      <Page title={t('Item')}>
        <div className="notice">Loading...</div>
      </Page>
    );
  }
  const rows = [...data.itemBase].filter(Boolean).sort((a, b) => (b.b_i ?? 0) - (a.b_i ?? 0));
  return (
    <Page title={t('Item')}>
      <DataTable
        headers={fields.map((field) => t(field.label) || field.label)}
        rows={rows}
        renderRow={(item) =>
          fields.map((field) =>
            field.keyPath === 'name'
              ? itemCell(data, t, item.b_i)
              : formatFieldValue(nestedFieldValue(item, field.keyPath), field.display.type, t),
          )
        }
      />
    </Page>
  );
}

export function WikiForgePage() {
  const { data, t } = useAppContext();
  if (!data) return null;
  const rows = Object.entries(data.forgeFormulas);
  return (
    <Page title={t('forging')}>
      <DataTable
        headers={[t('Id'), t('Image'), t('level'), t('pattern'), t('Chance'), t('hidden'), t('only smelt'), t('recycle chance')]}
        rows={rows}
        renderRow={([id, formula]) => [
          id,
          itemCell(data, t, formula.item_id),
          formula.level ?? formula.fletching_level ?? formula.wizardry_level ?? '',
          materialList(data, t, [...flattenPattern(formula.pattern).entries()]),
          percent(formula.chance ?? 0),
          formula.hidden ? 'yes' : '',
          formula.only_smelt ? 'yes' : '',
          formula.recycle_chance ? percent(formula.recycle_chance) : '',
        ]}
      />
    </Page>
  );
}

export function WikiCarpentryPage() {
  const { data, t } = useAppContext();
  if (!data) return null;
  const rows = carpentryAll(data.carpentryFormulas);
  return (
    <Page title={t('carpentry')}>
      <DataTable
        headers={[t('Item'), t('pattern'), t('craftable'), t('level')]}
        rows={rows}
        renderRow={(row) => [
          itemCell(data, t, row.item_id),
          materialList(data, t, (row.consumes ?? []).map((m) => [m.id, m.count])),
          row.craftable ? 'yes' : 'no',
          row.level ?? '',
        ]}
      />
    </Page>
  );
}

export function WikiNpcPage() {
  const { data, t } = useAppContext();
  if (!data) return null;
  return (
    <Page title={t('npc')}>
      <DataTable
        headers={[
          t('Id'),
          t('Name'),
          t('health'),
          t('accuracy'),
          t('strength'),
          t('defense'),
          t('magic'),
          t('Melee Block'),
          t('Magic Block'),
          t('Archery Block'),
          t('drops'),
        ]}
        rows={data.npcBase}
        renderRow={(npc) => [
          npc.b_i,
          t(npc.name),
          npc.temp?.health ?? '',
          npc.temp?.total_accuracy ?? '',
          npc.temp?.total_strength ?? '',
          npc.temp?.total_defense ?? '',
          npc.temp?.magic ?? '',
          // 三個 block 欄比照舊版 npcTable.js：falsy（含 0）一律留白
          npc.temp?.melee_block || '',
          npc.temp?.magic_block || '',
          npc.temp?.archery_block || '',
          <div className="cell-list">
            {(npc.params?.drops ?? []).map((drop: DropEntry) => (
              <span key={`${npc.b_i}-${drop.id}`}>
                {itemCell(data, t, drop.id)} ({percent(drop.chance, 6)})
              </span>
            ))}
          </div>,
        ]}
      />
    </Page>
  );
}

export function WikiPetsPage() {
  const { data, t } = useAppContext();
  if (!data) return null;
  return (
    <Page title={t('Pet')}>
      <DataTable
        headers={[
          t('Id'),
          t('Image'),
          t('Inventory Slots'),
          t('breeding level'),
          t('total eat'),
          t('Eats'),
          t('Pet insurance'),
          t('item id'),
          t('level'),
          t('likes'),
          t('Experience'),
        ]}
        rows={data.pets}
        renderRow={(pet) => [
          pet.b_i,
          pet.params?.item_id ? itemCell(data, t, pet.params.item_id) : t(pet.name),
          pet.params?.inventory_slots ?? '',
          pet.params?.breeding_level ?? '',
          pet.params ? (pet.params.happiness ?? 0) - (pet.params.eat_interval ?? 0) : '',
          <div className="cell-list">
            {Object.entries(pet.params?.eats ?? {}).map(([itemId, value]) => (
              <span key={itemId}>
                {itemCell(data, t, Number(itemId))} ({formatNumber(Number(value) * (pet.params?.eat_interval ?? 1), 2)})
              </span>
            ))}
          </div>,
          asArray<number>(pet.params?.insurance_cost).join(', '),
          pet.params?.item_id ?? '',
          pet.params?.level ?? '',
          <div className="cell-list">
            {asArray<any>(pet.params?.likes).map((like) => {
              const liked = data.pets[like.pet_id];
              return (
                <span key={`${pet.b_i}-${like.pet_id}`}>
                  {liked?.params?.item_id ? itemCell(data, t, liked.params.item_id) : `Pet ${like.pet_id}`} XP {like.xp}
                </span>
              );
            })}
          </div>,
          pet.params?.xp_required ?? '',
        ]}
      />
    </Page>
  );
}

export function SkillQuestPage() {
  const { data, t } = useAppContext();
  const [difficulty, setDifficulty] = useState('0');
  const [skill, setSkill] = useState('');
  if (!data) return null;
  const skillQuest = (data.skillQuest ?? {}) as Record<string, any>;
  const quests = asArray<any>(skillQuest.quests);
  // GRADE_TO_NAME / ITEM_MULTIPLIER 可能不在資料裡，比照舊版退回預設清單與 multiplier 1
  const gradeOptions = (skillQuest.GRADE_TO_NAME ?? { 0: 'Common', 1: 'Rare', 2: 'Legendary' }) as Record<string, string>;
  const itemMultiplier = Number(skillQuest.ITEM_MULTIPLIER?.[difficulty]) || 1;
  const uniqueSkills = [...new Set(quests.map((quest) => String(quest.skill)))];
  const rows = skill ? quests.filter((quest) => String(quest.skill) === skill) : quests;
  return (
    <Page title={t('Skill Quest')}>
      <div className="stack">
        <div className="control-row">
          <label>{t('Difficulty')}:</label>
          <div className="button-list">
            {Object.entries(gradeOptions).map(([grade, name]) => (
              <button
                className={`button ${grade === difficulty ? 'selected' : ''}`}
                key={grade}
                type="button"
                onClick={() => setDifficulty(grade)}
              >
                {t(name)}
              </button>
            ))}
          </div>
          <label htmlFor="skill-select">{t('Skills')}:</label>
          <select
            className="select"
            id="skill-select"
            value={skill}
            onChange={(event) => setSkill(event.target.value)}
          >
            <option value="">{t('All')}</option>
            {uniqueSkills.map((name) => (
              <option key={name} value={name}>{t(name)}</option>
            ))}
          </select>
        </div>
        <DataTable
          headers={[
            t('Id'),
            t('Skills'),
            t('request point'),
            t('Requires'),
            t('Count'),
            t('experience'),
            t('coins'),
            t('mos'),
            t('Reward'),
            t('Points'),
          ]}
          rows={rows}
          renderRow={(quest, index) => [
            index + 1,
            t(String(quest.skill ?? '')),
            quest.min_qp,
            itemCell(data, t, quest.item_id),
            Math.round(Number(quest.amount) * itemMultiplier),
            // experience / coins / mos / Points 在新版資料需要另算，舊版同樣留白，維持空字串
            '',
            '',
            '',
            quest.reward_item ? itemCell(data, t, quest.reward_item) : t('none'),
            '',
          ]}
        />
      </div>
    </Page>
  );
}

export function ObjectBasePage() {
  const { data, t } = useAppContext();
  if (!data) return null;
  return (
    <Page title={t('objects')}>
      <DataTable
        headers={[t('id'), t('name')]}
        rows={data.objectBase.filter(Boolean)}
        renderRow={(object) => [object.b_i as ReactNode, t(String(object.name ?? ''))]}
      />
    </Page>
  );
}

export function MonsterBookPage() {
  const { data, t } = useAppContext();
  if (!data) return null;
  const rows = Object.entries(data.monsterBook?.sacrifices ?? {}).map(([npcId, sacrifice]: [string, any]) => ({
    npcId,
    ...sacrifice,
  }));
  return (
    <Page title="MonsterBook">
      <DataTable
        headers={[t('Name'), t('Kill counts'), t('Item'), t('Count'), t('drops')]}
        rows={rows}
        renderRow={(row) => {
          const npc = data.npcBase.find((entry) => String(entry.b_i) === row.npcId);
          return [
            npc ? t(npc.name) : row.npcId,
            row.kills,
            itemCell(data, t, row.item_id),
            row.sacrifices,
            <div className="cell-list">
              {(npc?.params?.drops ?? [])
                .filter((drop) => drop.mon_book_only === true)
                .map((drop) => (
                  <span key={drop.id}>{itemCell(data, t, drop.id)}</span>
                ))}
            </div>,
          ];
        }}
      />
    </Page>
  );
}

export function MonsterBookDebuffPage() {
  const { data, t } = useAppContext();
  if (!data) return null;
  const scrolls = data.monsterBook?.scrolls ?? {};
  return (
    <Page title="Monster Book Debuff">
      <div className="stack">
        {Object.entries(scrolls)
          .filter(([key, value]: [string, any]) => key !== 'item_ids' && Array.isArray(value?.item_ids))
          .map(([debuffType, value]: [string, any]) => {
            const rows: Array<{ itemId: number; min?: unknown; max?: unknown }> = value.item_ids
              .map((itemId: number) => ({ itemId, ...(value[String(itemId)] ?? {}) }))
              .filter((row: any) => row.min !== undefined || row.max !== undefined);
            return (
              <Accordion key={debuffType} title={t(debuffType)}>
                <DataTable
                  headers={[t('Item'), t('Min Value'), t('Max Value')]}
                  rows={rows}
                  renderRow={(row) => [itemCell(data, t, row.itemId), String(row.min ?? ''), String(row.max ?? '')]}
                />
              </Accordion>
            );
          })}
      </div>
    </Page>
  );
}

/**
 * 說明頁：抓舊版的 views/explanation*.html 並只插入其 body 內容。
 * 語言判斷與來源檔比照舊版 js/managers/PageRenderer.js › loadExplanationPage：
 * zh-tw / zh 走中文版，其餘語言走英文版。
 */
export function ExplanationPage() {
  const { language, t } = useAppContext();
  const [html, setHtml] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const file = language === 'zh-tw' || language === 'zh' ? 'explanation.html' : 'explanation_en.html';

  useEffect(() => {
    let mounted = true;
    setHtml(null);
    setError(null);
    fetch(`../views/${file}`)
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.text();
      })
      .then((text) => {
        if (!mounted) return;
        // 只取 body：整份塞入會帶進第二層 html/head 結構
        const doc = new DOMParser().parseFromString(text, 'text/html');
        setHtml(doc.body.innerHTML);
      })
      .catch((err: unknown) => {
        if (!mounted) return;
        setError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      mounted = false;
    };
  }, [file]);

  return (
    <Page title={t('explanation')}>
      {error ? (
        <div className="notice">{`載入說明頁面 views/${file} 失敗：${error}`}</div>
      ) : html === null ? (
        <p>Loading...</p>
      ) : (
        <div className="explanation-content" dangerouslySetInnerHTML={{ __html: html }} />
      )}
    </Page>
  );
}

export function ForgingCostPage() {
  const { data, t } = useAppContext();
  if (!data) return null;
  return (
    <Page title="Forging Cost">
      <DataTable
        headers={[t('Id'), t('Image'), t('level'), t('pattern'), t('material price'), t('Chance'), t('cost'), t('sell price')]}
        rows={forgeCostRows(data)}
        renderRow={(row) => [
          row.id,
          itemCell(data, t, row.itemId),
          row.level,
          materialList(data, t, row.materials),
          formatNumber(row.materialPrice),
          percent(row.chance),
          formatNumber(row.cost, 2),
          formatNumber(row.sellPrice),
        ]}
      />
    </Page>
  );
}

export function CarpentryCostPage() {
  const { data, t } = useAppContext();
  if (!data) return null;
  return (
    <Page title="Carpentry Cost">
      <DataTable
        headers={[t('Image'), t('level'), t('pattern'), t('cost'), t('sell price')]}
        rows={carpentryCostRows(data)}
        renderRow={(row) => [itemCell(data, t, row.itemId), row.level, materialList(data, t, row.materials), formatNumber(row.cost), formatNumber(row.sellPrice)]}
      />
    </Page>
  );
}

export function RecyclePage() {
  const { data, sharedLists, t } = useAppContext();
  if (!data || !sharedLists) return null;
  return (
    <Page title={t('Recycle')}>
      <DataTable
        headers={[t('Id'), t('Image'), t('level'), t('pattern'), t('Chance'), t('price'), t('worth')]}
        rows={recycleRows(data, sharedLists.recycle.exceptionFormulaIds)}
        renderRow={(row) => [
          row.id,
          itemCell(data, t, row.itemId),
          row.level,
          materialList(data, t, row.materials),
          percent(row.chance),
          formatNumber(row.price),
          formatNumber(row.worth, 2),
        ]}
      />
    </Page>
  );
}

export function EnchantPage() {
  const { data, t } = useAppContext();
  // 選中的方案以 itemId 為鍵分開記錄，所以切換一列不會動到其他列；未選過的列預設第一個（期望成本最低）
  const [selectedPlans, setSelectedPlans] = useState<Record<number, number>>({});
  if (!data) return null;
  const luckyStoneId = 593;
  return (
    <Page title={t('Enchanting')}>
      <DataTable
        headers={[
          t('Id'),
          t('Image'),
          t('level'),
          t('Bonuses'),
          t('price'),
          t('plan'),
          t('prod price'),
          t('prod'),
          t('prod id'),
        ]}
        rows={enchantRows(data)}
        renderRow={(row) => {
          const selectedIndex = row.plans[selectedPlans[row.itemId] ?? 0] ? selectedPlans[row.itemId] ?? 0 : 0;
          const planLabel = (plan: (typeof row.plans)[number]) => (
            <span>
              {itemCell(data, t, plan.combo[0])}
              {plan.combo[1] ? (
                <>
                  {' + '}
                  {itemCell(data, t, luckyStoneId)} * {plan.combo[1]}
                </>
              ) : null}
            </span>
          );
          return [
            row.itemId,
            itemCell(data, t, row.itemId),
            row.level,
            percent(row.bonus),
            formatNumber(row.price),
            <PlanAccordion
              key={row.itemId}
              plans={row.plans}
              selectedIndex={selectedIndex}
              onSelect={(planIndex) => setSelectedPlans((current) => ({ ...current, [row.itemId]: planIndex }))}
              renderPlan={(plan) => (
                <span>
                  {planLabel(plan)} / {percent(plan.chance)} / {formatNumber(plan.expectedCost, 2)}
                </span>
              )}
            />,
            formatNumber(row.productPrice),
            itemCell(data, t, row.productId),
            row.productId,
          ];
        }}
      />
    </Page>
  );
}

export function MonsterWorthPage() {
  const { data, sharedLists, t } = useAppContext();
  const [filters, setFilters] = useState({ boss: true, rare: true, elite: true });
  if (!data || !sharedLists) return null;
  const rows = monsterWorthRows(data, filters, sharedLists.monsterWorth.hideNameKeywords);
  return (
    <Page
      title={t('monster worth')}
      tools={
        <>
          {(['boss', 'rare', 'elite'] as const).map((key) => (
            <label key={key}>
              <input
                type="checkbox"
                checked={filters[key]}
                onChange={(event) => setFilters((current) => ({ ...current, [key]: event.target.checked }))}
              />{' '}
              {t('hide')} {key.charAt(0).toUpperCase() + key.slice(1)}
            </label>
          ))}
        </>
      }
    >
      <DataTable
        headers={[
          t('Name'),
          t('health'),
          t('accuracy'),
          t('strength'),
          t('defense'),
          t('magic'),
          t('Melee Block'),
          t('Magic Block'),
          t('Archery Block'),
          t('drops'),
          t('worth'),
        ]}
        rows={rows}
        renderRow={(row) => [
          <span className="nowrap">{t(row.monster.name)}</span>,
          row.monster.temp?.health ?? '',
          row.monster.temp?.total_accuracy ?? '',
          row.monster.temp?.total_strength ?? '',
          row.monster.temp?.total_defense ?? '',
          // magic 與三個 block 欄比照舊版 monsterWorth.js：falsy（含 0）一律留白
          row.monster.temp?.magic || '',
          row.monster.temp?.melee_block || '',
          row.monster.temp?.magic_block || '',
          row.monster.temp?.archery_block || '',
          <div className="drops-cell">
            {row.drops.map((drop) => (
              <span key={drop.itemId} className={drop.worth > row.worth * 0.1 ? 'significant' : ''}>
                {itemCell(data, t, drop.itemId)} ({percent(drop.actualChance, 3)})
              </span>
            ))}
          </div>,
          formatNumber(row.worth, 2),
        ]}
      />
    </Page>
  );
}

export function OpenItemPage() {
  const { data, sharedLists, t } = useAppContext();
  const boxItemIds = sharedLists?.openItem.boxItemIds ?? [];
  const [selected, setSelected] = useState(boxItemIds[0]);
  if (!data || !sharedLists) return null;
  const item = data.itemBase[selected] ?? data.itemBase.find((entry) => entry.b_i === selected);
  const returns = asArray<any>(item?.params?.results).flatMap((result) => asArray<any>(result.returns));
  const rows = sequenceChanceRows(returns).map(({ item: ret, actualChance, chance }) => ({
    itemId: ret.id,
    baseChance: chance,
    actualChance,
    price: getItemSellPrice(ret.id, data),
  }));
  const total = rows.reduce((sum, row) => sum + row.price * row.actualChance, 0);
  return (
    <Page title="Open Item">
      <div className="stack">
        <div className="button-list">
          {boxItemIds.filter((id) => data.itemBase[id]).map((id) => (
            <button className={`button icon-button ${id === selected ? 'selected' : ''}`} key={id} type="button" onClick={() => setSelected(id)}>
              {itemCell(data, t, id)}
            </button>
          ))}
        </div>
        <DataTable
          headers={[t('Image'), t('base chance'), t('real chance'), t('price')]}
          rows={rows}
          renderRow={(row) => [itemCell(data, t, row.itemId), percent(row.baseChance), percent(row.actualChance), formatNumber(row.price)]}
        />
        <div className="table-total">total: {formatNumber(total, 2)}</div>
      </div>
    </Page>
  );
}

function keyValueRows(data: ReleaseData, returns: any[]) {
  let cumulative = 1;
  return returns.map((ret) => {
    const actualChance = cumulative * Number(ret.base_chance ?? 0);
    cumulative *= 1 - Number(ret.base_chance ?? 0);
    return {
      level: ret.level,
      itemId: ret.id,
      baseChance: Number(ret.base_chance ?? 0),
      actualChance,
      price: getItemSellPrice(ret.id, data),
    };
  });
}

/**
 * 期望值彙總表：一列數值，欄序與分組順序相同，放在明細表之前（舊版 valueTableContainer 的位置）。
 * 欄位由 keyWorthSummaryColumns 算好，這裡只負責呈現。
 */
function keyWorthSummary(columns: ReturnType<typeof keyWorthSummaryColumns>) {
  if (!columns.length) return null;
  return (
    <DataTable
      headers={columns.map((column) => `Level ${String(column.level)}`)}
      rows={[columns]}
      renderRow={(row) => row.map((column) => column.total.toFixed(2))}
    />
  );
}

export function KeyPage() {
  const { data, sharedLists, t } = useAppContext();
  const keyObjectIds = sharedLists?.keyWorth.objectIds ?? [];
  const [selected, setSelected] = useState(keyObjectIds[0]);
  if (!data || !sharedLists) return null;
  const object = data.objectBase.find((entry) => entry?.b_i === selected) ?? data.objectBase[selected];
  const returns = asArray<any>(object?.params?.results).flatMap((result) => asArray<any>(result.returns));
  const rows = keyValueRows(data, returns);
  // Key Worth 排除 shared_lists.json 的 excludedLevels（13 / 132），Rare Key 不排除：舊版兩頁既有的差異
  const summaryColumns = keyWorthSummaryColumns(data, returns, sharedLists.keyWorth.excludedLevels);
  return (
    <Page title="Key Worth">
      <div className="stack">
        <div className="button-list">
          {keyObjectIds.map((id) => (
            <button className={`button ${id === selected ? 'selected' : ''}`} type="button" key={id} onClick={() => setSelected(id)}>
              {t(String((data.objectBase.find((entry) => entry?.b_i === id) ?? data.objectBase[id])?.name ?? id))}
            </button>
          ))}
        </div>
        {keyWorthSummary(summaryColumns)}
        <DataTable
          headers={[t('HP'), t('Image'), t('base chance'), t('real chance'), t('price')]}
          rows={rows}
          renderRow={(row) => [row.level, itemCell(data, t, row.itemId), percent(row.baseChance), percent(row.actualChance), formatNumber(row.price)]}
        />
      </div>
    </Page>
  );
}

export function RareKeyPage() {
  const { data, sharedLists, t } = useAppContext();
  const rareKeyObjectId = sharedLists?.rareKey.objectId;
  const targetObject = rareKeyObjectId === undefined ? undefined : data?.objectBase[rareKeyObjectId];
  const requirements = useMemo(() => {
    const map = new Map<number, any[]>();
    asArray<any>(targetObject?.params?.results).forEach((result) => {
      asArray<number>(result.requires_one_from).forEach((itemId) => {
        map.set(itemId, [...(map.get(itemId) ?? []), result]);
      });
    });
    return map;
  }, [targetObject]);
  const first = [...requirements.keys()][0];
  const [selected, setSelected] = useState<number | undefined>(first);
  useEffect(() => {
    if (selected === undefined && first !== undefined) setSelected(first);
  }, [first, selected]);
  if (!data || !sharedLists) return null;
  const results = selected === undefined ? [] : requirements.get(selected) ?? [];
  const returns = results.flatMap((result) =>
    asArray<any>(result.returns).filter((ret) => asArray<any>(ret.consumes).some((consume) => consume.id === selected)),
  );
  const rows = keyValueRows(data, returns);
  return (
    <Page title="Rare Key">
      <div className="stack">
        <div className="button-list">
          {[...requirements.keys()].map((itemId) => (
            <button className={`button icon-button ${itemId === selected ? 'selected' : ''}`} type="button" key={itemId} onClick={() => setSelected(itemId)}>
              {itemCell(data, t, itemId)}
            </button>
          ))}
        </div>
        {keyWorthSummary(keyWorthSummaryColumns(data, returns))}
        <DataTable
          headers={[t('HP'), t('Image'), t('base chance'), t('real chance'), t('price')]}
          rows={rows}
          renderRow={(row) => [row.level, itemCell(data, t, row.itemId), percent(row.baseChance), percent(row.actualChance), formatNumber(row.price)]}
        />
      </div>
    </Page>
  );
}

export function PresentPage() {
  const { data, sharedLists, t } = useAppContext();
  const presentTargetIds = sharedLists?.present.targetItemIds ?? [];
  const [selected, setSelected] = useState(presentTargetIds[0]);
  if (!data || !sharedLists) return null;
  const maxPrice = data.items?.presents?.max_prices?.[selected];
  const minPrice = data.items?.presents?.min_prices?.[selected];
  const rows =
    maxPrice === undefined || minPrice === undefined
      ? []
      : data.itemBase.filter((item) => item.params?.price >= minPrice && item.params?.price <= maxPrice && item.params?.no_present !== true);
  const avg = rows.reduce((sum, item) => sum + getItemSellPrice(item.b_i, data), 0) / Math.max(1, rows.length);
  return (
    <Page title={t('Present')}>
      <div className="stack">
        <div className="button-list">
          {presentTargetIds.map((itemId) => (
            <button className={`button icon-button ${itemId === selected ? 'selected' : ''}`} type="button" key={itemId} onClick={() => setSelected(itemId)}>
              {itemCell(data, t, itemId)}
            </button>
          ))}
        </div>
        <DataTable
          headers={[t('Name'), t('Value'), t('price')]}
          rows={rows}
          renderRow={(item) => [itemCell(data, t, item.b_i), formatNumber(item.params?.price), formatNumber(getItemSellPrice(item.b_i, data))]}
        />
        <div className="table-total">avg: {formatNumber(avg, 2)}</div>
      </div>
    </Page>
  );
}

export function MosMarketPage() {
  const { data, t } = useAppContext();
  if (!data) return null;
  const rows = data.itemPacks.filter((pack) => pack.enabled !== false && Number(pack.price_mos) > 0);
  return (
    <Page title="MOS Market">
      <DataTable
        headers={[t('Name'), t('Item'), t('mos'), t('price'), t('worth')]}
        rows={rows}
        renderRow={(pack) => {
          const total = asArray<any>(pack.items).reduce((sum, item) => sum + getItemSellPrice(item.id, data) * Number(item.count ?? 1), 0);
          return [
            t(String(pack.name ?? '')),
            <div className="cell-list">
              {asArray<any>(pack.items).map((item) => (
                <span key={`${pack.name}-${item.id}`}>
                  {itemCell(data, t, item.id)} * {item.count}
                </span>
              ))}
            </div>,
            formatNumber(pack.price_mos),
            formatNumber(total),
            formatNumber(total / Number(pack.price_mos), 2),
          ];
        }}
      />
    </Page>
  );
}

export function BreedingPage() {
  const { data, t } = useAppContext();
  // 每列各自記住選到的 adjustment；未選過的用該列期望值最高的方案（舊版預設顯示 bestPlan）
  const [selectedPlans, setSelectedPlans] = useState<Record<string, number>>({});
  const rows = useMemo(() => (data ? breedingRows(data) : []), [data]);
  if (!data) return null;
  // 比照舊版 generateParentInfo：寵物圖片 / 保險成本（便宜時加 ✓）/ 食物與每條消耗量
  const parentCell = (parent: (typeof rows)[number]['parent1']) => {
    const itemId = parent.params?.item_id;
    const insurance = (parent.params?.insurance_cost ?? [0, 0]) as number[];
    const itemPrice = itemId ? getMaterialPrice(itemId, data.itemBase) : 0;
    const cheap = insurance[0] < itemPrice * 0.25;
    const eatInterval = Number(parent.params?.eat_interval) || 1;
    const eats = Object.entries((parent.params?.eats ?? {}) as Record<string, number>);
    return (
      <div className="parent-info">
        <div className="pet-name">{itemId ? itemCell(data, t, itemId) : t(parent.name || 'Unknown Pet')}</div>
        <div className="insurance-cost">
          {cheap ? '✓ ' : ''}
          {insurance[0]} coins / {insurance[1]} mos
        </div>
        {eats.length ? (
          <div className="food-list">
            {eats.map(([foodId, value]) => (
              <span className="food-item" key={foodId}>
                {itemCell(data, t, Number(foodId))}({(Number(value) * eatInterval).toFixed(2)})
              </span>
            ))}
          </div>
        ) : null}
      </div>
    );
  };
  const renderPlans = (row: (typeof rows)[number]) => {
    if (!row.plans.length) return <span className="muted">{t('no available plans')}</span>;
    return (
      <PlanAccordion
        key={row.key}
        plans={row.plans}
        selectedIndex={selectedPlans[row.key] ?? row.bestPlanIndex}
        onSelect={(planIndex) => setSelectedPlans((current) => ({ ...current, [row.key]: planIndex }))}
        renderPlan={(plan) => (
          <span className="cell-list">
            <span>+{plan.adjustment}</span>
            {plan.returns.map((ret, returnIndex) => {
              const pet = data.pets[ret.petId];
              return (
                <span key={`${row.key}-${plan.adjustment}-${ret.petId}-${returnIndex}`}>
                  {pet?.params?.item_id ? itemCell(data, t, pet.params.item_id) : `Pet ${ret.petId}`}{' '}
                  {percent(ret.actualChance)} / {formatNumber(ret.expectedValue, 2)}
                </span>
              );
            })}
            <span>= {formatNumber(plan.totalValue, 2)}</span>
          </span>
        )}
      />
    );
  };
  return (
    <Page title={t('Breeding')}>
      <DataTable
        headers={[
          t('level'),
          `${t('Parent')}1`,
          `${t('Parent')}2`,
          t('plan'),
          t('cost'),
          t('one bar'),
          t('Full'),
          t('comp'),
          t('experience'),
        ]}
        rows={rows}
        renderRow={(row) => [
          row.level,
          parentCell(row.parent1),
          parentCell(row.parent2),
          renderPlans(row),
          // 比照舊版 cost-formula：每項一行（✓ 表示取保險價），最後一行 =總和
          <div className="cost-formula">
            {row.costParts.map((part, partIndex) => (
              <div className="cost-line" key={partIndex}>
                {part.kind === 'base'
                  ? `${part.insurance ? '✓ ' : ''}${formatNumber(part.value)}`
                  : `${formatNumber(part.unitCost)}*${part.quantity}`}
              </div>
            ))}
            <div className="cost-result">={formatNumber(row.cost)}</div>
          </div>,
          row.oneBar,
          row.full,
          row.comp,
          row.exp,
        ]}
      />
    </Page>
  );
}

export function FirelordSetPage() {
  const { data, sharedLists, t } = useAppContext();
  // 二維設定攤平成按鈕順序；新版不需要複製舊版的換行
  const targetItemIds = (sharedLists?.firelordSet.targetItemRows ?? []).flat();
  const [selected, setSelected] = useState(targetItemIds[0]);
  const [firelordState, setFirelordState] = useState<FirelordState>({
    selectedPlans: {},
    useMarketPrice: {},
    selectedForgeFormula: {},
  });
  if (!data || !sharedLists) return null;
  const firelordRows = buildFirelordRows(data, selected, firelordState, sharedLists);
  const setSelectedPlan = (itemId: number, planIndex: number) => {
    setFirelordState((current) => ({
      ...current,
      selectedPlans: { ...current.selectedPlans, [itemId]: planIndex },
    }));
  };
  const setMarketToggle = (itemId: number, useMarketPrice: boolean) => {
    setFirelordState((current) => ({
      ...current,
      useMarketPrice: { ...current.useMarketPrice, [itemId]: useMarketPrice },
    }));
  };
  const setForgeFormula = (materialItemId: number, formulaId: number, planIndex: number) => {
    setFirelordState((current) => ({
      ...current,
      selectedPlans: { ...current.selectedPlans, [materialItemId]: planIndex },
      selectedForgeFormula: { ...current.selectedForgeFormula, [materialItemId]: formulaId },
    }));
  };

  const renderPlanLabel = (plan: FirelordPlan) => {
    if (!plan.combo) return '';
    return (
      <span>
        {itemCell(data, t, plan.combo[0])}
        {plan.combo[1] ? <> + {itemCell(data, t, 593)} * {plan.combo[1]}</> : null}
      </span>
    );
  };

  const renderPlanOptions = (row: (typeof firelordRows)[number]) => {
    if (!row.plans.length) return <span className="muted">No plans</span>;
    if (row.kind === 'forge') {
      // 比照舊版 addForgeFormulaRow：Materials / cost / Result 三欄（沒有 chance），所有公式直接列出，點選切換
      return (
        <table className="plan-table">
          <thead>
            <tr>
              <th>{t('Materials')}</th>
              <th>{t('cost')}</th>
              <th>{t('Result')}</th>
            </tr>
          </thead>
          <tbody>
            {row.plans.map((plan, planIndex) => (
              <tr
                className={`forge-formula-option ${planIndex === row.selectedPlanIndex ? 'is-selected' : ''}`}
                key={`${row.id}-${plan.formulaId}`}
                onClick={() => plan.formulaId && setForgeFormula(row.id, plan.formulaId, planIndex)}
              >
                <td>
                  {(plan.materials ?? []).map(([materialId, count], materialIndex) => (
                    <span key={materialId}>
                      {materialIndex > 0 ? ' + ' : ''}
                      {itemCell(data, t, materialId)}*{count}
                    </span>
                  ))}
                </td>
                <td>{formatNumber(plan.cost, 2)}</td>
                <td>{plan.resultItemId ? itemCell(data, t, plan.resultItemId) : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      );
    }
    return (
      <PlanAccordion
        key={row.id}
        plans={row.plans}
        selectedIndex={row.selectedPlanIndex}
        onSelect={(planIndex) => {
          setSelectedPlan(row.id, planIndex);
        }}
        renderPlan={(plan) => (
          <span className="cell-list">
            <span>{renderPlanLabel(plan)}</span>
            <span>
              {percent(plan.chance)} / {formatNumber(plan.cost, 2)}
            </span>
          </span>
        )}
      />
    );
  };

  return (
    <Page title="Firelord Set">
      <div className="stack">
        <div className="button-list">
          {targetItemIds.filter((id) => data.itemBase[id]).map((itemId) => (
            <button
              className={`button icon-button ${itemId === selected ? 'selected' : ''}`}
              type="button"
              key={itemId}
              onClick={() => setSelected(itemId)}
            >
              {itemCell(data, t, itemId)}
            </button>
          ))}
        </div>
        <DataTable
          headers={[t('market price'), t('Image'), t('level'), t('Bonuses'), t('price'), t('plan'), t('prod price'), t('prod'), t('prod id')]}
          rows={firelordRows}
          renderRow={(row) => {
            return [
              row.canUseMarketPrice ? (
                <label>
                  <input
                    type="checkbox"
                    checked={row.useMarketPrice}
                    onChange={(event) => setMarketToggle(row.id, event.target.checked)}
                  />{' '}
                  {formatNumber(row.marketPrice)}
                </label>
              ) : (
                formatNumber(row.marketPrice)
              ),
              itemCell(data, t, row.itemId),
              row.level,
              percent(row.bonus),
              formatNumber(row.price),
              renderPlanOptions(row),
              formatNumber(row.productPrice),
              itemCell(data, t, row.productId),
              row.productId,
            ];
          }}
        />
      </div>
    </Page>
  );
}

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
              <option key={`a-${option.path}`} value={option.path}>{option.label}</option>
            ))}
          </select>
          <select className="select" value={versionB} onChange={(event) => setVersionB(event.target.value)}>
            {options.map((option) => (
              <option key={`b-${option.path}`} value={option.path}>{option.label}</option>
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
