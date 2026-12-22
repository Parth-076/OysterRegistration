const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+]?[\d\s().-]{7,20}$/;

const normalizeExtensions = (allowed) => {
  if (!Array.isArray(allowed) || allowed.length === 0) {
    return ['.pdf', '.png', '.jpg', '.jpeg'];
  }
  return allowed
    .map((item) => {
      const t = String(item).trim().toLowerCase();
      if (!t) return '';
      return t.startsWith('.') ? t : `.${t}`;
    })
    .filter(Boolean);
};

export const validateSingleField = (field, value, fileValue = null) => {
  const { fieldId, type, label, required } = field;

  if (type === 'file') {
    if (!fileValue) {
      return required ? `${label} is required.` : '';
    }
    const maxMB = Number(field.maxFileSizeMB) || 5;
    if (fileValue.size > maxMB * 1024 * 1024) {
      return `${label} must be ${maxMB} MB or smaller.`;
    }
    const ext = `.${(fileValue.name.split('.').pop() || '').toLowerCase()}`;
    const allowedExts = normalizeExtensions(field.allowedFileTypes);
    if (allowedExts.length > 0 && !allowedExts.includes(ext)) {
      return `${label} only allows: ${allowedExts.join(', ')}.`;
    }
    return '';
  }

  if (type === 'checkbox') {
    const hasOptions = Array.isArray(field.options) && field.options.length > 0;
    if (hasOptions) {
      const arr = Array.isArray(value) ? value : [];
      if (required && arr.length === 0) {
        return `Please select at least one option for ${label}.`;
      }
    } else if (required && !value) {
      return `${label} must be checked.`;
    }
    return '';
  }

  const str = value === undefined || value === null ? '' : String(value).trim();

  if (!str) {
    return required ? `${label} is required.` : '';
  }

  if (type === 'text' || type === 'textarea') {
    if (field.minLength !== null && field.minLength !== undefined && str.length < Number(field.minLength)) {
      return `${label} must be at least ${field.minLength} characters.`;
    }
    if (field.maxLength !== null && field.maxLength !== undefined && str.length > Number(field.maxLength)) {
      return `${label} must not exceed ${field.maxLength} characters.`;
    }
  } else if (type === 'email') {
    if (!EMAIL_REGEX.test(str)) {
      return `Please enter a valid email address for ${label}.`;
    }
    if (field.maxLength !== null && field.maxLength !== undefined && str.length > Number(field.maxLength)) {
      return `${label} must not exceed ${field.maxLength} characters.`;
    }
  } else if (type === 'phone') {
    const digits = str.replace(/\D/g, '');
    if (!PHONE_REGEX.test(str) || digits.length < 7 || digits.length > 15) {
      return `Please enter a valid phone number for ${label}.`;
    }
  } else if (type === 'number') {
    const num = Number(str);
    if (!Number.isFinite(num)) {
      return `${label} must be a valid number.`;
    }
    if (field.min !== null && field.min !== undefined && num < Number(field.min)) {
      return `${label} must be at least ${field.min}.`;
    }
    if (field.max !== null && field.max !== undefined && num > Number(field.max)) {
      return `${label} must be at most ${field.max}.`;
    }
  } else if (type === 'date') {
    if (Number.isNaN(Date.parse(str))) {
      return `Please select a valid date for ${label}.`;
    }
  }

  return '';
};

export const validateFormFields = (fields = [], values = {}, files = {}) => {
  const errors = {};
  for (const field of fields) {
    const err = validateSingleField(field, values[field.fieldId], files[field.fieldId]);
    if (err) {
      errors[field.fieldId] = err;
    }
  }
  return errors;
};
