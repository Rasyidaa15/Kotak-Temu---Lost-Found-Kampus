import axios from 'axios';

export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
export const UPLOADS_URL = import.meta.env.VITE_UPLOADS_URL || 'http://localhost:4000';

export const client = axios.create({ baseURL: API_URL });

// Attach JWT to every request if we have one.
client.interceptors.request.use((config) => {
  const token = localStorage.getItem('lf_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Normalize backend errors: { error: "message" } -> throw with .message set.
client.interceptors.response.use(
  (res) => res,
  (err) => {
    const message = err.response?.status === 429
      ? 'Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.'
      : err.response?.data?.error || err.message || 'Terjadi kesalahan';
    if (err.response?.status === 401) {
      localStorage.removeItem('lf_token');
      localStorage.removeItem('lf_user');
    }
    return Promise.reject({ ...err, message, status: err.response?.status });
  }
);

// Turns a relative image path like "/uploads/xyz.jpg" from the API into a full URL.
export function resolveFileUrl(path) {
  if (!path) return null;
  if (path.startsWith('http')) return path;
  return `${UPLOADS_URL}${path}`;
}