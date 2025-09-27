const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

async function req(path, options = {}) {
  const token = typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null;
  const res = await fetch(`${API_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(options.headers || {}) },
    ...options,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `HTTP ${res.status}`);
  }
  const ct = res.headers.get('content-type') || '';
  return ct.includes('application/json') ? res.json() : res.text();
}

// KPIs / Inventory
export const getKpi = () => req('/inventory/kpi');
export const getStock = () => req('/inventory/stock');
export const getTrends = (days=14) => req(`/inventory/trends?days=${days}`);

// Products (supports legacy string param or object with pagination/sort)
// Ahora Product incluye campos del inventario: articulo, cantidad, precio_u, costo_stock, ubicacion
export const listProducts = (params = {}) => {
  let q, page, limit, sort, dir, location, minFrom, minTo, cantFrom, cantTo, priceFrom, priceTo;
  if (typeof params === 'string') { q = params; }
  else ({ q, page, limit, sort, dir, location, minFrom, minTo, cantFrom, cantTo, priceFrom, priceTo } = params);
  const qp = [];
  if (q) qp.push(`q=${encodeURIComponent(q)}`);
  if (page !== undefined) qp.push(`page=${page}`);
  if (limit !== undefined) qp.push(`limit=${limit}`);
  if (sort) qp.push(`sort=${encodeURIComponent(sort)}`);
  if (dir) qp.push(`dir=${encodeURIComponent(dir)}`);
   if (location) qp.push(`location=${encodeURIComponent(location)}`);
   if (minFrom !== undefined) qp.push(`minFrom=${minFrom}`);
   if (minTo !== undefined) qp.push(`minTo=${minTo}`);
   if (cantFrom !== undefined) qp.push(`cantFrom=${cantFrom}`);
   if (cantTo !== undefined) qp.push(`cantTo=${cantTo}`);
   if (priceFrom !== undefined) qp.push(`priceFrom=${priceFrom}`);
   if (priceTo !== undefined) qp.push(`priceTo=${priceTo}`);
  const qs = qp.length ? `?${qp.join('&')}` : '';
  return req(`/products${qs}`);
};
export const getProductsAnalytics = () => req('/products/analytics/summary');
export const getStorageInsights = (params = {}) => {
  const qp = [];
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      qp.push(`${encodeURIComponent(key)}=${encodeURIComponent(value)}`);
    }
  });
  const qs = qp.length ? `?${qp.join('&')}` : '';
  return req(`/products/analytics/storage${qs}`);
};
export const getStorageLocationDetails = (params = {}) => {
  const qp = [];
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      qp.push(`${encodeURIComponent(key)}=${encodeURIComponent(value)}`);
    }
  });
  const qs = qp.length ? `?${qp.join('&')}` : '';
  return req(`/products/analytics/storage/details${qs}`);
};
export const getReplenishmentPlan = (params = {}) => {
  const qp = [];
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      qp.push(`${encodeURIComponent(key)}=${encodeURIComponent(value)}`);
    }
  });
  const qs = qp.length ? `?${qp.join('&')}` : '';
  return req(`/products/analytics/replenishment${qs}`);
};
export const createProduct = (data) => req('/products', { method: 'POST', body: JSON.stringify(data) });
export const updateProduct = (id, data) => req(`/products/${id}`, { method: 'PUT', body: JSON.stringify(data) });
export const deleteProduct = (id) => req(`/products/${id}`, { method: 'DELETE' });

// Movements
export const createInbound = (data) => req('/inbound/receipts', { method: 'POST', body: JSON.stringify(data) });
export const listInbound = () => req('/inbound/receipts');
export const createOutbound = (data) => req('/outbound/dispatch', { method: 'POST', body: JSON.stringify(data) });
export const listOutbound = () => req('/outbound/dispatch');

// Global search
export const globalSearch = (q) => req(`/search?q=${encodeURIComponent(q||'')}`);

// Auth: password reset
export const forgotPassword = (email) => req('/auth/forgot', { method: 'POST', body: JSON.stringify({ email }) });
export const resetPassword = (token, password) => req('/auth/reset', { method: 'POST', body: JSON.stringify({ token, password }) });
