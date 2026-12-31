const mongoose = require('mongoose');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const Attendance = require('../models/Attendance');
const AttendanceHistory = require('../models/AttendanceHistory');
const CandidateRecruitment = require('../models/CandidateRecruitment');
const AppError = require('../utils/AppError');
const {
  buildAttendanceStageCsv,
  buildCompleteAttendanceReportCsv,
} = require('../utils/csvExport');

const findEventByIdOrSlug = async (idOrSlug) => {
  if (mongoose.Types.ObjectId.isValid(idOrSlug)) {
    const byId = await Event.findById(idOrSlug);
    if (byId) return byId;
  }
  return Event.findOne({ slug: String(idOrSlug).toLowerCase() });
};

/**
 * Extract structured student metadata (PRN, phone, department, academicYear)
 * from dynamic form answers + field snapshots.
 */
const extractStudentMeta = (reg, event) => {
  const fields = [...(event.formFields || []), ...(reg.fieldSnapshots || [])];
  const answers = reg.answers || {};

  const findByPattern = (regex, fallbackTypes = []) => {
    for (const f of fields) {
      if (regex.test(f.label || '')) {
        const val = answers[f.fieldId];
        if (val !== undefined && val !== null && String(val).trim() !== '') {
          return String(val).trim();
        }
      }
    }
    if (fallbackTypes.length > 0) {
      for (const f of fields) {
        if (fallbackTypes.includes(f.type)) {
          const val = answers[f.fieldId];
          if (val !== undefined && val !== null && String(val).trim() !== '') {
            return String(val).trim();
          }
        }
      }
    }
    return '';
  };

  return {
    prn: findByPattern(/\bprn\b|roll\s*no|enrollment|student\s*id/i),
    phone: findByPattern(/mobile|phone|contact|whatsapp/i, ['phone']),
    department: findByPattern(/department|branch|dept|stream/i),
    academicYear: findByPattern(/year|semester|class|cohort/i),
  };
};

const getDayDate = (eventOrStartDate, dayNum) => {
  if (eventOrStartDate && typeof eventOrStartDate === 'object' && !(eventOrStartDate instanceof Date)) {
    const arr = eventOrStartDate.eventDates;
    if (Array.isArray(arr) && arr[dayNum - 1]) {
      return new Date(arr[dayNum - 1]);
    }
    const base = new Date(eventOrStartDate.eventDate);
    if (Number.isNaN(base.getTime())) return null;
    const d = new Date(base);
    d.setUTCDate(d.getUTCDate() + (dayNum - 1));
    return d;
  }
  const base = new Date(eventOrStartDate);
  if (Number.isNaN(base.getTime())) return null;
  const d = new Date(base);
  d.setUTCDate(d.getUTCDate() + (dayNum - 1));
  return d;
};

const getEventTotalDays = (event) => {
  if (Array.isArray(event.eventDates) && event.eventDates.length > 0) {
    return event.eventDates.length;
  }
  return Math.max(1, Number(event.totalDays) || Event.computeTotalDays(event.eventDate, event.endDate));
};

const computeStage = (registrationStatus, attendanceStatus) => {
  if (registrationStatus === 'cancelled') return 'cancelled';
  if (attendanceStatus === 'present') return 'checked_in';
  if (attendanceStatus === 'absent') return 'absent';
  return 'registered';
};

