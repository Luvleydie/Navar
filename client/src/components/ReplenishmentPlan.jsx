import MetricTile from './MetricTile.jsx';
import {
  ClipboardDocumentCheckIcon,
  ArchiveBoxIcon,
  BanknotesIcon,
  ArrowDownTrayIcon,
  PrinterHeroIcon,
} from './icons/heroicons.jsx';

function formatNumber(value) {
  if (value === null || value === undefined) return '0';
  return new Intl.NumberFormat('es-MX').format(Number(value) || 0);
}

function formatCurrency(value) {
  if (value === null || value === undefined) return '$0';
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function formatPercent(value) {
  if (value === null || value === undefined) return '0%';
  return `${(Number(value) * 100).toFixed(0)}%`;
}

function SeverityBadge({ severity, count }) {
  if (!count) return null;
  const toneClass = severity === 'sin_stock'
    ? 'tone-danger'
    : severity === 'bajo'
      ? 'tone-warning'
      : 'tone-info';
  const label = severity === 'sin_stock'
    ? 'Sin stock'
    : severity === 'bajo'
      ? 'Bajo mínimo'
      : 'Cerca del mínimo';
  return (
    <span className={`badge ${toneClass}`} title={label}>
      {label}: {formatNumber(count)}
    </span>
  );
}

export default function ReplenishmentPlan({
  plan,
  loading = false,
  buffer,
  onBufferChange,
  onExport,
  onPrintBarcodes,
}) {
  const items = plan?.items || [];
  const zoneSummary = plan?.summaryByZone || [];
  const counts = plan?.countsBySeverity || {};
  const bufferPercent = Math.round((Number(buffer) || 0) * 100);

  return (
    <div className="panel replenishment-plan" aria-live="polite">
      <div className="panel-title accent-title">
        <ClipboardDocumentCheckIcon size={18} aria-hidden="true" />
        <span>Plan de reposición</span>
      </div>
      <p className="panel-subtitle">Orquesta los pedidos recomendados con un control más visual.</p>
      <div className="plan-controls">
        <div className="plan-buffer">
          <label htmlFor="buffer-range">Margen de seguridad</label>
          <div className="buffer-input">
            <input
              id="buffer-range"
              type="range"
              min="0"
              max="50"
              step="5"
              value={bufferPercent}
              onChange={(e) => onBufferChange?.(Number(e.target.value) / 100)}
              aria-valuemin={0}
              aria-valuemax={50}
              aria-valuenow={bufferPercent}
              aria-label="Margen de seguridad para reposición"
            />
            <span>{bufferPercent}%</span>
          </div>
        </div>
        <div className="plan-actions">
          <button
            type="button"
            className="btn-outline btn-sm"
            onClick={onExport}
            disabled={loading || items.length === 0}
          >
            <ArrowDownTrayIcon size={15} aria-hidden="true" />
            Exportar PDF
          </button>
          <button
            type="button"
            className="btn-soft btn-sm"
            onClick={onPrintBarcodes}
            disabled={loading || items.length === 0}
          >
            <PrinterHeroIcon size={15} aria-hidden="true" />
            Imprimir códigos
          </button>
        </div>
      </div>

      <div className="plan-metrics">
        <MetricTile icon={ClipboardDocumentCheckIcon} label="SKU priorizados" value={loading ? '…' : formatNumber(plan?.listed || 0)} loading={loading} />
        <MetricTile icon={ArchiveBoxIcon} label="Unidades sugeridas" value={loading ? '…' : formatNumber(plan?.totalRecommendedQty || 0)} loading={loading} />
        <MetricTile icon={BanknotesIcon} label="Valor estimado" value={loading ? '…' : formatCurrency(plan?.estimatedCost || 0)} loading={loading} />
        <div className="plan-badges" aria-hidden={loading}>
          <SeverityBadge severity="sin_stock" count={counts.sin_stock} />
          <SeverityBadge severity="bajo" count={counts.bajo} />
          <SeverityBadge severity="cerca" count={counts.cerca} />
        </div>
      </div>

      <div className="plan-table-wrapper" role="region">
        <table className="plan-table">
          <thead>
            <tr>
              <th>Prioridad</th>
              <th>SKU</th>
              <th>Descripción</th>
              <th>Ubicación</th>
              <th>Stock</th>
              <th>Mínimo</th>
              <th>Sugerido</th>
              <th>Costo est.</th>
              <th>Cobertura</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={9} className="table-empty">Calculando plan de reposición…</td>
              </tr>
            )}
            {!loading && items.length === 0 && (
              <tr>
                <td colSpan={9} className="table-empty">No hay SKU que requieran acción con los filtros actuales.</td>
              </tr>
            )}
            {!loading && items.map((item) => (
              <tr key={item.id} className={`severity-${item.severity}`}>
                <td><span className={`badge priority ${item.severity}`}>{item.severityLabel}</span></td>
                <td>{item.sku}</td>
                <td>{item.name}</td>
                <td>
                  <div className="cell-main">
                    <span className="cell-title">{item.location}</span>
                    <span className="cell-sub">Zona {item.zone}</span>
                  </div>
                </td>
                <td>{formatNumber(item.qty)}</td>
                <td>{formatNumber(item.minStock)}</td>
                <td className="highlight">{formatNumber(item.recommended)}</td>
                <td>{formatCurrency(item.estimatedCost)}</td>
                <td>{item.coverage === null ? '—' : formatPercent(item.coverage)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="plan-zones">
        <h4>Concentración por zona</h4>
        {(!zoneSummary || zoneSummary.length === 0) && (
          <p className="zone-empty">No hay zonas con reposición priorizada.</p>
        )}
        {zoneSummary && zoneSummary.length > 0 && (
          <ul className="zone-list">
            {zoneSummary.map((zone) => (
              <li key={zone.zone} className="zone-item">
                <div className="zone-head">
                  <span className="zone-name">{zone.zone}</span>
                  <span className="zone-value">{formatCurrency(zone.estimatedCost)}</span>
                </div>
                <div className="zone-meta">
                  <span>{formatNumber(zone.items)} SKU</span>
                  <span>{formatNumber(zone.recommendedQty)} unidades</span>
                  <span>{formatNumber(zone.critical)} críticos</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
