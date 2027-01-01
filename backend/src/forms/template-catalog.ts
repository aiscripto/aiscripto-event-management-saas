/**
 * Built-in Platform Form Template Catalog (PROMPT 059).
 * All templates reuse the authoritative Prompt 051-058 form schema and field registry.
 */
import type { FormKind } from './constants.ts';

export interface FormTemplateSchemaSnapshot {
  readonly sections: ReadonlyArray<{
    readonly sectionKey: string;
    readonly parentSectionKey?: string | null;
    readonly title: string;
    readonly description?: string | null;
    readonly sectionType: 'PAGE' | 'SECTION';
    readonly pageIndex: number;
    readonly sortOrder: number;
    readonly layout?: Record<string, unknown>;
  }>;
  readonly fields: ReadonlyArray<{
    readonly fieldKey: string;
    readonly sectionKey: string;
    readonly fieldType: string;
    readonly label: string;
    readonly isRequired: boolean;
    readonly isHiddenDefault?: boolean;
    readonly piiClassification?: 'NONE' | 'LOW' | 'PII' | 'SENSITIVE_PII';
    readonly validation?: Record<string, unknown>;
    readonly options?: ReadonlyArray<{ readonly value: string; readonly label: string }> | null;
    readonly sortOrder: number;
  }>;
  readonly settings?: Record<string, unknown>;
  readonly logicRules?: ReadonlyArray<Record<string, unknown>>;
}

export interface PlatformFormTemplate {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly category: string;
  readonly formKind: FormKind;
  readonly description: string;
  readonly isFeatured: boolean;
  readonly schemaJson: FormTemplateSchemaSnapshot;
}

