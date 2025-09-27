import { useEffect, useState } from 'react';
import Ctx from './_ctx';
export { Ctx as AuthContext }; // re-export for hooks

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token'));

  useEffect(() => {
    if (token) localStorage.setItem('token', token); else localStorage.removeItem('token');
  }, [token]);

  function normalizeUser(u){
    if(!u) return u;
    try {
      const updatedAt = u.updatedAt || u.updated_at;
      if (u.avatar && typeof u.avatar === 'string') {
        const isAbsolute = /^https?:\/\//i.test(u.avatar);
        let final = u.avatar;
        if (!isAbsolute && u.avatar.startsWith('/uploads/')) {
          // Siempre forzamos host del backend para evitar depender del puerto dev (5173/5174)
          const base = 'http://localhost:4000';
          final = base + u.avatar;
        }
        // Remove any stale ?v= if file name already has unique timestamp part
        // Our filenames are avatar_<id>_<ts>.ext so query param is optional; keep param only when not present
        if (/avatar_\w+_\w+\./.test(final)) {
          // If there is already a ?v= we leave it; else append one for stronger bust
          if (updatedAt && !/[?&]v=/.test(final)) {
            const sep = final.includes('?') ? '&' : '?';
            final = `${final}${sep}v=${new Date(updatedAt).getTime()}`;
          }
        } else if (updatedAt && !/[?&]v=/.test(final)) {
          const sep = final.includes('?') ? '&' : '?';
          final = `${final}${sep}v=${new Date(updatedAt).getTime()}`;
        }
        return { ...u, avatar: final };
      }
    } catch { /* ignore */ }
    return u;
  }

  // Load current user when a token is present
  useEffect(() => {
    let ignore = false;
    async function load() {
  try { if (token) { const r = await fetch('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } }); if (!ignore && r.ok) { const u = await r.json(); setUser(normalizeUser(u)); } } }
  catch { /* ignore failed load */ }
    }
    load();
    return () => { ignore = true; };
  }, [token]);

  async function call(path, opts={}){
    const headers = { ...(opts.body instanceof FormData ? {} : { 'Content-Type':'application/json' }), ...(token?{Authorization:`Bearer ${token}`}:{}) };
    const res = await fetch(path, { headers, ...opts });
    if (!res.ok) throw new Error(await res.text());
    const ct = res.headers.get('content-type')||''; return ct.includes('json')? res.json(): res.text();
  }

  const api = {
  async login(email, password){ const r = await call('/api/auth/login',{method:'POST',body:JSON.stringify({email,password})}); setToken(r.token); setUser(normalizeUser(r.user)); },
  async register(name,email,password){ const r = await call('/api/auth/register',{method:'POST',body:JSON.stringify({name,email,password})}); setToken(r.token); setUser(normalizeUser(r.user)); },
  async googleLogin(idToken){ const r = await call('/api/auth/google',{method:'POST',body:JSON.stringify({idToken})}); setToken(r.token); setUser(normalizeUser(r.user)); },
  async me(){ const r = await call('/api/auth/me'); setUser(normalizeUser(r)); },
  async updateMe(data){
    const r = await call('/api/auth/me',{method:'PUT',body:JSON.stringify(data)});
    // Mezclar con usuario previo para no perder campos (ej: avatar) si backend omite alguno
    setUser(u => normalizeUser({ ...(u||{}), ...(r||{}) }));
  },
    async uploadAvatar(file){
      const fd = new FormData(); fd.append('avatar', file);
      console.log('[uploadAvatar] iniciando subida', file?.name, file?.size);
      const res = await fetch('/api/profile/avatar', { method: 'POST', headers: { ...(token?{Authorization:`Bearer ${token}`}:{}) }, body: fd });
      if (!res.ok) { console.warn('[uploadAvatar] fallo respuesta', res.status); throw new Error(await res.text()); }
      const { user: u } = await res.json();
      console.log('[uploadAvatar] respuesta usuario', u);
      const nu = normalizeUser(u);
      console.log('[uploadAvatar] usuario normalizado', nu);
      setUser(nu); return nu;
    },
    logout(){ setToken(null); setUser(null); },
  };

  const value = { user, token, ...api };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
