import api from './api';

export const listAdminPatients = async () => {
  const { data } = await api.get('/admin/patients');
  return data;
};

export const listAdminUsers = async () => {
  const { data } = await api.get('/admin/users');
  return data;
};
