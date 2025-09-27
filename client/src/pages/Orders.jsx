import { useEffect, useMemo, useState } from 'react';
import { useToast } from '../components/Toast';
import { listInbound, listOutbound, createInbound, createOutbound, listProducts } from '../lib/api';
import { undoDeleteInbound, undoDeleteOutbound } from '../lib/undo';
import { useUndo } from '../undo/useUndo';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import DataTable from '../components/DataTable';

export default function Orders() {
  const toast = useToast();
  const undo = useUndo();
  const [inbound, setInbound] = useState([]);
  const [outbound, setOutbound] = useState([]);
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState({ product: '', quantity: 1, reference: '' });
  const [typeFilter, setTypeFilter] = useState('all'); // all | in | out
  const today = new Date();
  const startMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const [from, setFrom] = useState(startMonth.toISOString().slice(0,10));
  const [to, setTo] = useState(today.toISOString().slice(0,10));
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState('date');
  const [dir, setDir] = useState('desc');

  async function refresh() {
    setLoading(true);
    try {
      const [i, o, p] = await Promise.all([listInbound(), listOutbound(), listProducts()]);
      setInbound(i); setOutbound(o); setProducts(p);
      if (Array.isArray(p) && p[0]) setForm(f=>({ ...f, product: p[0]._id }));
    } finally { setLoading(false); }
  }

  useEffect(() => { refresh(); }, []);

  // Filter by date range (inclusive)
  const [inboundF, outboundF] = useMemo(() => {
    const f = new Date(from + 'T00:00:00');
    const t = new Date(to + 'T23:59:59');
    const inF = inbound.filter(m => { const d = new Date(m.date || m.createdAt); return d >= f && d <= t; });
    const outF = outbound.filter(m => { const d = new Date(m.date || m.createdAt); return d >= f && d <= t; });
    return [inF, outF];
  }, [inbound, outbound, from, to]);

  const totals = useMemo(() => ({
    entradas: inboundF.reduce((a,b)=>a + (b.quantity||0), 0),
    salidas: outboundF.reduce((a,b)=>a + (b.quantity||0), 0),
    movIn: inboundF.length,
    movOut: outboundF.length
  }), [inboundF, outboundF]);

  const movements = useMemo(() => {
    const mapIn = inboundF.map(m => ({
      _id: m._id,
      type: 'in',
      date: new Date(m.date || m.createdAt),
      product: m.product,
      quantity: m.quantity,
      reference: m.reference || ''
    }));
    const mapOut = outboundF.map(m => ({
      _id: m._id,
      type: 'out',
      date: new Date(m.date || m.createdAt),
      product: m.product,
      quantity: m.quantity,
      reference: m.reference || ''
    }));
    let all = [...mapIn, ...mapOut];
    if (typeFilter === 'in') all = all.filter(x=>x.type==='in');
    if (typeFilter === 'out') all = all.filter(x=>x.type==='out');
    // sorting
    all.sort((a,b)=> {
      const mult = dir === 'asc' ? 1 : -1;
      if (sort === 'date') return (a.date - b.date) * mult;
      if (sort === 'quantity') return (a.quantity - b.quantity) * mult;
      return (a.date - b.date) * mult; // fallback
    });
    return all;
  }, [inboundF, outboundF, typeFilter, sort, dir]);

  async function submit(type) {
    if(!form.product){ return; }
    try {
      const action = type==='IN' ? createInbound : createOutbound;
      const created = await action(form);
      undo.push({ label: 'Movimiento creado', run: async () => {
        if(type==='IN') await undoDeleteInbound(created._id); else await undoDeleteOutbound(created._id);
        await refresh();
      }});
      setForm(f=>({ ...f, quantity: 1, reference: '' }));
      await refresh();
    } catch (e) {
      console.error('Error creando movimiento', e);
      toast.push('No se pudo crear el movimiento', { type:'error' });
    }
  }

  function toFlatRows(arr) {
    return arr.map(m => ({
      Fecha: new Date(m.date || m.createdAt).toLocaleString(),
      SKU: m.product?.sku || '',
      Producto: m.product?.name || '',
      Cantidad: m.quantity,
      Referencia: m.reference || ''
    }));
  }

  function exportExcel() {
    const wb = XLSX.utils.book_new();
    const resumen = [
      { Indicador: 'Movimientos de entrada', Valor: totals.movIn },
      { Indicador: 'Cantidad total entrada', Valor: totals.entradas },
      { Indicador: 'Movimientos de salida', Valor: totals.movOut },
      { Indicador: 'Cantidad total salida', Valor: totals.salidas },
      { Indicador: 'Desde', Valor: from },
      { Indicador: 'Hasta', Valor: to },
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(resumen), 'Resumen');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(toFlatRows(inboundF)), 'Entradas');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(toFlatRows(outboundF)), 'Salidas');
    XLSX.writeFile(wb, `ordenes_${from}_a_${to}.xlsx`);
  }

  function exportPDF() {
    const doc = new jsPDF();
    doc.setFontSize(14);
    doc.text('Reporte de Órdenes', 14, 16);
    doc.setFontSize(10);
    doc.text(`Rango: ${from} a ${to}`, 14, 22);
    doc.text(`Entradas: ${totals.movIn} mov / Cantidad ${totals.entradas}`, 14, 28);
    doc.text(`Salidas: ${totals.movOut} mov / Cantidad ${totals.salidas}`, 14, 34);
    const startY = 40;
    doc.setFontSize(11);
    doc.text('Entradas', 14, startY);
    doc.autoTable({ startY: startY + 4, head: [['Fecha','SKU','Producto','Cantidad','Referencia']], body: toFlatRows(inboundF).map(r=>Object.values(r)), theme: 'grid', styles: { fontSize: 9 } });
    let y = (doc.lastAutoTable && doc.lastAutoTable.finalY) || startY + 10;
    doc.text('Salidas', 14, y + 8);
    doc.autoTable({ startY: y + 12, head: [['Fecha','SKU','Producto','Cantidad','Referencia']], body: toFlatRows(outboundF).map(r=>Object.values(r)), theme: 'grid', styles: { fontSize: 9 } });
    doc.save(`ordenes_${from}_a_${to}.pdf`);
  }

  function handleSort(key, nextDir){ setSort(key); setDir(nextDir); }

  const columns = [
    { key:'date', header:'Fecha', sortable:true, width: '170px', render: r => r.date.toLocaleString() },
    { key:'type', header:'Tipo', render: r => <span className={`status ${r.type}`}><span className="dot" />{r.type==='in'?'Entrada':'Salida'}</span> },
    { key:'product', header:'Producto', render: r => {
      const p = r.product || {}; return `${p.sku||''} - ${p.name || p.articulo || ''}`; } },
    { key:'quantity', header:'Cant', sortable:true, width:'70px' },
    { key:'reference', header:'Referencia', render: r => r.reference || '-' }
  ];

  // Demo orders placeholder (future feature)
  const rows = [];

  return (
    <div className="orders-page">
      {/* Toolbar principal */}
      <div className="orders-toolbar">
        <div className="range" style={{display:'flex', gap:12, alignItems:'center'}}>
          <label style={{fontSize:12, opacity:.7}}>Desde</label>
          <input type="date" value={from} onChange={e=>setFrom(e.target.value)} />
          <label style={{fontSize:12, opacity:.7}}>Hasta</label>
          <input type="date" value={to} onChange={e=>setTo(e.target.value)} />
        </div>
        <div className="spacer" />
        <div className="orders-chips">
          <button className={`chip ${typeFilter==='all'?'active':''}`} onClick={()=>setTypeFilter('all')}>Todos</button>
          <button className={`chip ${typeFilter==='in'?'active':''}`} onClick={()=>setTypeFilter('in')}><span className="dot"/>Entradas</button>
          <button className={`chip ${typeFilter==='out'?'active':''}`} onClick={()=>setTypeFilter('out')}><span className="dot"/>Salidas</button>
        </div>
        <div className="spacer" />
        <button className="btn-outline" onClick={exportExcel}>Excel</button>
        <button className="btn-outline" onClick={exportPDF}>PDF</button>
        <button className="btn-soft">Nueva Orden</button>
      </div>

      {/* Formulario de registro rápido */}
      <div className="panel" style={{paddingTop:12}}>
        <div className="panel-title" style={{marginBottom:8}}>Registrar movimiento</div>
        <form onSubmit={e=>e.preventDefault()} className="movement-form">
          <select value={form.product} onChange={e=>setForm({...form, product:e.target.value})}>
            {products.map(p => <option key={p._id} value={p._id}>{p.sku} - {(p.name||p.articulo)}</option>)}
          </select>
          <input type="number" min="1" value={form.quantity} onChange={e=>setForm({...form, quantity:+e.target.value})} style={{width:110}} />
          <input placeholder="Referencia" value={form.reference} onChange={e=>setForm({...form, reference:e.target.value})} style={{flex:'1 1 240px'}} />
          <div className="actions">
            <button type="button" className="btn-tonal" onClick={()=>submit('IN')}>+ Entrada</button>
            <button type="button" className="btn-solid" onClick={()=>submit('OUT')}>+ Salida</button>
          </div>
        </form>
      </div>

      {/* Tabla principal de movimientos */}
      <div className="panel" style={{overflow:'hidden'}}>
        <div className="panel-title" style={{marginBottom:8}}>Movimientos</div>
        <DataTable
          columns={columns}
          data={movements}
            sort={sort}
            dir={dir}
            onSortChange={handleSort}
            loading={loading}
            empty="Sin movimientos en el rango seleccionado."
        />
      </div>

      {/* Tabla placeholder de órdenes (futuro) */}
      <div className="panel" style={{overflow:'hidden'}}>
        <div className="panel-title" style={{marginBottom:0}}>Órdenes (placeholder)</div>
        <div className="table-wrapper" style={{marginTop:8}}>
          <table className="table-pro compact">
            <thead>
              <tr>
                <th>Orden ID</th><th>Fecha</th><th>Cliente</th><th>Canal</th><th>Destino</th><th>Items</th><th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.id}>
                  <td>{r.id}</td><td>{r.date}</td><td>{r.customer}</td><td>{r.channel}</td><td>{r.dest}</td><td>{r.items}</td>
                  <td><span className={`badge ${r.status === 'Pending' ? 'warning' : 'success'}`}>{r.status}</span></td>
                </tr>
              ))}
              {rows.length===0 && <tr><td colSpan={7} style={{textAlign:'center', padding:'16px 8px'}}>Sin datos de órdenes.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {/* Panel de recientes */}
      <div className="orders-recent-grid" style={{alignItems:'start'}}>
        <div className="panel" style={{overflow:'hidden'}}>
          <div className="panel-title" style={{marginBottom:4}}>Entradas recientes</div>
          <div className="table-wrapper">
            <table className="table-pro compact">
              <thead>
                <tr><th>Producto</th><th>Cant</th><th>Ref</th></tr>
              </thead>
              <tbody>
                {inboundF.slice(0,10).map(m => (
                  <tr key={m._id}>
                    <td><span className="status in" style={{marginRight:6}}><span className="dot"/>IN</span>{m.product?.sku} - {m.product?.name}</td>
                    <td>{m.quantity}</td>
                    <td>{m.reference || '-'}</td>
                  </tr>
                ))}
                {inboundF.length===0 && <tr><td colSpan={3} style={{textAlign:'center', padding:12}}>Sin entradas</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
        <div className="panel" style={{overflow:'hidden'}}>
          <div className="panel-title" style={{marginBottom:4}}>Salidas recientes</div>
          <div className="table-wrapper">
            <table className="table-pro compact">
              <thead>
                <tr><th>Producto</th><th>Cant</th><th>Ref</th></tr>
              </thead>
              <tbody>
                {outboundF.slice(0,10).map(m => (
                  <tr key={m._id}>
                    <td><span className="status out" style={{marginRight:6}}><span className="dot"/>OUT</span>{m.product?.sku} - {m.product?.name}</td>
                    <td>{m.quantity}</td>
                    <td>{m.reference || '-'}</td>
                  </tr>
                ))}
                {outboundF.length===0 && <tr><td colSpan={3} style={{textAlign:'center', padding:12}}>Sin salidas</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Resumen */}
      <div className="panel" style={{overflow:'hidden'}}>
        <div className="panel-title" style={{marginBottom:4}}>Resumen</div>
        <div className="table-wrapper">
          <table className="table-pro compact no-stripe">
            <thead>
              <tr><th>Indicador</th><th>Valor</th></tr>
            </thead>
            <tbody>
              <tr><td>Mov Entradas</td><td>{totals.movIn}</td></tr>
              <tr><td>Cantidad Entradas</td><td>{totals.entradas}</td></tr>
              <tr><td>Mov Salidas</td><td>{totals.movOut}</td></tr>
              <tr><td>Cantidad Salidas</td><td>{totals.salidas}</td></tr>
              <tr><td>Rango</td><td>{from} a {to}</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

