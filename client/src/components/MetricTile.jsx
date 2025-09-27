import { useEffect, useState } from 'react';

export default function MetricTile({ label, value, delta, color, icon: Icon, loading = false, delay = 0 }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const timeout = setTimeout(() => setReady(true), Math.max(0, delay) * 1000);
    return () => clearTimeout(timeout);
  }, [delay]);

  return (
    <div
      className={`metric metric-enhanced${ready ? ' is-ready' : ''}${loading ? ' is-loading' : ''}`.trim()}
      style={{ '--metric-delay': `${delay}s`, '--metric-accent': color || undefined }}
    >
      <span className="metric-glow" aria-hidden="true" />
      {Icon && (
        <span className="metric-icon" style={color ? { color } : undefined} aria-hidden="true">
          <Icon size={20} />
        </span>
      )}
      <div className="label">{label}</div>
      <div className="value" style={color ? { color } : undefined}>{loading ? '…' : value}</div>
      {delta && <div className={`delta ${delta > 0 ? 'up' : 'down'}`}>{delta > 0 ? `+${delta}` : delta}</div>}
    </div>
  );
}
