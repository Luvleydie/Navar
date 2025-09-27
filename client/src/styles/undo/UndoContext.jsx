import { useCallback, useEffect, useRef, useState } from 'react';
import UndoCtx from './ctx';

export default function UndoProvider({ children }){
  const [action, setAction] = useState(null); 
  const timer = useRef(null);

  function clearTimer(){ if(timer.current){ clearTimeout(timer.current); timer.current = null; } }

  function push(a){
    clearTimer();
    setAction(a);
    // auto-expire in 8s
    timer.current = setTimeout(()=> setAction(null), 8000);
  }

  const perform = useCallback(async () => {
    if(!action) return;
    clearTimer();
    try { await action.run(); } finally { setAction(null); }
  }, [action]);

  useEffect(()=>{
    function onKey(e){
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault(); perform();
      }
    }
    window.addEventListener('keydown', onKey);
    return ()=> window.removeEventListener('keydown', onKey);
  }, [action, perform]);

  return (
    <UndoCtx.Provider value={{ push, available: !!action, perform }}>
      {children}
      {action && (
        <div style={{position:'fixed',bottom:16,left:'50%',transform:'translateX(-50%)',background:'#111827',color:'#fff',padding:'10px 14px',borderRadius:10,boxShadow:'0 10px 30px rgba(0,0,0,.18)',display:'flex',gap:12,alignItems:'center',zIndex:9999}}>
          <span>{action.label || 'Acción realizada'}</span>
          <button onClick={perform} style={{background:'#6b3df2',color:'#fff',border:'0',padding:'6px 10px',borderRadius:8,cursor:'pointer'}}>Deshacer (Ctrl+Z)</button>
        </div>
      )}
    </UndoCtx.Provider>
  );
}
