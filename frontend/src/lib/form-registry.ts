export type FormFieldCategory =
  | 'BASIC'
  | 'CONTACT'
  | 'CHOICE'
  | 'DATETIME'
  | 'ADVANCED'
  | 'LAYOUT';

export interface FormFieldRegistryItem {
  readonly fieldType: string;
  readonly label: string;
  readonly description: string;
  readonly category: FormFieldCategory;
  readonly supportsOptions?: boolean;
  readonly isLayout?: boolean;
}

export const FORM_FIELD_CATEGORIES: ReadonlyArray<{
  readonly key: FormFieldCategory;
  readonly label: string;
}> = [
  { key: 'BASIC', label: 'Basic Fields' },
  { key: 'CONTACT', label: 'Contact Fields' },
  { key: 'CHOICE', label: 'Choice Fields' },
  { key: 'DATETIME', label: 'Date & Time' },
  { key: 'ADVANCED', label: 'Advanced Fields' },
  { key: 'LAYOUT', label: 'Layout Elements' },
];

export const FORM_FIELD_REGISTRY: readonly FormFieldRegistryItem[] = [
  { fieldType: 'SHORT_TEXT', label: 'Short Text', description: 'Single-line text input', category: 'BASIC' },
  { fieldType: 'LONG_TEXT', label: 'Long Text', description: 'Multi-line paragraph response', category: 'BASIC' },
  { fieldType: 'NUMBER', label: 'Number', description: 'Numeric integer or decimal', category: 'BASIC' },
  { fieldType: 'CURRENCY', label: 'Currency', description: 'Monetary amount input', category: 'BASIC' },
  { fieldType: 'HIDDEN', label: 'Hidden Field', description: 'URL parameter or metadata carrier', category: 'BASIC' },

  { fieldType: 'EMAIL', label: 'Email', description: 'Validated email address', category: 'CONTACT' },
  { fieldType: 'PHONE', label: 'Phone', description: 'Telephone number input', category: 'CONTACT' },
  { fieldType: 'WEBSITE', label: 'Website', description: 'HTTPS URL input', category: 'CONTACT' },
  { fieldType: 'ADDRESS', label: 'Address', description: 'Structured street/city/country', category: 'CONTACT' },

  { fieldType: 'DROPDOWN', label: 'Dropdown', description: 'Single-select dropdown menu', category: 'CHOICE', supportsOptions: true },
  { fieldType: 'SEARCHABLE_DROPDOWN', label: 'Searchable Select', description: 'Filterable dropdown list', category: 'CHOICE', supportsOptions: true },
  { fieldType: 'SINGLE_CHOICE', label: 'Single Choice', description: 'Radio button group', category: 'CHOICE', supportsOptions: true },
  { fieldType: 'MULTIPLE_CHOICE', label: 'Multiple Choice', description: 'Multi-select checkbox group', category: 'CHOICE', supportsOptions: true },
  { fieldType: 'CHECKBOX', label: 'Consent Checkbox', description: 'Single boolean agreement box', category: 'CHOICE' },
  { fieldType: 'YES_NO', label: 'Yes / No', description: 'Binary toggle choice', category: 'CHOICE' },

  { fieldType: 'DATE', label: 'Date', description: 'Calendar date picker', category: 'DATETIME' },
  { fieldType: 'TIME', label: 'Time', description: 'Time-of-day selector', category: 'DATETIME' },
  { fieldType: 'DATETIME', label: 'Date & Time', description: 'Combined timestamp picker', category: 'DATETIME' },

  { fieldType: 'RATING', label: 'Rating', description: '1 to 5 star rating', category: 'ADVANCED' },
  { fieldType: 'SCALE', label: 'Linear Scale', description: 'Numeric opinion scale (1–10)', category: 'ADVANCED' },
  { fieldType: 'FILE_UPLOAD', label: 'File Upload', description: 'Document upload (quarantine scanned)', category: 'ADVANCED' },
  { fieldType: 'IMAGE_UPLOAD', label: 'Image Upload', description: 'PNG/JPEG/WebP image upload', category: 'ADVANCED' },
  { fieldType: 'SIGNATURE', label: 'Signature', description: 'Digital signature capture', category: 'ADVANCED' },
  { fieldType: 'CALCULATION', label: 'Calculation', description: 'Computed formula field', category: 'ADVANCED' },
  { fieldType: 'MATRIX', label: 'Matrix / Grid', description: 'Row & column rating grid', category: 'ADVANCED' },

  { fieldType: 'HEADING', label: 'Heading', description: 'Section title block', category: 'LAYOUT', isLayout: true },
  { fieldType: 'DESCRIPTION', label: 'Description', description: 'Read-only helper text', category: 'LAYOUT', isLayout: true },
  { fieldType: 'DIVIDER', label: 'Divider', description: 'Horizontal visual separator', category: 'LAYOUT', isLayout: true },
  { fieldType: 'PAGE_BREAK', label: 'Page Break', description: 'Split into next form page', category: 'LAYOUT', isLayout: true },
];

export function getRegistryItem(fieldType: string): FormFieldRegistryItem | undefined {
  return FORM_FIELD_REGISTRY.find((item) => item.fieldType === fieldType);
}
