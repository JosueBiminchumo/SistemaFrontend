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
    const requestUrl = error.config?.url ?? '';
    const isAuthenticationRequest = /\/auth\/(login|register)(?:[?#]|$)/i.test(requestUrl);

    if (error.response?.status === 401 && !isAuthenticationRequest) {
      if (!['/login', '/registro'].includes(window.location.pathname)) {
        sessionStorage.setItem(
          'mediturn_auth_return_to',
          `${window.location.pathname}${window.location.search}${window.location.hash}`,
        );
      }
      localStorage.removeItem('token');
      localStorage.removeItem('mediturn_user');
      if (!['/login', '/registro'].includes(window.location.pathname)) {
        window.location.replace('/login');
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
