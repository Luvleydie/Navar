import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { useToast } from '../components/Toast';
import { useLocation } from 'react-router-dom';
import JsBarcode from 'jsbarcode';
import jsPDF from 'jspdf';
import { listProducts } from '../lib/api';
import { buildLabelLines, buildLabelPayload, buildLabelTitle } from '../lib/labels';
import Pagination from '../components/Pagination';

export default function Labels() {
  const toast = useToast();
  const location = useLocation();
  const [products, setProducts] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [limit] = useState(24);
  // loading state no usado por ahora
  const [selected, setSelected] = useState(()=> new Set());
  const canvasRefs = useRef({});
  const [exporting, setExporting] = useState(false);
  // Rango de páginas para exportación avanzada
  const [rangeStart, setRangeStart] = useState('');
  const [rangeEnd, setRangeEnd] = useState('');
  const [exclude, setExclude] = useState(''); // ej "4,7"

  const q = useMemo(()=> new URLSearchParams(location.search).get('q') || '', [location.search]);

  const refresh = useCallback(async()=>{
    try {
      const res = await listProducts(q ? { q, page, limit } : { page, limit });
      if(Array.isArray(res)){
        setProducts(res);
        setPages(1); setTotal(res.length); setPage(1);
      } else {
        setProducts(res.items||[]);
        setPages(res.pages||1);
        setTotal(res.total||0);
        setPage(res.page||1);
      }
    } finally { /* no-op */ }
  }, [q, page, limit]);

  // initial and on deps change
  useEffect(()=>{ refresh(); }, [refresh]);

  useEffect(() => {
    products.forEach((p) => {
      const canvas = canvasRefs.current[p._id];
      if (canvas) {
        const payload = buildLabelPayload(p);
        try {
          JsBarcode(canvas, payload, {
            format: 'code128',
            width: 1.4,
            height: 54,
            displayValue: false,
            margin: 0,
          });
        } catch (err) {
          // eslint-disable-next-line no-console
          console.warn('No se pudo renderizar el código de barras para', p?.sku || p?._id, err);
        }
      }
    });
  }, [products]);

  function exportPDF() {
    const chosen = selected.size>0 ? products.filter(p=> selected.has(p._id)) : products;
    // Disposición más densa: A4 vertical, 3 columnas, filas compactas
    const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    renderLabelsToPdf(doc, chosen, {
      orientation: 'portrait',
      columns: 3,
      margin: 8,
      rowH: 40,
      barcodeH: 16,
      title: `Etiquetas (${selected.size>0 ? 'selección' : 'página'})`,
    });
    const tag = selected.size>0 ? `sel_${chosen.length}` : `pag_${products.length}`;
    doc.save(`etiquetas_${tag}.pdf`);
  }

  // Helpers
  function renderLabelsToPdf(doc, items, opts={}){
    const cfg = { orientation: 'landscape', columns: 4, margin: 6, rowH: 34, barcodeH: 14, title: 'Etiquetas', ...opts };
    const pageW = cfg.orientation==='landscape' ? 297 : 210;
    const pageH = cfg.orientation==='landscape' ? 210 : 297;
    const colW = (pageW - cfg.margin*2) / cfg.columns;
    let x = cfg.margin;
    let y = cfg.margin;
    let rowMaxHeight = cfg.rowH;
    // Encabezado opcional en primera página
    if (cfg.title) { doc.setFontSize(12); doc.text(cfg.title, cfg.margin, cfg.margin - 2, { baseline: 'bottom' }); }
    items.forEach((p, idx) => {
      // Obtener imagen del canvas existente si está en la página actual, o generar temporalmente
      let img;
      const existing = canvasRefs.current[p._id];
      if (existing) {
        img = existing.toDataURL('image/png');
      } else {
        const tmp = document.createElement('canvas');
        try {
          JsBarcode(tmp, buildLabelPayload(p), {
            format: 'code128',
            width: 1.2,
            height: cfg.barcodeH * 3,
            displayValue: false,
            margin: 0,
          });
        } catch (error) {
          // eslint-disable-next-line no-console
          console.warn('No se pudo generar el código de barras temporal', error);
        }
        img = tmp.toDataURL('image/png');
      }
      // Contenido de la etiqueta (compacto)
      const title = buildLabelTitle(p);
      const lines = buildLabelLines(p);
      const slotHeight = Math.max(cfg.rowH, 12 + cfg.barcodeH + (lines.length * 3.4));
      const columnIndex = idx % cfg.columns;

      if (columnIndex === 0 && y + slotHeight > pageH - cfg.margin) {
        doc.addPage(cfg.orientation);
        x = cfg.margin;
        y = cfg.margin;
        rowMaxHeight = cfg.rowH;
      }

      doc.setFontSize(8.5);
      doc.text(title, x, y + 3, { maxWidth: colW - 4 });
      doc.addImage(img, 'PNG', x, y + 5, colW - 6, cfg.barcodeH);
      doc.setFontSize(6.4);
      lines.forEach((line, lineIdx) => {
        doc.text(line, x, y + 6 + cfg.barcodeH + 4 + lineIdx * 3.4, { maxWidth: colW - 4 });
      });
      rowMaxHeight = Math.max(rowMaxHeight, slotHeight);

      if ((idx + 1) % cfg.columns !== 0) {
        x += colW;
      } else {
        x = cfg.margin;
        y += rowMaxHeight;
        rowMaxHeight = cfg.rowH;
        if (y + cfg.rowH > pageH - cfg.margin) {
          doc.addPage(cfg.orientation);
          x = cfg.margin;
          y = cfg.margin;
          rowMaxHeight = cfg.rowH;
        }
      }
    });
  }

  async function fetchAllProducts(){
    const pageSize = limit; // respetar el mismo tamaño de página para consistencia visual
    let collected = [];
    let current = 1;
    while(true){
      const res = await listProducts(q ? { q, page: current, limit: pageSize } : { page: current, limit: pageSize });
      if(Array.isArray(res)) { collected = res; break; }
      collected = collected.concat(res.items||[]);
      if(current >= (res.pages||1)) break; current++;
    }
    return collected;
  }

  async function fetchRangeProducts(start, end, excludePagesSet){
    const pageSize = limit;
    let collected = [];
    const a = Math.min(start, end), b = Math.max(start, end);
    for(let p=a; p<=b; p++){
      if(excludePagesSet.has(p)) continue;
      const res = await listProducts(q ? { q, page: p, limit: pageSize } : { page: p, limit: pageSize });
      if(Array.isArray(res)) { collected = res; break; }
      collected = collected.concat(res.items||[]);
    }
    return collected;
  }

  async function exportAllPDF(){
    setExporting(true);
    try {
      const all = await fetchAllProducts();
      const doc = new jsPDF({ unit:'mm', format:'a4', orientation:'landscape' });
      renderLabelsToPdf(doc, all, {
        orientation: 'landscape',
        columns: 4,
        margin: 6,
        rowH: 34,
        barcodeH: 14,
        title: `Etiquetas (todas) • ${all.length}`,
      });
      doc.save(`etiquetas_todas_${all.length}.pdf`);
    } finally { setExporting(false); }
  }

  async function exportRangePDF(){
    const start = Number(rangeStart); const end = Number(rangeEnd);
  if(!start || !end || start<1 || end<1){ toast.push('Especifica un rango válido (inicio y fin)', { type:'error' }); return; }
    setExporting(true);
    try {
      const excludeSet = new Set(String(exclude||'').split(',').map(s=>Number(s.trim())).filter(n=>!isNaN(n) && n>0));
      const arr = await fetchRangeProducts(start, end, excludeSet);
      const doc = new jsPDF({ unit:'mm', format:'a4', orientation:'landscape' });
      renderLabelsToPdf(doc, arr, {
        orientation: 'landscape',
        columns: 4,
        margin: 6,
        rowH: 34,
        barcodeH: 14,
        title: `Etiquetas (pág. ${Math.min(start, end)}-${Math.max(start, end)}${
          excludeSet.size ? ` excepto ${[...excludeSet].join(',')}` : ''
        }) • ${arr.length}`,
      });
      doc.save(`etiquetas_rango_${Math.min(start,end)}-${Math.max(start,end)}.pdf`);
    } finally { setExporting(false); }
  }

  return (
    <div className="labels" style={{display:'grid', gap:20}}>
      <div className="toolbar" style={{position:'sticky', top:0, zIndex:2}}>
        <div style={{display:'flex', alignItems:'center', gap:8, flexWrap:'wrap'}}>
          <button className="btn-outline" onClick={()=>{
            const s = new Set(selected);
            products.forEach(p=> s.add(p._id));
            setSelected(s);
          }}>Seleccionar página</button>
          <button className="btn-ghost" disabled={selected.size===0} onClick={()=> setSelected(new Set())}>Limpiar selección</button>
          {selected.size>0 && <span className="badge tone-default">Sel: {selected.size}</span>}
          <span style={{width:1,height:24,background:'var(--border)'}} aria-hidden />
          <button className="btn-soft" onClick={exportAllPDF} disabled={exporting}>Exportar PDF (todas)</button>
          <div style={{display:'inline-flex', alignItems:'center', gap:6, flexWrap:'wrap'}}>
            <label style={{fontSize:12, opacity:.7}}>Pág. de</label>
            <input type="number" min={1} max={pages} value={rangeStart} onChange={e=>setRangeStart(e.target.value)} style={{width:70}} />
            <label style={{fontSize:12, opacity:.7}}>a</label>
            <input type="number" min={1} max={pages} value={rangeEnd} onChange={e=>setRangeEnd(e.target.value)} style={{width:70}} />
            <label style={{fontSize:12, opacity:.7}}>Excluir</label>
            <input placeholder="4,7,10" value={exclude} onChange={e=>setExclude(e.target.value)} style={{width:120}} />
            <button className="btn-tonal" onClick={exportRangePDF} disabled={exporting || !rangeStart || !rangeEnd}>Exportar PDF (rango)</button>
          </div>
        </div>
        <div className="spacer" />
        <button className="btn-solid" onClick={exportPDF} disabled={exporting}>Exportar PDF {selected.size>0?'(selección)':'(página)'}</button>
      </div>
      <div className="grid" style={{display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(320px,1fr))', gap:16}}>
        {products.map((p) => {
          const lines = buildLabelLines(p);
          return (
            <label
              key={p._id}
              className="panel hover-raise"
              style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 8, cursor: 'pointer' }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, justifyContent: 'space-between' }}>
                <input
                  type="checkbox"
                  checked={selected.has(p._id)}
                  onChange={(e) => {
                    const next = new Set(selected);
                    if (e.target.checked) next.add(p._id);
                    else next.delete(p._id);
                    setSelected(next);
                  }}
                />
                <div style={{ flex: 1, display: 'grid', gap: 2 }}>
                  <div style={{ fontWeight: 600, fontSize: 14, lineHeight: 1.2 }}>{buildLabelTitle(p)}</div>
                  <div style={{ fontSize: 12, opacity: 0.7 }}>{p.sku ? `SKU: ${p.sku}` : 'Sin SKU'}</div>
                </div>
              </div>
              <canvas
                ref={(el) => {
                  canvasRefs.current[p._id] = el;
                }}
                style={{ maxWidth: '100%' }}
              />
              <div style={{ display: 'grid', gap: 2 }}>
                {lines.map((line, idx) => (
                  <div key={`${p._id}-line-${idx}`} style={{ fontSize: 11, opacity: 0.75 }}>{line}</div>
                ))}
              </div>
            </label>
          );
        })}
        {products.length===0 && <div style={{opacity:.6, fontSize:14}}>Sin productos para mostrar.</div>}
      </div>
      <div style={{display:'flex', justifyContent:'space-between', alignItems:'center'}}>
        <div style={{fontSize:12, color:'var(--muted)'}}>Total: {total}</div>
        <Pagination page={page} pages={pages} total={total} limit={limit} onChange={(p)=> setPage(p)} />
      </div>
    </div>
  );
}
