require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const Attendance = require('../models/Attendance');
const AttendanceHistory = require('../models/AttendanceHistory');
const CandidateRecruitment = require('../models/CandidateRecruitment');

const STUDENT_POOL = [
  { name: 'Aarav Kulkarni', email: 'aarav.kulkarni@ritindia.edu', prn: '2303001', phone: '9823011001', dept: 'Computer' },
  { name: 'Riya Deshmukh', email: 'riya.deshmukh@ritindia.edu', prn: '2303002', phone: '9823011002', dept: 'IT' },
  { name: 'Siddharth Patil', email: 'siddharth.patil@ritindia.edu', prn: '2303003', phone: '9823011003', dept: 'Computer' },
  { name: 'Ananya Joshi', email: 'ananya.joshi@ritindia.edu', prn: '2303004', phone: '9823011004', dept: 'ENTC' },
  { name: 'Omkar Shinde', email: 'omkar.shinde@ritindia.edu', prn: '2303005', phone: '9823011005', dept: 'Mechanical' },
  { name: 'Sneha Pawar', email: 'sneha.pawar@ritindia.edu', prn: '2303006', phone: '9823011006', dept: 'IT' },
  { name: 'Rohan Chavan', email: 'rohan.chavan@ritindia.edu', prn: '2303007', phone: '9823011007', dept: 'Computer' },
  { name: 'Priya More', email: 'priya.more@ritindia.edu', prn: '2303008', phone: '9823011008', dept: 'AIML' },
  { name: 'Kunal Jadhav', email: 'kunal.jadhav@ritindia.edu', prn: '2303009', phone: '9823011009', dept: 'Civil' },
  { name: 'Meera Gokhale', email: 'meera.gokhale@ritindia.edu', prn: '2303010', phone: '9823011010', dept: 'Computer' },
  { name: 'Yash Kale', email: 'yash.kale@ritindia.edu', prn: '2303011', phone: '9823011011', dept: 'IT' },
  { name: 'Isha Bhosale', email: 'isha.bhosale@ritindia.edu', prn: '2303012', phone: '9823011012', dept: 'ENTC' },
  { name: 'Pranav Sawant', email: 'pranav.sawant@ritindia.edu', prn: '2303013', phone: '9823011013', dept: 'Computer' },
  { name: 'Tanvi Naik', email: 'tanvi.naik@ritindia.edu', prn: '2303014', phone: '9823011014', dept: 'AIML' },
  { name: 'Aditya Mane', email: 'aditya.mane@ritindia.edu', prn: '2303015', phone: '9823011015', dept: 'Mechanical' },
  { name: 'Neha Rane', email: 'neha.rane@ritindia.edu', prn: '2303016', phone: '9823011016', dept: 'IT' },
  { name: 'Harshvardhan Thorat', email: 'harsh.thorat@ritindia.edu', prn: '2303017', phone: '9823011017', dept: 'Computer' },
  { name: 'Pooja Gaikwad', email: 'pooja.gaikwad@ritindia.edu', prn: '2303018', phone: '9823011018', dept: 'ENTC' },
  { name: 'Devansh Kulkarni', email: 'devansh.k@ritindia.edu', prn: '2303019', phone: '9823011019', dept: 'Computer' },
  { name: 'Sakshi Salunkhe', email: 'sakshi.salunkhe@ritindia.edu', prn: '2303020', phone: '9823011020', dept: 'IT' },
  { name: 'Tejas Mohite', email: 'tejas.mohite@ritindia.edu', prn: '2303021', phone: '9823011021', dept: 'Computer' },
  { name: 'Shruti Kamble', email: 'shruti.kamble@ritindia.edu', prn: '2303022', phone: '9823011022', dept: 'AIML' },
  { name: 'Varun Jagtap', email: 'varun.jagtap@ritindia.edu', prn: '2303023', phone: '9823011023', dept: 'Mechanical' },
  { name: 'Aishwarya Desai', email: 'aishwarya.desai@ritindia.edu', prn: '2303024', phone: '9823011024', dept: 'IT' },
  { name: 'Sanket Phadke', email: 'sanket.phadke@ritindia.edu', prn: '2303025', phone: '9823011025', dept: 'Computer' },
  { name: 'Krutika Patwardhan', email: 'krutika.p@ritindia.edu', prn: '2303026', phone: '9823011026', dept: 'ENTC' },
  { name: 'Nikhil Bapat', email: 'nikhil.bapat@ritindia.edu', prn: '2303027', phone: '9823011027', dept: 'Computer' },
  { name: 'Vaishnavi Kulkarni', email: 'vaishnavi.k@ritindia.edu', prn: '2303028', phone: '9823011028', dept: 'IT' },
  { name: 'Mayur Londhe', email: 'mayur.londhe@ritindia.edu', prn: '2303029', phone: '9823011029', dept: 'Civil' },
  { name: 'Gauri Karande', email: 'gauri.karande@ritindia.edu', prn: '2303030', phone: '9823011030', dept: 'AIML' },
  { name: 'Rutuja Wagh', email: 'rutuja.wagh@ritindia.edu', prn: '2303031', phone: '9823011031', dept: 'Computer' },
  { name: 'Chinmay Deshpande', email: 'chinmay.d@ritindia.edu', prn: '2303032', phone: '9823011032', dept: 'IT' },
  { name: 'Aditi Chitale', email: 'aditi.chitale@ritindia.edu', prn: '2303033', phone: '9823011033', dept: 'ENTC' },
  { name: 'Shubham Kadam', email: 'shubham.kadam@ritindia.edu', prn: '2303034', phone: '9823011034', dept: 'Mechanical' },
  { name: 'Rhea Joshi', email: 'rhea.joshi@ritindia.edu', prn: '2303035', phone: '9823011035', dept: 'Computer' },
  { name: 'Manas Kulkarni', email: 'manas.k@ritindia.edu', prn: '2303036', phone: '9823011036', dept: 'IT' },
  { name: 'Kavya Nair', email: 'kavya.nair@ritindia.edu', prn: '2303037', phone: '9823011037', dept: 'AIML' },
  { name: 'Saurabh Gadkari', email: 'saurabh.g@ritindia.edu', prn: '2303038', phone: '9823011038', dept: 'Computer' },
  { name: 'Diya Paranjape', email: 'diya.p@ritindia.edu', prn: '2303039', phone: '9823011039', dept: 'IT' },
  { name: 'Arjun Bendre', email: 'arjun.bendre@ritindia.edu', prn: '2303040', phone: '9823011040', dept: 'Computer' },
];

