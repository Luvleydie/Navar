import { useEffect, useMemo, useRef, useState } from 'react';
import JsBarcode from 'jsbarcode';
import jsPDF from 'jspdf';
import { buildLabelLines, buildLabelPayload, buildLabelTitle } from '../lib/labels';
import {
  XMarkIcon,
  DocumentDuplicateIcon,
  ArrowDownTrayIcon,
  PrinterHeroIcon,
  QrCodeIcon,
} from './icons/heroicons.jsx';
import { useToast } from './Toast';

export default function ProductLabelPreview({ product, onClose }) {
  const toast = useToast();
  const canvasRef = useRef(null);
  const dialogRef = useRef(null);
  const [copyState, setCopyState] = useState('');
  const [ready, setReady] = useState(false);
  const open = Boolean(product);

  const payload = useMemo(() => (product ? buildLabelPayload(product) : ''), [product]);
  const lines = useMemo(() => (product ? buildLabelLines(product) : []), [product]);
  const title = useMemo(() => (product ? buildLabelTitle(product) : ''), [product]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      setReady(false);
      return undefined;
    }
    const timer = setTimeout(() => setReady(true), 12);
    return () => {
      clearTimeout(timer);
      setReady(false);
    };
  }, [open]);

  useEffect(() => {
    if (open && dialogRef.current) {
      dialogRef.current.focus();
    }
  }, [open]);

  useEffect(() => {
    if (!open || !canvasRef.current || !payload) return;
    try {
      JsBarcode(canvasRef.current, payload, {
        format: 'code128',
        width: 1.6,
        height: 74,
        displayValue: false,
        margin: 0,
      });
    } catch (error) {
      // eslint-disable-next-line no-console
      console.warn('No se pudo renderizar el código de barras', error);
    }
  }, [open, payload]);

  useEffect(() => {
    if (!copyState) return undefined;
    const timeout = setTimeout(() => setCopyState(''), 2500);
    return () => clearTimeout(timeout);
  }, [copyState]);

  if (!open) return null;

  const handleDownloadPng = () => {
    if (!canvasRef.current || !product) return;
    const link = document.createElement('a');
    link.href = canvasRef.current.toDataURL('image/png');
    link.download = `etiqueta_${product.sku || product._id || 'producto'}.png`;
    link.click();
    toast.push('Etiqueta exportada como imagen PNG.');
  };

  const handleExportPdf = () => {
    if (!canvasRef.current || !product) return;
    const doc = new jsPDF({ unit: 'mm', format: 'a6', orientation: 'landscape' });
    const margin = 8;
    const pageW = doc.internal.pageSize.getWidth();
    const colW = pageW - margin * 2;
    const barcodeH = 26;
    const img = canvasRef.current.toDataURL('image/png');
    doc.setFontSize(12);
    doc.text(title, margin, margin, { maxWidth: colW });
    doc.addImage(img, 'PNG', margin, margin + 4, colW, barcodeH);
    doc.setFontSize(9);
    lines.forEach((line, idx) => {
      doc.text(line, margin, margin + 4 + barcodeH + 6 + idx * 4, { maxWidth: colW });
    });
    doc.save(`etiqueta_${product.sku || product._id || 'producto'}.pdf`);
    toast.push('PDF individual generado.');
  };

  const handleCopyPayload = async () => {
    if (!payload) return;
    try {
      await navigator.clipboard.writeText(payload);
      setCopyState('copiado');
      toast.push('Información del código copiada al portapapeles.');
    } catch (error) {
      setCopyState('error');
      toast.push('No se pudo copiar al portapapeles.', { type: 'error' });
    }
  };

  return (
    <div className={`label-preview-backdrop${ready ? ' is-ready' : ''}`} role="presentation" onClick={onClose}>
      <div
        className={`label-preview-dialog${ready ? ' is-ready' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Vista previa de etiqueta"
        tabIndex={-1}
        ref={dialogRef}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="label-preview-header">
          <div className="label-preview-heading">
            <span className="label-preview-icon" aria-hidden="true">
              <QrCodeIcon size={20} />
            </span>
            <div className="label-preview-titles">
              <h2>{title}</h2>
              {product?.sku && <span className="label-preview-subtitle">SKU: {product.sku}</span>}
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar vista previa">
            <XMarkIcon size={18} />
          </button>
        </header>
        <div className="label-preview-body">
          <div className="label-preview-canvas">
            <canvas ref={canvasRef} />
          </div>
          <div className="label-preview-details">
            <div className="label-preview-lines">
              {lines.map((line, idx) => (
                <div key={`line-${idx}`}>{line}</div>
              ))}
            </div>
            <div className="label-preview-payload" aria-live="polite">
              <div className="payload-actions">
                <button type="button" className="btn-tonal btn-sm" onClick={handleCopyPayload}>
                  <DocumentDuplicateIcon size={16} /> Copiar datos
                </button>
                {copyState === 'copiado' && <span className="badge tone-success">¡Copiado!</span>}
                {copyState === 'error' && <span className="badge tone-danger">Error al copiar</span>}
              </div>
              <pre>{payload}</pre>
            </div>
          </div>
        </div>
        <footer className="label-preview-footer">
          <div className="footer-actions">
            <button type="button" className="btn-soft" onClick={handleDownloadPng}>
              <ArrowDownTrayIcon size={18} /> Descargar PNG
            </button>
            <button type="button" className="btn-solid" onClick={handleExportPdf}>
              <PrinterHeroIcon size={18} /> Exportar PDF
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
