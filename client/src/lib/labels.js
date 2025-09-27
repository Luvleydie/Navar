const currencyFormatter = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
  maximumFractionDigits: 2,
});

const numberFormatter = new Intl.NumberFormat('es-MX');

function coerceNumber(value, fallback = 0) {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function normalizeText(value) {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

export function formatLabelCurrency(value) {
  return currencyFormatter.format(coerceNumber(value));
}

export function formatLabelNumber(value) {
  return numberFormatter.format(coerceNumber(value));
}

export function buildLabelPayload(product = {}) {
  const name = normalizeText(product.name || product.articulo);
  const payload = {
    id: product._id,
    sku: normalizeText(product.sku),
    name,
    brand: normalizeText(product.brand),
    category: normalizeText(product.category),
    location: normalizeText(product.location || product.ubicacion),
    unit: normalizeText(product.unit),
    quantity: coerceNumber(product.cantidad),
    minStock: coerceNumber(product.minStock),
    unitPrice: Number.parseFloat(coerceNumber(product.precio_u).toFixed(2)),
    stockValue: Number.parseFloat(
      coerceNumber(product.costo_stock || coerceNumber(product.cantidad) * coerceNumber(product.precio_u)).toFixed(2)
    ),
  };

  if (product.attributes && typeof product.attributes === 'object' && !Array.isArray(product.attributes)) {
    payload.attributes = product.attributes;
  }

  const filteredEntries = Object.entries(payload).filter(([, value]) => value !== '' && value !== null && value !== undefined);
  return JSON.stringify(Object.fromEntries(filteredEntries));
}

export function buildLabelLines(product = {}) {
  const lines = [];
  const sku = normalizeText(product.sku);
  const location = normalizeText(product.location || product.ubicacion);
  const brand = normalizeText(product.brand);
  const category = normalizeText(product.category);
  const quantity = coerceNumber(product.cantidad);
  const unit = normalizeText(product.unit) || 'pz';
  const minStock = coerceNumber(product.minStock);
  const unitPrice = formatLabelCurrency(product.precio_u);
  const stockValue = formatLabelCurrency(product.costo_stock || quantity * coerceNumber(product.precio_u));

  if (sku || location) {
    lines.push([sku ? `SKU: ${sku}` : null, location ? `Ubicación: ${location}` : null].filter(Boolean).join('  •  '));
  }
  const metaLine = [];
  metaLine.push(`Existencia: ${formatLabelNumber(quantity)} ${unit}`);
  if (minStock > 0) metaLine.push(`Mínimo: ${formatLabelNumber(minStock)}`);
  lines.push(metaLine.join('  •  '));
  lines.push(`Precio U: ${unitPrice}  •  Valor stock: ${stockValue}`);
  if (brand || category) {
    lines.push(
      [brand ? `Marca: ${brand}` : null, category ? `Categoría: ${category}` : null]
        .filter(Boolean)
        .join('  •  ')
    );
  }

  return lines.filter(Boolean);
}

export function buildLabelTitle(product = {}) {
  const name = normalizeText(product.name || product.articulo);
  if (!name) return 'Producto sin nombre';
  return name.length > 80 ? `${name.slice(0, 77)}…` : name;
}

