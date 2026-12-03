import { DataTable } from '../components/DataTable';
import { useAppContext } from '../context/AppContext';
import { flattenPattern } from '../lib/calculations';
import { percent } from '../lib/format';
import { Page, itemCell, materialList } from './common';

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
