import React, { useEffect, useState, useRef } from 'react';
import { Navigate } from 'react-router-dom';
import useAuth from '../auth/useAuth';
import { getProductsAnalytics } from '../lib/api';
import { BoxIcon, ChartBarIcon, LineChartIcon, TagIcon } from '../components/icons';

const STRINGS = {
  es: {
    title: 'Navar Almacén',
    subtitle: 'Control de inventario moderno, simple y potente. Métricas claras, operaciones rápidas y exportaciones avanzadas.',
    loading: 'Cargando métricas…',
    error: 'No se pudieron cargar métricas.',
    retry: 'Reintentar',
    quick: 'Accesos rápidos',
    linkOrders: 'Movimientos (Entradas/Salidas)',
    linkCharts: 'Gráficos Avanzados',
    linkLabels: 'Generar Etiquetas PDF',
    linkProfile: 'Perfil y Avatar',
    kpiProducts: 'Productos',
    kpiUnits: 'Stock Unidades',
    kpiValue: 'Valor Inventario',
    kpiTop: 'Top 5 Valor %',
    features: [
      { t:'Exportaciones inteligentes', d:'PDF de etiquetas en densidades adaptativas, rango de páginas y exclusiones para flujos logísticos reales.' },
      { t:'Búsqueda global', d:'Encuentra productos y movimientos al instante con coincidencia parcial.' },
      { t:'Undo contextual', d:'Reversa movimientos recientes con un click, reduciendo errores operativos.' },
      { t:'Seguridad básica lista', d:'Autenticación JWT y recuperación de contraseña con tokens expirables.' }
    ],
    langLabel: 'Idioma'
  },
  en: {
    title: 'Navar Warehouse',
    subtitle: 'Modern, simple and powerful inventory control. Clear metrics, fast ops and advanced exports.',
    loading: 'Loading metrics…',
    error: 'Metrics could not be loaded.',
    retry: 'Retry',
    quick: 'Quick links',
    linkOrders: 'Movements (In/Out)',
    linkCharts: 'Advanced Charts',
    linkLabels: 'Generate Labels PDF',
    linkProfile: 'Profile & Avatar',
    kpiProducts: 'Products',
    kpiUnits: 'Stock Units',
    kpiValue: 'Inventory Value',
    kpiTop: 'Top 5 Value %',
    features: [
      { t:'Smart exports', d:'Label PDFs with adaptive density, page ranges and exclusions for real operations.' },
      { t:'Global search', d:'Find products and movements instantly with partial matching.' },
      { t:'Contextual undo', d:'Rollback recent movements with a single click.' },
      { t:'Security basics ready', d:'JWT auth and password recovery with expirable tokens.' }
    ],
    langLabel: 'Language'
  }
};

