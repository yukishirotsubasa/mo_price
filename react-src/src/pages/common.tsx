import { type ReactNode } from 'react';
import { ItemDisplay } from '../components/ItemDisplay';
import { type ReleaseData } from '../types';

export function Page({ title, tools, children }: { title: string; tools?: ReactNode; children: ReactNode }) {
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

export function itemCell(data: ReleaseData, t: (key: string) => string, itemId: number, showId = false) {
  return <ItemDisplay itemId={itemId} data={data} translate={t} showId={showId} />;
}

export function materialList(data: ReleaseData, t: (key: string) => string, materials: Array<[number, number]>) {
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
