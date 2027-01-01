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
  readonly supportsText?: boolean;
  readonly supportsNumeric?: boolean;
  readonly supportsScale?: boolean;
  readonly supportsUpload?: boolean;
  readonly supportsMatrix?: boolean;
  readonly supportsCalculation?: boolean;
  readonly isLayout?: boolean;
}

export interface BuilderFieldOption {
  value: string;
  label: string;
  isOther?: boolean;
}

export interface BuilderFieldValidation {
  helpText?: string;
  placeholder?: string;
  defaultValue?: string | number | boolean | string[];
  disabled?: boolean;
  readOnly?: boolean;
  width?: 'full' | 'half' | 'third';
  logicRef?: string;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  min?: number;
  max?: number;
  step?: number;
  currencyCode?: string;
  scaleMin?: number;
  scaleMax?: number;
  scaleMinLabel?: string;
  scaleMaxLabel?: string;
  minDate?: string;
  maxDate?: string;
  disablePast?: boolean;
  allowOther?: boolean;
  randomizeOptions?: boolean;
  minSelect?: number;
  maxSelect?: number;
  allowedMimes?: string[];
  maxFileSizeMb?: number;
  maxFiles?: number;
  allowMultiple?: boolean;
  matrixRows?: string[];
  matrixColumns?: string[];
  matrixInputType?: 'RADIO' | 'CHECKBOX';
  formulaExpression?: string;
  decimalPlaces?: number;
  spacerHeightPx?: number;
}

export interface BuilderField {
  fieldKey: string;
  sectionKey: string | null;
  fieldType: string;
  label: string;
  isRequired: boolean;
  isHiddenDefault: boolean;
  piiClassification: 'NONE' | 'LOW' | 'PII' | 'SENSITIVE_PII';
  isIndexedForBi: boolean;
  validation: BuilderFieldValidation;
  options: BuilderFieldOption[] | null;
  sortOrder: number;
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
  { fieldType: 'SHORT_TEXT', label: 'Short Text', description: 'Single-line text input', category: 'BASIC', supportsText: true },
  { fieldType: 'LONG_TEXT', label: 'Long Text', description: 'Multi-line paragraph response', category: 'BASIC', supportsText: true },
  { fieldType: 'NUMBER', label: 'Number', description: 'Numeric integer or decimal', category: 'BASIC', supportsNumeric: true },
  { fieldType: 'CURRENCY', label: 'Currency', description: 'Monetary amount input', category: 'BASIC', supportsNumeric: true },
  { fieldType: 'HIDDEN', label: 'Hidden Field', description: 'URL parameter or metadata carrier', category: 'BASIC' },

  { fieldType: 'EMAIL', label: 'Email', description: 'Validated email address', category: 'CONTACT', supportsText: true },
  { fieldType: 'PHONE', label: 'Phone', description: 'Telephone number input', category: 'CONTACT', supportsText: true },
  { fieldType: 'WEBSITE', label: 'Website', description: 'HTTPS URL input', category: 'CONTACT', supportsText: true },
  { fieldType: 'ADDRESS', label: 'Address', description: 'Structured street/city/country', category: 'CONTACT' },

  { fieldType: 'DROPDOWN', label: 'Dropdown', description: 'Single-select dropdown menu', category: 'CHOICE', supportsOptions: true },
  { fieldType: 'SEARCHABLE_DROPDOWN', label: 'Searchable Select', description: 'Filterable dropdown list', category: 'CHOICE', supportsOptions: true },
  { fieldType: 'SINGLE_CHOICE', label: 'Single Choice', description: 'Radio button group', category: 'CHOICE', supportsOptions: true },
  { fieldType: 'MULTIPLE_CHOICE', label: 'Multiple Choice', description: 'Multi-select checkbox group', category: 'CHOICE', supportsOptions: true },
  { fieldType: 'MULTI_SELECT', label: 'Multi-Select Tags', description: 'Multi-select pill/tag dropdown', category: 'CHOICE', supportsOptions: true },
  { fieldType: 'CHECKBOX', label: 'Consent Checkbox', description: 'Single boolean agreement box', category: 'CHOICE' },
  { fieldType: 'YES_NO', label: 'Yes / No', description: 'Binary toggle choice', category: 'CHOICE' },

  { fieldType: 'DATE', label: 'Date', description: 'Calendar date picker', category: 'DATETIME' },
  { fieldType: 'TIME', label: 'Time', description: 'Time-of-day selector', category: 'DATETIME' },
  { fieldType: 'DATETIME', label: 'Date & Time', description: 'Combined timestamp picker', category: 'DATETIME' },
  { fieldType: 'DATE_RANGE', label: 'Date Range', description: 'Start and end date selector', category: 'DATETIME' },

  { fieldType: 'RATING', label: 'Rating', description: '1 to 5 star rating', category: 'ADVANCED', supportsScale: true },
  { fieldType: 'SCALE', label: 'Linear Scale', description: 'Numeric opinion scale', category: 'ADVANCED', supportsScale: true },
  { fieldType: 'FILE_UPLOAD', label: 'File Upload', description: 'Document upload (quarantine scanned)', category: 'ADVANCED', supportsUpload: true },
  { fieldType: 'IMAGE_UPLOAD', label: 'Image Upload', description: 'PNG/JPEG/WebP image upload', category: 'ADVANCED', supportsUpload: true },
  { fieldType: 'SIGNATURE', label: 'Signature', description: 'Digital signature capture', category: 'ADVANCED' },
  { fieldType: 'CALCULATION', label: 'Calculation', description: 'Computed formula field', category: 'ADVANCED', supportsCalculation: true },
  { fieldType: 'MATRIX', label: 'Matrix / Grid', description: 'Row & column rating grid', category: 'ADVANCED', supportsMatrix: true },

  { fieldType: 'HEADING', label: 'Heading', description: 'Section title block', category: 'LAYOUT', isLayout: true },
  { fieldType: 'DESCRIPTION', label: 'Description', description: 'Read-only helper text', category: 'LAYOUT', isLayout: true },
  { fieldType: 'DIVIDER', label: 'Divider', description: 'Horizontal visual separator', category: 'LAYOUT', isLayout: true },
  { fieldType: 'SPACER', label: 'Spacer', description: 'Vertical spacing block', category: 'LAYOUT', isLayout: true },
  { fieldType: 'PAGE_BREAK', label: 'Page Break', description: 'Split into next form page', category: 'LAYOUT', isLayout: true },
];

export function getRegistryItem(fieldType: string): FormFieldRegistryItem | undefined {
  return FORM_FIELD_REGISTRY.find((item) => item.fieldType === fieldType);
}

export function sanitizeFieldKey(raw: string): string {
  const clean = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^[^a-z]+/, '')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 80);
  return clean || 'field';
}
