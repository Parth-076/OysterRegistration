import api from './api';

export const fetchEvents = async (params = {}) => {
  const { data } = await api.get('/events', { params });
  return data.data.events;
};

export const fetchEventBySlugOrId = async (slugOrId) => {
  const { data } = await api.get(`/events/${slugOrId}`);
  return data.data.event;
};

export const createEvent = async (payload) => {
  const { data } = await api.post('/events', payload);
  return data.data.event;
};

export const updateEvent = async (id, payload) => {
  const { data } = await api.put(`/events/${id}`, payload);
  return data.data.event;
};

export const deleteEvent = async (id) => {
  const { data } = await api.delete(`/events/${id}`);
  return data;
};

export const cloneEvent = async (id) => {
  const { data } = await api.post(`/events/${id}/clone`);
  return data.data.event;
};

export const uploadBannerImage = async (file) => {
  const formData = new FormData();
  formData.append('banner', file);
  const { data } = await api.post('/upload/banner', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data.data;
};
