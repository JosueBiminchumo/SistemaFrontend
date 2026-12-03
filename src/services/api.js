import axios from 'axios';

const configuredApiBaseUrl = (import.meta.env.VITE_API_URL || '/api/v1').trim();
const apiBaseUrl = /^(?:https?:)?\/\//i.test(configuredApiBaseUrl)
  ? configuredApiBaseUrl
  : `/${configuredApiBaseUrl.replace(/^\/+/, '')}`;
const tokenRefreshThresholdMs = 5 * 60 * 1000;
let tokenRefreshPromise = null;

const api = axios.create({
  baseURL: apiBaseUrl,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
});

function getTokenExpiration(token) {
  try {
    const payloadSegment = token.split('.')[1];
    const base64 = payloadSegment.replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(window.atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')));
    return Number.isFinite(payload.exp) ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

function isAuthenticationRequest(url) {
  return /\/auth\/(login|register)(?:[?#]|$)/i.test(url);
}

function getBearerToken(config) {
  const authorization = config?.headers?.get?.('Authorization')
    ?? config?.headers?.Authorization
    ?? config?.headers?.authorization;
  return typeof authorization === 'string'
    ? authorization.replace(/^Bearer\s+/i, '').trim()
    : '';
}

async function refreshAccessToken(token) {
  const { data } = await api.post('/auth/refresh', null, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!data?.accessToken) {
    throw new Error('El servidor no devolvió un token renovado.');
  }
  localStorage.setItem('token', data.accessToken);
  return data.accessToken;
}

async function ensureFreshToken(token) {
  const expiresAt = getTokenExpiration(token);
  if (!expiresAt || expiresAt - Date.now() > tokenRefreshThresholdMs) return token;

  if (!tokenRefreshPromise) {
    tokenRefreshPromise = refreshAccessToken(token)
      .finally(() => {
        tokenRefreshPromise = null;
      });
  }
  return tokenRefreshPromise;
}

export async function ensureFreshSession() {
  const token = localStorage.getItem('token');
  if (token) await ensureFreshToken(token);
}

api.interceptors.request.use(
  async (config) => {
    const requestUrl = config.url ?? '';
    if (isAuthenticationRequest(requestUrl)) {
      config.headers.delete('Authorization');
      return config;
    }

    let token = localStorage.getItem('token');
    const isRefreshRequest = /\/auth\/refresh(?:[?#]|$)/i.test(requestUrl);
    if (token && !isRefreshRequest) token = await ensureFreshToken(token);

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
    const failedToken = getBearerToken(error.config);
    const currentToken = localStorage.getItem('token');

    if (error.response?.status === 401 && !isAuthenticationRequest && failedToken) {
      if (currentToken && failedToken !== currentToken && !error.config._sessionRetry) {
        error.config._sessionRetry = true;
        error.config.headers.Authorization = `Bearer ${currentToken}`;
        return api.request(error.config);
      }

      if (failedToken === currentToken) {
        localStorage.removeItem('token');
        localStorage.removeItem('mediturn_user');
      }
      if (!['/login', '/registro'].includes(window.location.pathname)) {
        sessionStorage.setItem(
          'mediturn_auth_return_to',
          `${window.location.pathname}${window.location.search}${window.location.hash}`,
        );
      }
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
