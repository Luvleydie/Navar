import { useEffect, useMemo, useState } from 'react';
import { listInbound, listOutbound, getStock, listProducts, getTrends } from '../lib/api';

// No emojis here; placeholder for future icon usage if needed
function useAsync(fn, deps) {
  const [state, set] = useState({ loading: true, data: null, error: null });
  useEffect(() => {
    let alive = true;
    (async () => {
      set({ loading: true, data: null, error: null });
      try {
        const data = await fn();
        if (alive) set({ loading: false, data, error: null });
      } catch (e) {
        if (alive) set({ loading: false, data: null, error: e });
      }
    })();
    return () => { alive = false; };
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return state;
}

function buildDays(n = 14) {
  const days = [];
  const today = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    days.push({ key, label: d.toLocaleDateString(), date: d });
  }
  return days;
}

function scalePoints(values, width, height, pad = 24) {
  const max = Math.max(1, ...values);
  const stepX = (width - pad * 2) / (values.length - 1 || 1);
  const pts = values.map((v, i) => {
    const x = pad + i * stepX;
    const y = pad + (1 - v / max) * (height - pad * 2);
    return `${x},${y}`;
  });
  return { points: pts.join(' '), max };
}

export default function Charts() {
  const [daysN, setDaysN] = useState(14);
  const days = useMemo(() => buildDays(daysN), [daysN]);

  const inboundState = useAsync(() => listInbound(), []);
  const outboundState = useAsync(() => listOutbound(), []);
  const stockState = useAsync(() => getStock(), []);
  const productsState = useAsync(() => listProducts(''), []);
  const trendsState = useAsync(() => getTrends(daysN), [daysN]);

  const lineData = useMemo(() => {
    // Prefer server-side trends if available
    if (trendsState.data && trendsState.data.in && trendsState.data.out) {
      return { inVals: trendsState.data.in, outVals: trendsState.data.out };
    }
    const base = Object.fromEntries(days.map(d => [d.key, 0]));
    const sumByDay = (arr) => {
      const map = { ...base };
      (arr || []).forEach(m => {
        const dt = new Date(m.date || m.createdAt);
        const k = dt.toISOString().slice(0, 10);
        if (map[k] !== undefined) map[k] += Number(m.quantity || 0);
      });
      return days.map(d => map[d.key]);
    };
    const inVals = sumByDay(inboundState.data || []);
    const outVals = sumByDay(outboundState.data || []);
    return { inVals, outVals };
  }, [days, inboundState.data, outboundState.data, trendsState.data]);

  const topStock = useMemo(() => {
    const s = (stockState.data || []).slice().sort((a,b)=> (b.stock||0) - (a.stock||0)).slice(0,5);
    return s.map(r => ({ label: r.product?.sku || 'N/A', value: r.stock || 0 }));
  }, [stockState.data]);

  const byCategory = useMemo(() => {
    const map = {};
    (productsState.data || []).forEach(p => {
      const k = p.category || 'Sin categoría';
      map[k] = (map[k] || 0) + 1;
    });
    const arr = Object.entries(map).map(([label, value]) => ({ label, value }));
    const total = arr.reduce((a,b)=>a+b.value,0) || 1;
    return { arr, total };
  }, [productsState.data]);

  const width = 520, height = 220;
  const inScaled = scalePoints(lineData.inVals || [], width, height);
  const outScaled = scalePoints(lineData.outVals || [], width, height);

  const [hover, setHover] = useState(null); // {i, x, y, inVal, outVal, label}
  const handleMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const pad = 24;
    const stepX = (width - pad * 2) / ((lineData.inVals?.length || 1) - 1 || 1);
    const mx = e.clientX - rect.left;
    let i = Math.round((mx - pad) / stepX);
    i = Math.max(0, Math.min((lineData.inVals?.length || 1) - 1, i));
    const inVal = lineData.inVals?.[i] || 0;
    const outVal = lineData.outVals?.[i] || 0;
    const x = pad + i * stepX;
    const max = Math.max(1, ...(lineData.inVals||[]), ...(lineData.outVals||[]));
    const scaleY = (v) => pad + (1 - v / max) * (height - pad * 2);
    const yIn = scaleY(inVal);
    const yOut = scaleY(outVal);
    setHover({ i, x, yIn, yOut, inVal, outVal, label: days[i]?.label || '' });
  };
  const handleLeave = () => setHover(null);

  return (
    <div className="page">
      <div className="panel" style={{marginBottom:12}}>
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
          <div className="panel-title">Gráfica de movimientos ({daysN} días)</div>
          <div className="chips">
            {[7,14,30].map(n => (
              <button key={n} className={`chip ${daysN===n?'active':''}`} onClick={()=>setDaysN(n)}>{n} días</button>
            ))}
          </div>
        </div>
        <div className="chart-card">
          {(inboundState.loading || outboundState.loading) ? 'Cargando...' : (
            <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="line-chart" onMouseMove={handleMove} onMouseLeave={handleLeave}>
              <rect x="0" y="0" width={width} height={height} rx="8" className="chart-bg" />
              <polyline points={inScaled.points} className="line in" />
              <polyline points={outScaled.points} className="line out" />
              {hover && (
                <g>
                  <line x1={hover.x} y1={8} x2={hover.x} y2={height-8} className="guide" />
                  <circle cx={hover.x} cy={hover.yIn} r="4" className="dot in" />
                  <circle cx={hover.x} cy={hover.yOut} r="4" className="dot out" />
                </g>
              )}
              <g className="legend">
                <circle cx="24" cy="20" r="5" className="in" />
                <text x="36" y="24">Entradas</text>
                <circle cx="120" cy="20" r="5" className="out" />
                <text x="132" y="24">Salidas</text>
              </g>
            </svg>
          )}
          {hover && (
            <div className="chart-tooltip" style={{left: Math.min(width-140, Math.max(8, hover.x+12)), top: 8}}>
              <div className="label">{hover.label}</div>
              <div className="row"><span className="dot in"/> Entradas: <b>{hover.inVal}</b></div>
              <div className="row"><span className="dot out"/> Salidas: <b>{hover.outVal}</b></div>
            </div>
          )}
        </div>
      </div>

      <div className="grid2">
        <div className="panel">
          <div className="panel-title">Top stock por producto</div>
          <div className="chart-card">
            {stockState.loading ? 'Cargando...' : (
              <div className="bars">
                {topStock.map((item, i) => (
                  <div key={i} className="bar-row">
                    <div className="bar-label">{item.label}</div>
                    <div className="bar-track">
                      <div className="bar-fill" style={{width: `${Math.min(100, (item.value / (topStock[0]?.value||1)) * 100)}%`}} />
                    </div>
                    <div className="bar-value">{item.value}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="panel">
          <div className="panel-title">Productos por categoría</div>
          <div className="chart-card" style={{display:'grid',placeItems:'center'}}>
            {productsState.loading ? 'Cargando...' : (
              <svg width="220" height="220" viewBox="0 0 220 220" className="donut-chart">
                <circle cx="110" cy="110" r="90" className="donut-bg" />
                {(() => {
                  let start = 0; const r = 90; const c = 2*Math.PI*r;
                  return byCategory.arr.map((s, i) => {
                    const frac = s.value / byCategory.total; const len = frac * c;
                    const el = (
                      <circle key={i} cx="110" cy="110" r={r} className={`slice s${(i%6)+1}`}
                        strokeDasharray={`${len} ${c-len}`} strokeDashoffset={-start} />
                    );
                    start += len; return el;
                  });
                })()}
                <text x="110" y="110" textAnchor="middle" dominantBaseline="central" className="donut-label">{byCategory.total}</text>
              </svg>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

