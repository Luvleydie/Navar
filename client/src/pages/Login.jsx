/* global google */
import { useEffect, useRef, useState } from 'react';
import useAuth from '../auth/useAuth';
import { useNavigate } from 'react-router-dom';

export default function Login(){
  const auth = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [remember, setRemember] = useState(false);
  const [gsiReady, setGsiReady] = useState(false);
  const [gsiError, setGsiError] = useState('');
  const googleDiv = useRef(null);

  async function onSubmit(e){
    e.preventDefault();
  try { await auth.login(email, password); nav('/dashboard'); } catch { setError('Credenciales inválidas'); }
  }

  useEffect(() => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (!clientId) { return; } // no error: usaremos fallback manual
    function render() {
      try {
        if (!window.google || !google.accounts?.id || !googleDiv.current) return;
        google.accounts.id.initialize({
          client_id: clientId,
          callback: async (resp) => {
            try { await auth.googleLogin(resp.credential); nav('/dashboard'); }
            catch { setError('No se pudo iniciar sesión con Google'); }
          },
          auto_select: false,
        });
        google.accounts.id.renderButton(googleDiv.current, { theme: 'outline', size: 'large', width: 280 });
        setGsiReady(true);
  } catch { setGsiError('Error inicializando Google'); }
    }
    if (!document.getElementById('google-gsi')) {
      const s = document.createElement('script');
      s.id = 'google-gsi';
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true; s.defer = true;
      s.onload = render;
      s.onerror = () => setGsiError('Error cargando script de Google');
      document.head.appendChild(s);
    } else { render(); }
  }, [auth, nav]);

  return (
    <div className="auth-page fade-in auth-page--modern">
      <div className="auth-card auth-card--split login-card">
        <div className="auth-media">
          <div className="auth-media-overlay" />
          <img src="/Hero_navar.jpg" alt="Hero almacén" className="auth-media-img" loading="lazy" />
          <div className="auth-media-caption">
            <h1>Navar</h1>
            <p>Gestión inteligente de inventario</p>
          </div>
        </div>
        <div className="auth-panel">
          <div className="form-head">
            <h2 className="title">Login</h2>
            <p className="subtitle">Ingresa con tus credenciales o usa Google</p>
          </div>
          <div className="gsi-container">
            {!import.meta.env.VITE_GOOGLE_CLIENT_ID && (
              <button type="button" className="btn-google" onClick={()=>setGsiError('Debes configurar VITE_GOOGLE_CLIENT_ID y GOOGLE_CLIENT_ID en los .env para usar Google Sign-In')}>
                <span className="gicon">G</span>
                <span>Continuar con Google</span>
              </button>
            )}
            {import.meta.env.VITE_GOOGLE_CLIENT_ID && !gsiReady && <div className="gsi-placeholder">Cargando Google…</div>}
            {gsiError && <div className="alert error" role="alert">{gsiError}</div>}
            <div ref={googleDiv} />
          </div>
          <div className="divider"><span>O continuar con email</span></div>
          {error && <div className="alert error" role="alert">{error}</div>}
          <form onSubmit={onSubmit} className="auth-form" noValidate>
            <div className="field">
              <label>Email*</label>
              <input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} required />
            </div>
            <div className="field">
              <label>Contraseña*</label>
              <input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required />
            </div>
            <div className="form-meta">
              <label className="remember"><input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)} /> Recuérdame</label>
              <a className="link" href="/forgot">¿Olvidaste tu contraseña?</a>
            </div>
            <button className="btn-solid w-full" type="submit">Ingresar</button>
            <p className="swap">¿No tienes cuenta? <a href="/register" className="link">Crear una cuenta</a></p>
          </form>
        </div>
      </div>
    </div>
  );
}
