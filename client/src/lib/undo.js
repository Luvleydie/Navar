const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

async function del(path) {
  const token = typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null;
  const res = await fetch(`${API_URL}${path}`, { method: 'DELETE', headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) } });
  if (!res.ok && res.status !== 204) {
    const t = await res.text();
    throw new Error(t || `HTTP ${res.status}`);
  }
}

export const undoDeleteInbound = (id) => del(`/inbound/receipts/${id}`);
export const undoDeleteOutbound = (id) => del(`/outbound/dispatch/${id}`);
