require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const InterviewPanel = require('../models/InterviewPanel');
const CandidateRecruitment = require('../models/CandidateRecruitment');

const CANDIDATES = [
  { name: 'Aarav Kulkarni', prn: 2403201, phone: '9823022101', dept: 'Computer Science' },
  { name: 'Diya Deshmukh', prn: 2403202, phone: '9823022102', dept: 'Information Technology' },
  { name: 'Rohan Sharma', prn: 2403203, phone: '9823022103', dept: 'Computer Science' },
  { name: 'Sneha Joshi', prn: 2403204, phone: '9823022104', dept: 'Electronics and Telecommunication' },
  { name: 'Karan Patil', prn: 2403205, phone: '9823022105', dept: 'Robotics and Automation' },
  { name: 'Priya More', prn: 2403206, phone: '9823022106', dept: 'Computer Science' },
  { name: 'Aditya Pawar', prn: 2403207, phone: '9823022107', dept: 'Mechatronics' },
  { name: 'Neha Shinde', prn: 2403208, phone: '9823022108', dept: 'Information Technology' },
  { name: 'Vikram Chavan', prn: 2403209, phone: '9823022109', dept: 'Mechanical' },
  { name: 'Ananya Sawant', prn: 2403210, phone: '9823022110', dept: 'Computer Science' },
  { name: 'Siddharth Jadhav', prn: 2403211, phone: '9823022111', dept: 'Civil' },
  { name: 'Tanvi Mane', prn: 2403212, phone: '9823022112', dept: 'Electronics and Telecommunication' },
  { name: 'Omkar Kale', prn: 2403213, phone: '9823022113', dept: 'Computer Science' },
  { name: 'Pooja Bhosale', prn: 2403214, phone: '9823022114', dept: 'Information Technology' },
  { name: 'Meera Gaikwad', prn: 2403215, phone: '9823022115', dept: 'Robotics and Automation' },
  { name: 'Yash Gokhale', prn: 2403216, phone: '9823022116', dept: 'Computer Science' },
];

const buildDynamicAnswers = (event, candidate, email) => {
  const answers = {};
  for (const field of event.formFields || []) {
    const label = (field.label || '').toLowerCase();
    if (label.includes('name')) {
      answers[field.fieldId] = candidate.name;
    } else if (label.includes('prn') || label.includes('roll')) {
      answers[field.fieldId] = candidate.prn;
    } else if (label.includes('mobile') || label.includes('phone') || field.type === 'phone') {
      answers[field.fieldId] = Number(candidate.phone);
    } else if (field.type === 'email' || label.includes('email')) {
      answers[field.fieldId] = email;
    } else if (label.includes('department') || label.includes('branch') || label.includes('dept')) {
      const opts = field.options || [];
      answers[field.fieldId] = opts.includes(candidate.dept) ? candidate.dept : (opts[0] || candidate.dept);
    } else if (field.type === 'dropdown' || field.type === 'radio') {
      answers[field.fieldId] = field.options?.[0] || 'Option 1';
    } else if (field.type === 'checkbox') {
      answers[field.fieldId] = field.options?.length ? [field.options[0]] : true;
    } else if (field.type === 'number') {
      answers[field.fieldId] = 1;
    } else if (field.type !== 'file') {
      answers[field.fieldId] = 'Demo response';
    }
  }
  return answers;
};