export const PLATFORM_FORM_TEMPLATES: readonly PlatformFormTemplate[] = [
  {
    id: 'tpl-event-registration',
    slug: 'event-registration',
    name: 'Event Registration',
    category: 'Event Registration',
    formKind: 'REGISTRATION',
    description: 'Multi-field attendee intake with ticket tier, dietary notes, and consent.',
    isFeatured: true,
    schemaJson: {
      sections: [
        { sectionKey: 'page_1', title: 'Attendee Information', sectionType: 'PAGE', pageIndex: 0, sortOrder: 0 },
      ],
      fields: [
        { fieldKey: 'full_name', sectionKey: 'page_1', fieldType: 'SHORT_TEXT', label: 'Full Name', isRequired: true, piiClassification: 'PII', sortOrder: 0 },
        { fieldKey: 'email', sectionKey: 'page_1', fieldType: 'EMAIL', label: 'Work Email', isRequired: true, piiClassification: 'PII', sortOrder: 1 },
        { fieldKey: 'company', sectionKey: 'page_1', fieldType: 'SHORT_TEXT', label: 'Organization / Company', isRequired: false, sortOrder: 2 },
        {
          fieldKey: 'attendance_type',
          sectionKey: 'page_1',
          fieldType: 'DROPDOWN',
          label: 'Attendance Type',
          isRequired: true,
          options: [
            { value: 'in_person', label: 'In-Person' },
            { value: 'virtual', label: 'Virtual Stream' },
          ],
          sortOrder: 3,
        },
        { fieldKey: 'dietary_notes', sectionKey: 'page_1', fieldType: 'LONG_TEXT', label: 'Dietary or Accessibility Notes', isRequired: false, sortOrder: 4 },
      ],
      settings: { layoutMode: 'TWO_COLUMN', confirmationTitle: 'Registration Received' },
    },
  },
  {
    id: 'tpl-contact-form',
    slug: 'contact-form',
    name: 'Contact Us',
    category: 'Contact Form',
    formKind: 'CLASSIC',
    description: 'Clean inquiry form for sales, support, and general outreach.',
    isFeatured: true,
    schemaJson: {
      sections: [{ sectionKey: 'page_1', title: 'Send a Message', sectionType: 'PAGE', pageIndex: 0, sortOrder: 0 }],
      fields: [
        { fieldKey: 'name', sectionKey: 'page_1', fieldType: 'SHORT_TEXT', label: 'Your Name', isRequired: true, piiClassification: 'PII', sortOrder: 0 },
        { fieldKey: 'email', sectionKey: 'page_1', fieldType: 'EMAIL', label: 'Email Address', isRequired: true, piiClassification: 'PII', sortOrder: 1 },
        { fieldKey: 'subject', sectionKey: 'page_1', fieldType: 'SHORT_TEXT', label: 'Subject', isRequired: true, sortOrder: 2 },
        { fieldKey: 'message', sectionKey: 'page_1', fieldType: 'LONG_TEXT', label: 'Message', isRequired: true, sortOrder: 3 },
      ],
    },
  },
  {
    id: 'tpl-customer-feedback',
    slug: 'customer-feedback',
    name: 'Customer Feedback',
    category: 'Customer Feedback',
    formKind: 'SURVEY',
    description: 'Post-event or post-purchase CSAT rating and qualitative comments.',
    isFeatured: true,
    schemaJson: {
      sections: [{ sectionKey: 'page_1', title: 'Your Feedback', sectionType: 'PAGE', pageIndex: 0, sortOrder: 0 }],
      fields: [
        { fieldKey: 'overall_rating', sectionKey: 'page_1', fieldType: 'RATING', label: 'Overall Satisfaction (1-5)', isRequired: true, validation: { scaleMin: 1, scaleMax: 5 }, sortOrder: 0 },
        { fieldKey: 'nps_score', sectionKey: 'page_1', fieldType: 'SCALE', label: 'Likelihood to Recommend (0-10)', isRequired: true, validation: { scaleMin: 0, scaleMax: 10 }, sortOrder: 1 },
        { fieldKey: 'improvements', sectionKey: 'page_1', fieldType: 'LONG_TEXT', label: 'What could we improve?', isRequired: false, sortOrder: 2 },
      ],
    },
  },
  {
    id: 'tpl-survey',
    slug: 'survey',
    name: 'Multi-Page Market Survey',
    category: 'Survey',
    formKind: 'SURVEY',
    description: 'Two-page structured questionnaire with demographics and preferences.',
    isFeatured: false,
    schemaJson: {
      sections: [
        { sectionKey: 'page_1', title: 'Background', sectionType: 'PAGE', pageIndex: 0, sortOrder: 0 },
        { sectionKey: 'page_2', title: 'Product Preferences', sectionType: 'PAGE', pageIndex: 1, sortOrder: 1 },
      ],
      fields: [
        {
          fieldKey: 'role',
          sectionKey: 'page_1',
          fieldType: 'SINGLE_CHOICE',
          label: 'Primary Role',
          isRequired: true,
          options: [
            { value: 'executive', label: 'Executive' },
            { value: 'operations', label: 'Operations' },
            { value: 'engineering', label: 'Engineering' },
          ],
          sortOrder: 0,
        },
        {
          fieldKey: 'priorities',
          sectionKey: 'page_2',
          fieldType: 'MULTI_SELECT',
          label: 'Top Priorities',
          isRequired: true,
          options: [
            { value: 'automation', label: 'Workflow Automation' },
            { value: 'analytics', label: 'Analytics' },
            { value: 'security', label: 'Security & Compliance' },
          ],
          sortOrder: 1,
        },
      ],
      settings: { progressStyle: 'STEPS', showPageNumbers: true },
    },
  },
  {
    id: 'tpl-application',
    slug: 'application',
    name: 'Speaker / Partner Application',
    category: 'Application',
    formKind: 'APPLICATION',
    description: 'Structured application with bio, topic proposal, and deck upload.',
    isFeatured: false,
    schemaJson: {
      sections: [{ sectionKey: 'page_1', title: 'Application Details', sectionType: 'PAGE', pageIndex: 0, sortOrder: 0 }],
      fields: [
        { fieldKey: 'applicant_name', sectionKey: 'page_1', fieldType: 'SHORT_TEXT', label: 'Applicant Name', isRequired: true, piiClassification: 'PII', sortOrder: 0 },
        { fieldKey: 'email', sectionKey: 'page_1', fieldType: 'EMAIL', label: 'Email', isRequired: true, piiClassification: 'PII', sortOrder: 1 },
        { fieldKey: 'portfolio_url', sectionKey: 'page_1', fieldType: 'WEBSITE', label: 'LinkedIn or Website', isRequired: false, sortOrder: 2 },
        { fieldKey: 'proposal', sectionKey: 'page_1', fieldType: 'LONG_TEXT', label: 'Proposal Summary', isRequired: true, validation: { minLength: 20 }, sortOrder: 3 },
      ],
    },
  },
  {
    id: 'tpl-appointment-request',
    slug: 'appointment-request',
    name: 'Appointment Request',
    category: 'Appointment Request',
    formKind: 'CLASSIC',
    description: 'Schedule 1:1 consultations or booth meetings with date/time slots.',
    isFeatured: false,
    schemaJson: {
      sections: [{ sectionKey: 'page_1', title: 'Booking Request', sectionType: 'PAGE', pageIndex: 0, sortOrder: 0 }],
      fields: [
        { fieldKey: 'client_name', sectionKey: 'page_1', fieldType: 'SHORT_TEXT', label: 'Full Name', isRequired: true, piiClassification: 'PII', sortOrder: 0 },
        { fieldKey: 'email', sectionKey: 'page_1', fieldType: 'EMAIL', label: 'Email', isRequired: true, piiClassification: 'PII', sortOrder: 1 },
        { fieldKey: 'preferred_date', sectionKey: 'page_1', fieldType: 'DATE', label: 'Preferred Date', isRequired: true, sortOrder: 2 },
        { fieldKey: 'preferred_time', sectionKey: 'page_1', fieldType: 'TIME', label: 'Preferred Time', isRequired: true, sortOrder: 3 },
      ],
    },
  },
  {
    id: 'tpl-lead-generation',
    slug: 'lead-generation',
    name: 'Enterprise Lead Capture',
    category: 'Lead Generation',
    formKind: 'CLASSIC',
    description: 'B2B demo & pricing inquiry with company size and budget range.',
    isFeatured: false,
    schemaJson: {
      sections: [{ sectionKey: 'page_1', title: 'Request a Demo', sectionType: 'PAGE', pageIndex: 0, sortOrder: 0 }],
      fields: [
        { fieldKey: 'full_name', sectionKey: 'page_1', fieldType: 'SHORT_TEXT', label: 'Full Name', isRequired: true, piiClassification: 'PII', sortOrder: 0 },
        { fieldKey: 'work_email', sectionKey: 'page_1', fieldType: 'EMAIL', label: 'Work Email', isRequired: true, piiClassification: 'PII', sortOrder: 1 },
        { fieldKey: 'phone', sectionKey: 'page_1', fieldType: 'PHONE', label: 'Phone Number', isRequired: false, piiClassification: 'PII', sortOrder: 2 },
        { fieldKey: 'estimated_budget', sectionKey: 'page_1', fieldType: 'CURRENCY', label: 'Estimated Budget (USD)', isRequired: false, validation: { currencyCode: 'USD' }, sortOrder: 3 },
      ],
    },
  },
  {
    id: 'tpl-employee-request',
    slug: 'employee-request',
    name: 'Employee Equipment / Leave Request',
    category: 'Employee Request',
    formKind: 'CLASSIC',
    description: 'Internal staff request form for IT equipment, travel, or time off.',
    isFeatured: false,
    schemaJson: {
      sections: [{ sectionKey: 'page_1', title: 'Employee Request', sectionType: 'PAGE', pageIndex: 0, sortOrder: 0 }],
      fields: [
        { fieldKey: 'employee_name', sectionKey: 'page_1', fieldType: 'SHORT_TEXT', label: 'Employee Name', isRequired: true, sortOrder: 0 },
        { fieldKey: 'department', sectionKey: 'page_1', fieldType: 'SHORT_TEXT', label: 'Department', isRequired: true, sortOrder: 1 },
        { fieldKey: 'date_range', sectionKey: 'page_1', fieldType: 'DATE_RANGE', label: 'Requested Dates', isRequired: true, sortOrder: 2 },
        { fieldKey: 'justification', sectionKey: 'page_1', fieldType: 'LONG_TEXT', label: 'Business Justification', isRequired: true, sortOrder: 3 },
      ],
    },
  },
  {
    id: 'tpl-internal-approval',
    slug: 'internal-approval',
    name: 'Internal Budget Approval',
    category: 'Internal Approval Request',
    formKind: 'APPLICATION',
    description: 'Procurement and vendor spend approval intake for finance & ops.',
    isFeatured: false,
    schemaJson: {
      sections: [{ sectionKey: 'page_1', title: 'Approval Request', sectionType: 'PAGE', pageIndex: 0, sortOrder: 0 }],
      fields: [
        { fieldKey: 'requester_email', sectionKey: 'page_1', fieldType: 'EMAIL', label: 'Requester Email', isRequired: true, sortOrder: 0 },
        { fieldKey: 'vendor_name', sectionKey: 'page_1', fieldType: 'SHORT_TEXT', label: 'Vendor Name', isRequired: true, sortOrder: 1 },
        { fieldKey: 'amount_usd', sectionKey: 'page_1', fieldType: 'CURRENCY', label: 'Requested Amount', isRequired: true, validation: { min: 1, currencyCode: 'USD' }, sortOrder: 2 },
        { fieldKey: 'approval_notes', sectionKey: 'page_1', fieldType: 'LONG_TEXT', label: 'Notes for Approver', isRequired: false, sortOrder: 3 },
      ],
    },
  },
  {
    id: 'tpl-general-intake',
    slug: 'general-intake',
    name: 'General Data Collection',
    category: 'General Data Collection',
    formKind: 'CLASSIC',
    description: 'Flexible starter form for structured operational data collection.',
    isFeatured: false,
    schemaJson: {
      sections: [{ sectionKey: 'page_1', title: 'Details', sectionType: 'PAGE', pageIndex: 0, sortOrder: 0 }],
      fields: [
        { fieldKey: 'title', sectionKey: 'page_1', fieldType: 'SHORT_TEXT', label: 'Record Title', isRequired: true, sortOrder: 0 },
        { fieldKey: 'notes', sectionKey: 'page_1', fieldType: 'LONG_TEXT', label: 'Details', isRequired: false, sortOrder: 1 },
      ],
    },
  },
];
