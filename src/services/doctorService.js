import api from './api';

export const listDoctors = async (params = {}) => {
  const { data } = await api.get('/doctors', { params });
  return data;
};

export const listDoctorsForAdmin = async () => {
  const { data } = await api.get('/admin/doctors');
  return data;
};

export const updateDoctorStatus = async (id, active) => {
  const { data } = await api.patch(`/admin/doctors/${id}/status`, { active });
  return data;
};

export const getDoctor = async (id) => {
  const { data } = await api.get(`/doctors/${id}`);
  return data;
};

export const getDoctorSchedule = async (id, date) => {
  const { data } = await api.get(`/doctors/${id}/schedule`, { params: { date } });
  return data;
};

export const replaceMySchedule = async (schedule) => {
  await api.put('/doctors/me/schedule', schedule);
};

export const getMySchedule = async () => {
  const { data } = await api.get('/doctors/me/schedule');
  return data;
};
