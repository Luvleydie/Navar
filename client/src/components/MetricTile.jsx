export default function MetricTile({ label, value, delta, color, loading=false, delay=0 }) {
  return (
    <div className="metric fade-in" style={{animationDelay:`${delay}s`, ...(color?{['--metric-color'] : color}:{})}}>
      <div className="label">{label}</div>
      <div className="value" style={color?{color}:{}}>{loading ? '…' : value}</div>
      {delta && <div className={`delta ${delta>0?'up':'down'}`}>{delta>0?`+${delta}`:delta}</div>}
    </div>
  );
}
