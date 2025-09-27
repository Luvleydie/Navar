import { useEffect, useMemo, useState } from 'react';
import MetricTile from './MetricTile.jsx';
import Spinner from './Spinner.jsx';
import {
  SparklesIcon,
  ArchiveBoxIcon,
  BanknotesIcon,
  ExclamationTriangleIcon,
  NoSymbolIcon,
  MapPinIcon,
  PrinterHeroIcon,
  DocumentDuplicateIcon,
  ArrowTrendingUpIcon,
} from './icons/heroicons.jsx';
import { getStorageLocationDetails } from '../lib/api.js';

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
  if (value === null || value === undefined || Number.isNaN(value)) return '0%';
  return `${(Number(value) * 100).toFixed(1)}%`;
}

function formatCoverage(value) {
  if (value === null || value === undefined) return '—';
  const pct = Math.max(0, Math.min(2, Number(value)));
  if (!Number.isFinite(pct)) return '—';
  return `${Math.round(pct * 100)}%`;
}

function usePrefersReducedMotion() {
  const [prefers, setPrefers] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setPrefers(mq.matches);
    update();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', update);
      return () => mq.removeEventListener('change', update);
    }
    if (typeof mq.addListener === 'function') {
      mq.addListener(update);
      return () => mq.removeListener(update);
    }
    return undefined;
  }, []);

  return prefers;
}

const severityLabels = {
  sin_stock: 'Sin stock',
  bajo: 'Bajo mínimo',
  cerca: 'Cerca del mínimo',
  ok: 'Saludable',
};

const severityTone = {
  sin_stock: 'tone-danger',
  bajo: 'tone-warning',
  cerca: 'tone-alert',
  ok: 'tone-success',
};

const sortOptions = [
  { key: 'value', label: 'Mayor valor' },
  { key: 'qty', label: 'Más unidades' },
  { key: 'risk', label: 'Mayor riesgo' },
];

