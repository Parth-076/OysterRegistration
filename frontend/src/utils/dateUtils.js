export const formatDate = (dateInput, options = {}) => {
  if (!dateInput) return '—';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...options,
  });
};

export const formatDateTime = (dateInput) => {
  if (!dateInput) return '—';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const toDateTimeLocalValue = (dateInput) => {
  if (!dateInput) return '';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
};

export const isEventRegistrationOpen = (event) => {
  if (!event) return { open: false, reason: 'Event unavailable' };
  if (event.eventStatus !== 'upcoming') {
    return { open: false, reason: `Event is ${event.eventStatus}` };
  }
  if (event.registrationStatus !== 'open') {
    return { open: false, reason: 'Registration is closed' };
  }
  if (event.registrationDeadline && new Date() > new Date(event.registrationDeadline)) {
    return { open: false, reason: 'Registration deadline has passed' };
  }
  if (event.maxParticipants > 0 && event.availableSeats === 0) {
    return { open: false, reason: 'Maximum capacity reached' };
  }
  return { open: true, reason: 'Open for registration' };
};
