import type { ReactNode } from 'react';

interface DataTableProps<T> {
  headers: string[];
  rows: T[];
  renderRow: (row: T, index: number) => ReactNode[];
  emptyText?: string;
}

export function DataTable<T>({ headers, rows, renderRow, emptyText = 'No data' }: DataTableProps<T>) {
  if (!rows.length) return <div className="notice">{emptyText}</div>;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {headers.map((header, headerIndex) => (
              <th key={headerIndex}>{header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {renderRow(row, rowIndex).map((cell, cellIndex) => (
                <td key={cellIndex}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

