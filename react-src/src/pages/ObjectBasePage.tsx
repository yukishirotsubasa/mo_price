import { type ReactNode } from 'react';
import { DataTable } from '../components/DataTable';
import { useAppContext } from '../context/AppContext';
import { Page } from './common';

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