export default function Home(){
  const auth = useAuth();
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);
  const [lang, setLang] = useState(()=> (typeof window!=='undefined' ? (localStorage.getItem('navar_lang')||'es') : 'es'));
  const [trend, setTrend] = useState(null);
  const featureRef = useRef(null);

  useEffect(() => { fetchAnalytics(); fetchTrend(); }, [lang]); // language change no altera data, solo re-render

  async function fetchAnalytics(){
    let active = true;
    setErr(null);
    try {
      setLoading(true);
      // cache simple en sessionStorage
      const cached = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('navar_analytics') : null;
      if(cached){ try { const parsed = JSON.parse(cached); setAnalytics(parsed); } catch {/* ignore */} }
      const data = await getProductsAnalytics();
      if(active){ setAnalytics(data); if(typeof sessionStorage!=='undefined'){ sessionStorage.setItem('navar_analytics', JSON.stringify(data)); } }
    } catch(e){ if(active) setErr(e.message); }
    finally { if(active) setLoading(false); }
    return () => { active = false; };
  }

  async function fetchTrend(){
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:4000/api'}/inventory/trends?days=14`);
      if(!res.ok) throw new Error('trend');
      const data = await res.json();
      setTrend(data);
    } catch {/* ignore */}
  }

  useEffect(()=>{ if(typeof localStorage!=='undefined') localStorage.setItem('navar_lang', lang); },[lang]);

  // Intersection reveal de feature cards
  useEffect(() => {
    const root = featureRef.current;
    if(!root) return;
    const cards = Array.from(root.querySelectorAll('.feature-card'));
    const obs = new IntersectionObserver(entries => {
      entries.forEach(en => { if(en.isIntersecting){ en.target.classList.add('reveal'); obs.unobserve(en.target); } });
    }, { threshold:.25 });
    cards.forEach(c => obs.observe(c));
    return () => obs.disconnect();
  }, [featureRef, lang]);

  const T = STRINGS[lang];
  const lowPct = analytics && analytics.total ? ((analytics.low / analytics.total) * 100).toFixed(1)+'%' : '-';
  const kpis = analytics ? [
    { label:T.kpiProducts, value: analytics.total, icon: <TagIcon size={18} aria-hidden /> },
    { label:T.kpiUnits, value: analytics.qty, icon: <BoxIcon size={18} aria-hidden /> },
    { label:T.kpiValue, value: formatMoney(analytics.value, lang), icon: <ChartBarIcon size={18} aria-hidden /> },
    { label:'Bajo mínimo', value: `${analytics.low} (${lowPct})`, icon: <LineChartIcon size={18} aria-hidden /> },
    { label:T.kpiTop, value: (analytics.topValueShare*100).toFixed(1)+'%', icon: <LineChartIcon size={18} aria-hidden /> }
  ] : [];

  // Forzar login: si no token redirigir
  if(!auth.token) return <Navigate to="/login" replace />;

  return (
    <div className="home-landing-minimal fade-in" role="main">
      <div className="hero-min">
        <div className="hero-content">
          <div style={{display:'flex', justifyContent:'space-between', alignItems:'flex-start', gap:20}}>
            <h1>{T.title}</h1>
            <div className="lang-switch" style={{display:'flex', gap:8, alignItems:'center'}}>
              <label style={{fontSize:12, fontWeight:600, textTransform:'uppercase', letterSpacing:.5}}>{T.langLabel}</label>
              <select value={lang} onChange={e=>setLang(e.target.value)} style={{padding:'6px 8px', border:'1px solid var(--border)', borderRadius:8}}>
                <option value="es">ES</option>
                <option value="en">EN</option>
              </select>
            </div>
          </div>
          <p>{T.subtitle}</p>
          <div className="hero-actions">
            <a href="/dashboard" className="btn-solid">Dashboard</a>
            <a href="/products" className="btn-ghost">{T.kpiProducts}</a>
            <a href="/labels" className="btn-ghost">Labels</a>
            <a href="/charts" className="btn-ghost">Charts</a>
          </div>
          <div className="home-kpis" aria-live="polite" style={{marginTop:40}}>
            {loading && <KpiSkeleton />}
            {err && <div style={{fontSize:13, color:'var(--danger)'}}>{T.error} <button className="btn-tonal" style={{marginLeft:8}} onClick={fetchAnalytics}>{T.retry}</button></div>}
            {!loading && !err && (
              <>
                <div className="kpi-grid">
                  {kpis.map(k => (
                    <div key={k.label} className="kpi-card" tabIndex={0} aria-label={`${k.label}: ${k.value}`}> 
                      <div className="kpi-icon">{k.icon}</div>
                      <div className="kpi-meta">
                        <div className="kpi-value">{k.value}</div>
                        <div className="kpi-label">{k.label}</div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="sparkline-wrapper" style={{marginTop:24}}>
                  {trend && <TrendSparkline trend={trend} />}
                </div>
              </>
            )}
          </div>
          <div className="home-quick-links" style={{marginTop:48}}>
            <h2 style={{margin:'0 0 14px', fontSize:18}}>{T.quick}</h2>
            <ul className="qlist">
              <li><a href="/orders">{T.linkOrders}</a></li>
              <li><a href="/charts">{T.linkCharts}</a></li>
              <li><a href="/labels">{T.linkLabels}</a></li>
              <li><a href="/profile">{T.linkProfile}</a></li>
            </ul>
          </div>
        </div>
        <div className="hero-visual" aria-hidden="true">
          <video className="hero-video" autoPlay muted loop playsInline>
            <source src="/hero.mp4" type="video/mp4" />
          </video>
          <div className="gradient-anim" />
          <div className="glass" />
          <div className="logo-mark">NA</div>
        </div>
      </div>
      <ExtraSection ref={featureRef} features={STRINGS[lang].features} />
    </div>
  );
}

function TrendSparkline({ trend }){
  const { days = [], in: inbound = [], out: outbound = [] } = trend || {};
  if(!days.length) return null;
  // construir puntos normalizados
  const maxVal = Math.max(...inbound, ...outbound, 1);
  const mkPath = (arr) => arr.map((v,i)=>{
    const x = (i/(arr.length-1))*100;
    const y = 40 - (v/maxVal)*40; // 40 height
    return `${i===0?'M':'L'}${x.toFixed(2)},${y.toFixed(2)}`;
  }).join(' ');
  const inPath = mkPath(inbound);
  const outPath = mkPath(outbound);
  const lastIn = inbound[inbound.length-1]||0;
  const lastOut = outbound[outbound.length-1]||0;
  return (
    <div className="trend-spark" aria-label="Tendencia últimos días" role="group">
      <div className="trend-head">
        <span className="trend-title">Movimientos 14d</span>
        <span className="trend-legend"><span className="dot in"/>In {lastIn} / <span className="dot out"/>Out {lastOut}</span>
      </div>
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="spark-svg" aria-hidden>
        <path d={outPath} className="out-line" />
        <path d={inPath} className="in-line" />
      </svg>
    </div>
  );
}

function formatMoney(v, lang='es'){
  if(v == null) return '-';
  const locale = lang === 'en' ? 'en-US' : 'es-MX';
  try { return new Intl.NumberFormat(locale, { style:'currency', currency:'MXN', maximumFractionDigits:0 }).format(v); } catch { return String(v); }
}

const KpiSkeleton = () => (
  <div className="kpi-grid">
    {Array.from({length:4}).map((_,i)=>(
      <div key={i} className="kpi-card skeleton">
        <div className="kpi-icon" />
        <div className="kpi-meta" style={{width:'100%'}}>
          <div className="sk-line" style={{width:'60%', height:16, marginBottom:6}} />
          <div className="sk-line" style={{width:'40%', height:10}} />
        </div>
      </div>
    ))}
  </div>
);

const ExtraSection = React.forwardRef(function ExtraSection({ features }, ref){
  return (
    <section className="home-extra" style={{marginTop:90, width:'100%'}} ref={ref}>
      <div className="extra-grid">
        {features.map(f => <Feature key={f.t} title={f.t} desc={f.d} />)}
      </div>
    </section>
  );
});

function Feature({ title, desc }){
  return (
    <div className="feature-card" tabIndex={0} aria-label={`${title}. ${desc}`}> 
      <h3>{title}</h3>
      <p>{desc}</p>
    </div>
  );
}

