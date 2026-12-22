const path = require('path');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+]?[\d\s().-]{7,20}$/;

const isEmptyValue = (val) => {
  if (val === undefined || val === null) return true;
  if (typeof val === 'string' && val.trim() === '') return true;
  if (Array.isArray(val) && val.length === 0) return true;
  return false;
};

const normalizeAllowedExtensions = (allowedTypes) => {
  if (!Array.isArray(allowedTypes) || allowedTypes.length === 0) {
    return ['.pdf', '.png', '.jpg', '.jpeg'];
  }
  return allowedTypes.map((item) => {
    const trimmed = String(item).trim().toLowerCase();
    if (!trimmed) return '';
    return trimmed.startsWith('.') ? trimmed : `.${trimmed}`;
  }).filter(Boolean);
};

/**
 * Validates submitted answers and uploaded files against an event's formFields configuration.
 * Never trusts frontend validation alone.
 */
const validateSubmissionAgainstForm = (formFields = [], rawAnswers = {}, files = []) => {
  const errors = {};
  const sanitizedAnswers = {};
  const filesByFieldId = {};

  for (const file of files) {
    // Support fieldname as fieldId or file_<fieldId>
    const key = file.fieldname.startsWith('file_') ? file.fieldname.slice(5) : file.fieldname;
    filesByFieldId[key] = file;
  }

  for (const field of formFields) {
    const { fieldId, type, label, required } = field;
    const rawVal = rawAnswers ? rawAnswers[fieldId] : undefined;

    if (type === 'file') {
      const file = filesByFieldId[fieldId];
      if (!file) {
        if (required) {
          errors[fieldId] = `${label} is required.`;
        }
        continue;
      }

      const maxMB = Number(field.maxFileSizeMB) || 5;
      const maxBytes = maxMB * 1024 * 1024;
      if (file.size > maxBytes) {
        errors[fieldId] = `${label} must be ${maxMB} MB or smaller.`;
        continue;
      }

      const ext = path.extname(file.originalname || '').toLowerCase();
      const allowedExts = normalizeAllowedExtensions(field.allowedFileTypes);
      if (allowedExts.length > 0 && !allowedExts.includes(ext)) {
        errors[fieldId] = `${label} only allows: ${allowedExts.join(', ')}.`;
        continue;
      }

      sanitizedAnswers[fieldId] = file.originalname;
      continue;
    }

    if (type === 'checkbox') {
      const hasOptions = Array.isArray(field.options) && field.options.length > 0;
      if (hasOptions) {
        let selected = [];
        if (Array.isArray(rawVal)) {
          selected = rawVal.map((v) => String(v).trim()).filter(Boolean);
        } else if (typeof rawVal === 'string' && rawVal.trim()) {
          try {
            const parsed = JSON.parse(rawVal);
            selected = Array.isArray(parsed) ? parsed.map((v) => String(v).trim()) : [rawVal.trim()];
          } catch {
            selected = rawVal.split(',').map((v) => v.trim()).filter(Boolean);
          }
        }

        if (required && selected.length === 0) {
          errors[fieldId] = `Please select at least one option for ${label}.`;
          continue;
        }

        const invalidOption = selected.find((item) => !field.options.includes(item));
        if (invalidOption) {
          errors[fieldId] = `Invalid option "${invalidOption}" selected for ${label}.`;
          continue;
        }

        sanitizedAnswers[fieldId] = selected;
      } else {
        const checked = rawVal === true || rawVal === 'true' || rawVal === 'on';
        if (required && !checked) {
          errors[fieldId] = `${label} must be checked.`;
          continue;
        }
        sanitizedAnswers[fieldId] = checked;
      }
      continue;
    }

    // All scalar types
    if (isEmptyValue(rawVal)) {
      if (required) {
        errors[fieldId] = `${label} is required.`;
      } else {
        sanitizedAnswers[fieldId] = '';
      }
      continue;
    }

    const strVal = String(rawVal).trim();

    if (type === 'text' || type === 'textarea') {
      if (field.minLength !== null && field.minLength !== undefined && strVal.length < Number(field.minLength)) {
        errors[fieldId] = `${label} must be at least ${field.minLength} characters.`;
        continue;
      }
      if (field.maxLength !== null && field.maxLength !== undefined && strVal.length > Number(field.maxLength)) {
        errors[fieldId] = `${label} must not exceed ${field.maxLength} characters.`;
        continue;
      }
      sanitizedAnswers[fieldId] = strVal;
    } else if (type === 'email') {
      if (!EMAIL_REGEX.test(strVal)) {
        errors[fieldId] = `Please enter a valid email address for ${label}.`;
        continue;
      }
      if (field.maxLength !== null && field.maxLength !== undefined && strVal.length > Number(field.maxLength)) {
        errors[fieldId] = `${label} must not exceed ${field.maxLength} characters.`;
        continue;
      }
      sanitizedAnswers[fieldId] = strVal.toLowerCase();
    } else if (type === 'phone') {
      const digitsOnly = strVal.replace(/\D/g, '');
      if (!PHONE_REGEX.test(strVal) || digitsOnly.length < 7 || digitsOnly.length > 15) {
        errors[fieldId] = `Please enter a valid phone number for ${label}.`;
        continue;
      }
      sanitizedAnswers[fieldId] = strVal;
    } else if (type === 'number') {
      const numVal = Number(strVal);
      if (!Number.isFinite(numVal)) {
        errors[fieldId] = `${label} must be a valid number.`;
        continue;
      }
      if (field.min !== null && field.min !== undefined && numVal < Number(field.min)) {
        errors[fieldId] = `${label} must be at least ${field.min}.`;
        continue;
      }
      if (field.max !== null && field.max !== undefined && numVal > Number(field.max)) {
        errors[fieldId] = `${label} must be at most ${field.max}.`;
        continue;
      }
      sanitizedAnswers[fieldId] = numVal;
    } else if (type === 'dropdown' || type === 'radio') {
      if (Array.isArray(field.options) && field.options.length > 0 && !field.options.includes(strVal)) {
        errors[fieldId] = `Invalid selection for ${label}.`;
        continue;
      }
      sanitizedAnswers[fieldId] = strVal;
    } else if (type === 'date') {
      const parsedDate = Date.parse(strVal);
      if (Number.isNaN(parsedDate)) {
        errors[fieldId] = `Please select a valid date for ${label}.`;
        continue;
      }
      sanitizedAnswers[fieldId] = strVal;
    } else {
      sanitizedAnswers[fieldId] = strVal;
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitizedAnswers,
    filesByFieldId,
  };
};

/**
 * Extracts student identity metadata (name & email) dynamically from configured fields.
 */
const extractIdentityFields = (formFields = [], sanitizedAnswers = {}) => {
  let email = '';
  let studentName = '';

  const emailField =
    formFields.find((f) => f.type === 'email') ||
    formFields.find((f) => /email/i.test(f.label));
  if (emailField && sanitizedAnswers[emailField.fieldId]) {
    email = String(sanitizedAnswers[emailField.fieldId]).trim().toLowerCase();
  }

  const nameField =
    formFields.find((f) => f.type === 'text' && /^(full\s*name|student\s*name|your\s*name|name)$/i.test(f.label.trim())) ||
    formFields.find((f) => f.type === 'text' && /name/i.test(f.label) && !/team|project|club|college|company/i.test(f.label)) ||
    formFields.find((f) => f.type === 'text');

  if (nameField && sanitizedAnswers[nameField.fieldId]) {
    studentName = String(sanitizedAnswers[nameField.fieldId]).trim();
  }

  return {
    studentName: studentName || 'Participant',
    email,
  };
};

module.exports = {
  validateSubmissionAgainstForm,
  extractIdentityFields,
};
