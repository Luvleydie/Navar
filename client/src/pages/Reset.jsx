import { useEffect, useState } from 'react';
import { resetPassword } from '../lib/api';

export default function Reset(){
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  useEffect(()=>{
    const sp = new URLSearchParams(window.location.search);
    setToken(sp.get('token') || '');
  },[]);

  async function onSubmit(e){
    e.preventDefault(); setError('');
    if (!token) return setError('Enlace inválido');
    if (!password || password.length < 6) return setError('La contraseña debe tener al menos 6 caracteres');
    if (password !== confirm) return setError('Las contraseñas no coinciden');
    try {
      await resetPassword(token, password);
      setDone(true);
    } catch {
      setError('No se pudo restablecer la contraseña. El enlace puede haber expirado.');
    }
  }

  return (
    <div className="auth-page fade-in auth-page--modern">
      <div className="auth-card auth-card--split">
        <div className="auth-media">
          <div className="auth-media-overlay" />
          <img src="/Hero_navar.jpg" alt="Hero almacén" className="auth-media-img" loading="lazy" />
          <div className="auth-media-caption">
            <h1>Navar</h1>
            <p>Restablecer contraseña</p>
          </div>
        </div>
        <div className="auth-panel">
          <div className="form-head">
            <h2 className="title">Elige una nueva contraseña</h2>
            <p className="subtitle">Usa el enlace que enviamos a tu correo</p>
          </div>
          {done ? (
            <div className="alert success" role="status" style={{display:'grid',gap:8}}>
              <div>Tu contraseña ha sido actualizada correctamente.</div>
              <div><a className="link" href="/login">Ir a iniciar sesión</a></div>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="auth-form" noValidate>
              {error && <div className="alert error" role="alert">{error}</div>}
              <div className="field">
                <label>Nueva contraseña*</label>
                <input type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} required />
              </div>
              <div className="field">
                <label>Confirmar contraseña*</label>
                <input type="password" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} required />
              </div>
              <button className="btn-solid w-full" type="submit">Restablecer</button>
              <p className="swap">¿Recordaste tu contraseña? <a href="/login" className="link">Volver al login</a></p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
