import axios from 'axios';

const configuredApiBaseUrl = (import.meta.env.VITE_API_URL || '/api/v1').trim();
const apiBaseUrl = /^(?:https?:)?\/\//i.test(configuredApiBaseUrl)
  ? configuredApiBaseUrl
  : `/${configuredApiBaseUrl.replace(/^\/+/, '')}`;

const api = axios.create({
  baseURL: apiBaseUrl,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    const message =
      error.response?.data?.message ||
      error.response?.data?.error ||
      (typeof error.response?.data === 'string' ? error.response.data : null) ||
      'Ocurrió un error de conexión. Intenta nuevamente.';

    return Promise.reject({ ...error, message });
  }
);

export default api;
