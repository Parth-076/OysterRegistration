import { useEffect, useState } from 'react';
import { Upload, X, FileText, CheckCircle2, AlertCircle } from 'lucide-react';
import Button from '../common/Button';
import { validateFormFields, validateSingleField } from '../../utils/formValidation';

const buildInitialValues = (fields) => {
  const initial = {};
  for (const field of fields) {
    if (field.type === 'checkbox') {
      const hasOptions = Array.isArray(field.options) && field.options.length > 0;
      if (hasOptions) {
        initial[field.fieldId] = Array.isArray(field.defaultValue) ? field.defaultValue : [];
      } else {
        initial[field.fieldId] = Boolean(field.defaultValue);
      }
    } else if (field.type !== 'file') {
      initial[field.fieldId] = field.defaultValue ?? '';
    }
  }
  return initial;
};

export default function FormRenderer({
  fields = [],
  onSubmit,
  submitLabel = 'Submit Registration',
  previewMode = false,
  externalErrors = {},
  submitting = false,
  disabled = false,
  theme = 'light',
}) {
  const isDark = theme === 'dark';
  const [values, setValues] = useState(() => buildInitialValues(fields));
  const [files, setFiles] = useState({});
  const [errors, setErrors] = useState({});
  const [previewSuccess, setPreviewSuccess] = useState('');

  // Keep state synchronized when formFields change (especially in admin live preview)
  useEffect(() => {
    setValues((prev) => {
      const next = {};
      for (const field of fields) {
        if (field.type === 'file') continue;
        if (prev[field.fieldId] !== undefined) {
          next[field.fieldId] = prev[field.fieldId];
        } else if (field.type === 'checkbox') {
          const hasOptions = Array.isArray(field.options) && field.options.length > 0;
          next[field.fieldId] = hasOptions
            ? Array.isArray(field.defaultValue)
              ? field.defaultValue
              : []
            : Boolean(field.defaultValue);
        } else {
          next[field.fieldId] = field.defaultValue ?? '';
        }
      }
      return next;
    });
  }, [fields]);

  useEffect(() => {
    if (externalErrors && Object.keys(externalErrors).length > 0) {
      setErrors((prev) => ({ ...prev, ...externalErrors }));
    }
  }, [externalErrors]);

  const handleFieldChange = (field, nextVal) => {
    setPreviewSuccess('');
    setValues((prev) => ({ ...prev, [field.fieldId]: nextVal }));

    if (errors[field.fieldId]) {
      const fieldErr = validateSingleField(field, nextVal, files[field.fieldId]);
      setErrors((prev) => {
        const copy = { ...prev };
        if (fieldErr) copy[field.fieldId] = fieldErr;
        else delete copy[field.fieldId];
        return copy;
      });
    }
  };

  const handleFieldBlur = (field) => {
    const fieldErr = validateSingleField(field, values[field.fieldId], files[field.fieldId]);
    setErrors((prev) => {
      const copy = { ...prev };
      if (fieldErr) copy[field.fieldId] = fieldErr;
      else delete copy[field.fieldId];
      return copy;
    });
  };

  const handleCheckboxOptionToggle = (field, option) => {
    const current = Array.isArray(values[field.fieldId]) ? values[field.fieldId] : [];
    const updated = current.includes(option)
      ? current.filter((item) => item !== option)
      : [...current, option];
    handleFieldChange(field, updated);
  };

  const handleFileChange = (field, fileList) => {
    const file = fileList?.[0] || null;
    setPreviewSuccess('');
    setFiles((prev) => ({ ...prev, [field.fieldId]: file }));

    const fieldErr = validateSingleField(field, null, file);
    setErrors((prev) => {
      const copy = { ...prev };
      if (fieldErr) copy[field.fieldId] = fieldErr;
      else delete copy[field.fieldId];
      return copy;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setPreviewSuccess('');

    const validationErrors = validateFormFields(fields, values, files);
    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    if (previewMode) {
      setPreviewSuccess('Validation passed. In live mode, this submission is sent to the server.');
      return;
    }

    if (onSubmit) {
      await onSubmit(values, files);
    }
  };

  if (!fields || fields.length === 0) {
    return (
      <div
        className={`border border-dashed rounded-xl p-8 text-center text-sm ${
          isDark
            ? 'border-white/15 bg-[#1c1c21]/60 text-zinc-400'
            : 'border-neutral-300 bg-neutral-50 text-neutral-600'
        }`}
      >
        No registration fields have been configured for this event yet.
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {previewSuccess && (
        <div
          className={`border px-4 py-3 rounded-md flex items-center gap-2.5 text-sm ${
            isDark
              ? 'border-[#f5a623]/40 bg-[#f5a623]/10 text-[#f0eff4]'
              : 'border-black bg-neutral-100 text-black'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{previewSuccess}</span>
        </div>
      )}

      {fields.map((field) => {
        const errorMsg = errors[field.fieldId];
        const value = values[field.fieldId] ?? '';
        const inputBaseClass = isDark
          ? `w-full px-3.5 py-2.5 text-sm border rounded-lg bg-[#1c1c21] text-[#f0eff4] placeholder:text-zinc-500 focus:outline-none transition-colors ${
              errorMsg
                ? 'border-rose-400 ring-1 ring-rose-400/40'
                : 'border-white/12 focus:border-[#f5a623] focus:ring-1 focus:ring-[#f5a623]/30'
            }`
          : `w-full px-3.5 py-2.5 text-sm border rounded-md bg-white text-black placeholder:text-neutral-400 focus:outline-none transition-colors ${
              errorMsg ? 'border-black ring-1 ring-black' : 'border-neutral-300 focus:border-black'
            }`;

        return (
          <div key={field.fieldId} className="space-y-1.5">
            {field._sectionTitle && (
              <div
                className={`flex items-center gap-2 pb-2 mb-3 border-b ${
                  field._sectionIndex > 0 ? 'mt-6 pt-2' : 'mt-1'
                } ${isDark ? 'border-white/15' : 'border-neutral-200'}`}
              >
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold uppercase tracking-wider ${
                    isDark
                      ? 'bg-[#f5a623]/15 text-[#f5a623] border border-[#f5a623]/40'
                      : 'bg-neutral-900 text-white'
                  }`}
                >
                  {field._sectionTitle}
                </span>
              </div>
            )}
            <label
              htmlFor={`input-${field.fieldId}`}
              className={`block text-sm font-medium ${isDark ? 'text-[#f0eff4]' : 'text-black'}`}
            >
              {field.label}
              {field.required && (
                <span className={`ml-1 font-bold ${isDark ? 'text-[#f5a623]' : 'text-black'}`}>
                  *
                </span>
              )}
            </label>

            {field.type === 'text' && (
              <input
                id={`input-${field.fieldId}`}
                type="text"
                value={value}
                placeholder={field.placeholder || ''}
                disabled={disabled}
                onChange={(e) => handleFieldChange(field, e.target.value)}
                onBlur={() => handleFieldBlur(field)}
                className={inputBaseClass}
              />
            )}

            {field.type === 'textarea' && (
              <textarea
                id={`input-${field.fieldId}`}
                rows={4}
                value={value}
                placeholder={field.placeholder || ''}
                disabled={disabled}
                onChange={(e) => handleFieldChange(field, e.target.value)}
                onBlur={() => handleFieldBlur(field)}
                className={inputBaseClass}
              />
            )}

            {field.type === 'email' && (
              <input
                id={`input-${field.fieldId}`}
                type="email"
                value={value}
                placeholder={field.placeholder || 'name@college.edu'}
                disabled={disabled}
                onChange={(e) => handleFieldChange(field, e.target.value)}
                onBlur={() => handleFieldBlur(field)}
                className={inputBaseClass}
              />
            )}

            {field.type === 'phone' && (
              <input
                id={`input-${field.fieldId}`}
                type="tel"
                value={value}
                placeholder={field.placeholder || '+91 98765 43210'}
                disabled={disabled}
                onChange={(e) => handleFieldChange(field, e.target.value)}
                onBlur={() => handleFieldBlur(field)}
                className={inputBaseClass}
              />
            )}

            {field.type === 'number' && (
              <input
                id={`input-${field.fieldId}`}
                type="number"
                value={value}
                min={field.min ?? undefined}
                max={field.max ?? undefined}
                placeholder={field.placeholder || ''}
                disabled={disabled}
                onChange={(e) => handleFieldChange(field, e.target.value)}
                onBlur={() => handleFieldBlur(field)}
                className={inputBaseClass}
              />
            )}

            {field.type === 'date' && (
              <input
                id={`input-${field.fieldId}`}
                type="date"
                value={value}
                disabled={disabled}
                onChange={(e) => handleFieldChange(field, e.target.value)}
                onBlur={() => handleFieldBlur(field)}
                className={inputBaseClass}
              />
            )}

            {field.type === 'dropdown' && (
              <select
                id={`input-${field.fieldId}`}
                value={value}
                disabled={disabled}
                onChange={(e) => handleFieldChange(field, e.target.value)}
                onBlur={() => handleFieldBlur(field)}
                className={inputBaseClass}
              >
                <option value="">{field.placeholder || 'Select an option'}</option>
                {(field.options || []).map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            )}

            {field.type === 'radio' && (
              <div className="space-y-2 pt-1">
                {(field.options || []).map((opt) => {
                  const selected = value === opt;
                  return (
                    <label
                      key={opt}
                      className={`flex items-center gap-3 px-3.5 py-2.5 border text-sm cursor-pointer transition-colors ${
                        isDark
                          ? `rounded-lg ${
                              selected
                                ? 'border-[#f5a623] bg-[#f5a623]/12 font-medium text-white'
                                : 'border-white/12 bg-[#1c1c21] text-zinc-300 hover:border-white/30'
                            }`
                          : `rounded-md ${
                              selected
                                ? 'border-black bg-neutral-100 font-medium text-black'
                                : 'border-neutral-300 bg-white text-neutral-800 hover:border-neutral-500'
                            }`
                      }`}
                    >
                      <input
                        type="radio"
                        name={field.fieldId}
                        value={opt}
                        checked={selected}
                        disabled={disabled}
                        onChange={() => handleFieldChange(field, opt)}
                        className={`${isDark ? 'accent-[#f5a623]' : 'accent-black'} h-4 w-4`}
                      />
                      <span>{opt}</span>
                    </label>
                  );
                })}
              </div>
            )}

            {field.type === 'checkbox' && (
              <div className="space-y-2 pt-1">
                {Array.isArray(field.options) && field.options.length > 0 ? (
                  field.options.map((opt) => {
                    const checked = Array.isArray(value) && value.includes(opt);
                    return (
                      <label
                        key={opt}
                        className={`flex items-center gap-3 px-3.5 py-2.5 border text-sm cursor-pointer transition-colors ${
                          isDark
                            ? `rounded-lg ${
                                checked
                                  ? 'border-[#f5a623] bg-[#f5a623]/12 font-medium text-white'
                                  : 'border-white/12 bg-[#1c1c21] text-zinc-300 hover:border-white/30'
                              }`
                            : `rounded-md ${
                                checked
                                  ? 'border-black bg-neutral-100 font-medium text-black'
                                  : 'border-neutral-300 bg-white text-neutral-800 hover:border-neutral-500'
                              }`
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={disabled}
                          onChange={() => handleCheckboxOptionToggle(field, opt)}
                          className={`${isDark ? 'accent-[#f5a623]' : 'accent-black'} h-4 w-4 rounded-xs`}
                        />
                        <span>{opt}</span>
                      </label>
                    );
                  })
                ) : (
                  <label
                    className={`flex items-center gap-3 px-3.5 py-2.5 border text-sm cursor-pointer transition-colors ${
                      isDark
                        ? 'rounded-lg border-white/12 bg-[#1c1c21] text-zinc-200 hover:border-white/30'
                        : 'rounded-md border-neutral-300 hover:border-neutral-500'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(value)}
                      disabled={disabled}
                      onChange={(e) => handleFieldChange(field, e.target.checked)}
                      className={`${isDark ? 'accent-[#f5a623]' : 'accent-black'} h-4 w-4`}
                    />
                    <span>{field.placeholder || 'Yes, I confirm'}</span>
                  </label>
                )}
              </div>
            )}

            {field.type === 'file' && (
              <div>
                {files[field.fieldId] ? (
                  <div
                    className={`flex items-center justify-between px-3.5 py-2.5 border text-sm ${
                      isDark
                        ? 'rounded-lg border-[#f5a623]/50 bg-[#1c1c21] text-[#f0eff4]'
                        : 'rounded-md border-black bg-neutral-50 text-black'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className={`h-4 w-4 shrink-0 ${isDark ? 'text-[#f5a623]' : 'text-black'}`} />
                      <span className={`truncate font-medium ${isDark ? 'text-[#f0eff4]' : 'text-black'}`}>
                        {files[field.fieldId].name}
                      </span>
                      <span className={`text-xs shrink-0 ${isDark ? 'text-zinc-400' : 'text-neutral-500'}`}>
                        ({(files[field.fieldId].size / 1024).toFixed(0)} KB)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleFileChange(field, null)}
                      className={`p-1 cursor-pointer ${isDark ? 'text-zinc-400 hover:text-white' : 'text-neutral-500 hover:text-black'}`}
                      aria-label="Remove file"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <label
                    htmlFor={`input-${field.fieldId}`}
                    className={`flex flex-col items-center justify-center gap-1.5 px-4 py-5 border border-dashed cursor-pointer transition-colors ${
                      isDark
                        ? `rounded-lg ${
                            errorMsg
                              ? 'border-rose-400 bg-rose-500/10'
                              : 'border-white/15 bg-[#1c1c21]/70 hover:border-[#f5a623]/60'
                          }`
                        : `rounded-md ${
                            errorMsg
                              ? 'border-black bg-neutral-100'
                              : 'border-neutral-300 bg-neutral-50 hover:border-black'
                          }`
                    }`}
                  >
                    <Upload className={`h-5 w-5 ${isDark ? 'text-[#f5a623]' : 'text-neutral-700'}`} />
                    <span className={`text-xs font-medium ${isDark ? 'text-[#f0eff4]' : 'text-black'}`}>
                      Click to upload file
                    </span>
                    <span className={`text-[11px] ${isDark ? 'text-zinc-400' : 'text-neutral-500'}`}>
                      Allowed: {(field.allowedFileTypes || ['.pdf', '.png', '.jpg']).join(', ')} •
                      Max {field.maxFileSizeMB || 5} MB
                    </span>
                    <input
                      id={`input-${field.fieldId}`}
                      type="file"
                      accept={(field.allowedFileTypes || []).join(',')}
                      disabled={disabled}
                      onChange={(e) => handleFileChange(field, e.target.files)}
                      className="sr-only"
                    />
                  </label>
                )}
              </div>
            )}

            {field.helpText && (
              <p className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-500'}`}>{field.helpText}</p>
            )}

            {errorMsg && (
              <p className={`flex items-center gap-1.5 text-xs font-medium ${isDark ? 'text-rose-400' : 'text-black'}`}>
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{errorMsg}</span>
              </p>
            )}
          </div>
        );
      })}

      <div className="pt-2">
        <Button
          type="submit"
          size="lg"
          loading={submitting}
          disabled={disabled}
          className={`w-full ${
            isDark
              ? '!bg-gradient-to-r !from-[#f5a623] !via-[#f0603a] !to-[#e91e8c] !text-white !border-0 !rounded-xl shadow-[0_4px_20px_rgba(245,166,35,0.3)] hover:opacity-95'
              : ''
          }`}
        >
          {previewMode ? 'Test Form Validation (Preview)' : submitLabel}
        </Button>
      </div>
    </form>
  );
}
