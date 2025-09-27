import React, { useMemo } from 'react';
import { SparklesIcon, PrinterHeroIcon, ArrowDownTrayIcon, DocumentDuplicateIcon, XMarkIcon, MapPinIcon } from './icons/heroicons.jsx';

function normalizeLocation(value) {
  if (!value) return 'SIN UBICACIÓN';
  const trimmed = String(value).trim();
  return trimmed.length ? trimmed : 'SIN UBICACIÓN';
}

export default function BarcodeBatchPanel({
  items = [],
  onToggle,
  onClear,
  onPrint,
  onDownload,
  onCopy,
  onPreview,
  busyExport = false,
  busyCopy = false,
  busyPrint = false,
}) {
  const stats = useMemo(() => {
    const summary = {
      totalQty: 0,
      totalValue: 0,
      locations: new Set(),
    };
    items.forEach((item) => {
      const qty = Number(item?.cantidad ?? 0);
      const price = Number(item?.precio_u ?? 0);
      summary.totalQty += Number.isFinite(qty) ? qty : 0;
      summary.totalValue += (Number.isFinite(qty) ? qty : 0) * (Number.isFinite(price) ? price : 0);
      summary.locations.add(normalizeLocation(item?.location || item?.ubicacion));
    });
    return {
      totalQty: summary.totalQty,
      totalValue: summary.totalValue,
      locations: summary.locations.size,
    };
  }, [items]);

  const currencyFormatter = useMemo(() => new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    maximumFractionDigits: 2,
  }), []);

  if (!items.length) return null;

  const maxVisible = 6;
  const hiddenCount = items.length - maxVisible;

  return (
    <aside className="barcode-selection-panel" role="complementary" aria-label="Lote de etiquetas seleccionado" aria-live="polite">
      <header className="barcode-selection-panel__header">
        <div className="barcode-selection-panel__title">
          <span className="icon-wrapper" aria-hidden="true">
            <SparklesIcon size={18} />
          </span>
          <div>
            <strong>{items.length} producto{items.length === 1 ? '' : 's'} listos para etiquetar</strong>
            <p>
              {stats.totalQty} unidad{stats.totalQty === 1 ? '' : 'es'} · {currencyFormatter.format(stats.totalValue)} · {stats.locations} ubicación{stats.locations === 1 ? '' : 'es'}
            </p>
          </div>
        </div>
        <div className="barcode-selection-panel__header-actions">
          <button type="button" className="btn-ghost btn-sm" onClick={onClear}>
            Vaciar
          </button>
        </div>
      </header>

      <div className="barcode-selection-panel__chips" role="list">
        {items.slice(0, maxVisible).map((item) => {
          const location = normalizeLocation(item.location || item.ubicacion);
          const label = item.name || item.articulo || item.sku;
          return (
            <div key={item._id} role="listitem" className="barcode-selection-panel__chip">
              <button
                type="button"
                className="chip-main"
                onClick={() => onPreview && onPreview(item)}
                title={`Previsualizar ${label}`}
              >
                <span className="chip-label">{label}</span>
                <span className="chip-meta"><MapPinIcon size={12} aria-hidden="true" /> {location}</span>
              </button>
              <button
                type="button"
                className="chip-remove"
                onClick={(event) => { event.stopPropagation(); onToggle && onToggle(item); }}
                aria-label={`Quitar ${label} del lote`}
              >
                <XMarkIcon size={14} />
              </button>
            </div>
          );
        })}
        {hiddenCount > 0 && (
          <div className="barcode-selection-panel__chip" role="listitem">
            <span className="chip-main chip-count">+{hiddenCount} más</span>
          </div>
        )}
      </div>

      <div className="barcode-selection-panel__actions" role="group" aria-label="Acciones rápidas de etiquetas">
        <button
          type="button"
          className="btn-tonal"
          onClick={onPrint}
          disabled={busyPrint}
        >
          <PrinterHeroIcon size={18} aria-hidden="true" />
          {busyPrint ? 'Preparando…' : 'Imprimir lote'}
        </button>
        <button
          type="button"
          className="btn-outline"
          onClick={onDownload}
          disabled={busyExport}
        >
          <ArrowDownTrayIcon size={18} aria-hidden="true" />
          {busyExport ? 'Exportando…' : 'Resumen PDF'}
        </button>
        <button
          type="button"
          className="btn-ghost"
          onClick={onCopy}
          disabled={busyCopy}
        >
          <DocumentDuplicateIcon size={18} aria-hidden="true" />
          {busyCopy ? 'Copiando…' : 'Copiar JSON' }
        </button>
      </div>
    </aside>
  );
}
