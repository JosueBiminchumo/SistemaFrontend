import api from './api';

function normalizeRole(role) {
  return typeof role === 'string' ? role.trim().toUpperCase() : '';
}

function parseJwt(token) {
  if (!token || typeof token !== 'string') return null;

  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

function getStoredUser() {
  try {
    const user = localStorage.getItem('mediturn_user');
    return user ? JSON.parse(user) : null;
  } catch {
    return null;
  }
}

export const login = async (credentials) => {
  try {
    const { data } = await api.post('/auth/login', credentials);
    if (data?.accessToken) {
      localStorage.setItem('token', data.accessToken);
    }
    return data;
  } catch (error) {
    throw new Error(error.message || 'Error al iniciar sesión', { cause: error });
  }
};

export const register = async (userData) => {
  try {
    const { data } = await api.post('/auth/register', userData);
    if (data?.accessToken) {
      localStorage.setItem('token', data.accessToken);
    }
    return data;
  } catch (error) {
    throw new Error(error.message || 'Error al registrar usuario', { cause: error });
  }
};

export const getCurrentUser = async () => {
  const storedUser = getStoredUser();
  if (storedUser) return storedUser;

  const payload = parseJwt(getToken());
  if (!payload) {
    throw new Error('No se encontraron datos de una sesión activa.');
  }

  return {
    email: payload.sub || payload.email || '',
    role: payload.role || payload.rol || payload.authorities?.[0] || '',
  };
};

export const logout = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('mediturn_user');
  sessionStorage.removeItem('mediturn_auth_return_to');
};

export const getToken = () => localStorage.getItem('token');

export const isAuthenticated = () => {
  const token = getToken();
  if (!token) return false;

  const payload = parseJwt(token);
  if (!payload) return false;
  if (!payload.exp) return true;

  return payload.exp * 1000 > Date.now();
};

export const getUserRole = () => {
  if (!getToken()) return null;

  const storedUser = getStoredUser();
  if (storedUser?.role || storedUser?.rol) {
    return normalizeRole(storedUser.role || storedUser.rol);
  }

  const token = getToken();
  if (!token) return null;
  const payload = parseJwt(token);
  const role = payload?.role || payload?.rol || payload?.authorities?.[0] || null;
  return role ? normalizeRole(role) : null;
};

export const roleToHomeRoute = (role) => {
  switch (normalizeRole(role)) {
    case 'MEDICO':
    case 'DOCTOR':
      return '/medico/dashboard';
    case 'ADMIN':
      return '/admin/dashboard';
    case 'PACIENTE':
    case 'PATIENT':
    default:
      return '/paciente';
  }
};