const buildAttendanceViewData = async (event, requestedDay = 1) => {
  const totalDays = getEventTotalDays(event);

  const effectiveDays = event.attendanceMode === 'daily' ? totalDays : 1;
  const selectedDay =
    event.attendanceMode === 'daily'
      ? Math.min(effectiveDays, Math.max(1, Number(requestedDay) || 1))
      : 1;

  const closedSet = new Set(event.closedAttendanceDays || []);

  const [registrations, attendanceRecords] = await Promise.all([
    Registration.find({
      eventId: event._id,
      registrationStatus: { $ne: 'pending' },
    })
      .sort({ registeredAt: -1 })
      .lean(),
    Attendance.find({ eventId: event._id }).lean(),
  ]);

  // Map: `${registrationId}:${eventDay}` -> attendanceDoc
  const attMap = new Map();
  for (const att of attendanceRecords) {
    attMap.set(`${String(att.registrationId)}:${att.eventDay}`, att);
  }

  const departmentSet = new Set();
  for (const f of event.formFields || []) {
    if (/department|branch|dept|stream/i.test(f.label || '')) {
      for (const opt of f.options || []) {
        if (opt) departmentSet.add(opt);
      }
    }
  }

  const students = registrations.map((reg) => {
    const meta = extractStudentMeta(reg, event);
    if (meta.department) departmentSet.add(meta.department);

    const dayStatuses = {};
    for (let d = 1; d <= effectiveDays; d += 1) {
      const rec = attMap.get(`${String(reg._id)}:${d}`);
      dayStatuses[d] = rec
        ? {
            status: rec.status,
            isMarked: true,
            markedAt: rec.markedAt,
            markedByName: rec.markedByName,
            lastModifiedAt: rec.lastModifiedAt,
          }
        : {
            status: 'absent',
            isMarked: false,
            markedAt: null,
            markedByName: '',
            lastModifiedAt: null,
          };
    }

    const selectedRec = dayStatuses[selectedDay];
    const attendanceStatus =
      reg.registrationStatus === 'cancelled' ? 'not_marked' : selectedRec.status;
    const stage = computeStage(reg.registrationStatus, attendanceStatus);

    return {
      _id: reg._id,
      registrationCode: reg.registrationCode,
      studentName: reg.studentName,
      email: reg.email,
      registrationStatus: reg.registrationStatus,
      registeredAt: reg.registeredAt,
      prn: meta.prn,
      phone: meta.phone,
      department: meta.department,
      academicYear: meta.academicYear,
      teamGroupId: reg.teamGroupId || '',
      memberNumber: reg.memberNumber || 1,
      isTeamMemberEntry: Boolean(reg.isTeamMemberEntry),
      entryType: reg.entryType || '',
      teamSize: reg.teamSize || 1,
      pricingCategoryName: reg.pricingCategoryName || '',
      attendanceStatus,
      isMarked: selectedRec.isMarked,
      stage,
      markedAt: selectedRec.markedAt,
      markedByName: selectedRec.markedByName,
      lastModifiedAt: selectedRec.lastModifiedAt,
      dayStatuses,
    };
  });

  // Compute summary for selectedDay
  const activeStudents = students.filter((s) => s.registrationStatus !== 'cancelled');
  const cancelledCount = students.length - activeStudents.length;
  const presentCount = activeStudents.filter((s) => s.attendanceStatus === 'present').length;
  const absentCount = activeStudents.filter((s) => s.attendanceStatus === 'absent').length;
  const notMarkedCount = activeStudents.filter((s) => !s.isMarked).length;
  const attendancePercentage =
    activeStudents.length > 0
      ? Math.round((presentCount / activeStudents.length) * 1000) / 10
      : 0;

  // Multi-day stats
  const perDayStats = [];
  for (let d = 1; d <= effectiveDays; d += 1) {
    const p = activeStudents.filter((s) => s.dayStatuses[d]?.status === 'present').length;
    const a = activeStudents.filter((s) => s.dayStatuses[d]?.status === 'absent').length;
    const nm = activeStudents.length - p - a;
    perDayStats.push({
      day: d,
      date: getDayDate(event, d),
      present: p,
      absent: a,
      notMarked: nm,
      attendancePercentage:
        activeStudents.length > 0 ? Math.round((p / activeStudents.length) * 1000) / 10 : 0,
      isClosed: closedSet.has(d),
    });
  }

  let uniqueStudentsAttended = 0;
  let attendedAllDays = 0;
  let missedOneOrMoreDays = 0;

  for (const s of activeStudents) {
    let daysPresent = 0;
    for (let d = 1; d <= effectiveDays; d += 1) {
      if (s.dayStatuses[d]?.status === 'present') daysPresent += 1;
    }
    if (daysPresent > 0) uniqueStudentsAttended += 1;
    if (daysPresent === effectiveDays) attendedAllDays += 1;
    else missedOneOrMoreDays += 1;
  }

  const days = Array.from({ length: effectiveDays }, (_, i) => ({
    day: i + 1,
    date: getDayDate(event, i + 1),
    isClosed: closedSet.has(i + 1),
  }));

  return {
    event: {
      _id: event._id,
      title: event.title,
      slug: event.slug,
      eventDate: event.eventDate,
      endDate: event.endDate || event.eventDate,
      eventDates: event.eventDates || [],
      totalDays,
      effectiveDays,
      attendanceMode: event.attendanceMode || 'one_time',
      workflowType: event.workflowType || 'standard',
      registrationStatus: event.registrationStatus || 'open',
      closedAttendanceDays: event.closedAttendanceDays || [],
      days,
      venue: event.venue,
      isPaid: Boolean(event.isPaid),
    },
    selectedDay,
    isDayClosed: closedSet.has(selectedDay),
    summary: {
      totalRegistrations: students.length,
      activeRegistrations: activeStudents.length,
      registered: activeStudents.length,
      present: presentCount,
      absent: absentCount,
      notMarked: notMarkedCount,
      cancelled: cancelledCount,
      attendancePercentage,
      totalDays,
      perDayStats,
      uniqueStudentsAttended,
      attendedAllDays,
      missedOneOrMoreDays,
    },
    departmentOptions: Array.from(departmentSet).sort(),
    students,
  };
};