const run = async () => {
  try {
    await connectDB();

    const event = await Event.findOne({ workflowType: 'recruitment' }).sort({ createdAt: -1 });
    if (!event) {
      console.error('No recruitment event found (workflowType: "recruitment").');
      process.exitCode = 1;
      return;
    }

    console.log(`Found recruitment event: "${event.title}" (${event._id})`);

    // Ensure 2 Interview Panels exist
    const ensurePanel = async (spec) => {
      let panel = await InterviewPanel.findOne({ eventId: event._id, name: spec.name });
      if (!panel) {
        panel = await InterviewPanel.create({ eventId: event._id, ...spec });
        console.log(`Created panel: ${panel.name}`);
      }
      return panel;
    };

    const panelA = await ensurePanel({
      name: 'Panel A — Core Tech',
      location: 'CS Lab 301',
      scheduledAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
      interviewers: [
        { name: 'Prof. S. Deshpande', role: 'Faculty Advisor', email: 's.deshpande@ritindia.edu' },
        { name: 'Riya Verma', role: 'Club Technical Lead', email: 'riya@ritindia.edu' },
      ],
    });

    const panelB = await ensurePanel({
      name: 'Panel B — Systems & Design',
      location: 'Innovation Room 204',
      scheduledAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000 + 3600 * 1000),
      interviewers: [
        { name: 'Arjun Nair', role: 'Alumni Mentor', email: 'arjun@ritindia.edu' },
        { name: 'Kunal Joshi', role: 'Design Lead', email: 'kunal@ritindia.edu' },
      ],
    });

    const fieldSnapshots = (event.formFields || []).map((f) => ({
      fieldId: f.fieldId,
      label: f.label,
      type: f.type,
    }));

    let createdRegs = 0;
    let createdRecs = 0;
    const now = Date.now();

    for (let i = 0; i < CANDIDATES.length; i += 1) {
      const c = CANDIDATES[i];
      const email = `${c.prn}@ritindia.edu`;

      let reg = await Registration.findOne({ eventId: event._id, email });
      if (!reg) {
        reg = await Registration.create({
          eventId: event._id,
          studentName: c.name,
          email,
          answers: buildDynamicAnswers(event, c, email),
          fieldSnapshots,
          registrationStatus: 'confirmed',
          registeredAt: new Date(now - (24 - i) * 3600 * 1000),
        });
        createdRegs += 1;
      }

      const existingRec = await CandidateRecruitment.findOne({
        eventId: event._id,
        registrationId: reg._id,
      });
      if (existingRec) continue;

      const t0 = new Date(now - 6 * 3600 * 1000);
      const t1 = new Date(now - 4 * 3600 * 1000);
      const t2 = new Date(now - 2 * 3600 * 1000);
      const t3 = new Date(now - 1 * 3600 * 1000);

      let recPayload = {
        eventId: event._id,
        registrationId: reg._id,
        currentStage: 'registered',
        finalDecision: 'in_progress',
        history: [],
      };

      if (i >= 4 && i <= 6) {
        // 3 in Aptitude (pending evaluation)
        recPayload = {
          ...recPayload,
          currentStage: 'aptitude',
          history: [
            {
              previousStage: 'registered',
              newStage: 'aptitude',
              action: 'move_to_aptitude',
              finalDecision: 'in_progress',
              changedAt: t0,
              changedByName: 'Club Administrator',
            },
          ],
        };
      } else if (i >= 7 && i <= 9) {
        // 3 in Interview (2 assigned to panels, 1 unassigned)
        const assignedPanel = i === 7 ? panelA : i === 8 ? panelB : null;
        const history = [
          {
            previousStage: 'registered',
            newStage: 'aptitude',
            action: 'move_to_aptitude',
            finalDecision: 'in_progress',
            changedAt: t0,
            changedByName: 'Club Administrator',
          },
          {
            previousStage: 'aptitude',
            newStage: 'interview',
            action: 'aptitude_pass',
            aptitudeScore: 80 + i,
            aptitudeResult: 'pass',
            finalDecision: 'in_progress',
            changedAt: t1,
            changedByName: 'Club Administrator',
          },
        ];
        if (assignedPanel) {
          history.push({
            previousStage: 'interview',
            newStage: 'interview',
            action: 'assign_panel',
            panelId: assignedPanel._id,
            panelName: assignedPanel.name,
            finalDecision: 'in_progress',
            changedAt: t2,
            changedByName: 'Club Administrator',
          });
        }
        recPayload = {
          ...recPayload,
          currentStage: 'interview',
          aptitudeScore: 80 + i,
          aptitudeResult: 'pass',
          aptitudeMarkedAt: t1,
          panelId: assignedPanel ? assignedPanel._id : null,
          interviewDate: assignedPanel ? assignedPanel.scheduledAt : null,
          history,
        };
      } else if (i >= 10 && i <= 12) {
        // 3 Selected
        const assignedPanel = i % 2 === 0 ? panelA : panelB;
        recPayload = {
          ...recPayload,
          currentStage: 'selected',
          aptitudeScore: 84 + (i - 10) * 3,
          aptitudeResult: 'pass',
          aptitudeMarkedAt: t1,
          panelId: assignedPanel._id,
          interviewDate: assignedPanel.scheduledAt,
          interviewScore: 88 + (i - 10) * 3,
          interviewFeedback: 'Strong problem-solving, clean code structure, and confident communication.',
          interviewRemarks: 'Recommended for core team',
          interviewDecision: 'selected',
          interviewEvaluatedAt: t3,
          finalDecision: 'selected',
          history: [
            {
              previousStage: 'registered',
              newStage: 'aptitude',
              action: 'move_to_aptitude',
              finalDecision: 'in_progress',
              changedAt: t0,
              changedByName: 'Club Administrator',
            },
            {
              previousStage: 'aptitude',
              newStage: 'interview',
              action: 'aptitude_pass',
              aptitudeScore: 84 + (i - 10) * 3,
              aptitudeResult: 'pass',
              finalDecision: 'in_progress',
              changedAt: t1,
              changedByName: 'Club Administrator',
            },
            {
              previousStage: 'interview',
              newStage: 'interview',
              action: 'assign_panel',
              panelId: assignedPanel._id,
              panelName: assignedPanel.name,
              finalDecision: 'in_progress',
              changedAt: t2,
              changedByName: 'Club Administrator',
            },
            {
              previousStage: 'interview',
              newStage: 'selected',
              action: 'interview_selected',
              panelId: assignedPanel._id,
              panelName: assignedPanel.name,
              interviewScore: 88 + (i - 10) * 3,
              interviewFeedback: 'Strong problem-solving, clean code structure, and confident communication.',
              finalDecision: 'selected',
              changedAt: t3,
              changedByName: 'Club Administrator',
            },
          ],
        };
      } else if (i === 13 || i === 14) {
        // 2 Rejected at Aptitude (Fallout: Aptitude)
        recPayload = {
          ...recPayload,
          currentStage: 'rejected',
          aptitudeScore: 34 + (i - 13) * 4,
          aptitudeResult: 'fail',
          aptitudeMarkedAt: t1,
          finalDecision: 'rejected',
          rejectionStage: 'aptitude',
          history: [
            {
              previousStage: 'registered',
              newStage: 'aptitude',
              action: 'move_to_aptitude',
              finalDecision: 'in_progress',
              changedAt: t0,
              changedByName: 'Club Administrator',
            },
            {
              previousStage: 'aptitude',
              newStage: 'rejected',
              action: 'aptitude_fail',
              aptitudeScore: 34 + (i - 13) * 4,
              aptitudeResult: 'fail',
              finalDecision: 'rejected',
              rejectionStage: 'aptitude',
              note: 'Below aptitude cutoff',
              changedAt: t1,
              changedByName: 'Club Administrator',
            },
          ],
        };
      } else if (i === 15) {
        // 1 Rejected at Interview (Fallout: Interview)
        recPayload = {
          ...recPayload,
          currentStage: 'rejected',
          aptitudeScore: 78,
          aptitudeResult: 'pass',
          aptitudeMarkedAt: t1,
          panelId: panelB._id,
          interviewDate: panelB.scheduledAt,
          interviewScore: 46,
          interviewFeedback: 'Needs more practice with data structures and debugging.',
          interviewRemarks: 'Encourage to reapply next semester',
          interviewDecision: 'rejected',
          interviewEvaluatedAt: t3,
          finalDecision: 'rejected',
          rejectionStage: 'interview',
          history: [
            {
              previousStage: 'registered',
              newStage: 'aptitude',
              action: 'move_to_aptitude',
              finalDecision: 'in_progress',
              changedAt: t0,
              changedByName: 'Club Administrator',
            },
            {
              previousStage: 'aptitude',
              newStage: 'interview',
              action: 'aptitude_pass',
              aptitudeScore: 78,
              aptitudeResult: 'pass',
              finalDecision: 'in_progress',
              changedAt: t1,
              changedByName: 'Club Administrator',
            },
            {
              previousStage: 'interview',
              newStage: 'interview',
              action: 'assign_panel',
              panelId: panelB._id,
              panelName: panelB.name,
              finalDecision: 'in_progress',
              changedAt: t2,
              changedByName: 'Club Administrator',
            },
            {
              previousStage: 'interview',
              newStage: 'rejected',
              action: 'interview_rejected',
              panelId: panelB._id,
              panelName: panelB.name,
              interviewScore: 46,
              interviewFeedback: 'Needs more practice with data structures and debugging.',
              finalDecision: 'rejected',
              rejectionStage: 'interview',
              changedAt: t3,
              changedByName: 'Club Administrator',
            },
          ],
        };
      }

      await CandidateRecruitment.create(recPayload);
      createdRecs += 1;
    }

    console.log(
      `Seeded ${createdRegs} new registration(s) and ${createdRecs} recruitment record(s) into "${event.title}".`
    );
  } catch (err) {
    console.error('Recruitment seed failed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
};

run();
