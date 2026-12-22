import {
  Type,
  AlignLeft,
  Mail,
  Phone,
  Hash,
  ChevronDownSquare,
  CircleDot,
  CheckSquare,
  Calendar,
  Upload,
} from 'lucide-react';

export const FIELD_TYPES = [
  {
    type: 'text',
    label: 'Short Text',
    description: 'Single-line text response',
    icon: Type,
    defaultConfig: {
      label: 'Short Answer',
      placeholder: 'Enter your response',
      required: false,
      helpText: '',
      defaultValue: '',
      minLength: null,
      maxLength: null,
    },
  },
  {
    type: 'textarea',
    label: 'Long Text',
    description: 'Multi-line paragraph text',
    icon: AlignLeft,
    defaultConfig: {
      label: 'Long Answer',
      placeholder: 'Write your detailed response...',
      required: false,
      helpText: '',
      defaultValue: '',
      minLength: null,
      maxLength: 1000,
    },
  },
  {
    type: 'email',
    label: 'Email',
    description: 'Email address with format check',
    icon: Mail,
    defaultConfig: {
      label: 'Email Address',
      placeholder: 'student@college.edu',
      required: true,
      helpText: '',
      defaultValue: '',
      maxLength: 160,
    },
  },
  {
    type: 'phone',
    label: 'Phone Number',
    description: 'Contact telephone number',
    icon: Phone,
    defaultConfig: {
      label: 'Phone Number',
      placeholder: '+91 98765 43210',
      required: true,
      helpText: '',
      defaultValue: '',
    },
  },
  {
    type: 'number',
    label: 'Number',
    description: 'Numeric value with min/max bounds',
    icon: Hash,
    defaultConfig: {
      label: 'Number',
      placeholder: '0',
      required: false,
      helpText: '',
      defaultValue: '',
      min: null,
      max: null,
    },
  },
  {
    type: 'dropdown',
    label: 'Dropdown / Select',
    description: 'Select one option from a list',
    icon: ChevronDownSquare,
    defaultConfig: {
      label: 'Select Option',
      placeholder: 'Choose an option',
      required: false,
      helpText: '',
      defaultValue: '',
      options: ['Option 1', 'Option 2', 'Option 3'],
    },
  },
  {
    type: 'radio',
    label: 'Radio Buttons',
    description: 'Single choice radio group',
    icon: CircleDot,
    defaultConfig: {
      label: 'Multiple Choice',
      placeholder: '',
      required: false,
      helpText: '',
      defaultValue: '',
      options: ['Choice A', 'Choice B', 'Choice C'],
    },
  },
  {
    type: 'checkbox',
    label: 'Checkboxes',
    description: 'Select one or multiple options',
    icon: CheckSquare,
    defaultConfig: {
      label: 'Select Applicable',
      placeholder: '',
      required: false,
      helpText: '',
      defaultValue: [],
      options: ['Option A', 'Option B'],
    },
  },
  {
    type: 'date',
    label: 'Date Picker',
    description: 'Calendar date selection',
    icon: Calendar,
    defaultConfig: {
      label: 'Date',
      placeholder: '',
      required: false,
      helpText: '',
      defaultValue: '',
    },
  },
  {
    type: 'file',
    label: 'File Upload',
    description: 'PDF, image, or document upload',
    icon: Upload,
    defaultConfig: {
      label: 'Upload Document',
      placeholder: '',
      required: false,
      helpText: 'Accepted formats: PDF, PNG, JPG',
      allowedFileTypes: ['.pdf', '.png', '.jpg', '.jpeg'],
      maxFileSizeMB: 5,
    },
  },
];

export const generateFieldId = (existingFields = []) => {
  const existingIds = new Set(existingFields.map((f) => f.fieldId));
  let counter = existingFields.length + 1;
  let candidate = `field_${String(counter).padStart(3, '0')}`;
  while (existingIds.has(candidate)) {
    counter += 1;
    candidate = `field_${String(counter).padStart(3, '0')}`;
  }
  return candidate;
};

export const createFieldInstance = (type, existingFields = []) => {
  const definition = FIELD_TYPES.find((f) => f.type === type) || FIELD_TYPES[0];
  return {
    fieldId: generateFieldId(existingFields),
    type: definition.type,
    ...structuredClone(definition.defaultConfig),
  };
};
