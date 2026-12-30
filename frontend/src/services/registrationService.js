import api from './api';

const buildRegistrationFormData = (answers, filesMap = {}, extraFields = {}) => {
  const formData = new FormData();
  formData.append('answers', JSON.stringify(answers));

  Object.entries(extraFields).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== '') {
      formData.append(key, String(val));
    }
  });

  Object.entries(filesMap).forEach(([fieldId, file]) => {
    if (file instanceof File) {
      formData.append(fieldId, file);
    }
  });

  return formData;
};

export const submitEventRegistration = async (
  eventIdOrSlug,
  answers,
  filesMap = {},
  extraFields = {}
) => {
  const formData = buildRegistrationFormData(answers, filesMap, extraFields);
  const { data } = await api.post(`/events/${eventIdOrSlug}/register`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data.data.registration;
};

export const createPaymentOrder = async (
  eventIdOrSlug,
  answers,
  filesMap = {},
  extraFields = {}
) => {
  const formData = buildRegistrationFormData(answers, filesMap, extraFields);
  const { data } = await api.post(`/payments/create-order/${eventIdOrSlug}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data.data;
};

export const verifyRazorpayPayment = async (payload) => {
  const { data } = await api.post('/payments/verify', payload);
  return data.data.registration;
};

export const cancelRazorpayPayment = async (registrationId) => {
  if (!registrationId) return;
  await api.post('/payments/cancel', { registrationId }).catch(() => {});
};

export const fetchEventRegistrations = async (eventId, params = {}) => {
  const { data } = await api.get(`/events/${eventId}/registrations`, { params });
  return data.data;
};

export const downloadEventRegistrationsCsv = async (eventId, params = {}) => {
  const response = await api.get(`/events/${eventId}/registrations/export`, {
    params,
    responseType: 'blob',
  });
  return response;
};

export const fetchAllRegistrations = async (params = {}) => {
  const { data } = await api.get('/registrations', { params });
  return data.data;
};

export const fetchRegistrationById = async (id) => {
  const { data } = await api.get(`/registrations/${id}`);
  return data.data.registration;
};

export const updateRegistrationStatus = async (id, registrationStatus) => {
  const { data } = await api.put(`/registrations/${id}`, { registrationStatus });
  return data.data.registration;
};

export const deleteRegistration = async (id) => {
  const { data } = await api.delete(`/registrations/${id}`);
  return data;
};