const filterAndSortStudents = (students, query) => {
  const {
    stage = 'all',
    search = '',
    attendanceStatus = '',
    registrationStatus = '',
    department = '',
    sortBy = 'registeredAt',
    sortOrder = 'desc',
  } = query;

  let list = students;

  if (stage && stage !== 'all') {
    if (stage === 'registered') {
      list = list.filter((s) => s.registrationStatus !== 'cancelled');
    } else if (stage === 'checked_in') {
      list = list.filter(
        (s) => s.registrationStatus !== 'cancelled' && s.attendanceStatus === 'present'
      );
    } else if (stage === 'absent') {
      list = list.filter(
        (s) => s.registrationStatus !== 'cancelled' && s.attendanceStatus === 'absent'
      );
    } else if (stage === 'cancelled') {
      list = list.filter((s) => s.registrationStatus === 'cancelled');
    }
  }
  if (attendanceStatus && ['not_marked', 'present', 'absent'].includes(attendanceStatus)) {
    list = list.filter((s) => s.attendanceStatus === attendanceStatus);
  }
  if (registrationStatus) {
    if (registrationStatus === 'registered') {
      list = list.filter((s) => s.registrationStatus !== 'cancelled');
    } else if (registrationStatus === 'cancelled') {
      list = list.filter((s) => s.registrationStatus === 'cancelled');
    }
  }
  if (department) {
    const dLower = String(department).trim().toLowerCase();
    list = list.filter((s) => (s.department || '').toLowerCase() === dLower);
  }
  if (search && String(search).trim()) {
    const q = String(search).trim().toLowerCase();
    list = list.filter(
      (s) =>
        (s.studentName || '').toLowerCase().includes(q) ||
        (s.prn || '').toLowerCase().includes(q) ||
        (s.registrationCode || '').toLowerCase().includes(q) ||
        (s.teamGroupId || '').toLowerCase().includes(q) ||
        (s.email || '').toLowerCase().includes(q)
    );
  }

  const dir = sortOrder === 'asc' ? 1 : -1;
  list = [...list].sort((a, b) => {
    if (sortBy === 'name' || sortBy === 'studentName') {
      return dir * (a.studentName || '').localeCompare(b.studentName || '');
    }
    // Keep duo/team members grouped right underneath their team leader
    const ta = new Date(a.registeredAt || 0).getTime();
    const tb = new Date(b.registeredAt || 0).getTime();
    if (ta !== tb) return dir * (ta - tb);
    if (a.teamGroupId && a.teamGroupId === b.teamGroupId) {
      return (a.memberNumber || 1) - (b.memberNumber || 1);
    }
    return String(a.teamGroupId || '').localeCompare(String(b.teamGroupId || ''));
  });

  return list;
};

const getEventAttendance = async (req, res, next) => {
  try {
    const event = await findEventByIdOrSlug(req.params.eventId);
    if (!event) {
      return next(new AppError('Event not found.', 404));
    }

    const viewData = await buildAttendanceViewData(event, req.query.day);
    const filteredStudents = filterAndSortStudents(viewData.students, req.query);

    res.status(200).json({
      success: true,
      data: {
        ...viewData,
        students: filteredStudents,
      },
    });
  } catch (err) {
    next(err);
  }
};

