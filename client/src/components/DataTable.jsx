import React from 'react';
import { ChevronUpIcon, ChevronDownIcon } from './icons/index.jsx';

/**
 * Generic DataTable component
 * Props:
 * - columns: [{ key, header, sortable?, width?, className?, render?(row) }]
 * - data: array of rows
 * - sort: current sort key
 * - dir: 'asc' | 'desc'
 * - onSortChange: (key, dir) => void
 * - loading: boolean
 * - empty: empty state text
 * - rowKey: string | (row)=>string
 * - onRowClick: (row)=>void (optional)
 */
export default function DataTable({
  columns = [],
  data = [],
  sort,
  dir = 'asc',
  onSortChange,
  loading = false,
  empty = 'Sin registros',
  rowKey = '_id',
  onRowClick,
  skeletonRows = 6,
}) {
  function handleSort(col) {
    if (!col.sortable || !onSortChange) return;
    const nextDir = sort === col.key && dir === 'asc' ? 'desc' : 'asc';
    onSortChange(col.key, nextDir);
  }
  const resolveKey = (row) => (typeof rowKey === 'function' ? rowKey(row) : row[rowKey]);

  return (
    <div className="datatable-wrapper">
      <table className="datatable" role="table" aria-label="Tabla de datos">
        <thead>
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                className={col.sortable ? 'sortable' : undefined}
                style={col.width ? { width: col.width } : undefined}
                onClick={() => handleSort(col)}
              >
                <span className="th-inner">
                  {col.header}
                  {col.sortable && sort === col.key && (
                    <span className="sort-ind" aria-hidden="true">
                      {dir === 'asc' ? <ChevronUpIcon size={12} aria-hidden="true"/> : <ChevronDownIcon size={12} aria-hidden="true"/>}
                    </span>
                  )}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading && Array.from({ length: skeletonRows }).map((_, i) => (
            <tr key={`sk-${i}`} className="skeleton-row">
              {columns.map((c) => (
                <td key={c.key}>
                  <div className="skeleton-line" style={{width: c.width || '80%', maxWidth: '160px'}} />
                </td>
              ))}
            </tr>
          ))}
          {!loading && data.length === 0 && (
            <tr>
              <td colSpan={columns.length} className="table-empty">{empty}</td>
            </tr>
          )}
          {!loading && data.map((row) => (
            <tr
              key={resolveKey(row)}
              className={onRowClick ? 'row-clickable' : undefined}
              onClick={() => onRowClick && onRowClick(row)}
              tabIndex={onRowClick ? 0 : undefined}
              onKeyDown={e=>{ if(onRowClick && (e.key==='Enter' || e.key===' ')){ e.preventDefault(); onRowClick(row); }}}
              role={onRowClick ? 'button' : undefined}
              aria-label={onRowClick ? 'Fila interactiva' : undefined}
            >
              {columns.map((c) => (
                <td key={c.key} className={c.className}>{c.render ? c.render(row) : row[c.key]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
