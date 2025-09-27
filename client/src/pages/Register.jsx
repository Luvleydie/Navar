/* global google */
import { useEffect, useRef, useState } from 'react';
import useAuth from '../auth/useAuth';
import { useNavigate } from 'react-router-dom';

export default function Register(){
  const auth = useAuth();
  const nav = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [gsiReady, setGsiReady] = useState(false);
  const [gsiError, setGsiError] = useState('');
  const googleDiv = useRef(null);
  useEffect(() => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (!clientId) { return; }
    function render() {
      try {
        if (!window.google || !google.accounts?.id || !googleDiv.current) return;
        google.accounts.id.initialize({
          client_id: clientId,
          callback: async (resp) => {
            try { await auth.googleLogin(resp.credential); nav('/dashboard'); }
            catch { setError('No se pudo crear/iniciar sesión con Google'); }
          },
        });
        google.accounts.id.renderButton(googleDiv.current, { theme: 'outline', size: 'large', width: 280 });
        setGsiReady(true);
      } catch { setGsiError('Error inicializando Google'); }
    }
    if (!document.getElementById('google-gsi')) {
      const s = document.createElement('script');
      s.id = 'google-gsi'; s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.defer = true;
      s.onload = render; s.onerror = () => setGsiError('Error cargando script de Google');
      document.head.appendChild(s);
    } else { render(); }
  }, [auth, nav]);

  async function onSubmit(e){
    e.preventDefault();
  try { await auth.register(name, email, password); nav('/dashboard'); } catch { setError('No se pudo registrar'); }
  }

  return (
    <div className="auth-page fade-in auth-page--modern">
      <div className="auth-card auth-card--split register-card">
        <div className="auth-media">
          <div className="auth-media-overlay" />
          <img src="/Hero_navar.jpg" alt="Hero almacén" className="auth-media-img" loading="lazy" />
          <div className="auth-media-caption">
            <h1>Navar</h1>
            <p>Optimiza tu inventario</p>
          </div>
        </div>
        <div className="auth-panel">
          <div className="form-head">
            <h2 className="title">Crear cuenta</h2>
            <p className="subtitle">Comienza gratis en segundos</p>
          </div>
          <div className="gsi-container">
            {!import.meta.env.VITE_GOOGLE_CLIENT_ID && (
              <button type="button" className="btn-google" onClick={()=>setGsiError('Configura VITE_GOOGLE_CLIENT_ID y GOOGLE_CLIENT_ID para habilitar Google Sign-In')}>
                <span className="gicon">G</span>
                <span>Crear cuenta con Google</span>
              </button>
            )}
            {import.meta.env.VITE_GOOGLE_CLIENT_ID && !gsiReady && <div className="gsi-placeholder">Cargando Google…</div>}
            {gsiError && <div className="alert error" role="alert">{gsiError}</div>}
            <div ref={googleDiv} />
          </div>
          {error && <div className="alert error" role="alert">{error}</div>}
          <form onSubmit={onSubmit} className="auth-form" noValidate>
            <div className="field">
              <label>Nombre</label>
              <input value={name} onChange={e=>setName(e.target.value)} required />
            </div>
            <div className="field">
              <label>Email</label>
              <input type="email" value={email} onChange={e=>setEmail(e.target.value)} required />
            </div>
            <div className="field">
              <label>Contraseña</label>
              <input type="password" value={password} onChange={e=>setPassword(e.target.value)} required />
            </div>
            <label className="terms"><input type="checkbox" required /> Acepto los términos y políticas</label>
            <button className="btn-solid w-full" type="submit">Crear cuenta</button>
            <p className="swap">¿Ya tienes cuenta? <a href="/login" className="link">Inicia sesión</a></p>
          </form>
        </div>
      </div>
    </div>
  );
}