const markAttendance = async (req, res, next) => {
  try {
    const event = await findEventByIdOrSlug(req.params.eventId);
    if (!event) {
      return next(new AppError('Event not found.', 404));
    }

    const { registrationId, day = 1, status, isCorrection = false, note = '' } = req.body;

    if (!registrationId || !mongoose.Types.ObjectId.isValid(registrationId)) {
      return next(new AppError('Valid registrationId is required.', 400));
    }

    if (!['present', 'absent'].includes(status)) {
      return next(new AppError('Attendance status must be present or absent.', 400));
    }

    const registration = await Registration.findOne({
      _id: registrationId,
      eventId: event._id,
    });

    if (!registration) {
      return next(new AppError('Student registration not found for this event.', 404));
    }

    if (registration.registrationStatus === 'cancelled') {
      return next(
        new AppError('Cannot mark attendance for a cancelled registration.', 400)
      );
    }

    const attendanceMode = event.attendanceMode || 'one_time';
    const effectiveDays =
      attendanceMode === 'daily' ? getEventTotalDays(event) : 1;
    const eventDay = attendanceMode === 'daily' ? Number(day) || 1 : 1;

    if (eventDay < 1 || eventDay > effectiveDays) {
      return next(new AppError(`Invalid event day. Must be between 1 and ${effectiveDays}.`, 400));
    }

    const closedDays = event.closedAttendanceDays || [];
    if (closedDays.includes(eventDay)) {
      return next(
        new AppError(
          `Attendance for Day ${eventDay} is closed. Reopen attendance for this day to make changes.`,
          400
        )
      );
    }

    const now = new Date();
    const adminName = req.admin?.name || req.admin?.email || 'Admin';

    const existing = await Attendance.findOne({
      eventId: event._id,
      registrationId: registration._id,
      eventDay,
    });

    if (existing && !isCorrection) {
      return next(
        new AppError(
          `Attendance is already marked as ${existing.status} for ${
            attendanceMode === 'daily' ? `Day ${eventDay}` : 'this event'
          }. Use Correct Attendance to update it.`,
          409
        )
      );
    }

    const previousStatus = existing ? existing.status : 'not_marked';
    const attendanceDate = getDayDate(event, eventDay);

    let attendanceDoc;
    if (!existing) {
      try {
        attendanceDoc = await Attendance.create({
          eventId: event._id,
          registrationId: registration._id,
          eventDay,
          attendanceDate,
          status,
          markedAt: now,
          markedBy: req.admin?._id || null,
          markedByName: adminName,
          lastModifiedAt: now,
        });
      } catch (err) {
        if (err && err.code === 11000) {
          return next(
            new AppError(
              'Attendance was just marked by another organizer. Refresh to view the latest status.',
              409
            )
          );
        }
        throw err;
      }
    } else {
      if (existing.status === status && !note) {
        return next(new AppError(`Attendance is already marked as ${status}.`, 409));
      }
      existing.status = status;
      existing.markedBy = req.admin?._id || null;
      existing.markedByName = adminName;
      existing.lastModifiedAt = now;
      if (!existing.markedAt) existing.markedAt = now;
      attendanceDoc = await existing.save();
    }

    const action = existing
      ? 'correct'
      : status === 'present'
        ? 'mark_present'
        : 'mark_absent';

    await AttendanceHistory.create({
      attendanceId: attendanceDoc._id,
      eventId: event._id,
      registrationId: registration._id,
      eventDay,
      attendanceMode,
      previousStatus,
      newStatus: status,
      action,
      note: String(note || '').trim(),
      changedAt: now,
      changedBy: req.admin?._id || null,
      changedByName: adminName,
    });

    // If recruitment event and marked present, ensure candidate enters Aptitude stage (while staying in Registered)
    if (event.workflowType === 'recruitment' && status === 'present') {
      let rec = await CandidateRecruitment.findOne({
        eventId: event._id,
        registrationId: registration._id,
      });
      if (!rec) {
        rec = new CandidateRecruitment({
          eventId: event._id,
          registrationId: registration._id,
          currentStage: 'aptitude',
          history: [
            {
              previousStage: 'registered',
              newStage: 'aptitude',
              action: 'move_to_aptitude',
              finalDecision: 'in_progress',
              note: 'Auto-moved on attendance check-in',
              changedAt: now,
              changedBy: req.admin?._id || null,
              changedByName: adminName,
            },
          ],
        });
        await rec.save();
      } else if (rec.currentStage === 'registered') {
        rec.currentStage = 'aptitude';
        rec.history.push({
          previousStage: 'registered',
          newStage: 'aptitude',
          action: 'move_to_aptitude',
          finalDecision: 'in_progress',
          note: 'Auto-moved on attendance check-in',
          changedAt: now,
          changedBy: req.admin?._id || null,
          changedByName: adminName,
        });
        await rec.save();
      }
    }

    res.status(200).json({
      success: true,
      message: existing
        ? `Attendance corrected to ${status}.`
        : `Marked ${status} successfully.`,
      data: {
        attendance: attendanceDoc,
      },
    });
  } catch (err) {
    next(err);
  }
};

