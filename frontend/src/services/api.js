import axios from 'axios';
import * as mock from './mockApi';

const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';

const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
});

client.interceptors.request.use((config) => {
  const stored = localStorage.getItem('auth');
  if (stored) {
    const { token } = JSON.parse(stored);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// ------------------------------------------------------------
// Vrai backend (utilisé quand VITE_USE_MOCK=false)
// ------------------------------------------------------------
const realApi = {
  login: (email, password) => client.post('/auth/login', { email, password }),
  getLamps: () => client.get('/lamps'),
  getLamp: (id) => client.get(`/lamps/${id}`),
  sendCommand: (id, command) => client.post(`/lamps/${id}/command`, { command }),
  getMeasurements: (params) => client.get('/measurements', { params }),
  getLatestMeasurements: () => client.get('/measurements/latest'),
  getAlerts: () => client.get('/alerts'),
  ackAlert: (id) => client.put(`/alerts/${id}/ack`),
  getEnergyStats: (params) => client.get('/stats/energy', { params }),
  getUsers: () => client.get('/admin/users'),
  getAuditLogs: () => client.get('/audit'),
};

// ------------------------------------------------------------
// Export : bascule automatique selon .env.local
// ------------------------------------------------------------
export const api = USE_MOCK ? mock : realApi;