export default function WarehouseInsights({
  insights,
  filters = {},
  loading = false,
  onPrintLocation,
  printingLocation,
}) {
  const summary = insights?.summary || {};
  const locations = insights?.byLocation || [];
  const zones = insights?.byZone || [];
  const [sortKey, setSortKey] = useState('value');
  const [activeLocation, setActiveLocation] = useState('');
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [copied, setCopied] = useState(false);
  const prefersReducedMotion = usePrefersReducedMotion();

  const filtersKey = useMemo(() => JSON.stringify(filters || {}), [filters]);

  useEffect(() => {
    setActiveLocation('');
    setDetail(null);
    setDetailError('');
  }, [filtersKey]);

  useEffect(() => {
    if (!activeLocation) {
      setDetail(null);
      setDetailError('');
      setDetailLoading(false);
      return undefined;
    }

    let cancelled = false;
    setDetailLoading(true);
    setDetailError('');
    getStorageLocationDetails({ ...(filters || {}), location: activeLocation })
      .then((data) => {
        if (cancelled) return;
        setDetail(data);
      })
      .catch((err) => {
        if (cancelled) return;
        setDetailError(err?.message || 'No se pudo cargar el detalle de la ubicación.');
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeLocation, filtersKey, reloadKey, filters]);

  useEffect(() => {
    if (!copied) return undefined;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);

  const orderedLocations = useMemo(() => {
    if (!Array.isArray(locations)) return [];
    const list = [...locations];
    switch (sortKey) {
      case 'qty':
        list.sort((a, b) => (b.qty - a.qty) || (b.value - a.value));
        break;
      case 'risk':
        list.sort((a, b) => {
          const score = (entry) => {
            const zero = Number(entry.zeroStock || 0);
            const low = Number(entry.lowStock || 0);
            return (zero * 3) + (low * 2) + Math.min(Number(entry.items || 0), 1);
          };
          return score(b) - score(a) || (b.value - a.value);
        });
        break;
      case 'value':
      default:
        list.sort((a, b) => (b.value - a.value) || (b.qty - a.qty));
        break;
    }
    return list;
  }, [locations, sortKey]);

  const severityBreakdown = detail?.severity || { sin_stock: 0, bajo: 0, cerca: 0, ok: 0 };
  const detailItems = detail?.items || [];
  const highlightLocation = detail?.location || activeLocation;
  const canPrintDetail = Boolean(detail?.printableSkus?.length);

  async function copySkus() {
    if (!detailItems.length || typeof navigator === 'undefined') return;
    try {
      await navigator.clipboard.writeText(detailItems.map((item) => item.sku).join('\n'));
      setCopied(true);
    } catch (err) {
      console.warn('No se pudieron copiar los SKU', err); // eslint-disable-line no-console
    }
  }

  function toggleLocation(loc) {
    if (!loc?.location) return;
    setActiveLocation((prev) => {
      if (prev === loc.location) {
        return '';
      }
      setReloadKey((key) => key + 1);
      return loc.location;
    });
  }

  function retryDetail() {
    setDetailError('');
    setReloadKey((key) => key + 1);
  }

  return (
    <div
      className={`panel warehouse-insights${prefersReducedMotion ? ' reduce-motion' : ''}`}
      aria-live="polite"
    >
      <div className="panel-title accent-title">
        <SparklesIcon size={18} aria-hidden="true" />
        <span>Salud del almacén</span>
      </div>
      <p className="panel-subtitle">Monitorea tu inventario con una visualización más expresiva y táctil.</p>
      <div className="insights-metrics">
        <MetricTile icon={SparklesIcon} label="SKU filtrados" value={loading ? '…' : formatNumber(summary.items)} loading={loading} />
        <MetricTile icon={ArchiveBoxIcon} label="Unidades totales" value={loading ? '…' : formatNumber(summary.qty)} loading={loading} />
        <MetricTile icon={BanknotesIcon} label="Valor inventario" value={loading ? '…' : formatCurrency(summary.value)} loading={loading} />
        <MetricTile icon={ExclamationTriangleIcon} label="SKU bajo mínimo" value={loading ? '…' : formatNumber(summary.lowStock)} loading={loading} color="#b45309" />
        <MetricTile icon={NoSymbolIcon} label="SKU sin stock" value={loading ? '…' : formatNumber(summary.zeroStock)} loading={loading} color="#7f1d1d" />
        <MetricTile icon={MapPinIcon} label="Ubicaciones activas" value={loading ? '…' : formatNumber(summary.locationsCount)} loading={loading} color="#047857" />
      </div>

      <div className="insights-controls" aria-label="Configuración de tabla">
        <span className="controls-label">Ordenar ubicaciones por</span>
        <div className="segmented">
          {sortOptions.map((option) => (
            <button
              key={option.key}
              type="button"
              className={`segmented-option${sortKey === option.key ? ' is-active' : ''}`}
              onClick={() => setSortKey(option.key)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="insights-layout">
        <section className="insights-section">
          <header className="section-header">
            <div className="section-heading">
              <span className="section-icon" aria-hidden="true">
                <ArrowTrendingUpIcon size={18} />
              </span>
              <div>
                <h3>Top ubicaciones por valor</h3>
                <p>Prioriza las posiciones con más impacto económico y riesgo operativo.</p>
              </div>
            </div>
          </header>
          <div className="insights-table-wrapper" role="region" aria-live="polite">
            <table className="insights-table">
              <thead>
                <tr>
                  <th>Ubicación</th>
                  <th>Zona</th>
                  <th>SKU</th>
                  <th>Unidades</th>
                  <th>Valor</th>
                  <th>% Valor</th>
                  <th>Bajo mín.</th>
                  <th>Sin stock</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr>
                    <td colSpan={9} className="table-empty">Calculando distribución…</td>
                  </tr>
                )}
                {!loading && orderedLocations.length === 0 && (
                  <tr>
                    <td colSpan={9} className="table-empty">No hay ubicaciones para el filtro actual.</td>
                  </tr>
                )}
                {!loading && orderedLocations.map((loc) => {
                  const isActive = highlightLocation === loc.location;
                  const printDisabled = !onPrintLocation || printingLocation === loc.location;
                  return (
                    <tr key={loc.location} className={isActive ? 'is-active' : ''}>
                      <td>
                        <button
                          type="button"
                          className="cell-main"
                          onClick={() => toggleLocation(loc)}
                          aria-expanded={isActive}
                        >
                          <span className="cell-title">
                            <span className="cell-icon" aria-hidden="true"><MapPinIcon size={15} /></span>
                            {loc.location}
                          </span>
                          <span className="cell-sub">Promedio por SKU: {formatCurrency(loc.avgValue)}</span>
                          <span className="cell-bar" style={{ width: `${Math.min(100, Math.max(5, (loc.valueShare || 0) * 100))}%` }} />
                        </button>
                      </td>
                      <td>{loc.zone}</td>
                      <td>{formatNumber(loc.items)}</td>
                      <td>{formatNumber(loc.qty)}</td>
                      <td>{formatCurrency(loc.value)}</td>
                      <td>{formatPercent(loc.valueShare)}</td>
                      <td>
                        <span className={loc.lowStock > 0 ? 'badge tone-warning' : 'badge tone-neutral'}>
                          {formatNumber(loc.lowStock)}
                        </span>
                      </td>
                      <td>
                        <span className={loc.zeroStock > 0 ? 'badge tone-danger' : 'badge tone-neutral'}>
                          {formatNumber(loc.zeroStock)}
                        </span>
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="btn-soft btn-xs"
                            onClick={() => onPrintLocation?.(loc)}
                            disabled={printDisabled}
                          >
                            <PrinterHeroIcon size={14} aria-hidden="true" />
                            {printingLocation === loc.location ? 'Generando…' : 'Imprimir códigos'}
                          </button>
                          <button
                            type="button"
                            className="btn-link btn-xs"
                            onClick={() => toggleLocation(loc)}
                            aria-label={`Ver detalle de ${loc.location}`}
                          >
                            {isActive ? 'Cerrar detalle' : 'Ver detalle'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
        <section className="insights-section">
          <header className="section-header">
            <div className="section-heading">
              <span className="section-icon" aria-hidden="true">
                <MapPinIcon size={18} />
              </span>
              <div>
                <h3>Mapa de zonas</h3>
                <p>Evalúa la concentración de valor y riesgos por bloque.</p>
              </div>
            </div>
          </header>
          <ul className="zone-list">
            {(!zones || zones.length === 0) && (
              <li className="zone-empty">Sin datos suficientes.</li>
            )}
            {zones && zones.map((zone) => (
              <li key={zone.zone} className="zone-item">
                <div className="zone-head">
                  <span className="zone-name">{zone.zone}</span>
                  <span className="zone-value">{formatCurrency(zone.value)}</span>
                </div>
                <div className="zone-meta">
                  <span>{formatNumber(zone.locations)} ubicaciones</span>
                  <span>{formatNumber(zone.qty)} unidades</span>
                  <span>{formatPercent(zone.valueShare)} del valor</span>
                </div>
                <div className="zone-bar">
                  <span
                    className="zone-bar-fill"
                    style={{ width: `${Math.min(100, Math.max(4, zone.valueShare * 100))}%` }}
                  />
                </div>
                {(zone.lowStock > 0 || zone.zeroStock > 0) && (
                  <div className="zone-alerts">
                    {zone.lowStock > 0 && <span className="badge tone-warning">{formatNumber(zone.lowStock)} bajo mín.</span>}
                    {zone.zeroStock > 0 && <span className="badge tone-danger">{formatNumber(zone.zeroStock)} sin stock</span>}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>

      {(activeLocation || detailLoading) && (
        <aside className={`location-detail${detail ? ' is-open' : ''}${detailLoading ? ' is-loading' : ''}`} aria-live="assertive">
          <header className="location-detail__header">
            <div>
              <span className="chip chip-strong">{detail?.location || activeLocation}</span>
              <span className="chip">Zona {detail?.zone || '—'}</span>
              {detail && (
                <span className="chip chip-muted">Participación: {formatPercent(detail.valueShare)}</span>
              )}
            </div>
            <div className="location-detail__actions">
              {canPrintDetail && (
                <button
                  type="button"
                  className="btn-soft btn-xs"
                  onClick={() => onPrintLocation?.({ location: detail.location })}
                  disabled={!onPrintLocation || printingLocation === detail?.location}
                >
                  <PrinterHeroIcon size={14} aria-hidden="true" />
                  {printingLocation === detail?.location ? 'Generando…' : 'Imprimir ubicación'}
                </button>
              )}
              <button type="button" className="btn-ghost btn-xs" onClick={() => setActiveLocation('')}>
                Cerrar
              </button>
            </div>
          </header>
          {detailError && (
            <div className="location-detail__error">
              <p>{detailError}</p>
              <button type="button" className="btn-link btn-xs" onClick={retryDetail}>Reintentar</button>
            </div>
          )}
          {detailLoading && !detail && (
            <div className="location-detail__loading">
              <Spinner size="lg" />
              <span>Preparando detalle…</span>
            </div>
          )}
          {!detailLoading && detail && (
            <div className="location-detail__content">
              <div className="detail-metrics">
                <div className="detail-metric">
                  <span className="metric-label">SKU en la ubicación</span>
                  <strong className="metric-value">{formatNumber(detail.totals?.items)}</strong>
                </div>
                <div className="detail-metric">
                  <span className="metric-label">Unidades totales</span>
                  <strong className="metric-value">{formatNumber(detail.totals?.qty)}</strong>
                </div>
                <div className="detail-metric">
                  <span className="metric-label">Valor estimado</span>
                  <strong className="metric-value">{formatCurrency(detail.totals?.value)}</strong>
                </div>
                <div className="detail-metric">
                  <span className="metric-label">Sugerencia reposición</span>
                  <strong className="metric-value">{formatNumber(detail.totals?.recommended)}</strong>
                </div>
              </div>
              <div className="detail-body">
                <section className="severity-panel">
                  <h4>Termómetro de salud</h4>
                  <ul className="severity-list">
                    {['sin_stock', 'bajo', 'cerca', 'ok'].map((key) => {
                      const count = severityBreakdown[key] || 0;
                      if (count === 0 && key === 'ok') return null;
                      return (
                        <li key={key} className={`severity-item ${severityTone[key] || ''}`}>
                          <div className="severity-head">
                            <span>{severityLabels[key]}</span>
                            <strong>{formatNumber(count)}</strong>
                          </div>
                          <div className="severity-bar">
                            <span
                              className="severity-bar-fill"
                              style={{ width: `${Math.min(100, Math.max(4, (count / Math.max(detail.totals?.items || 1, 1)) * 100))}%` }}
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
                <section className="sku-panel">
                  <header className="sku-panel__header">
                    <h4>SKU destacados</h4>
                    <div className="sku-panel__actions">
                  <button type="button" className="btn-link btn-xs" onClick={copySkus} disabled={!detailItems.length}>
                        <DocumentDuplicateIcon size={14} aria-hidden="true" />
                        {copied ? 'Copiado' : 'Copiar SKU'}
                      </button>
                      <span className="hint">Margen seguridad: {Math.round((detail.bufferMultiplier || 0) * 100)}%</span>
                    </div>
                  </header>
                  <ul className="sku-list">
                    {detailItems.slice(0, 8).map((item) => (
                      <li key={item.sku} className={`sku-item severity-${item.severity}`}>
                        <div className="sku-head">
                          <span className="sku-code">{item.sku}</span>
                          <span className={`badge ${severityTone[item.severity] || 'tone-neutral'}`}>
                            {severityLabels[item.severity] || '—'}
                          </span>
                        </div>
                        <div className="sku-name" title={item.name}>{item.name}</div>
                        <dl className="sku-meta">
                          <div>
                            <dt>Stock</dt>
                            <dd>{formatNumber(item.qty)}</dd>
                          </div>
                          <div>
                            <dt>Mínimo</dt>
                            <dd>{formatNumber(item.minStock)}</dd>
                          </div>
                          <div>
                            <dt>Reponer</dt>
                            <dd>{formatNumber(item.recommended)}</dd>
                          </div>
                          <div>
                            <dt>Cobertura</dt>
                            <dd>{formatCoverage(item.coverage)}</dd>
                          </div>
                        </dl>
                      </li>
                    ))}
                    {detailItems.length === 0 && (
                      <li className="sku-empty">Sin productos coincidentes.</li>
                    )}
                  </ul>
                </section>
              </div>
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
