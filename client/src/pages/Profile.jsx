import { useEffect, useState, useRef } from 'react';
import useAuth from '../auth/useAuth';

// Versión simplificada: sólo botón para cambiar foto + campo nombre.
// El avatar se guarda vía /api/profile/avatar y no se muestra ni edita la URL.

export default function Profile(){
  const auth = useAuth();
  const fileInputRef = useRef(null);
  const objectUrlRef = useRef(null);

  const [name, setName] = useState(auth.user?.name || '');
  const [localFile, setLocalFile] = useState(null); // File nuevo
  const [preview, setPreview] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  // version local ya no necesario porque ahora AuthContext añade ?v=updatedAt
  const [removeRequested, setRemoveRequested] = useState(false);

  // Sincronizar nombre si cambia usuario global y no estamos editando
  useEffect(() => {
    if (auth.user && auth.user.name !== name) setName(auth.user.name || '');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth.user?.name]);

  useEffect(() => { if (!auth.user && auth.token) auth.me(); }, [auth]);

  function openFileDialog(){ fileInputRef.current?.click(); }

  function revoke(){ if (objectUrlRef.current){ URL.revokeObjectURL(objectUrlRef.current); objectUrlRef.current = null; } }

  function handleFileChange(e){
    const f = e.target.files?.[0];
    setError('');
    revoke();
    if (!f){ setLocalFile(null); setPreview(''); return; }
    const maxSize = 2 * 1024 * 1024; // 2MB
    if (!f.type.startsWith('image/')) { setError('El archivo debe ser una imagen.'); return; }
    if (f.size > maxSize) { setError('La imagen supera 2MB.'); return; }
    objectUrlRef.current = URL.createObjectURL(f);
    setLocalFile(f);
    setPreview(objectUrlRef.current);
    // Si el usuario antes había marcado eliminar, ya no aplica porque seleccionó una nueva
    setRemoveRequested(false);
  }

  function handleReset(){
    revoke();
    setLocalFile(null);
    setPreview('');
    setName(auth.user?.name || '');
    setError('');
    setRemoveRequested(false);
  }

  async function handleSave(e){
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      console.log('[Profile] handleSave start', { removeRequested, hasLocalFile: !!localFile, currentAvatar: auth.user?.avatar });
      // 1. Eliminar avatar sólo si se solicitó Y no hay un archivo nuevo pendiente
      if (removeRequested && !localFile) {
        await auth.updateMe({ name, avatar: '' });
        console.log('[Profile] avatar cleared via updateMe');
      } else {
        // 2. Subir avatar si hay archivo nuevo
        if (localFile){
          setUploading(true);
          try {
            await auth.uploadAvatar(localFile); // backend setea user.avatar y AuthContext añade cache bust
            console.log('[Profile] uploadAvatar success');
            revoke();
            setLocalFile(null);
            setPreview('');
          } catch { setError('Error al subir la imagen.'); }
          finally { setUploading(false); }
        }
        // 3. Actualizar sólo nombre (sin enviar avatar para no sobreescribir)
        await auth.updateMe({ name });
        console.log('[Profile] updateMe (name only) success');
      }
      setError('');
      setRemoveRequested(false);
    } catch {
      setError('No se pudo guardar cambios.');
      console.warn('[Profile] handleSave error');
    } finally {
      setSaving(false);
      console.log('[Profile] handleSave end', { finalAvatar: auth.user?.avatar });
    }
  }

  if (!auth.token) return <div className="page"><div className="panel">Inicia sesión para editar tu perfil.</div></div>;

  const currentAvatar = auth.user?.avatar || '';
  const live = preview || currentAvatar;
  const firstLetter = (auth.user?.name || 'U').trim().charAt(0).toUpperCase();

  return (
    <div className="page">
      <div className="profile-layout">
        <aside className="profile-side card-surface elev-2">
          <div className="profile-avatar-block">
            <div className="avatar-xl avatar-static" aria-label="Avatar actual">
              {live ? <img src={live} alt="avatar" /> : firstLetter}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              style={{ display:'none' }}
              onChange={handleFileChange}
            />
            <div className="avatar-inline-actions" style={{marginTop:'10px', display:'flex', gap:'8px', flexWrap:'wrap', justifyContent:'center'}}>
              <button type="button" className="btn-solid btn-sm" onClick={openFileDialog} disabled={saving || uploading}>Cambiar foto</button>
              {preview && <button type="button" className="btn-ghost btn-sm" onClick={handleReset} disabled={saving || uploading}>Cancelar</button>}
              {currentAvatar && !preview && !removeRequested && <button type="button" className="btn-ghost btn-sm" onClick={()=>setRemoveRequested(true)} disabled={saving || uploading}>Eliminar</button>}
              {removeRequested && !preview && <button type="button" className="btn-soft btn-sm" onClick={()=>setRemoveRequested(false)} disabled={saving || uploading}>Deshacer eliminar</button>}
            </div>
            {preview && <div className="preview-badge">Preview</div>}
            {removeRequested && !preview && <div className="preview-badge danger">Se eliminará</div>}
          </div>
        </aside>
        <main className="profile-main card-surface elev-2">
          <header className="panel-head">
            <div className="left">
              <h3>Perfil</h3>
              <span className="badge info"><span className="status-dot"/> Editable</span>
            </div>
          </header>
          <form className="profile-form" onSubmit={handleSave}>
            <div className="form-row">
              <label>Nombre</label>
              <input value={name} onChange={e=>setName(e.target.value)} placeholder="Nombre" />
            </div>
            {preview && !error && <div className="help-text">Pulsa Guardar para aplicar la nueva foto.</div>}
            {removeRequested && !preview && <div className="help-text">Al guardar se quitará tu foto de perfil.</div>}
            {error && <div className="error-text" style={{marginTop:'4px'}}>{error}</div>}
            <div className="actions-row" style={{marginTop:'14px'}}>
              <button className="btn-solid" type="submit" disabled={saving || uploading}>{(saving||uploading)? 'Guardando...' : 'Guardar cambios'}</button>
              <button type="button" className="btn-ghost" onClick={handleReset} disabled={(saving||uploading) && !preview}>Restablecer</button>
            </div>
          </form>
        </main>
      </div>
    </div>
  );
}
