import { useCallback, useEffect, useRef, useState } from 'react';
import UndoCtx from './ctx';

export default function UndoProvider({ children }) {
  const [action, setAction] = useState(null);
  const timer = useRef(null);

  function clearTimer() { if (timer.current) { clearTimeout(timer.current); timer.current = null; } }

  function push(a) {
    clearTimer();
    setAction(a);
    timer.current = setTimeout(() => setAction(null), 8000);
  }

  const perform = useCallback(async () => {
    if (!action) return;
    clearTimer();
    try { await action.run(); } finally { setAction(null); }
  }, [action]);

  useEffect(() => {
    function onKey(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault(); perform();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [action, perform]);

  return (
    <UndoCtx.Provider value={{ push, available: !!action, perform }}>
      {children}
      {action && (
        <div className="undo-toast">
          <span>{action.label || 'Acción realizada'}</span>
          <button onClick={perform} className="undo-btn">Deshacer (Ctrl+Z)</button>
        </div>
      )}
    </UndoCtx.Provider>
  );
}
