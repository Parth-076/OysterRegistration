require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const generateUniqueSlug = require('../utils/generateSlug');

const seedDemoData = async () => {
  try {
    await connectDB();

    const existingCount = await Event.countDocuments();
    if (existingCount > 0) {
      console.log(`Database already has ${existingCount} event(s). Skipping demo seed.`);
      return;
    }

    const now = Date.now();
    const day = 24 * 60 * 60 * 1000;

    const demoEvents = [
      {
        title: 'Annual Systems & AI Hackathon 2026',
        description:
          'A 24-hour engineering sprint where student teams architect, prototype, and present real-world software systems evaluated by industry engineers and faculty mentors.',
        banner:
          'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=1600&q=80&sat=-100',
        eventDate: new Date(now + 18 * day),
        registrationDeadline: new Date(now + 14 * day),
        venue: 'Main Engineering Auditorium, Block C',
        maxParticipants: 120,
        registrationStatus: 'open',
        eventStatus: 'upcoming',
        isPublished: true,
        isFeatured: true,
        formFields: [
          {
            fieldId: 'field_001',
            type: 'text',
            label: 'Full Name',
            placeholder: 'Enter your full name',
            required: true,
            minLength: 2,
            maxLength: 80,
          },
          {
            fieldId: 'field_002',
            type: 'email',
            label: 'College Email',
            placeholder: 'name@college.edu',
            required: true,
          },
          {
            fieldId: 'field_003',
            type: 'phone',
            label: 'Phone Number',
            placeholder: '+91 98765 43210',
            required: true,
          },
          {
            fieldId: 'field_004',
            type: 'dropdown',
            label: 'Department',
            required: true,
            options: ['Computer Science', 'Information Technology', 'Electronics', 'Mechanical', 'Civil'],
          },
          {
            fieldId: 'field_005',
            type: 'text',
            label: 'Team Name',
            placeholder: 'e.g. Kernel Collective',
            required: true,
            helpText: 'Use the exact same team name across all team members.',
          },
          {
            fieldId: 'field_006',
            type: 'radio',
            label: 'Track Preference',
            required: true,
            options: ['Distributed Systems', 'Applied AI', 'Developer Tooling', 'Open Innovation'],
          },
          {
            fieldId: 'field_007',
            type: 'number',
            label: 'Team Size',
            placeholder: '1 to 4',
            required: true,
            min: 1,
            max: 4,
          },
          {
            fieldId: 'field_008',
            type: 'textarea',
            label: 'Project Abstract',
            placeholder: 'Briefly describe the problem and technical approach...',
            required: false,
            maxLength: 500,
          },
        ],
      },
      {
        title: 'Minimalist Design & Typography Workshop',
        description:
          'Hands-on studio session covering editorial grid systems, typographic hierarchy, design tokens, and accessible component design for web applications.',
        banner:
          'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=1600&q=80&sat=-100',
        eventDate: new Date(now + 27 * day),
        registrationDeadline: new Date(now + 24 * day),
        venue: 'Design Studio 204, Innovation Wing',
        maxParticipants: 45,
        registrationStatus: 'open',
        eventStatus: 'upcoming',
        isPublished: true,
        isFeatured: false,
        formFields: [
          {
            fieldId: 'field_101',
            type: 'text',
            label: 'Student Name',
            placeholder: 'Enter your full name',
            required: true,
          },
          {
            fieldId: 'field_102',
            type: 'email',
            label: 'Email Address',
            placeholder: 'student@college.edu',
            required: true,
          },
          {
            fieldId: 'field_103',
            type: 'dropdown',
            label: 'Department',
            required: true,
            options: ['Computer Science', 'Design', 'Information Technology', 'Architecture'],
          },
          {
            fieldId: 'field_104',
            type: 'checkbox',
            label: 'Topics of Interest',
            required: true,
            options: ['Grid Systems', 'Design Tokens', 'Figma Prototyping', 'CSS Architecture'],
          },
          {
            fieldId: 'field_105',
            type: 'date',
            label: 'Preferred Portfolio Review Date',
            required: false,
          },
        ],
      },
    ];

    for (const evt of demoEvents) {
      const slug = await generateUniqueSlug(Event, evt.title);
      const created = await Event.create({ ...evt, slug });

      if (created.isFeatured) {
        await Registration.create([
          {
            eventId: created._id,
            studentName: 'Aarav Sharma',
            email: 'aarav.sharma@college.edu',
            answers: {
              field_001: 'Aarav Sharma',
              field_002: 'aarav.sharma@college.edu',
              field_003: '+91 98201 11223',
              field_004: 'Computer Science',
              field_005: 'ByteCraft',
              field_006: 'Distributed Systems',
              field_007: 3,
              field_008: 'Building a fault-tolerant log replication visualizer.',
            },
            fieldSnapshots: created.formFields.map((f) => ({
              fieldId: f.fieldId,
              label: f.label,
              type: f.type,
            })),
            registrationStatus: 'confirmed',
          },
          {
            eventId: created._id,
            studentName: 'Meera Iyer',
            email: 'meera.iyer@college.edu',
            answers: {
              field_001: 'Meera Iyer',
              field_002: 'meera.iyer@college.edu',
              field_003: '+91 98201 44556',
              field_004: 'Information Technology',
              field_005: 'VectorNine',
              field_006: 'Applied AI',
              field_007: 2,
              field_008: 'Campus timetable conflict solver using constraint propagation.',
            },
            fieldSnapshots: created.formFields.map((f) => ({
              fieldId: f.fieldId,
              label: f.label,
              type: f.type,
            })),
            registrationStatus: 'confirmed',
          },
        ]);
      }
    }

    console.log('Seeded demo events and sample registrations.');
  } catch (err) {
    console.error('Demo seed failed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
};

seedDemoData();
