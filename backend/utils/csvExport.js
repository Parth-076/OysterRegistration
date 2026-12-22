const escapeCsvCell = (value) => {
  if (value === null || value === undefined) return '""';
  let str = Array.isArray(value) ? value.join('; ') : String(value);
  // Prevent CSV formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
};

const buildRegistrationsCsv = (event, registrations) => {
  const formFields = event.formFields || [];
  const baseHeaders = [
    'Registration ID',
    'Student Name',
    'Email',
    'Registration Status',
    'Registered At',
  ];

  const dynamicHeaders = formFields.map((f) => f.label);
  const headerRow = [...baseHeaders, ...dynamicHeaders].map(escapeCsvCell).join(',');

  const rows = registrations.map((reg) => {
    const fileMap = {};
    for (const f of reg.uploadedFiles || []) {
      fileMap[f.fieldId] = f.url || f.originalName;
    }

    const baseValues = [
      reg.registrationCode || String(reg._id),
      reg.studentName || '',
      reg.email || '',
      reg.registrationStatus || '',
      reg.registeredAt ? new Date(reg.registeredAt).toISOString() : '',
    ];

    const dynamicValues = formFields.map((field) => {
      if (field.type === 'file') {
        return fileMap[field.fieldId] || '';
      }
      const val = reg.answers ? reg.answers[field.fieldId] : '';
      if (typeof val === 'boolean') return val ? 'Yes' : 'No';
      return val ?? '';
    });

    return [...baseValues, ...dynamicValues].map(escapeCsvCell).join(',');
  });

  return [headerRow, ...rows].join('\r\n');
};

module.exports = {
  buildRegistrationsCsv,
};
