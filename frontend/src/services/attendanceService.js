import api from './api';

export const fetchEventAttendance = async (eventId, params = {}) => {
  const { data } = await api.get(`/attendance/events/${eventId}`, { params });
  return data.data;
};

export const markStudentAttendance = async (eventId, payload) => {
  const { data } = await api.post(`/attendance/events/${eventId}/mark`, payload);
  return data;
};

export const closeAttendanceDay = async (eventId, day) => {
  const { data } = await api.post(`/attendance/events/${eventId}/days/${day}/close`);
  return data;
};

export const reopenAttendanceDay = async (eventId, day) => {
  const { data } = await api.post(`/attendance/events/${eventId}/days/${day}/reopen`);
  return data;
};

export const fetchStudentAttendanceHistory = async (eventId, registrationId) => {
  const { data } = await api.get(
    `/attendance/events/${eventId}/students/${registrationId}/history`
  );
  return data.data;
};

export const downloadAttendanceCsv = async (eventId, params = {}) => {
  return api.get(`/attendance/events/${eventId}/export`, {
    params,
    responseType: 'blob',
  });
};