const YEARS = ['FE', 'SE', 'TE', 'BE'];
const SKILLS = ['Web Development', 'Data Structures & C/C++', 'UI/UX Design', 'Python & AI/ML', 'App Development'];

const buildAnswersForStudent = (formFields, student, idx) => {
  const answers = {};
  const uploadedFiles = [];

  for (const field of formFields || []) {
    const label = String(field.label || '').toLowerCase();
    if (field.type === 'file') {
      const url = `https://res.cloudinary.com/demo/image/upload/sample.pdf`;
      answers[field.fieldId] = url;
      uploadedFiles.push({
        fieldId: field.fieldId,
        fieldLabel: field.label,
        originalName: `${student.name.toLowerCase().replace(/\s+/g, '_')}_resume.pdf`,
        mimeType: 'application/pdf',
        size: 142000 + idx * 1024,
        url,
        publicId: '',
      });
    } else if (field.type === 'email' || /email/.test(label)) {
      answers[field.fieldId] = student.email;
    } else if (field.type === 'phone' || /phone|mobile|contact|whatsapp/.test(label)) {
      answers[field.fieldId] = student.phone;
    } else if (/\bprn\b|roll|enrollment|student\s*id/.test(label)) {
      answers[field.fieldId] = student.prn;
    } else if (/name/.test(label)) {
      answers[field.fieldId] = student.name;
    } else if (/department|branch|dept|stream/.test(label)) {
      const opts = Array.isArray(field.options) && field.options.length > 0 ? field.options : null;
      answers[field.fieldId] = opts ? opts[idx % opts.length] : student.dept;
    } else if (/year|semester|class/.test(label)) {
      const opts = Array.isArray(field.options) && field.options.length > 0 ? field.options : null;
      answers[field.fieldId] = opts ? opts[idx % opts.length] : YEARS[idx % YEARS.length];
    } else if (field.type === 'dropdown' || field.type === 'radio') {
      const opts = Array.isArray(field.options) && field.options.length > 0 ? field.options : ['Option A'];
      answers[field.fieldId] = opts[idx % opts.length];
    } else if (field.type === 'checkbox') {
      const opts = Array.isArray(field.options) && field.options.length > 0 ? field.options : null;
      answers[field.fieldId] = opts ? [opts[idx % opts.length]] : true;
    } else if (field.type === 'number') {
      const min = field.min ?? 1;
      const max = field.max ?? 100;
      answers[field.fieldId] = Math.min(max, Math.max(min, min + (idx % 10)));
    } else if (field.type === 'date') {
      answers[field.fieldId] = '2026-12-20';
    } else if (field.type === 'textarea') {
      answers[field.fieldId] = `Excited to participate and collaborate with Oyster Kode Club! Interested in ${SKILLS[idx % SKILLS.length]}.`;
    } else {
      answers[field.fieldId] = `${SKILLS[idx % SKILLS.length]}`;
    }
  }

  return { answers, uploadedFiles };
};

