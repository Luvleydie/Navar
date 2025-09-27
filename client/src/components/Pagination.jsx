import React from 'react';
import { ChevronsLeftIcon, ChevronLeftIcon, ChevronRightIcon, ChevronsRightIcon } from './icons/index.jsx';

/**
 * Pagination component
 * Props: page (1-based), pages, total, limit, onChange(newPage)
 */
export default function Pagination({ page = 1, pages = 1, total = 0, limit = 20, onChange }) {
  if (pages <= 1) return null;

  function go(p) {
    if (p < 1 || p > pages || p === page) return; onChange && onChange(p);
  }

  const allPages = []; for (let i=1;i<=pages;i++) allPages.push(i);
  const needsScroll = pages > 20; // heurística simple

  return (
    <nav className={"pagination" + (needsScroll ? " pg-scroll-wrapper" : "")} role="navigation" aria-label="Paginación de resultados">
  <button className="pg-btn" onClick={() => go(1)} disabled={page === 1} aria-label="Primera página"><ChevronsLeftIcon size={18} /></button>
  <button className="pg-btn" onClick={() => go(page - 1)} disabled={page === 1} aria-label="Página anterior"><ChevronLeftIcon size={18} /></button>
      <div className={needsScroll ? 'pg-scroll' : 'pg-full'}>
        {allPages.map(p => (
          <button
            key={p}
            className={p === page ? 'pg-btn active' : 'pg-btn'}
            onClick={() => go(p)}
            aria-current={p === page ? 'page' : undefined}
            aria-label={`Página ${p}${p===page?' actual':''}`}
          >{p}</button>
        ))}
      </div>
  <button className="pg-btn" onClick={() => go(page + 1)} disabled={page === pages} aria-label="Página siguiente"><ChevronRightIcon size={18} /></button>
  <button className="pg-btn" onClick={() => go(pages)} disabled={page === pages} aria-label="Última página"><ChevronsRightIcon size={18} /></button>
      <div className="summary" aria-live="polite">{total} registros • pág {page}/{pages} • {limit} por página</div>
    </nav>
  );
}
