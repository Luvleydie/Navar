import { useEffect, useState, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { listProducts, createProduct, updateProduct, deleteProduct } from '../lib/api';
import { EditIcon, CheckIcon, CloseIcon } from '../components/icons/index.jsx';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
// Importar hook undo desde la ruta canónica unificada
import { useUndo } from '../undo/useUndo';
import DataTable from '../components/DataTable';
import Pagination from '../components/Pagination';

export default function Products() {
  const location = useLocation();
  const undo = useUndo();
  const [items, setItems] = useState([]);
  const [q, setQ] = useState('');
  // Sync q with URL
  useEffect(() => {
    const sp = new URLSearchParams(location.search);
    const qParam = sp.get('q') || '';
    setQ(qParam);
    setPage(1);
  // only on path/search change
  }, [location.search]);

  // Nota: la navegación hacia ?q=... se realiza desde el buscador global.
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [limit] = useState(20);
  const [sort, setSort] = useState('createdAt');
  const [dir, setDir] = useState('desc');
  // Filtros avanzados
  const [locationFilter, setLocationFilter] = useState('');
  const [minFrom, setMinFrom] = useState('');
  const [minTo, setMinTo] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  // minStock se maneja como string para permitir campo vacío (borrar el 0)
  const [form, setForm] = useState({ sku: '', name: '', minStock: '', location: '', cantidad:'', precio_u:'', costo_stock:'' });
  // Rango cantidad y precio
  const [cantFrom, setCantFrom] = useState('');
  const [cantTo, setCantTo] = useState('');
  const [priceFrom, setPriceFrom] = useState('');
  const [priceTo, setPriceTo] = useState('');
  const [editingCell, setEditingCell] = useState(null); // { id, field }
  const [draftValue, setDraftValue] = useState('');
  const [errors, setErrors] = useState([]);
  const [deletingId, setDeletingId] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  // Export controls
  const [exportCount, setExportCount] = useState(''); // vacío = usar página actual
  const [exportingAll, setExportingAll] = useState(false);
  // Barcode controls
  const [barcodeCount, setBarcodeCount] = useState('');
  const [printingAllBarcodes, setPrintingAllBarcodes] = useState(false);

  // Bloqueo scroll body cuando modal abierto
  useEffect(()=>{
    if(showCreate){
      const prev = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return ()=>{ document.body.style.overflow = prev; };
    }
  },[showCreate]);

  // Cerrar con Escape
  useEffect(()=>{
    if(!showCreate) return;
    const onKey = (e)=>{ if(e.key==='Escape'){ setShowCreate(false); }};
    window.addEventListener('keydown', onKey);
    return ()=> window.removeEventListener('keydown', onKey);
  },[showCreate]);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
  const res = await listProducts({
    q,
    page,
    limit,
    sort,
    dir,
    location: locationFilter,
    minFrom: minFrom||undefined,
    minTo: minTo||undefined,
    cantFrom: cantFrom||undefined,
    cantTo: cantTo||undefined,
    priceFrom: priceFrom||undefined,
    priceTo: priceTo||undefined
  });
      if (Array.isArray(res)) {
        // Legacy (no pagination server) fallback
        setItems(res);
        setTotal(res.length); setPages(1); setPage(1);
      } else {
        setItems(res.items);
        setTotal(res.total);
        setPages(res.pages);
        setPage(res.page);
        setDir(res.dir);
        setSort(res.sort);
      }
    } finally { setLoading(false); }
  }, [q, page, limit, sort, dir, locationFilter, minFrom, minTo, cantFrom, cantTo, priceFrom, priceTo]);

  useEffect(() => { refresh(); }, [refresh]);

  async function onCreate(e) {
    e.preventDefault();
    const validation = validate(form);
    if (validation.length) { setErrors(validation); return; }
    // Nuevos campos inventario: cantidad, precio_u, ubicacion (location alias), articulo (name alias)
    const cantidadVal = form.cantidad === '' ? 0 : Number(form.cantidad);
    const precioVal = form.precio_u === '' ? 0 : Number(form.precio_u);
    const payload = {
      sku: form.sku,
      name: form.name, // backend hará sync con articulo
      articulo: form.name,
      minStock: form.minStock === '' ? 0 : Number(form.minStock),
      location: form.location,
      ubicacion: form.location,
      cantidad: cantidadVal,
      precio_u: precioVal,
      costo_stock: (cantidadVal * precioVal)
    };
    await createProduct(payload);
    setForm({ sku: '', name: '', minStock: '', location: '', cantidad:'', precio_u:'' });
    setErrors([]);
    setPage(1); // reset pagina para ver nuevo al inicio
    await refresh();
  }

  function beginCellEdit(product, field){
    const current = product[field];
    setEditingCell({ id: product._id, field });
    if(field==='minStock') setDraftValue(current ? String(current) : ''); else setDraftValue(current || '');
    setErrors([]);
  }
  function cancelCell(){ setEditingCell(null); setDraftValue(''); }
  async function saveCell(product){
    if(!editingCell) return;
    const field = editingCell.field;
    const basePrev = { sku: product.sku, name: product.name, articulo: product.name, minStock: product.minStock||0, location: product.location||'', ubicacion: product.location||product.ubicacion||'', cantidad: product.cantidad||0, precio_u: product.precio_u||0, costo_stock: product.costo_stock||((product.cantidad||0)*(product.precio_u||0)) };
    const payload = { ...basePrev };
    if(field==='minStock'){
      if(draftValue!=='' && (isNaN(Number(draftValue)) || Number(draftValue)<0)) { setErrors(['Stock mínimo debe ser número >= 0']); return; }
      payload.minStock = draftValue === '' ? 0 : Number(draftValue);
    } else if(field==='cantidad') {
      if(draftValue==='' || isNaN(Number(draftValue)) || Number(draftValue) < 0){ setErrors(['Cantidad debe ser número >= 0']); return; }
      payload.cantidad = Number(draftValue);
      payload.costo_stock = (payload.cantidad) * (payload.precio_u);
    } else if(field==='precio_u') {
      if(draftValue==='' || isNaN(Number(draftValue)) || Number(draftValue) < 0){ setErrors(['Precio U debe ser número >= 0']); return; }
      payload.precio_u = Number(draftValue);
      payload.costo_stock = (payload.cantidad) * (payload.precio_u);
    } else {
      if(field==='sku' && (!draftValue || draftValue.trim().length<3)) { setErrors(['SKU mínimo 3 caracteres']); return; }
      if(field==='name' && (!draftValue || draftValue.trim().length<3)) { setErrors(['Nombre mínimo 3 caracteres']); return; }
      if(field==='location'){
        payload.location = draftValue;
        payload.ubicacion = draftValue;
      } else {
        payload[field] = draftValue;
      }
    }
    await updateProduct(product._id, payload);
    undo.push({ label: 'Producto actualizado', run: async ()=>{ await updateProduct(product._id, basePrev); await refresh(); } });
    setEditingCell(null); setDraftValue(''); await refresh();
  }
  async function removeProduct(p){
    if (deletingId !== p._id) { setDeletingId(p._id); setTimeout(()=>{ setDeletingId(null); }, 4000); return; }
    await deleteProduct(p._id);
    const snapshot = { ...p, _id: p._id }; // para recrear con el mismo _id
    undo.push({ label: 'Producto eliminado', run: async ()=>{ await createProduct(snapshot); await refresh(); } });
    setDeletingId(null);
    await refresh();
  }

  function validate(values){
    const errs = [];
    if(!values.sku || values.sku.trim().length < 3) errs.push('SKU mínimo 3 caracteres');
    if(!values.name || values.name.trim().length < 3) errs.push('Nombre mínimo 3 caracteres');
    if(values.minStock !== '' && (isNaN(Number(values.minStock)) || Number(values.minStock) < 0)) errs.push('Stock mínimo debe ser número >= 0');
    if(values.cantidad !== '' && (isNaN(Number(values.cantidad)) || Number(values.cantidad) < 0)) errs.push('Cantidad debe ser número >= 0');
    if(values.precio_u !== '' && (isNaN(Number(values.precio_u)) || Number(values.precio_u) < 0)) errs.push('Precio U debe ser número >= 0');
    return errs;
  }

  function resetFilters(){
    setQ('');
    setSort('createdAt');
    setDir('desc');
    setLocationFilter('');
    setMinFrom(''); setMinTo('');
    setCantFrom(''); setCantTo('');
    setPriceFrom(''); setPriceTo('');
    setPage(1); refresh();
  }

  function onSortChange(k, d){ setSort(k); setDir(d); setPage(1); }

  const columns = [
    { key:'sku', header:'SKU', sortable:true, render: (p)=> (
      editingCell && editingCell.id===p._id && editingCell.field==='sku' ? (
        <div className="cell-inline">
          <input className="sm" value={draftValue} onChange={e=>setDraftValue(e.target.value)} style={{width:110}} />
          <button className="icon-btn save" type="button" onClick={()=>saveCell(p)} title="Guardar"><CheckIcon size={16}/></button>
          <button className="icon-btn cancel" type="button" onClick={cancelCell} title="Cancelar"><CloseIcon size={16}/></button>
        </div>
      ) : (
        <div className="cell-inline">
          <span>{p.sku}</span>
          <button className="icon-btn" type="button" onClick={()=>beginCellEdit(p,'sku')} title="Editar SKU"><EditIcon size={16}/></button>
        </div>
      )) },
    { key:'name', header:'Artículo', sortable:true, render: (p)=> (
      editingCell && editingCell.id===p._id && editingCell.field==='name' ? (
        <div className="cell-inline">
          <input className="sm" value={draftValue} onChange={e=>setDraftValue(e.target.value)} style={{minWidth:140}} />
          <button className="icon-btn save" type="button" onClick={()=>saveCell(p)} title="Guardar"><CheckIcon size={16}/></button>
          <button className="icon-btn cancel" type="button" onClick={cancelCell} title="Cancelar"><CloseIcon size={16}/></button>
        </div>
      ) : (
        <div className="cell-inline">
          <span>{p.name}</span>
          <button className="icon-btn" type="button" onClick={()=>beginCellEdit(p,'name')} title="Editar artículo"><EditIcon size={16}/></button>
        </div>
      )) },
    { key:'cantidad', header:'Cant', sortable:true, width:80, render:(p)=> (
      editingCell && editingCell.id===p._id && editingCell.field==='cantidad' ? (
        <div className="cell-inline">
          <input className="sm" type="number" min="0" value={draftValue} onChange={e=>setDraftValue(e.target.value)} style={{width:60}} />
          <button className="icon-btn save" type="button" onClick={()=>saveCell(p)} title="Guardar"><CheckIcon size={16}/></button>
          <button className="icon-btn cancel" type="button" onClick={cancelCell} title="Cancelar"><CloseIcon size={16}/></button>
        </div>
      ) : (
        <div className="cell-inline">
          <span>{p.cantidad ?? 0}</span>
          <button className="icon-btn" type="button" onClick={()=>beginCellEdit(p,'cantidad')} title="Editar cantidad"><EditIcon size={16}/></button>
        </div>
      )
    )},
    { key:'precio_u', header:'Precio U', sortable:true, width:90, render:(p)=> (
      editingCell && editingCell.id===p._id && editingCell.field==='precio_u' ? (
        <div className="cell-inline">
          <input className="sm" type="number" min="0" step="0.01" value={draftValue} onChange={e=>setDraftValue(e.target.value)} style={{width:70}} />
          <button className="icon-btn save" type="button" onClick={()=>saveCell(p)} title="Guardar"><CheckIcon size={16}/></button>
          <button className="icon-btn cancel" type="button" onClick={cancelCell} title="Cancelar"><CloseIcon size={16}/></button>
        </div>
      ) : (
        <div className="cell-inline">
          <span>{(p.precio_u ?? 0).toFixed(2)}</span>
          <button className="icon-btn" type="button" onClick={()=>beginCellEdit(p,'precio_u')} title="Editar precio"><EditIcon size={16}/></button>
        </div>
      )
    )},
    { key:'costo_stock', header:'Costo Stock', sortable:true, width:110, render:(p)=> <span>{(p.costo_stock ?? ((p.cantidad||0)*(p.precio_u||0))).toFixed(2)}</span> },
    { key:'minStock', header:'Min', sortable:true, width:90, render: (p)=> (
      editingCell && editingCell.id===p._id && editingCell.field==='minStock' ? (
        <div className="cell-inline">
          <input className="sm" type="number" min="0" value={draftValue} onChange={e=>setDraftValue(e.target.value)} style={{width:70}} />
          <button className="icon-btn save" type="button" onClick={()=>saveCell(p)} title="Guardar"><CheckIcon size={16}/></button>
          <button className="icon-btn cancel" type="button" onClick={cancelCell} title="Cancelar"><CloseIcon size={16}/></button>
        </div>
      ) : (
        <div className="cell-inline">
          <span>{p.minStock ?? 0}</span>
          <button className="icon-btn" type="button" onClick={()=>beginCellEdit(p,'minStock')} title="Editar mínimo"><EditIcon size={16}/></button>
        </div>
      ))
    },
    { key:'actions', header:'Ubicación / Acciones', render:(p)=> (
      editingCell && editingCell.id===p._id && editingCell.field==='location' ? (
        <div className="cell-inline" style={{width:'100%', justifyContent:'space-between'}}>
          <input className="sm" value={draftValue} onChange={e=>setDraftValue(e.target.value)} style={{flex:1}} />
          <div style={{display:'flex', gap:4}}>
            <button className="icon-btn save" type="button" onClick={()=>saveCell(p)} title="Guardar"><CheckIcon size={16}/></button>
            <button className="icon-btn cancel" type="button" onClick={cancelCell} title="Cancelar"><CloseIcon size={16}/></button>
          </div>
        </div>
      ) : (
        <div style={{display:'flex',gap:6,alignItems:'center'}}>
          <span style={{flex:1, display:'flex', alignItems:'center', gap:4}}>{p.location || p.ubicacion || '-'} <button className="icon-btn" type="button" onClick={()=>beginCellEdit(p,'location')} title="Editar ubicación"><EditIcon size={16}/></button></span>
          <button className="btn-danger btn-sm" onClick={()=>removeProduct(p)}>{deletingId===p._id ? 'Confirmar' : 'Eliminar'}</button>
        </div>
      )) }
  ];

  function exportPDF(){
    // Decide set de datos: si exportCount vacío -> items página; si número <= items página -> subset; si > página -> advertir usar Exportar Todo
    let data = items;
    const countNum = exportCount === '' ? null : Number(exportCount);
    if (countNum !== null && !isNaN(countNum) && countNum >=0) {
      data = items.slice(0, countNum);
    }
    const doc = new jsPDF({ orientation:'portrait', unit:'pt', format:'A4' });
    const now = new Date();
    const tsFile = now.toISOString().replace(/[-:]/g,'').slice(0,13).replace('T','_'); // YYYYMMDD_HH
    const tsText = now.toLocaleString();
    doc.setFontSize(16); doc.text('Catálogo de Productos', 40, 40);
    doc.setFontSize(10); doc.text(`Generado: ${tsText}`, 40, 55);
    doc.setFontSize(11); doc.text(`Total filtrado: ${total}  |  Exportados: ${data.length}`, 40, 70);
    const body = data.map(p=> [
      p.sku,
      p.name,
      p.cantidad ?? 0,
      (p.precio_u ?? 0).toFixed(2),
      (p.costo_stock ?? ((p.cantidad||0)*(p.precio_u||0))).toFixed(2),
      p.minStock ?? 0,
      p.location || p.ubicacion || '-'
    ]);
    doc.autoTable({
      head: [['SKU','Artículo','Cant','Precio U','Costo Stock','Min','Ubicación']],
      body,
      startY: 85,
      styles:{ fontSize:9, cellPadding:4 },
      headStyles:{ fillColor:[210,38,48] }
    });
    doc.save(`productos_${data.length}_${tsFile}.pdf`);
  }
  async function exportAllPDF(){
    setExportingAll(true);
    try {
      const pageSize = 500; // batch grande para reducir peticiones
      let collected = [];
      let currentPage = 1;
      while(true){
        const res = await listProducts({
          q,
          page: currentPage,
          limit: pageSize,
          sort,
          dir,
          location: locationFilter||undefined,
          minFrom: minFrom||undefined,
          minTo: minTo||undefined,
          cantFrom: cantFrom||undefined,
          cantTo: cantTo||undefined,
          priceFrom: priceFrom||undefined,
          priceTo: priceTo||undefined
        });
        if(Array.isArray(res)) { collected = res; break; }
        collected = collected.concat(res.items);
        if (currentPage >= res.pages) break;
        currentPage++;
      }
      const doc = new jsPDF({ orientation:'landscape', unit:'pt', format:'A4' });
      const now = new Date();
      const tsFile = now.toISOString().replace(/[-:]/g,'').slice(0,13).replace('T','_');
      const tsText = now.toLocaleString();
      doc.setFontSize(16); doc.text('Catálogo de Productos (Todos filtrados)', 40, 40);
      doc.setFontSize(10); doc.text(`Generado: ${tsText}`, 40, 55);
      doc.setFontSize(11); doc.text(`Total filtrado: ${total} | Exportados: ${collected.length}`, 40, 70);
      const body = collected.map(p=> [
        p.sku,
        p.name,
        p.cantidad ?? 0,
        (p.precio_u ?? 0).toFixed(2),
        (p.costo_stock ?? ((p.cantidad||0)*(p.precio_u||0))).toFixed(2),
        p.minStock ?? 0,
        p.location || p.ubicacion || '-'
      ]);
      doc.autoTable({
        head: [['SKU','Artículo','Cant','Precio U','Costo Stock','Min','Ubicación']],
        body,
        startY: 85,
        styles:{ fontSize:8, cellPadding:3 },
        headStyles:{ fillColor:[210,38,48] },
        didDrawPage: (d)=>{
          const str = `Página ${d.pageNumber}`;
          doc.setFontSize(8);
          doc.text(str, doc.internal.pageSize.getWidth()-60, doc.internal.pageSize.getHeight()-20);
        }
      });
      doc.save(`productos_all_${collected.length}_${tsFile}.pdf`);
    } finally { setExportingAll(false); }
  }
  function buildBarcodeItemsHTML(data){
    return data.map((p,i)=>`<div class="bc-item"><svg id="bc_${i}"></svg><div class="lbl">${p.sku}<br/><span>${(p.name||'').replace(/</g,'&lt;')}</span></div></div>`).join('');
  }
  function openBarcodePrintWindow(allData, title){
    const now = new Date();
    const tsText = now.toLocaleString();
    const html = `<!DOCTYPE html><html><head><meta charset='utf-8'/><title>${title}</title><style>
      body{font-family:system-ui,Arial;margin:16px;}
      h1{font-size:18px;margin:0 0 4px;}
      .meta{font-size:10px;color:#555;margin-bottom:12px;}
      .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:12px;}
      .bc-item{border:1px solid #ccc;padding:6px;border-radius:4px;display:flex;flex-direction:column;align-items:center;justify-content:center;}
      .bc-item svg{width:100%;height:60px;}
      .lbl{font-size:10px;text-align:center;margin-top:4px;line-height:1.2;}
      @media print {.bc-item{page-break-inside:avoid;}}
    </style></head><body>
      <h1>${title}</h1>
      <div class='meta'>Generado: ${tsText} | Total códigos: ${allData.length}</div>
      <div class='grid'>${buildBarcodeItemsHTML(allData)}</div>
      <script src="https://unpkg.com/jsbarcode@3.11.6/dist/JsBarcode.all.min.js"></script>
      <script>
        (function(){
          const data = ${JSON.stringify(allData.map(p=>p.sku))};
          data.forEach((sku,i)=>{ try { JsBarcode('#bc_'+i, sku, {format:'CODE128', fontSize:12, textAlign:'center', textMargin:2, height:48}); } catch(e){} });
          window.onload = ()=> setTimeout(()=>window.print(), 300);
        })();
      </script>
    </body></html>`;
    const w = window.open('', '_blank');
    if(!w) return;
    w.document.write(html); w.document.close();
  }
  function printBarcodes(){
    if(items.length===0) return;
    const countNum = barcodeCount === '' ? null : Number(barcodeCount);
    let data = items;
    if(countNum !== null && !isNaN(countNum) && countNum>=0){ data = items.slice(0,countNum); }
    openBarcodePrintWindow(data, 'Códigos de Barra (Página actual)');
  }
  async function printAllBarcodes(){
    setPrintingAllBarcodes(true);
    try {
      const pageSize = 500;
      let collected = [];
      let currentPage = 1;
      while(true){
        const res = await listProducts({
          q,
          page: currentPage,
          limit: pageSize,
          sort,
          dir,
          location: locationFilter||undefined,
          minFrom: minFrom||undefined,
          minTo: minTo||undefined,
          cantFrom: cantFrom||undefined,
          cantTo: cantTo||undefined,
          priceFrom: priceFrom||undefined,
          priceTo: priceTo||undefined
        });
        if(Array.isArray(res)) { collected = res; break; }
        collected = collected.concat(res.items);
        if(currentPage >= res.pages) break;
        currentPage++;
      }
      openBarcodePrintWindow(collected, 'Códigos de Barra (Todos filtrados)');
    } finally { setPrintingAllBarcodes(false); }
  }
  function printTable(){
    const printWin = window.open('', '_blank');
    if(!printWin) return;
    const html = `<!DOCTYPE html><html><head><title>Productos</title><style>
      body{font-family:system-ui,Arial;padding:24px;}
      h1{margin-top:0;font-size:22px;}
      table{border-collapse:collapse;width:100%;font-size:12px;}
      th,td{border:1px solid #ccc;padding:6px 8px;text-align:left;}
      th{background:#f5f5f5;}
    </style></head><body>
      <h1>Catálogo de Productos</h1>
      <p>Total: ${total}</p>
      <table><thead><tr><th>SKU</th><th>Artículo</th><th>Cant</th><th>Precio U</th><th>Costo Stock</th><th>Min</th><th>Ubicación</th></tr></thead><tbody>
        ${items.map(p=>`<tr><td>${p.sku}</td><td>${p.name}</td><td>${p.cantidad ?? 0}</td><td>${(p.precio_u ?? 0).toFixed(2)}</td><td>${(p.costo_stock ?? ((p.cantidad||0)*(p.precio_u||0))).toFixed(2)}</td><td>${p.minStock ?? 0}</td><td>${p.location||p.ubicacion||'-'}</td></tr>`).join('')}
      </tbody></table>
      <script>window.onload=()=>{window.print();};</script>
    </body></html>`;
    printWin.document.write(html);
    printWin.document.close();
  }

  return (
    <div className="products-page" style={{display:'flex', flexDirection:'column', gap:16, height:'100%'}}>
      <div className="toolbar" style={{position:'sticky', top:0, zIndex:2, display:'flex', gap:12, alignItems:'center'}}>
        <input placeholder="Buscar SKU o Nombre" value={q} onChange={e=>{ setQ(e.target.value); setPage(1); }} style={{maxWidth:280}} />
  <button className="btn-outline" onClick={()=>{ setPage(1); refresh(); }}>Filtrar</button>
  <button className="btn-ghost" onClick={()=> setShowFilters(f=>!f)}>{showFilters ? 'Ocultar filtros' : 'Más filtros'}</button>
        <button className="btn-ghost" disabled={!q && sort==='createdAt' && dir==='desc'} onClick={resetFilters}>Reset</button>
      {showFilters && (
        <div className="panel" style={{marginTop:-8, marginBottom:4, paddingTop:12}}>
          <div style={{display:'flex', flexWrap:'wrap', gap:16, alignItems:'flex-end'}}>
            <div style={{display:'flex', flexDirection:'column', gap:4}}>
              <label style={{fontSize:12, opacity:.7}}>Ubicación</label>
              <input value={locationFilter} onChange={e=>setLocationFilter(e.target.value)} placeholder="Ej: A-01" style={{minWidth:140}} />
            </div>
            <div style={{display:'flex', flexDirection:'column', gap:4}}>
              <label style={{fontSize:12, opacity:.7}}>Min desde</label>
              <input type="number" min="0" value={minFrom} onChange={e=>setMinFrom(e.target.value)} style={{width:110}} />
            </div>
            <div style={{display:'flex', flexDirection:'column', gap:4}}>
              <label style={{fontSize:12, opacity:.7}}>Min hasta</label>
              <input type="number" min="0" value={minTo} onChange={e=>setMinTo(e.target.value)} style={{width:110}} />
            </div>
            <div style={{display:'flex', flexDirection:'column', gap:4}}>
              <label style={{fontSize:12, opacity:.7}}>Cant desde</label>
              <input type="number" min="0" value={cantFrom} onChange={e=>setCantFrom(e.target.value)} style={{width:110}} />
            </div>
            <div style={{display:'flex', flexDirection:'column', gap:4}}>
              <label style={{fontSize:12, opacity:.7}}>Cant hasta</label>
              <input type="number" min="0" value={cantTo} onChange={e=>setCantTo(e.target.value)} style={{width:110}} />
            </div>
            <div style={{display:'flex', flexDirection:'column', gap:4}}>
              <label style={{fontSize:12, opacity:.7}}>Precio desde</label>
              <input type="number" min="0" step="0.01" value={priceFrom} onChange={e=>setPriceFrom(e.target.value)} style={{width:120}} />
            </div>
            <div style={{display:'flex', flexDirection:'column', gap:4}}>
              <label style={{fontSize:12, opacity:.7}}>Precio hasta</label>
              <input type="number" min="0" step="0.01" value={priceTo} onChange={e=>setPriceTo(e.target.value)} style={{width:120}} />
            </div>
            <div style={{display:'flex', gap:8, marginLeft:'auto'}}>
              <button className="btn-tonal" type="button" onClick={()=>{ setPage(1); refresh(); }}>Aplicar</button>
              <button className="btn-soft" type="button" disabled={!locationFilter && !minFrom && !minTo && !cantFrom && !cantTo && !priceFrom && !priceTo} onClick={()=>{ setLocationFilter(''); setMinFrom(''); setMinTo(''); setCantFrom(''); setCantTo(''); setPriceFrom(''); setPriceTo(''); setPage(1); refresh(); }}>Limpiar</button>
            </div>
          </div>
        </div>
      )}
  <div className="spacer" />
  <button className="btn-outline" onClick={printTable}>Imprimir</button>
  <div style={{display:'flex', alignItems:'center', gap:6}}>
    <input
      type="number"
      min="0"
      placeholder="# barras"
      value={barcodeCount}
      onChange={e=> setBarcodeCount(e.target.value)}
      style={{width:80}}
      title="Cantidad de códigos de barra a imprimir de la página (vacío = todos)"
    />
    <button className="btn-outline" onClick={printBarcodes} disabled={items.length===0}>Barras</button>
    <button className="btn-tonal" onClick={printAllBarcodes} disabled={printingAllBarcodes || total===0}>{printingAllBarcodes ? '...' : 'Barras Todo'}</button>
  </div>
  <div style={{display:'flex', alignItems:'center', gap:6}}>
    <input
      type="number"
      min="0"
      placeholder="# filas PDF"
      value={exportCount}
      onChange={e=> setExportCount(e.target.value)}
      style={{width:90}}
      title="Cantidad de filas a exportar de la página actual (vacío = todas las de la página)"
    />
    <button className="btn-outline" onClick={exportPDF} disabled={items.length===0}>PDF</button>
    <button className="btn-tonal" onClick={exportAllPDF} disabled={exportingAll || total===0} title="Exporta todos los productos filtrados (todas las páginas)">{exportingAll ? 'Exportando...' : 'PDF Todo'}</button>
  </div>
  <button className="btn-solid" onClick={()=>{ setShowCreate(true); }}>Nuevo</button>
  <span className="total-badge" aria-label={`Total productos ${total}`}>{total}</span>
      </div>

      <div className="panel" style={{flex:1, minHeight:0, display:'flex', flexDirection:'column', overflow:'hidden'}}>
        <div className="panel-title" style={{marginBottom:0}}>Catálogo</div>
        <div style={{flex:1, minHeight:0, display:'flex', flexDirection:'column'}}>
          <div style={{flex:1, overflow:'auto'}}>
            <DataTable
              columns={columns}
              data={items}
              sort={sort}
              dir={dir}
              onSortChange={onSortChange}
              loading={loading}
              empty={q ? 'Sin productos que coincidan.' : 'Aún no hay productos.'}
              rowKey={r=>r._id}
            />
          </div>
          <div style={{padding:'8px 4px'}}>
            <Pagination page={page} pages={pages} total={total} limit={limit} onChange={(p)=>{ setPage(p); }} />
          </div>
        </div>
      </div>

      {showCreate && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
            aria-label="Nuevo producto"
          onClick={(e)=>{ if(e.target.classList.contains('modal-overlay')) setShowCreate(false); }}
        >
          <div className="modal panel" role="document">
            <div className="modal-header panel-title">
              <span style={{fontSize:16, fontWeight:600}}>Nuevo producto</span>
              <div className="modal-actions">
                <button className="btn-ghost" type="button" onClick={()=>setShowCreate(false)} aria-label="Cerrar">Cerrar</button>
              </div>
            </div>
            <div className="modal-body">
              <form onSubmit={onCreate} className="form-grid modal-form">
                <div className="form-row" style={{gridColumn:'1 / 3'}}>
                  <label className="visually-hidden" htmlFor="prod-sku">SKU</label>
                  <input id="prod-sku" autoFocus required placeholder="SKU" value={form.sku} onChange={e=>setForm({...form, sku:e.target.value})} />
                </div>
                <div className="form-row" style={{gridColumn:'1 / 3'}}>
                  <label className="visually-hidden" htmlFor="prod-name">Nombre</label>
                  <input id="prod-name" required placeholder="Nombre" value={form.name} onChange={e=>setForm({...form, name:e.target.value})} />
                </div>
                <div className="form-row">
                  <label className="visually-hidden" htmlFor="prod-min">Stock mínimo</label>
                  <input
                    id="prod-min"
                    type="number"
                    min="0"
                    placeholder="Stock mínimo"
                    value={form.minStock}
                    onFocus={e=>{ if(e.target.value==='0') setForm({...form, minStock:''}); }}
                    onChange={e=>{ setForm({...form, minStock: e.target.value }); }}
                  />
                </div>
                <div className="form-row">
                  <label className="visually-hidden" htmlFor="prod-loc">Ubicación</label>
                  <input id="prod-loc" placeholder="Ubicación" value={form.location} onChange={e=>setForm({...form, location:e.target.value})} />
                </div>
                <div className="form-row">
                  <label className="visually-hidden" htmlFor="prod-cant">Cantidad</label>
                  <input id="prod-cant" type="number" min="0" placeholder="Cantidad" value={form.cantidad} onChange={e=>setForm({...form, cantidad:e.target.value})} />
                </div>
                <div className="form-row">
                  <label className="visually-hidden" htmlFor="prod-precio">Precio U</label>
                  <input id="prod-precio" type="number" min="0" step="0.01" placeholder="Precio U" value={form.precio_u} onChange={e=>setForm({...form, precio_u:e.target.value})} />
                </div>
                <div style={{gridColumn:'1 / 3', display:'flex', justifyContent:'space-between', alignItems:'flex-start', gap:16}}>
                  <div style={{flex:1}}>
                    {errors.length>0 && <div className="form-errors" aria-live="assertive">{errors.map(er=> <div key={er} className="form-error">{er}</div>)}</div>}
                  </div>
                  <div style={{display:'flex', gap:8}}>
                    <button type="button" className="btn-outline" onClick={()=>{ setForm({ sku:'', name:'', minStock:'', location:'', cantidad:'', precio_u:'', costo_stock:'' }); setErrors([]); }}>Limpiar</button>
                    <button className="btn-solid" type="submit" disabled={errors.length>0}>Crear</button>
                  </div>
                </div>
              </form>
              {deletingId && <div className="delete-confirm-hint">Pulsa de nuevo Eliminar para confirmar.</div>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
