import api from './api';

export const loginAdmin = async (email, password) => {
  const { data } = await api.post('/auth/login', { email, password });
  return data.data;
};

export const fetchCurrentAdmin = async () => {
  const { data } = await api.get('/auth/me');
  return data.data.admin;
};

export const updateAdminSettings = async (payload) => {
  const { data } = await api.put('/auth/settings', payload);
  return data.data.admin;
};