const closeAttendanceDay = async (req, res, next) => {
  try {
    const event = await findEventByIdOrSlug(req.params.eventId);
    if (!event) {
      return next(new AppError('Event not found.', 404));
    }

    const attendanceMode = event.attendanceMode || 'one_time';
    const effectiveDays =
      attendanceMode === 'daily' ? getEventTotalDays(event) : 1;
    const eventDay = attendanceMode === 'daily' ? Number(req.params.day) || 1 : 1;

    if (eventDay < 1 || eventDay > effectiveDays) {
      return next(new AppError(`Invalid event day. Must be between 1 and ${effectiveDays}.`, 400));
    }

    if ((event.closedAttendanceDays || []).includes(eventDay)) {
      return next(new AppError(`Attendance for Day ${eventDay} is already closed.`, 400));
    }

    await Event.updateOne({ _id: event._id }, { $addToSet: { closedAttendanceDays: eventDay } });

    const [activeRegistrations, existingRecords] = await Promise.all([
      Registration.find({
        eventId: event._id,
        registrationStatus: { $nin: ['cancelled', 'pending'] },
      })
        .select('_id')
        .lean(),
      Attendance.find({ eventId: event._id, eventDay }).select('registrationId').lean(),
    ]);

    const markedSet = new Set(existingRecords.map((r) => String(r.registrationId)));
    const unmarked = activeRegistrations.filter((r) => !markedSet.has(String(r._id)));

    const now = new Date();
    const adminName = req.admin?.name || req.admin?.email || 'Admin';
    const attendanceDate = getDayDate(event, eventDay);

    let autoAbsentCount = 0;
    for (const reg of unmarked) {
      try {
        const created = await Attendance.create({
          eventId: event._id,
          registrationId: reg._id,
          eventDay,
          attendanceDate,
          status: 'absent',
          markedAt: now,
          markedBy: req.admin?._id || null,
          markedByName: adminName,
          lastModifiedAt: now,
        });
        await AttendanceHistory.create({
          attendanceId: created._id,
          eventId: event._id,
          registrationId: reg._id,
          eventDay,
          attendanceMode,
          previousStatus: 'not_marked',
          newStatus: 'absent',
          action: 'auto_absent_on_close',
          note: `Auto-marked absent when Day ${eventDay} attendance was closed`,
          changedAt: now,
          changedBy: req.admin?._id || null,
          changedByName: adminName,
        });
        autoAbsentCount += 1;
      } catch (err) {
        if (!err || err.code !== 11000) {
          throw err;
        }
      }
    }

    res.status(200).json({
      success: true,
      message: `Attendance for Day ${eventDay} closed. ${autoAbsentCount} unmarked student(s) marked absent.`,
      data: {
        day: eventDay,
        autoAbsentCount,
      },
    });
  } catch (err) {
    next(err);
  }
};

const reopenAttendanceDay = async (req, res, next) => {
  try {
    const event = await findEventByIdOrSlug(req.params.eventId);
    if (!event) {
      return next(new AppError('Event not found.', 404));
    }

    const attendanceMode = event.attendanceMode || 'one_time';
    const effectiveDays =
      attendanceMode === 'daily' ? getEventTotalDays(event) : 1;
    const eventDay = attendanceMode === 'daily' ? Number(req.params.day) || 1 : 1;

    if (eventDay < 1 || eventDay > effectiveDays) {
      return next(new AppError(`Invalid event day. Must be between 1 and ${effectiveDays}.`, 400));
    }

    await Event.updateOne({ _id: event._id }, { $pull: { closedAttendanceDays: eventDay } });

    res.status(200).json({
      success: true,
      message: `Attendance for Day ${eventDay} reopened.`,
      data: {
        day: eventDay,
      },
    });
  } catch (err) {
    next(err);
  }
};

