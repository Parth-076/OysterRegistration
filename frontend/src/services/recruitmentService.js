import api from './api';

export const fetchEventRecruitment = async (eventId, params = {}) => {
  const { data } = await api.get(`/recruitment/events/${eventId}`, { params });
  return data.data;
};

export const moveToAptitude = async (eventId, registrationId, payload = {}) => {
  const { data } = await api.post(
    `/recruitment/events/${eventId}/candidates/${registrationId}/move-to-aptitude`,
    payload
  );
  return data;
};

export const submitAptitudeResult = async (eventId, registrationId, payload) => {
  const { data } = await api.post(
    `/recruitment/events/${eventId}/candidates/${registrationId}/aptitude`,
    payload
  );
  return data;
};

export const assignInterviewPanel = async (eventId, registrationId, payload) => {
  const { data } = await api.post(
    `/recruitment/events/${eventId}/candidates/${registrationId}/assign-panel`,
    payload
  );
  return data;
};

export const submitInterviewEvaluation = async (eventId, registrationId, payload) => {
  const { data } = await api.post(
    `/recruitment/events/${eventId}/candidates/${registrationId}/interview`,
    payload
  );
  return data;
};

export const submitMemberFeedback = async (eventId, registrationId, payload) => {
  const { data } = await api.post(
    `/recruitment/events/${eventId}/candidates/${registrationId}/member-feedback`,
    payload
  );
  return data;
};

export const undoRecruitmentStage = async (eventId, registrationId, payload) => {
  const { data } = await api.post(
    `/recruitment/events/${eventId}/candidates/${registrationId}/undo`,
    payload
  );
  return data;
};

export const bulkRecruitmentAction = async (eventId, payload) => {
  const { data } = await api.post(`/recruitment/events/${eventId}/bulk-action`, payload);
  return data;
};

export const createInterviewPanel = async (eventId, payload) => {
  const { data } = await api.post(`/recruitment/events/${eventId}/panels`, payload);
  return data;
};

export const updateInterviewPanel = async (eventId, panelId, payload) => {
  const { data } = await api.put(`/recruitment/events/${eventId}/panels/${panelId}`, payload);
  return data;
};

export const deleteInterviewPanel = async (eventId, panelId) => {
  const { data } = await api.delete(`/recruitment/events/${eventId}/panels/${panelId}`);
  return data;
};

export const downloadRecruitmentCsv = async (eventId, params = {}) => {
  return api.get(`/recruitment/events/${eventId}/export`, {
    params,
    responseType: 'blob',
  });
};

export const fetchPanelPortalInfo = async (slug) => {
  const { data } = await api.get(`/recruitment/panel-portal/${encodeURIComponent(slug)}`);
  return data.data;
};

export const loginPanelPortal = async (slug, payload) => {
  const { data } = await api.post(`/recruitment/panel-portal/${encodeURIComponent(slug)}/login`, payload);
  return data.data;
};

export const switchPanelPortalProfile = async (slug, payload, token) => {
  const { data } = await api.post(
    `/recruitment/panel-portal/${encodeURIComponent(slug)}/switch-profile`,
    payload,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  return data.data;
};

export const fetchPanelPortalCandidates = async (slug, token) => {
  const { data } = await api.get(`/recruitment/panel-portal/${encodeURIComponent(slug)}/candidates`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return data.data;
};

export const submitPanelPortalFeedback = async (slug, registrationId, payload, token) => {
  const { data } = await api.post(
    `/recruitment/panel-portal/${encodeURIComponent(slug)}/candidates/${registrationId}/feedback`,
    payload,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  return data;
};
