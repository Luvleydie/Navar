import { useEffect, useState, useRef } from 'react';
// jsPDF se carga dinámicamente para evitar cost si usuario no exporta
import { getKpi, getStock, listInbound, listOutbound, getProductsAnalytics } from '../lib/api';
import MetricTile from '../components/MetricTile';

export default function Dashboard() {
  const [kpi, setKpi] = useState({ inbound: 0, outbound: 0, products: 0 });
  const prevKpi = useRef(kpi);
  const [stock, setStock] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('Resumen');
  const [analytics, setAnalytics] = useState(null);
  const [movs, setMovs] = useState([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [k, s] = await Promise.all([getKpi(), getStock()]);
        if (cancelled) return;
        prevKpi.current = k;
        setKpi(k);
        setStock(s);
        const [inb, outb] = await Promise.all([listInbound(), listOutbound()]);
        if (cancelled) return;
        const mapIn = (inb||[]).slice(0,10).map(m=>({id:m._id, t:'in', dt:new Date(m.date||m.createdAt), txt:`${m.product?.sku} - ${m.product?.name}`, q:m.quantity}));
        const mapOut = (outb||[]).slice(0,10).map(m=>({id:m._id, t:'out', dt:new Date(m.date||m.createdAt), txt:`${m.product?.sku} - ${m.product?.name}`, q:m.quantity}));
        setMovs([...mapIn, ...mapOut].sort((a,b)=>b.dt-a.dt).slice(0,12));
        const an = await getProductsAnalytics();
        if (!cancelled) setAnalytics(an);
      } catch {
        // manejar error opcional
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const alertas = stock.filter(r => (r?.product?.minStock ?? 0) >= (r?.stock ?? 0));

  function useCountUp(value, duration=600) {
    const [display, setDisplay] = useState(value);
    const startRef = useRef();
    const fromRef = useRef(value);
    useEffect(()=>{
      const from = fromRef.current;
      const to = value;
      if (from === to) return;
      fromRef.current = to;
      startRef.current = performance.now();
      let raf;
      const tick = (ts)=>{
        const p = Math.min(1, (ts - startRef.current)/duration);
        const eased = p<0.5? 2*p*p : -1 + (4 - 2*p)*p;
        const val = Math.round(from + (to - from)*eased);
        setDisplay(val);
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      return ()=> cancelAnimationFrame(raf);
    }, [value, duration]);
    return display;
  }

  const inboundAnimated = useCountUp(kpi.inbound);
  const outboundAnimated = useCountUp(kpi.outbound);
  const productsAnimated = useCountUp(kpi.products);

  // Nuevas métricas derivadas de analytics
  const totalValue = analytics?.totalValue || 0;
  const totalQty = analytics?.totalQty || 0;
  const lowStockCount = analytics?.lowStockCount != null ? analytics.lowStockCount : alertas.length;
  const totalValueFormatted = new Intl.NumberFormat('es-MX', { style:'currency', currency:'MXN' }).format(totalValue);

  // Refs para capturar SVG y tablas
  const barRef = useRef(null);
  const pieRef = useRef(null);
  const topCostRef = useRef(null);
  const scatterRef = useRef(null);
  const alertasRef = useRef(null);

  async function exportPDF(){
    if(!analytics) return;
    const [{ jsPDF }] = await Promise.all([
      import('jspdf')
    ]);
    const doc = new jsPDF({ orientation:'landscape', unit:'pt', format:'a4' });
    const ts = new Date();
    const pad = 32;
    doc.setFontSize(16);
    doc.text('Dashboard Inventario', pad, 40);
    doc.setFontSize(9);
    doc.text(ts.toLocaleString(), pad, 54);
    // KPIs línea
    doc.setFontSize(10);
    const kpiLine = `Valor: ${new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'}).format(totalValue)}  |  Cantidad: ${totalQty}  |  LowStock: ${lowStockCount}  | Productos: ${kpi.products}`;
    doc.text(kpiLine, pad, 70);

    let y = 90;
    async function svgToImage(node){
      if(!node) return null;
      const svgEl = node.querySelector('svg');
      if(!svgEl) return null;
      const xml = new XMLSerializer().serializeToString(svgEl);
      const svg64 = btoa(unescape(encodeURIComponent(xml)));
      const img = 'data:image/svg+xml;base64,'+svg64;
      return img;
    }
    const [barImg, pieImg, scatterImg] = await Promise.all([
      svgToImage(barRef.current),
      svgToImage(pieRef.current),
      svgToImage(scatterRef.current)
    ]);
    const colW = (doc.internal.pageSize.getWidth()-pad*2-20)/2;
    const chartH = 180;
    if(barImg){ doc.addImage(barImg,'PNG', pad, y, colW, chartH, undefined, 'FAST'); }
    if(pieImg){ doc.addImage(pieImg,'PNG', pad+colW+20, y, colW, chartH, undefined, 'FAST'); }
    y += chartH + 24;
    if(scatterImg){ doc.addImage(scatterImg,'PNG', pad, y, colW, chartH, undefined, 'FAST'); }
    // Top cost table manual
    if(topCostRef.current){
      const rows = Array.from(topCostRef.current.querySelectorAll('tbody tr')).map(tr=> Array.from(tr.children).map(td=> td.textContent.trim()));
      doc.setFontSize(11);
      doc.text('Top costo inventario', pad+colW+20, y+12);
      doc.setFontSize(8);
      let ty = y+22;
      const header = ['SKU','Artículo','Cant','Costo'];
      const colSizes = [70,140,40,50];
      doc.setFont(undefined,'bold');
      header.forEach((h,i)=> doc.text(h, pad+colW+20 + (i===0?0:colSizes.slice(0,i).reduce((a,b)=>a+b,0)+ i*6), ty));
      doc.setFont(undefined,'normal');
      ty += 12;
      rows.slice(0,12).forEach(r=>{
        r.forEach((cell,i)=>{
          const x = pad+colW+20 + (i===0?0:colSizes.slice(0,i).reduce((a,b)=>a+b,0)+ i*6);
            doc.text(cell.slice(0,25), x, ty);
        });
        ty += 11;
      });
    }
    // Nueva página para gráficas adicionales + alertas
    if(analytics?.qtyBuckets || analytics?.minStockStatus || analytics?.topValueShare || alertas.length>0){
      doc.addPage();
      doc.setFontSize(14); doc.text('Gráficas adicionales', pad, 40);
      let y2 = 60;
      // Convertir nuevas gráficas a imagen
      // Fallback: buscar por texto manual (no todos los navegadores soportan :contains). Simpler: query all panels and match innerText
      const panels = Array.from(document.querySelectorAll('.panel'));
      let qtyPanel, minStatusPanel, sharePanel;
      panels.forEach(p=>{
        const titleEl = p.querySelector('.panel-title');
        if(!titleEl) return;
        const t = titleEl.textContent.trim();
        if(t.startsWith('Distribución Cantidades')) qtyPanel = p;
        else if(t.startsWith('Estado MinStock')) minStatusPanel = p;
        else if(t.startsWith('Top 5 Share Valor')) sharePanel = p;
      });
      const [qtyImg, minStatusImg, shareImg] = await Promise.all([
        svgToImage(qtyPanel),
        svgToImage(minStatusPanel),
        svgToImage(sharePanel)
      ]);
      const colW2 = (doc.internal.pageSize.getWidth()-pad*2-20)/2;
      const h2 = 180;
      if(qtyImg){ doc.addImage(qtyImg,'PNG', pad, y2, colW2, h2, undefined, 'FAST'); }
      if(minStatusImg){ doc.addImage(minStatusImg,'PNG', pad+colW2+20, y2, colW2, h2, undefined, 'FAST'); }
      y2 += h2 + 24;
      if(shareImg){ doc.addImage(shareImg,'PNG', pad, y2, colW2, h2*0.8, undefined, 'FAST'); }
      // Alertas
      if(alertas.length>0){
        doc.setFontSize(14); doc.text('Alertas de Stock', pad+colW2+20, y2+10);
        doc.setFontSize(9);
        const header = ['SKU','Nombre','Stock','Min'];
        let ty = y2+24;
        doc.setFont(undefined,'bold'); header.forEach((h,i)=> doc.text(h, pad+colW2+20 + i*110, ty)); doc.setFont(undefined,'normal'); ty += 12;
        alertas.slice(0,28).forEach(r=>{
          const line = [r.product.sku, r.product.name, String(r.stock), String(r.product.minStock)];
          line.forEach((txt,i)=> doc.text(txt.slice(0,20), pad+colW2+20 + i*110, ty));
          ty += 11;
        });
      }
    }
    const fileTs = ts.toISOString().replace(/[:T]/g,'-').slice(0,16);
    doc.save(`dashboard_${fileTs}.pdf`);
  }

  function printDashboard(){
    if(!analytics) return;
    const w = window.open('', '_blank');
    const ts = new Date();
    const style = `body{font-family:Arial,Helvetica,sans-serif; padding:20px;}h1{font-size:20px;margin:0 0 4px;} .grid{display:grid;gap:16px;} .col2{grid-template-columns:repeat(auto-fit,minmax(320px,1fr));} table{width:100%;border-collapse:collapse;font-size:12px;} th,td{border:1px solid #ccc;padding:4px 6px;text-align:left;} th{background:#f5f5f5;} .kpis{display:flex;flex-wrap:wrap;gap:12px;margin:12px 0 20px;} .kpi{background:#f5f7fa;border:1px solid #e2e6ea;padding:10px 14px;border-radius:8px;min-width:140px;} .charts{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));}`;
    function extractSVG(node){
      if(!node) return '';
      const svg = node.querySelector('svg');
      if(!svg) return '';
      return svg.outerHTML;
    }
    const html = `<!DOCTYPE html><html><head><title>Dashboard</title><meta charset='utf-8'/><style>${style}</style></head><body>
    <h1>Dashboard Inventario</h1><div style='font-size:11px;margin-bottom:8px;'>${ts.toLocaleString()}</div>
    <div class='kpis'>
      <div class='kpi'><strong>Valor</strong><br/>${new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'}).format(totalValue)}</div>
      <div class='kpi'><strong>Cantidad</strong><br/>${totalQty}</div>
      <div class='kpi'><strong>Low Stock</strong><br/>${lowStockCount}</div>
      <div class='kpi'><strong>Productos</strong><br/>${kpi.products}</div>
    </div>
  <div class='charts'>
      <div><h3 style='margin:4px 0'>Distribución por ubicación</h3>${extractSVG(barRef.current)}</div>
      <div><h3 style='margin:4px 0'>Buckets de precio</h3>${extractSVG(pieRef.current)}</div>
      <div><h3 style='margin:4px 0'>Scatter Cant vs Precio</h3>${extractSVG(scatterRef.current)}</div>
      <div><h3 style='margin:4px 0'>Top costo inventario</h3>${topCostRef.current? topCostRef.current.innerHTML:''}</div>
    </div>
    <div style='margin-top:24px;'>
      <h3>Alertas de stock</h3>
      <table><thead><tr><th>SKU</th><th>Nombre</th><th>Stock</th><th>Mínimo</th></tr></thead><tbody>
        ${alertas.slice(0,80).map(r=>`<tr><td>${r.product.sku}</td><td>${r.product.name}</td><td>${r.stock}</td><td>${r.product.minStock}</td></tr>`).join('') || '<tr><td colspan=4>Sin alertas</td></tr>'}
      </tbody></table>
    </div>
    <div style='margin-top:32px;'>
      <h2 style='margin:0 0 8px'>Gráficas adicionales</h2>
      <div class='charts'>
        <div><h3 style='margin:4px 0'>Distribución Cantidades</h3>${document.querySelector('.panel-title')? (Array.from(document.querySelectorAll('.panel')).find(p=>p.querySelector('.panel-title')?.textContent.startsWith('Distribución Cantidades'))?.querySelector('svg')?.outerHTML||''):''}</div>
        <div><h3 style='margin:4px 0'>Estado MinStock</h3>${Array.from(document.querySelectorAll('.panel')).find(p=>p.querySelector('.panel-title')?.textContent.startsWith('Estado MinStock'))?.querySelector('svg')?.outerHTML||''}</div>
        <div><h3 style='margin:4px 0'>Top 5 Share Valor</h3>${Array.from(document.querySelectorAll('.panel')).find(p=>p.querySelector('.panel-title')?.textContent.startsWith('Top 5 Share Valor'))?.querySelector('svg')?.outerHTML||''}</div>
      </div>
    </div>
    <script>setTimeout(()=>{window.print();},400);</script></body></html>`;
    w.document.write(html);
    w.document.close();
  }

  return (
    <div className="dashboard" style={{display:'grid', gap:24}}>
      <div className="tabs" style={{marginTop:4}}>
        {['Resumen','Movimientos','Productos'].map(t => (
          <div key={t} className={`tab ${tab===t?'active':''}`} onClick={()=>setTab(t)}>{t}</div>
        ))}
      </div>

      {tab === 'Resumen' && (
        <>
          <div style={{display:'flex', justifyContent:'flex-end', gap:8}}>
            <button type="button" className="btn-outline" onClick={printDashboard} disabled={!analytics}>Imprimir</button>
            <button type="button" className="btn-primary" onClick={exportPDF} disabled={!analytics}>Exportar PDF</button>
          </div>
          <div className="metrics-grid" style={{display:'grid', gap:16, gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))'}}>
            <MetricTile label="Entradas" value={inboundAnimated} delay={0} />
            <MetricTile label="Salidas" value={outboundAnimated} delay={.05} />
            <MetricTile label="Productos" value={productsAnimated} delay={.1} />
            <MetricTile label="Stock Bajo" value={lowStockCount} delay={.15} />
            <MetricTile label="Cantidad Total" value={totalQty} delay={.2} />
            <MetricTile label="Valor Inventario" value={totalValueFormatted} delay={.25} />
          </div>

          <div className="grid" style={{display:'grid', gap:20, gridTemplateColumns:'repeat(auto-fit,minmax(340px,1fr))', marginTop:8}}>
            <div ref={barRef} className="panel fade-in" style={{minHeight:260, display:'flex', flexDirection:'column'}}>
              <div className="panel-title">Distribución por ubicación (valor)</div>
              <div style={{flex:1, minHeight:0}}>
                {!analytics && <div style={{padding:12, fontSize:12, opacity:.6}}>Cargando...</div>}
                {analytics && analytics.byLocation && analytics.byLocation.length>0 && (
                  <BarChart data={analytics.byLocation.map(r=>({ label: r._id || 'N/D', value: r.value }))} />
                )}
              </div>
            </div>
            <div ref={pieRef} className="panel fade-in" style={{minHeight:260, display:'flex', flexDirection:'column'}}>
              <div className="panel-title">Buckets de precio</div>
              <div style={{flex:1, minHeight:0}}>
                {!analytics && <div style={{padding:12, fontSize:12, opacity:.6}}>Cargando...</div>}
                {analytics && analytics.priceBuckets && analytics.priceBuckets.length>0 && (
                  <PieChart data={analytics.priceBuckets.map(b=>({ label: String(b._id), value: b.count }))} />
                )}
              </div>
            </div>
          </div>

          <div className="grid" style={{display:'grid', gap:20, gridTemplateColumns:'repeat(auto-fit,minmax(340px,1fr))', marginTop:20}}>
            <div ref={topCostRef} className="panel fade-in" style={{minHeight:260, display:'flex', flexDirection:'column'}}>
              <div className="panel-title">Top costo inventario</div>
              <div style={{flex:1, overflow:'auto'}}>
                {!analytics && <div style={{padding:12, fontSize:12, opacity:.6}}>Cargando...</div>}
                {analytics && (
                  <table className="table-pro compact striped" style={{fontSize:12}}>
                    <thead><tr><th>SKU</th><th>Artículo</th><th>Cant</th><th>Costo</th></tr></thead>
                    <tbody>
                      {(analytics.topCost||[]).map(p=> (
                        <tr key={p._id}><td>{p.sku}</td><td>{p.name}</td><td>{p.cantidad ?? 0}</td><td>{(p.costo_stock ?? ((p.cantidad||0)*(p.precio_u||0))).toFixed(2)}</td></tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
            <div ref={scatterRef} className="panel fade-in" style={{minHeight:260, display:'flex', flexDirection:'column'}}>
              <div className="panel-title">Scatter Cant vs Precio</div>
              <div style={{flex:1, minHeight:0}}>
                {!analytics && <div style={{padding:12, fontSize:12, opacity:.6}}>Cargando...</div>}
                {analytics && analytics.scatter && (
                  <ScatterChart data={analytics.scatter.map(p=>({ x: p.cantidad||0, y: p.precio_u||0 }))} />
                )}
              </div>
            </div>
          </div>
          <div className="grid cols-2" style={{display:'grid', gap:20, gridTemplateColumns:'repeat(auto-fit,minmax(420px,1fr))'}}>
            <div ref={alertasRef} className="panel" style={{overflow:'hidden'}}>
              <div className="panel-title" style={{marginBottom:8}}>Alertas de stock</div>
              <div className="table-wrapper">
                <table className="table-pro compact striped">
                  <thead>
                    <tr><th>SKU</th><th>Nombre</th><th>Stock</th><th>Mínimo</th></tr>
                  </thead>
                  <tbody>
                    {alertas.slice(0,8).map(r => (
                      <tr key={r.product._id} className="row-selectable">
                        <td>{r.product.sku}</td>
                        <td>{r.product.name}</td>
                        <td>{r.stock}</td>
                        <td>{r.product.minStock}</td>
                      </tr>
                    ))}
                    {!loading && alertas.length===0 && <tr><td colSpan={4} style={{textAlign:'center', padding:'18px 8px', color:'var(--muted)'}}>Sin alertas</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="panel" style={{overflow:'hidden'}}>
              <div className="panel-title" style={{marginBottom:8}}>Top ventas</div>
              <div className="placeholder" style={{padding:'12px 4px'}}>Tabla (placeholder)</div>
            </div>
          </div>

          {/* Nuevas gráficas adicionales */}
          <div className="grid" style={{display:'grid', gap:20, gridTemplateColumns:'repeat(auto-fit,minmax(340px,1fr))'}}>
            <div className="panel fade-in" style={{minHeight:260, display:'flex', flexDirection:'column'}}>
              <div className="panel-title">Distribución Cantidades</div>
              <div style={{flex:1,minHeight:0}}>
                {!analytics && <div style={{padding:12, fontSize:12, opacity:.6}}>Cargando...</div>}
                {analytics?.qtyBuckets && <QuantityBucketsChart data={analytics.qtyBuckets} />}
              </div>
            </div>
            <div className="panel fade-in" style={{minHeight:260, display:'flex', flexDirection:'column'}}>
              <div className="panel-title">Estado MinStock</div>
              <div style={{flex:1,minHeight:0}}>
                {!analytics && <div style={{padding:12, fontSize:12, opacity:.6}}>Cargando...</div>}
                {analytics?.minStockStatus && <MinStockStatusPie data={analytics.minStockStatus} />}
              </div>
            </div>
            <div className="panel fade-in" style={{minHeight:260, display:'flex', flexDirection:'column'}}>
              <div className="panel-title">Top 5 Share Valor</div>
              <div style={{flex:1,minHeight:0,display:'flex',alignItems:'center',justifyContent:'center'}}>
                {analytics && <TopValueShareGauge share={analytics.topValueShare} />}
                {!analytics && <div style={{padding:12, fontSize:12, opacity:.6}}>Cargando...</div>}
              </div>
            </div>
          </div>
        </>
      )}

      {tab === 'Movimientos' && (
        <div className="panel fade-in" style={{overflow:'hidden'}}>
          <div className="panel-title" style={{marginBottom:8}}>Movimientos recientes</div>
          <div className="table-wrapper">
            <table className="table-pro compact striped">
              <thead>
                <tr><th>Fecha</th><th>Producto</th><th>Cantidad</th></tr>
              </thead>
              <tbody>
                {movs.map(m => (
                  <tr key={m.id}>
                    <td><span className={`status ${m.t}`} style={{marginRight:6}}><span className="dot" />{m.t==='in'?'IN':'OUT'}</span>{m.dt.toLocaleString()}</td>
                    <td>{m.txt}</td>
                    <td>{m.q}</td>
                  </tr>
                ))}
                {!loading && movs.length===0 && <tr><td colSpan={3} style={{textAlign:'center', padding:'16px 8px'}}>Sin movimientos</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// Simple BarChart component (pure SVG)
function BarChart({ data=[] }) {
  const max = Math.max(1, ...data.map(d=>d.value));
  const barW = 28;
  const gap = 12;
  const height = 160;
  const width = data.length * (barW + gap) + gap;
  return (
    <div style={{overflow:'auto', padding:8}}>
      <svg width={width} height={height+30} role="img" aria-label="Bar chart">
        {data.map((d,i)=>{
          const h = (d.value / max) * height;
          return (
            <g key={i} transform={`translate(${gap + i*(barW+gap)}, ${height - h})`}>
              <rect width={barW} height={h} rx={4} fill="var(--primary)" fillOpacity={0.8} />
              <title>{`${d.label}: ${d.value.toFixed ? d.value.toFixed(2) : d.value}`}</title>
              <text x={barW/2} y={h+12} textAnchor="middle" fontSize={10} fill="currentColor" transform={`translate(0,0)`}>{d.label.slice(0,6)}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function PieChart({ data=[] }) {
  const total = data.reduce((a,b)=>a+b.value,0) || 1;
  const size = 180; const r = 70; const cx = size/2; const cy = size/2; const circ = 2*Math.PI*r;
  let acc = 0;
  const colors = ['#d22630','#e4572e','#f3a712','#669bbc','#136f63','#6a4c93','#219ebc','#ffb703'];
  return (
    <div style={{display:'flex', gap:12, padding:8, alignItems:'center'}}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Pie chart">
        {data.map((d,i)=>{
          const frac = d.value / total; const len = frac * circ; const dash = `${len} ${circ-len}`; const rot = (acc/total)*360; acc += d.value;
          return (
            <circle key={i} r={r} cx={cx} cy={cy} fill="none" stroke={colors[i%colors.length]} strokeWidth={32} strokeDasharray={dash} transform={`rotate(-90 ${cx} ${cy}) rotate(${rot} ${cx} ${cy})`} strokeLinecap="butt">
              <title>{`${d.label}: ${d.value} (${(frac*100).toFixed(1)}%)`}</title>
            </circle>
          );
        })}
      </svg>
      <div style={{display:'flex', flexDirection:'column', gap:4, fontSize:11, flexWrap:'wrap'}}>
        {data.slice(0,8).map((d,i)=> (
          <div key={i} style={{display:'flex', alignItems:'center', gap:6}}>
            <span style={{width:10, height:10, background:colors[i%colors.length], borderRadius:2}} />
            <span>{d.label} ({d.value})</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function ScatterChart({ data=[] }) {
  const maxX = Math.max(1,...data.map(d=>d.x));
  const maxY = Math.max(1,...data.map(d=>d.y));
  const padding = 28;
  const w = 300; const h = 200;
  return (
    <div style={{overflow:'auto', padding:8}}>
      <svg width={w} height={h} role="img" aria-label="Scatter plot">
        <rect x={0} y={0} width={w} height={h} fill="none" stroke="var(--border)" />
        {data.map((d,i)=>{
          const x = padding + (d.x / maxX) * (w - padding*1.4);
          const y = h - padding - (d.y / maxY) * (h - padding*1.4);
          return <circle key={i} cx={x} cy={y} r={4} fill="var(--primary)" fillOpacity={0.55}><title>{`Cant: ${d.x} Precio: ${d.y}`}</title></circle>;
        })}
        {/* Axes */}
        <line x1={padding} y1={h-padding} x2={w-padding/2} y2={h-padding} stroke="currentColor" strokeWidth={1} />
        <line x1={padding} y1={h-padding} x2={padding} y2={padding/2} stroke="currentColor" strokeWidth={1} />
        <text x={w/2} y={h-6} textAnchor="middle" fontSize={10}>Cantidad</text>
        <text x={12} y={padding/2} fontSize={10}>Precio</text>
      </svg>
    </div>
  );
}

// Quantity buckets bar chart
function QuantityBucketsChart({ data=[] }) {
  const mapped = data.map(d=>({ label: String(d._id), count: d.count, qty: d.qty, value: d.value }));
  const max = Math.max(1,...mapped.map(m=>m.count));
  const barW = 30; const gap = 14; const h = 150; const w = mapped.length * (barW+gap) + gap;
  return (
    <div style={{overflow:'auto', padding:8}}>
      <svg width={w} height={h+40} role="img" aria-label="Quantity buckets chart">
        {mapped.map((m,i)=>{
          const bh = (m.count / max) * h;
          return (
            <g key={i} transform={`translate(${gap + i*(barW+gap)}, ${h - bh})`}>
              <rect width={barW} height={bh} rx={4} fill="var(--accent)" fillOpacity={0.85} />
              <title>{`${m.label}: ${m.count} items / Qty ${m.qty} / Valor ${(m.value||0).toFixed(2)}`}</title>
              <text x={barW/2} y={bh+12} textAnchor="middle" fontSize={9}>{m.label.replace('>=','≥')}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// MinStock status pie (simple reuse of logic but custom colors)
function MinStockStatusPie({ data=[] }) {
  const map = data.map(d=>({ status:d._id, count:d.count }));
  const total = map.reduce((a,b)=>a+b.count,0) || 1;
  const size = 170; const r=65; const cx=size/2; const cy=size/2; const circ=2*Math.PI*r;
  let acc=0; const colorMap={bajo:'#d9534f', cerca:'#f0ad4e', ok:'#5cb85c', sin_min:'#6c757d'};
  return (
    <div style={{display:'flex',gap:12,alignItems:'center',padding:8}}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="MinStock status">
  {map.map((s)=>{ const frac=s.count/total; const len=frac*circ; const dash=`${len} ${circ-len}`; const rot=(acc/total)*360; acc+=s.count; return (
          <circle key={s.status} r={r} cx={cx} cy={cy} fill="none" stroke={colorMap[s.status]||'#999'} strokeWidth={30} strokeDasharray={dash} transform={`rotate(-90 ${cx} ${cy}) rotate(${rot} ${cx} ${cy})`}>
            <title>{`${s.status}: ${s.count} (${(frac*100).toFixed(1)}%)`}</title>
          </circle>
        );})}
        <text x={cx} y={cy+4} fontSize={14} textAnchor="middle" fill="currentColor">{total}</text>
      </svg>
      <div style={{display:'flex',flexDirection:'column',gap:4,fontSize:11}}>
        {map.map(s=> (
          <div key={s.status} style={{display:'flex',alignItems:'center',gap:6}}>
            <span style={{width:10,height:10,background:colorMap[s.status]||'#999',borderRadius:2}} />
            <span>{s.status} ({s.count})</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// Gauge style for top value share
function TopValueShareGauge({ share=0 }) {
  const size=180; const r=70; const cx=size/2; const cy=size/2; const full= Math.PI; // semi gauge
  const pct = Math.min(1, Math.max(0, share));
  const arcLen = pct * full;
  // Build path for gauge background and foreground using simple arcs
  const startX = cx - r;
  const startY = cy;
  const endX = cx + r;
  // Foreground end point
  const fgEndX = cx - r * Math.cos(arcLen);
  const fgEndY = cy - r * Math.sin(arcLen);
  return (
    <svg width={size} height={size/1.4} role="img" aria-label="Top value share gauge">
      <path d={`M ${startX} ${startY} A ${r} ${r} 0 0 1 ${endX} ${startY}`} stroke="#eee" strokeWidth={18} fill="none" />
      <path d={`M ${startX} ${startY} A ${r} ${r} 0 0 1 ${fgEndX} ${fgEndY}`} stroke="var(--primary)" strokeWidth={18} fill="none" strokeLinecap="round" />
      <text x={cx} y={cy+6} fontSize={20} textAnchor="middle" fontWeight="600">{(pct*100).toFixed(1)}%</text>
      <text x={cx} y={cy+26} fontSize={11} textAnchor="middle">Valor Top 5</text>
    </svg>
  );
}

// (Fin del archivo)

