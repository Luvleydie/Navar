import { useState } from 'react';
import { forgotPassword } from '../lib/api';

export default function Forgot(){
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [resetUrl, setResetUrl] = useState('');

  async function onSubmit(e){
    e.preventDefault(); setError('');
    try {
      const res = await forgotPassword(email);
      setDone(true);
      setResetUrl(res.resetUrl || '');
    } catch {
      setError('No se pudo enviar el correo. Intenta más tarde.');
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
            <p>Recupera el acceso a tu cuenta</p>
          </div>
        </div>
        <div className="auth-panel">
          <div className="form-head">
            <h2 className="title">Olvidé mi contraseña</h2>
            <p className="subtitle">Te enviaremos un enlace para restablecerla</p>
          </div>
          {done ? (
            <div className="alert success" role="status" style={{display:'grid',gap:8}}>
              <div>Si existe una cuenta con ese correo, hemos enviado instrucciones para restablecer la contraseña.</div>
              {resetUrl && (
                <div style={{fontSize:12, color:'var(--muted)'}}>En desarrollo: puedes usar directamente este enlace: <a className="link" href={resetUrl}>{resetUrl}</a></div>
              )}
              <div><a className="link" href="/login">Volver al login</a></div>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="auth-form" noValidate>
              {error && <div className="alert error" role="alert">{error}</div>}
              <div className="field">
                <label>Email*</label>
                <input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} required />
              </div>
              <button className="btn-solid w-full" type="submit">Enviar enlace</button>
              <p className="swap">¿La recordaste? <a href="/login" className="link">Volver a iniciar sesión</a></p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