const getStudentAttendanceHistory = async (req, res, next) => {
  try {
    const event = await findEventByIdOrSlug(req.params.eventId);
    if (!event) {
      return next(new AppError('Event not found.', 404));
    }

    const { registrationId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(registrationId)) {
      return next(new AppError('Invalid registrationId.', 400));
    }

    const registration = await Registration.findOne({
      _id: registrationId,
      eventId: event._id,
    }).lean();

    if (!registration) {
      return next(new AppError('Registration not found for this event.', 404));
    }

    const [attendanceRecords, history] = await Promise.all([
      Attendance.find({ eventId: event._id, registrationId: registration._id })
        .sort({ eventDay: 1 })
        .lean(),
      AttendanceHistory.find({ eventId: event._id, registrationId: registration._id })
        .sort({ changedAt: -1 })
        .lean(),
    ]);

    const meta = extractStudentMeta(registration, event);
    const effectiveDays =
      event.attendanceMode === 'daily' ? getEventTotalDays(event) : 1;

    const recordMap = new Map(attendanceRecords.map((r) => [r.eventDay, r]));
    const daySummaries = Array.from({ length: effectiveDays }, (_, i) => {
      const d = i + 1;
      const rec = recordMap.get(d);
      return {
        day: d,
        date: getDayDate(event, d),
        status: rec ? rec.status : 'not_marked',
        markedAt: rec?.markedAt || null,
        lastModifiedAt: rec?.lastModifiedAt || null,
        markedByName: rec?.markedByName || '',
      };
    });

    res.status(200).json({
      success: true,
      data: {
        student: {
          _id: registration._id,
          registrationCode: registration.registrationCode,
          studentName: registration.studentName,
          email: registration.email,
          registrationStatus: registration.registrationStatus,
          registeredAt: registration.registeredAt,
          ...meta,
        },
        attendanceMode: event.attendanceMode || 'one_time',
        totalDays: effectiveDays,
        daySummaries,
        history,
      },
    });
  } catch (err) {
    next(err);
  }
};

const exportEventAttendanceCsv = async (req, res, next) => {
  try {
    const event = await findEventByIdOrSlug(req.params.eventId);
    if (!event) {
      return next(new AppError('Event not found.', 404));
    }

    const { type = 'stage', stage = 'all', day = 1 } = req.query;
    const viewData = await buildAttendanceViewData(event, day);

    let csvContent = '';
    let filename = '';

    if (type === 'complete_report') {
      const filtered = filterAndSortStudents(viewData.students, {
        ...req.query,
        stage: 'all',
      });
      csvContent = buildCompleteAttendanceReportCsv(viewData.event, filtered);
      filename = `${viewData.event.slug}-complete-attendance-report.csv`;
    } else if (type === 'all') {
      const filtered = filterAndSortStudents(viewData.students, {
        ...req.query,
        stage: 'all',
      });
      csvContent = buildAttendanceStageCsv(
        filtered,
        viewData.selectedDay,
        viewData.event.attendanceMode
      );
      filename =
        viewData.event.attendanceMode === 'daily'
          ? `${viewData.event.slug}-day-${viewData.selectedDay}-all-students.csv`
          : `${viewData.event.slug}-all-students-attendance.csv`;
    } else {
      const filtered = filterAndSortStudents(viewData.students, {
        ...req.query,
        stage,
      });
      csvContent = buildAttendanceStageCsv(
        filtered,
        viewData.selectedDay,
        viewData.event.attendanceMode
      );
      const stageSlug = String(stage).replace(/_/g, '-');
      filename =
        viewData.event.attendanceMode === 'daily'
          ? `${viewData.event.slug}-day-${viewData.selectedDay}-${stageSlug}.csv`
          : `${viewData.event.slug}-${stageSlug}.csv`;
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.status(200).send(csvContent);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getEventAttendance,
  markAttendance,
  closeAttendanceDay,
  reopenAttendanceDay,
  getStudentAttendanceHistory,
  exportEventAttendanceCsv,
};