const run = async () => {
  await connectDB();

  const events = await Event.find().sort({ createdAt: 1 });
  if (events.length === 0) {
    console.log('No events found in database.');
    await mongoose.disconnect();
    return;
  }

  console.log(`Found ${events.length} event(s): ${events.map((e) => e.title).join(', ')}`);

  const [delReg, delAtt, delHist, delRec] = await Promise.all([
    Registration.deleteMany({}),
    Attendance.deleteMany({}),
    AttendanceHistory.deleteMany({}),
    CandidateRecruitment.deleteMany({}),
  ]);
  console.log(
    `Cleaned DB — removed ${delReg.deletedCount} registrations, ${delAtt.deletedCount} attendance records, ${delHist.deletedCount} history entries, ${delRec.deletedCount} recruitment records.`
  );

  const year = new Date().getFullYear();

  for (let eIdx = 0; eIdx < events.length; eIdx += 1) {
    const evt = events[eIdx];
    const formFields = evt.formFields || [];
    const fieldSnapshots = formFields.map((f) => ({
      fieldId: f.fieldId,
      label: f.label,
      type: f.type,
    }));

    const pricingCategories = Array.isArray(evt.pricingCategories) ? evt.pricingCategories : [];
    const isPaid = Boolean(evt.isPaid) && pricingCategories.length > 0;
    const docs = [];

    for (let i = 0; i < 20; i += 1) {
      const student = STUDENT_POOL[(eIdx * 20 + i) % STUDENT_POOL.length];
      const { answers, uploadedFiles } = buildAnswersForStudent(formFields, student, i);

      let pricingCategoryId = '';
      let pricingCategoryName = '';
      let entryType = '';
      let teamSize = 1;
      let teamMembers = [];
      let feeAmount = 0;
      let paymentStatus = 'not_required';
      let razorpayOrderId = '';
      let razorpayPaymentId = '';
      let paidAt = null;

      if (isPaid) {
        const cat = pricingCategories[i % pricingCategories.length];
        pricingCategoryId = cat.categoryId;
        pricingCategoryName = cat.name;
        entryType = cat.entryType;
        feeAmount = Number(cat.fee) || 0;
        teamSize = cat.entryType === 'duo' ? 2 : cat.entryType === 'team' ? cat.minTeamSize || 2 : 1;
        paymentStatus = feeAmount > 0 ? 'paid' : 'not_required';
        if (feeAmount > 0) {
          razorpayOrderId = `order_seed_${eIdx + 1}_${i + 1}`;
          razorpayPaymentId = `pay_seed_${eIdx + 1}_${i + 1}`;
          paidAt = new Date(Date.now() - (20 - i) * 3600000);
        }
        if (teamSize > 1) {
          for (let m = 1; m < teamSize; m += 1) {
            const mate = STUDENT_POOL[(eIdx * 20 + i + m + 10) % STUDENT_POOL.length];
            const mateAns = buildAnswersForStudent(formFields, mate, i + m).answers;
            teamMembers.push({
              name: mate.name,
              email: mate.email,
              prn: mate.prn,
              answers: mateAns,
            });
          }
        }
      }

      const codeSuffix = `${eIdx + 1}${String(i + 1).padStart(2, '0')}${Math.random()
        .toString(36)
        .substring(2, 4)
        .toUpperCase()}`;

      const teamGroupId = teamSize > 1 ? `TEAM-${year}-${eIdx + 1}${String(i + 1).padStart(2, '0')}` : '';
      const regTimestamp = new Date(Date.now() - (20 - i) * 3600000);

      docs.push({
        registrationCode: `REG-${year}-${codeSuffix}`,
        eventId: evt._id,
        studentName: student.name,
        email: student.email,
        answers,
        fieldSnapshots,
        uploadedFiles,
        registrationStatus: 'confirmed',
        isPaidRegistration: isPaid,
        pricingCategoryId,
        pricingCategoryName,
        entryType,
        teamSize,
        teamGroupId,
        memberNumber: 1,
        isTeamMemberEntry: false,
        teamMembers,
        feeAmount,
        paymentStatus,
        razorpayOrderId,
        razorpayOrderIds: razorpayOrderId ? [razorpayOrderId] : [],
        razorpayPaymentId,
        paidAt,
        registeredAt: regTimestamp,
      });

      if (teamSize > 1 && teamMembers.length > 0) {
        for (let mIdx = 0; mIdx < teamMembers.length; mIdx += 1) {
          const mate = teamMembers[mIdx];
          const childSuffix = `${eIdx + 1}${String(i + 1).padStart(2, '0')}M${mIdx + 2}`;
          docs.push({
            registrationCode: `REG-${year}-${childSuffix}`,
            eventId: evt._id,
            studentName: mate.name,
            // Leave email empty on child seed docs so unique email index never collides with leader pool
            email: '',
            answers: mate.answers || {},
            fieldSnapshots,
            uploadedFiles: [],
            registrationStatus: 'confirmed',
            isPaidRegistration: isPaid,
            pricingCategoryId,
            pricingCategoryName,
            entryType,
            teamSize,
            teamGroupId,
            memberNumber: mIdx + 2,
            isTeamMemberEntry: true,
            teamMembers: [],
            feeAmount: 0,
            paymentStatus,
            razorpayOrderId,
            razorpayOrderIds: [],
            razorpayPaymentId,
            paidAt,
            registeredAt: regTimestamp,
          });
        }
      }
    }

    await Registration.insertMany(docs);
    console.log(`Seeded 20 fresh registrations for "${evt.title}" (${evt.slug})`);
  }

  await mongoose.disconnect();
  console.log('Done.');
};

run().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
