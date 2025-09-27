import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import useAuth from '../auth/useAuth';
import { globalSearch } from '../lib/api';
import { SearchIcon, ChartBarIcon, LineChartIcon, OrdersIcon, BoxIcon, TagIcon, SunIcon, MoonIcon, UserIcon, LogoutIcon, ChevronsRightIcon, ChevronsLeftIcon, ChevronRightIcon } from './icons/index.jsx';

export default function Layout({ children }) {
  const loc = useLocation();
  const nav = useNavigate();
  const publicRoutes = ['/login','/register','/'];
  const isPublic = publicRoutes.includes(loc.pathname);
  const auth = useAuth();
  const [dark, setDark] = useState(()=> (typeof window !== 'undefined' ? localStorage.getItem('navar_theme') === 'dark' : false));

  useEffect(()=>{
    if (dark) { document.body.classList.add('theme-dark'); localStorage.setItem('navar_theme','dark'); }
    else { document.body.classList.remove('theme-dark'); localStorage.setItem('navar_theme','light'); }
  }, [dark]);
  const [collapsed, setCollapsed] = useState(()=> (typeof window !== 'undefined' ? localStorage.getItem('navar_sidebar') === 'collapsed' : false));
  useEffect(()=>{ if(collapsed) localStorage.setItem('navar_sidebar','collapsed'); else localStorage.setItem('navar_sidebar','expanded'); },[collapsed]);

  // Global search (only in private routes)
  const [q, setQ] = useState('');
  const [results, setResults] = useState({ products: [], movements: [] });
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);
  useEffect(() => {
    if (!q || isPublic) { setResults({ products: [], movements: [] }); return; }
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const data = await globalSearch(q);
        setResults(data);
      } catch { /* ignore */ }
      finally { setLoading(false); }
    }, 250);
    return () => clearTimeout(t);
  }, [q, isPublic]);
  useEffect(() => {
    const onDoc = (e) => {
      if (!boxRef.current) return;
      if (!boxRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('click', onDoc);
    return () => document.removeEventListener('click', onDoc);
  }, []);

  // Compose shell classes. When route is public (home, login, register) we switch to a single-column grid
  const shellClass = `app-shell ${isPublic ? 'public-shell' : ''} ${!isPublic && collapsed ? 'sidebar-collapsed' : ''}`.replace(/\s+/g,' ').trim();

  return (
    <div className={shellClass} style={{alignItems:'stretch'}}>
      {!isPublic && (
      <aside className={`sidebar ${collapsed?'compact':''}`}>
        {collapsed ? (
          <div style={{display:'flex',flexDirection:'column',alignItems:'center',gap:6}}>
            <div className="brand brand-compact" style={{display:'flex',alignItems:'center',justifyContent:'center',padding:4,background:'transparent'}}>
              <img src="/Logo_navar.jpg" alt="Navar" style={{width:34,height:34,borderRadius:10,objectFit:'cover'}}/>
            </div>
            <button onClick={()=>setCollapsed(false)} className="btn-ghost sidebar-toggle" style={{width:44,height:44,display:'flex',alignItems:'center',justifyContent:'center',padding:0}} title="Expandir"><ChevronsRightIcon /></button>
          </div>
        ) : (
          <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8}}>
            <div className="brand" style={{display:'flex',alignItems:'center',gap:8,flex:1,justifyContent:'flex-start'}}>
              <img src="/Logo_navar.jpg" alt="Navar" style={{width:36,height:36,borderRadius:10,objectFit:'cover'}}/>
              <span>Navar</span>
            </div>
            <button onClick={()=>setCollapsed(true)} className="btn-ghost sidebar-toggle" style={{fontSize:16,width:40,height:40,display:'flex',alignItems:'center',justifyContent:'center',padding:0,marginLeft:4}} title="Colapsar"><ChevronsLeftIcon /></button>
          </div>
        )}
        <nav style={{marginTop:12}}>
          {!collapsed && <div style={{fontSize:11,letterSpacing:'.6px',opacity:.6,padding:'4px 12px',fontWeight:700}}>GENERAL</div>}
          <NavLink to="/dashboard" end><ChartBarIcon className="hover-lift" size={18} /> <span>Dashboard</span></NavLink>
          <NavLink to="/charts"><LineChartIcon className="hover-lift" size={18} /> <span>Gráficas</span></NavLink>
          {!collapsed && <div style={{fontSize:11,letterSpacing:'.6px',opacity:.6,padding:'10px 12px 4px',fontWeight:700}}>OPERACIÓN</div>}
          <NavLink to="/orders"><OrdersIcon className="hover-lift" size={18} /> <span>Órdenes</span></NavLink>
          <NavLink to="/products"><BoxIcon className="hover-lift" size={18} /> <span>Productos</span></NavLink>
          <NavLink to="/labels"><TagIcon className="hover-lift" size={18} /> <span>Etiquetas</span></NavLink>
        </nav>
        {!collapsed && <div className="sidebar-footer">v1.0 • Inventarios</div>}
      </aside>)}
  <main className="content" style={{minWidth:0}}>
        <header className="topbar">
          {!isPublic ? (
            <div ref={boxRef} style={{position:'relative', flex:1, maxWidth:520}}>
              <span style={{position:'absolute', left:12, top:'50%', transform:'translateY(-50%)', color:'var(--muted)'}}><SearchIcon size={16} aria-hidden="true"/></span>
              <input
                placeholder="Buscar productos o movimientos..."
                value={q}
                onChange={(e)=>{ setQ(e.target.value); setOpen(true); }}
                onFocus={()=> setOpen(true)}
                onKeyDown={(e)=>{ if(e.key==='Enter'&& q){ setOpen(false); nav(`/products?q=${encodeURIComponent(q)}`); }}}
                style={{paddingLeft:34}}
              />
              {open && (q || loading) && (
                <div className="search-popover" style={{position:'absolute', top:'100%', left:0, right:0, background:'var(--surface)', border:'1px solid var(--border)', borderRadius:12, marginTop:6, boxShadow:'var(--shadow)', zIndex:50, padding:'8px'}}>
                  {loading && <div style={{padding:8, fontSize:13, color:'var(--muted)'}}>Buscando…</div>}
                  {!loading && !results.products.length && !results.movements.length && (
                    <div style={{padding:8, fontSize:13, color:'var(--muted)'}}>Sin resultados</div>
                  )}
                  {!loading && results.products.length > 0 && (
                    <div style={{padding:'6px 6px 2px', fontSize:11, fontWeight:700, color:'var(--muted)'}}>PRODUCTOS</div>
                  )}
                  {!loading && results.products.map((p, i) => (
                    <button key={`p-${i}`} className="item" onClick={()=>{ setOpen(false); nav(`/products?q=${encodeURIComponent(q)}`); }}
                      style={{display:'flex', gap:8, alignItems:'center', width:'100%', textAlign:'left', padding:'8px 10px', borderRadius:8, border:'1px solid transparent'}}
                      onMouseEnter={(e)=> e.currentTarget.style.background='var(--surface-2)'}
                      onMouseLeave={(e)=> e.currentTarget.style.background='transparent'}>
                      <span style={{fontWeight:700}}>{p.sku || 'SKU'}</span>
                      <span style={{flex:1, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>{p.name || p.articulo}</span>
                      <span style={{fontSize:12, color:'var(--muted)'}}>{p.location || p.ubicacion}</span>
                    </button>
                  ))}
                  {!loading && results.movements.length > 0 && (
                    <div style={{padding:'10px 6px 2px', fontSize:11, fontWeight:700, color:'var(--muted)'}}>MOVIMIENTOS</div>
                  )}
                  {!loading && results.movements.map((m, i) => (
                    <button key={`m-${i}`} className="item" onClick={()=>{ setOpen(false); nav('/orders'); }}
                      style={{display:'flex', gap:8, alignItems:'center', width:'100%', textAlign:'left', padding:'8px 10px', borderRadius:8, border:'1px solid transparent'}}
                      onMouseEnter={(e)=> e.currentTarget.style.background='var(--surface-2)'}
                      onMouseLeave={(e)=> e.currentTarget.style.background='transparent'}>
                      <span style={{fontWeight:700}}>{m.type}</span>
                      <span style={{flex:1, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>{m.product?.sku || ''} {m.product?.name || m.product?.articulo || ''}</span>
                      <span style={{fontSize:12, color:'var(--muted)'}}>ref: {m.reference || '—'}</span>
                    </button>
                  ))}
                  {!loading && (results.products.length>0 || results.movements.length>0) && (
                    <div style={{display:'flex', justifyContent:'space-between', paddingTop:6, gap:8}}>
                      <button className="ghost" onClick={()=>{ setOpen(false); nav(`/products?q=${encodeURIComponent(q)}`); }}>Ver todos en Productos <span aria-hidden><ChevronRightIcon size={14}/></span></button>
                      <button className="ghost" onClick={()=>{ setOpen(false); nav(`/labels?q=${encodeURIComponent(q)}`); }}>Ver en Etiquetas <span aria-hidden><ChevronRightIcon size={14}/></span></button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div style={{flex:1}} />
          )}
          <div className="user">
            <button onClick={()=>setDark(d=>!d)} className="ghost" style={{marginRight:8}} title="Cambiar tema">{dark ? <SunIcon className="pulse"/> : <MoonIcon className="pulse"/>}</button>
            {auth?.user ? (
              <>
                {auth.user?.avatar ? (
                  <img src={auth.user.avatar} alt="avatar" style={{width:28,height:28,borderRadius:8,objectFit:'cover',marginRight:8}} />
                ) : (
                  <div style={{width:28,height:28,borderRadius:8,background:'#e2e8f0',display:'inline-flex',alignItems:'center',justifyContent:'center',fontSize:12,fontWeight:700,color:'#334155',marginRight:8}}>
                    {(auth.user?.name||'U').slice(0,1)}
                  </div>
                )}
                <span>{auth.user.name}</span>
                <NavLink className="ghost" to="/profile" style={{marginLeft:4}}><UserIcon size={16} className="hover-lift"/> Perfil</NavLink>
                <button className="secondary" style={{marginLeft:4}} onClick={()=>{ auth.logout(); nav('/'); }}><LogoutIcon size={16} className="hover-lift"/> Salir</button>
              </>
            ) : (
              <>
                <NavLink className="ghost" to="/login"><UserIcon size={16} className="hover-lift"/> Ingresar</NavLink>
                <NavLink className="primary" to="/register" style={{marginLeft:4}}><UserIcon size={16} className="hover-lift"/> Registro</NavLink>
              </>
            )}
          </div>
        </header>
        <section className="page">{children}</section>
      </main>
    </div>
  );
}

