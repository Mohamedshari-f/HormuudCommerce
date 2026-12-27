import axios from 'axios';

export const API_BASE = import.meta.env.VITE_API_URL || '/api';

export function getSessionId() {
  let id = localStorage.getItem('aurora_session_id');
  if (!id) {
    id = `web-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem('aurora_session_id', id);
  }
  return id;
}

const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
  headers: { 'X-Session-Id': getSessionId() },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('aurora_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  config.headers['X-Session-Id'] = getSessionId();
  return config;
});

api.interceptors.response.use(
  (response) => (response.data && response.data.success ? response.data.data : response.data),
  (error) => {
    const message = error.response?.data?.message || error.message || 'Network error';
    const err = new Error(message);
    err.status = error.response?.status || 0;
    err.errors = error.response?.data?.errors || [];
    return Promise.reject(err);
  }
);

export default api;
