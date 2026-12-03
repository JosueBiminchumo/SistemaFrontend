import api from './api';

export async function getMyProfile() {
  try {
    const [{ data: user }, { data: doctors }] = await Promise.all([
      api.get('/auth/me'),
      api.get('/doctors'),
    ]);
    const doctor = doctors.find((item) => item.userId === user.id);
    if (!doctor) {
      throw new Error('No se encontró un perfil médico activo para este usuario.');
    }
    return doctor;
  } catch (error) {
    throw new Error(error.message || 'No se pudo cargar el perfil médico.', { cause: error });
  }
}

export const listDoctors = async (params = {}) => {
  const { data } = await api.get('/doctors', { params });
  return data;
};

export const listDoctorsForAdmin = async () => {
  const { data } = await api.get('/admin/doctors');
  return data;
};

export const listAvailableDoctorUsers = async (excludeDoctorId) => {
  const { data } = await api.get('/admin/doctors/available-users', {
    params: excludeDoctorId ? { excludeDoctorId } : undefined,
  });
  return data;
};

export const createDoctor = async (doctor) => {
  const { data } = await api.post('/admin/doctors', doctor);
  return data;
};

export const updateDoctor = async (id, doctor) => {
  const { data } = await api.put(`/admin/doctors/${id}`, doctor);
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
