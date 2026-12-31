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

const formatCsvStatus = (status) => {
  if (status === 'present') return 'Present';
  if (status === 'absent') return 'Absent';
  if (status === 'not_marked') return 'Not Marked';
  if (status === 'cancelled') return 'Cancelled';
  if (status === 'confirmed') return 'Registered';
  return String(status || '');
};

const buildAttendanceStageCsv = (students, selectedDay, attendanceMode) => {
  const dayLabel = attendanceMode === 'daily' ? `Day ${selectedDay}` : 'Event (One-Time)';
  const headers = [
    'Student Name',
    'PRN',
    'Registration ID',
    'Email',
    'Phone',
    'Department',
    'Academic Year',
    'Registration Status',
    'Registration Date',
    'Selected Day',
    'Attendance Status',
    'Attendance Timestamp',
  ];

  const headerRow = headers.map(escapeCsvCell).join(',');
  const rows = students.map((s) =>
    [
      s.studentName || '',
      s.prn || '',
      s.registrationCode || String(s._id),
      s.email || '',
      s.phone || '',
      s.department || '',
      s.academicYear || '',
      s.registrationStatus === 'cancelled' ? 'Cancelled' : 'Registered',
      s.registeredAt ? new Date(s.registeredAt).toISOString() : '',
      dayLabel,
      s.registrationStatus === 'cancelled' ? 'Cancelled' : formatCsvStatus(s.attendanceStatus),
      s.markedAt ? new Date(s.markedAt).toISOString() : '',
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return `\uFEFF${[headerRow, ...rows].join('\r\n')}`;
};

const buildCompleteAttendanceReportCsv = (event, students) => {
  const totalDays = event.attendanceMode === 'daily' ? Math.max(1, Number(event.totalDays) || 1) : 1;
  const dayHeaders =
    event.attendanceMode === 'daily'
      ? Array.from({ length: totalDays }, (_, i) => `Day ${i + 1}`)
      : ['Attendance Status'];

  const headers = [
    'Student Name',
    'PRN',
    'Registration ID',
    'Email',
    'Phone',
    'Department',
    'Registration Status',
    ...dayHeaders,
    'Days Present',
    'Total Days',
    'Attendance Percentage',
  ];

  const headerRow = headers.map(escapeCsvCell).join(',');
  const rows = students.map((s) => {
    const isCancelled = s.registrationStatus === 'cancelled';
    const dayValues = Array.from({ length: totalDays }, (_, i) => {
      if (isCancelled) return 'Cancelled';
      const dayNum = i + 1;
      const st = s.dayStatuses?.[dayNum]?.status || 'not_marked';
      return formatCsvStatus(st);
    });

    const daysPresent = isCancelled
      ? 0
      : Array.from({ length: totalDays }, (_, i) => (s.dayStatuses?.[i + 1]?.status === 'present' ? 1 : 0)).reduce(
          (a, b) => a + b,
          0
        );

    const pct = isCancelled ? '0%' : `${Math.round((daysPresent / totalDays) * 1000) / 10}%`;

    return [
      s.studentName || '',
      s.prn || '',
      s.registrationCode || String(s._id),
      s.email || '',
      s.phone || '',
      s.department || '',
      isCancelled ? 'Cancelled' : 'Registered',
      ...dayValues,
      daysPresent,
      totalDays,
      pct,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return `\uFEFF${[headerRow, ...rows].join('\r\n')}`;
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

  const paymentHeaders = event.isPaid
    ? [
        'Pricing Category',
        'Entry Type',
        'Team Size',
        'Team Members',
        'Fee (INR)',
        'Payment Status',
        'Razorpay Payment ID',
      ]
    : [];

  const dynamicHeaders = formFields.map((f) => f.label);
  const headerRow = [...baseHeaders, ...paymentHeaders, ...dynamicHeaders].map(escapeCsvCell).join(',');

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

    const paymentValues = event.isPaid
      ? [
          reg.pricingCategoryName || '',
          reg.entryType || '',
          reg.teamSize ?? 1,
          (Array.isArray(reg.teamMembers) ? reg.teamMembers : [])
            .map((m) => `${m.name || ''} (${m.prn || '—'}, ${m.email || ''})`.trim())
            .join('; '),
          reg.feeAmount ?? 0,
          reg.paymentStatus || '',
          reg.razorpayPaymentId || '',
        ]
      : [];

    const dynamicValues = formFields.map((field) => {
      if (field.type === 'file') {
        return fileMap[field.fieldId] || '';
      }
      const val = reg.answers ? reg.answers[field.fieldId] : '';
      if (typeof val === 'boolean') return val ? 'Yes' : 'No';
      return val ?? '';
    });

    return [...baseValues, ...paymentValues, ...dynamicValues].map(escapeCsvCell).join(',');
  });

  return [headerRow, ...rows].join('\r\n');
};

const formatRecruitmentStage = (stage) => {
  const map = {
    registered: 'Registered',
    aptitude: 'Aptitude',
    interview: 'Interview',
    selected: 'Selected',
    rejected: 'Rejected',
  };
  return map[stage] || String(stage || '');
};

const formatRecruitmentDecision = (decision) => {
  if (decision === 'selected') return 'Selected';
  if (decision === 'rejected') return 'Rejected';
  return 'In Progress';
};

const buildRecruitmentCsv = (candidates) => {
  const headers = [
    'Candidate Name',
    'PRN',
    'Registration ID',
    'Email',
    'Phone',
    'Department',
    'Academic Year',
    'Registered At',
    'Current Stage',
    'Aptitude Score',
    'Aptitude Result',
    'Interview Panel',
    'Interview Score',
    'Interview Feedback',
    'Final Status',
    'Fallout Stage',
  ];

  const headerRow = headers.map(escapeCsvCell).join(',');
  const rows = candidates.map((c) =>
    [
      c.studentName || '',
      c.prn || '',
      c.registrationCode || String(c._id),
      c.email || '',
      c.phone || '',
      c.department || '',
      c.academicYear || '',
      c.registeredAt ? new Date(c.registeredAt).toISOString() : '',
      formatRecruitmentStage(c.currentStage),
      c.aptitudeScore !== null && c.aptitudeScore !== undefined ? c.aptitudeScore : '',
      c.aptitudeResult ? String(c.aptitudeResult).toUpperCase() : 'PENDING',
      c.panelName || '',
      c.interviewScore !== null && c.interviewScore !== undefined ? c.interviewScore : '',
      c.interviewFeedback || '',
      formatRecruitmentDecision(c.finalDecision),
      c.rejectionStage ? formatRecruitmentStage(c.rejectionStage) : '—',
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return `\uFEFF${[headerRow, ...rows].join('\r\n')}`;
};

module.exports = {
  buildRegistrationsCsv,
  buildAttendanceStageCsv,
  buildCompleteAttendanceReportCsv,
  buildRecruitmentCsv,
};
