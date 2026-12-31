import api from './api';

export const fetchPaymentSummary = async (eventId = '') => {
  const params = eventId ? { eventId } : {};
  const { data } = await api.get('/payments/summary', { params });
  return data.data;
};

export const syncPaymentWithRazorpay = async (registrationId) => {
  const { data } = await api.post(`/payments/sync/${registrationId}`);
  return data;
};

export const syncAllPendingPayments = async (eventId = '') => {
  const payload = eventId ? { eventId } : {};
  const { data } = await api.post('/payments/sync-all', payload);
  return data;
};
